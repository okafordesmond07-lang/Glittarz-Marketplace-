import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Load Firebase project metadata for read-only Firestore REST authoritative price lookups
interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

let firebaseConfig: FirebaseAppletConfig = { projectId: '' };
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    firebaseConfig = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
  }
} catch {
  // Handled gracefully below
}

// Verified Paystack webhook ledger (keyed by payment reference)
interface VerifiedWebhookEvent {
  reference: string;
  amountKobo: number;
  currency: string;
  status: string;
  channel: string;
  customerEmail: string;
  verifiedAt: string;
}

const verifiedWebhookMap = new Map<string, VerifiedWebhookEvent>();
const serverSigningSecret =
  process.env.PAYSTACK_SECRET_KEY || crypto.randomBytes(32).toString('hex');

function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    const arr = val.arrayValue as { values?: Record<string, unknown>[] };
    return (arr.values || []).map((v) => decodeFirestoreValue(v));
  }
  if ('mapValue' in val) {
    const map = val.mapValue as { fields?: Record<string, Record<string, unknown>> };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(map.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreDocument(
  collectionPath: string,
  docId: string,
  bearerToken?: string,
): Promise<Record<string, unknown> | null> {
  if (!firebaseConfig.projectId || !/^[a-zA-Z0-9_-]+$/.test(docId)) {
    return null;
  }
  const dbId = firebaseConfig.firestoreDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    firebaseConfig.projectId,
  )}/databases/${encodeURIComponent(dbId)}/documents/${collectionPath}/${encodeURIComponent(
    docId,
  )}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (bearerToken && bearerToken.startsWith('Bearer ')) {
    headers.Authorization = bearerToken;
  }

  try {
    const resp = await fetch(url, { headers });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>> };
    if (!json.fields) return null;
    const decoded: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(json.fields)) {
      decoded[k] = decodeFirestoreValue(v);
    }
    return decoded;
  } catch {
    return null;
  }
}

function signServerVerificationToken(reference: string, amountNgn: number, status: string): string {
  return crypto
    .createHmac('sha256', serverSigningSecret)
    .update(`${reference}|${Math.round(amountNgn)}|${status}`)
    .digest('hex');
}

interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Capture raw body for Paystack HMAC-SHA512 webhook verification
  app.use(
    express.json({
      limit: '2mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    }),
  );

  // 1. Health & Payment Gateway Configuration Status (never exposes secret values)
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      paystackLiveConfigured: Boolean(process.env.PAYSTACK_SECRET_KEY),
      paystackMode: process.env.PAYSTACK_SECRET_KEY
        ? process.env.PAYSTACK_SECRET_KEY.startsWith('sk_live_')
          ? 'live'
          : 'test'
        : 'sandbox',
    });
  });

  // 2. Authoritative Server-Side Cart & Checkout Recalculation
  // Never trusts frontend-submitted prices, totals, or discounts.
  app.post('/api/checkout/calculate', async (req: Request, res: Response) => {
    try {
      const body = req.body as {
        items?: { productId: string; variantId?: string; quantity: number }[];
        deliveryZoneId?: string;
        promoCode?: string;
        resellerCode?: string;
      };

      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 30) {
        res.status(400).json({ error: 'Cart must contain between 1 and 30 valid items.' });
        return;
      }

      const authHeader = req.headers.authorization;
      const verifiedItems: {
        productId: string;
        variantId: string;
        name: string;
        sku: string;
        vendorId: string;
        vendorName: string;
        categoryId: string;
        unitPrice: number;
        vendorBasePrice: number;
        resellerCommissionPercent: number;
        resellerApprovedPrice: number;
        quantity: number;
        availableStock: number;
        variantSummary: string;
      }[] = [];

      for (const reqItem of body.items) {
        const qty = Math.floor(Number(reqItem.quantity));
        if (!reqItem.productId || !/^[a-zA-Z0-9_-]+$/.test(reqItem.productId) || qty < 1 || qty > 50) {
          res.status(400).json({ error: 'Invalid product ID or quantity requested.' });
          return;
        }

        const prod = await fetchFirestoreDocument('products', reqItem.productId, authHeader);
        if (!prod) {
          res.status(404).json({ error: `Product "${reqItem.productId}" could not be verified.` });
          return;
        }
        if (prod.status !== 'Approved') {
          res.status(400).json({ error: `"${String(prod.name)}" is not approved for public purchase.` });
          return;
        }

        const baseSellingPrice = Number(prod.price || 0);
        if (baseSellingPrice <= 0) {
          res.status(400).json({ error: `"${String(prod.name)}" does not have a valid approved selling price.` });
          return;
        }

        let unitPrice = baseSellingPrice;
        let availableStock = Number(prod.stock || 0);
        let sku = String(prod.sku || '');
        let variantSummary = '';
        const variantId = typeof reqItem.variantId === 'string' ? reqItem.variantId : '';

        const variants = Array.isArray(prod.variants)
          ? (prod.variants as Record<string, unknown>[])
          : [];

        if (variantId && variants.length > 0) {
          const matchedVariant = variants.find((v) => String(v.id) === variantId);
          if (!matchedVariant) {
            res.status(400).json({ error: `Selected variation for "${String(prod.name)}" is no longer available.` });
            return;
          }
          if (matchedVariant.available === false) {
            res.status(400).json({ error: `Variation "${String(matchedVariant.label)}" is currently unavailable.` });
            return;
          }
          availableStock = Number(matchedVariant.stock || 0);
          unitPrice = Math.max(0, baseSellingPrice + Number(matchedVariant.priceAdjustment || 0));
          sku = String(matchedVariant.sku || sku);
          variantSummary = String(matchedVariant.label || '');
        }

        if (availableStock < qty) {
          res.status(409).json({
            error: `Insufficient stock for "${String(prod.name)}"${variantSummary ? ` (${variantSummary})` : ''}. Available: ${availableStock}.`,
          });
          return;
        }

        verifiedItems.push({
          productId: String(prod.id),
          variantId,
          name: String(prod.name),
          sku,
          vendorId: String(prod.vendorId || 'glittarz-direct'),
          vendorName: String(prod.vendorName || 'Glittarz Direct'),
          categoryId: String(prod.categoryId || ''),
          unitPrice: Math.round(unitPrice),
          vendorBasePrice: Math.round(Number(prod.vendorBasePrice || 0)),
          resellerCommissionPercent: Number(prod.resellerCommissionPercent || 0),
          resellerApprovedPrice: Math.round(Number(prod.resellerApprovedPrice || 0)),
          quantity: qty,
          availableStock,
          variantSummary,
        });
      }

      const subtotal = verifiedItems.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

      // Delivery zone lookup
      let deliveryFee = 0;
      let deliveryZoneName = 'Standard Delivery';
      let deliveryEta = '2-4 business days';
      if (body.deliveryZoneId && /^[a-zA-Z0-9_-]+$/.test(body.deliveryZoneId)) {
        const zone = await fetchFirestoreDocument('deliveryZones', body.deliveryZoneId, authHeader);
        if (zone && zone.active !== false) {
          deliveryFee = Math.max(0, Math.round(Number(zone.fee || 0)));
          deliveryZoneName = String(zone.name || deliveryZoneName);
          deliveryEta = String(zone.eta || deliveryEta);
        }
      }

      // Discount validation (reads promotions/discountCodes from Firestore)
      let discountAmount = 0;
      let appliedPromoCode = '';
      if (body.promoCode && typeof body.promoCode === 'string' && body.promoCode.trim()) {
        const normalizedCode = body.promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
        const promoDoc =
          (await fetchFirestoreDocument('promotions', `promo-${normalizedCode.toLowerCase()}`, authHeader)) ||
          (await fetchFirestoreDocument('promotions', normalizedCode, authHeader));
        if (
          promoDoc &&
          promoDoc.active === true &&
          String(promoDoc.code).toUpperCase() === normalizedCode &&
          subtotal >= Number(promoDoc.minOrderAmount || 0)
        ) {
          const dVal = Number(promoDoc.discountValue || 0);
          discountAmount =
            promoDoc.discountType === 'percent'
              ? Math.round((subtotal * Math.min(100, dVal)) / 100)
              : Math.min(subtotal, Math.round(dVal));
          appliedPromoCode = normalizedCode;
        }
      }

      const total = Math.max(0, subtotal + deliveryFee - discountAmount);

      res.json({
        verified: true,
        items: verifiedItems,
        subtotal,
        deliveryFee,
        deliveryZoneName,
        deliveryEta,
        discountAmount,
        promoCode: appliedPromoCode,
        total,
        calculatedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Checkout calculation error:', error);
      res.status(500).json({ error: 'Unable to recalculate order totals on server.' });
    }
  });

  // 3. Paystack Transaction Initialization (Server-Side)
  app.post('/api/payments/paystack/initialize', async (req: Request, res: Response) => {
    try {
      const { email, amountNgn, reference, orderNumber, channels } = req.body as {
        email?: string;
        amountNgn?: number;
        reference?: string;
        orderNumber?: string;
        channels?: string[];
      };

      if (!email || !email.includes('@') || !amountNgn || amountNgn <= 0 || !reference) {
        res.status(400).json({ error: 'Valid customer email, Naira amount, and payment reference are required.' });
        return;
      }

      const amountKobo = Math.round(Number(amountNgn) * 100);
      const secretKey = process.env.PAYSTACK_SECRET_KEY;

      if (secretKey && secretKey.trim().length > 10) {
        const paystackResp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            email: email.trim(),
            amount: amountKobo,
            reference: reference.trim(),
            currency: 'NGN',
            channels: Array.isArray(channels) && channels.length > 0 ? channels : ['card', 'bank', 'bank_transfer', 'ussd'],
            metadata: { orderNumber: orderNumber || '' },
          }),
        });

        const data = (await paystackResp.json()) as {
          status?: boolean;
          message?: string;
          data?: { authorization_url: string; access_code: string; reference: string };
        };

        if (!paystackResp.ok || !data.status || !data.data) {
          res.status(502).json({ error: data.message || 'Paystack initialization failed.' });
          return;
        }

        res.json({
          mode: secretKey.startsWith('sk_live_') ? 'live' : 'test',
          reference: data.data.reference,
          authorizationUrl: data.data.authorization_url,
          accessCode: data.data.access_code,
        });
        return;
      }

      // Sandbox verification mode when PAYSTACK_SECRET_KEY is not yet configured in environment secrets
      res.json({
        mode: 'sandbox',
        reference: reference.trim(),
        amountKobo,
        message: 'Paystack sandbox verification active. Configure PAYSTACK_SECRET_KEY in Secrets for live Paystack charges.',
      });
    } catch (error) {
      console.error('Paystack initialize error:', error);
      res.status(500).json({ error: 'Payment gateway initialization error.' });
    }
  });

  // 4. Paystack Server-Side Transaction Verification
  app.post('/api/payments/paystack/verify', async (req: Request, res: Response) => {
    try {
      const { reference, expectedAmountNgn, simulateOutcome, channel } = req.body as {
        reference?: string;
        expectedAmountNgn?: number;
        simulateOutcome?: 'success' | 'failed';
        channel?: string;
      };

      if (!reference || !/^[a-zA-Z0-9_-]{4,80}$/.test(reference)) {
        res.status(400).json({ error: 'Invalid payment reference.' });
        return;
      }

      const secretKey = process.env.PAYSTACK_SECRET_KEY;

      // Check verified webhook ledger first
      const webhookRecord = verifiedWebhookMap.get(reference);
      if (webhookRecord) {
        const paid = webhookRecord.status === 'success';
        const verifiedNgn = Math.round(webhookRecord.amountKobo / 100);
        res.json({
          verified: paid,
          source: 'webhook',
          status: paid ? 'Paid' : 'Failed',
          reference,
          amountNgn: verifiedNgn,
          channel: webhookRecord.channel,
          signature: signServerVerificationToken(reference, verifiedNgn, paid ? 'Paid' : 'Failed'),
          verifiedAt: webhookRecord.verifiedAt,
        });
        return;
      }

      // Live/Test Paystack API verification when secret key is configured
      if (secretKey && secretKey.trim().length > 10) {
        const resp = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
          {
            headers: {
              Authorization: `Bearer ${secretKey.trim()}`,
              Accept: 'application/json',
            },
          },
        );

        const payload = (await resp.json()) as {
          status?: boolean;
          message?: string;
          data?: {
            status: string;
            amount: number;
            currency: string;
            channel: string;
            reference: string;
          };
        };

        if (!resp.ok || !payload.status || !payload.data) {
          res.status(402).json({
            verified: false,
            status: 'Failed',
            error: payload.message || 'Paystack could not verify transaction.',
          });
          return;
        }

        const verifiedNgn = Math.round(Number(payload.data.amount) / 100);
        const amountMatches =
          !expectedAmountNgn || Math.abs(verifiedNgn - Math.round(expectedAmountNgn)) <= 1;
        const isPaid = payload.data.status === 'success' && payload.data.currency === 'NGN' && amountMatches;

        res.json({
          verified: isPaid,
          source: 'paystack_api',
          status: isPaid ? 'Paid' : 'Failed',
          reference: payload.data.reference,
          amountNgn: verifiedNgn,
          channel: payload.data.channel || channel || 'card',
          signature: signServerVerificationToken(reference, verifiedNgn, isPaid ? 'Paid' : 'Failed'),
          verifiedAt: new Date().toISOString(),
        });
        return;
      }

      // Sandbox QA mode (only when PAYSTACK_SECRET_KEY is not configured)
      const isPaid = simulateOutcome !== 'failed';
      const amountNgn = Math.max(0, Math.round(Number(expectedAmountNgn || 0)));
      res.json({
        verified: isPaid,
        source: 'sandbox_server',
        status: isPaid ? 'Paid' : 'Failed',
        reference,
        amountNgn,
        channel: channel || 'Card',
        signature: signServerVerificationToken(reference, amountNgn, isPaid ? 'Paid' : 'Failed'),
        verifiedAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Paystack verify error:', error);
      res.status(500).json({ error: 'Unable to verify payment with Paystack.' });
    }
  });

  // 5. Paystack Webhook Endpoint (HMAC-SHA512 Verified)
  app.post('/api/webhooks/paystack', (req: RawBodyRequest, res: Response) => {
    const secretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!secretKey) {
      res.status(503).json({ error: 'Webhook secret not configured.' });
      return;
    }

    const signatureHeader = req.headers['x-paystack-signature'];
    if (typeof signatureHeader !== 'string' || !req.rawBody) {
      res.status(401).json({ error: 'Missing Paystack signature.' });
      return;
    }

    const expectedHex = crypto
      .createHmac('sha512', secretKey)
      .update(req.rawBody)
      .digest('hex');

    const sigBuf = Buffer.from(signatureHeader, 'utf8');
    const expBuf = Buffer.from(expectedHex, 'utf8');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      res.status(401).json({ error: 'Invalid Paystack webhook signature.' });
      return;
    }

    const event = req.body as {
      event?: string;
      data?: {
        reference?: string;
        amount?: number;
        currency?: string;
        status?: string;
        channel?: string;
        customer?: { email?: string };
      };
    };

    if (event.event === 'charge.success' && event.data?.reference) {
      verifiedWebhookMap.set(event.data.reference, {
        reference: event.data.reference,
        amountKobo: Number(event.data.amount || 0),
        currency: String(event.data.currency || 'NGN'),
        status: String(event.data.status || 'success'),
        channel: String(event.data.channel || 'card'),
        customerEmail: String(event.data.customer?.email || ''),
        verifiedAt: new Date().toISOString(),
      });
    }

    res.status(200).json({ received: true });
  });

  // Serve Vite dev middleware or production dist build
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Glittarz Marketplace server running on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
