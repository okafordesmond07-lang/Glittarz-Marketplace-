import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  DEFAULT_MARKETPLACE_SETTINGS,
  DRAFT_SAMPLE_PRODUCTS,
  LAUNCH_CATEGORIES,
  LAUNCH_DELIVERY_ZONES,
  LAUNCH_PRODUCTS,
  LAUNCH_PROMOTIONS,
  LAUNCH_VENDORS,
} from '../data/launchCatalog';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AuditLog,
  CartItem,
  Category,
  Commission,
  CommissionStatus,
  DeliveryZone,
  MarketplaceSettings,
  NotificationItem,
  Order,
  OrderStatus,
  OrderTimelineEntry,
  OrderTracking,
  PaymentStatus,
  Payout,
  PayoutStatus,
  Product,
  ProductReview,
  ProductVariant,
  Promotion,
  Reseller,
  ResellerCode,
  ResellerModel,
  SavedAddress,
  StaffMember,
  StaffRole,
  UserProfile,
  VALIDATION,
  Vendor,
} from '../types';

export interface StorefrontSnapshot {
  categories: Category[];
  vendors: Vendor[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  promotions: Promotion[];
  settings: MarketplaceSettings;
  fromFirestore: boolean;
}

export interface ServerCheckoutCalculation {
  verified: boolean;
  items: {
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
  }[];
  subtotal: number;
  deliveryFee: number;
  deliveryZoneName: string;
  deliveryEta: string;
  discountAmount: number;
  promoCode: string;
  total: number;
  calculatedAt: string;
}

export interface GatewayHealth {
  status: string;
  paystackLiveConfigured: boolean;
  paystackMode: 'live' | 'test' | 'sandbox';
}

export function compressImageFile(
  file: File,
  maxWidth = 900,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxWidth / Math.max(img.width, 1));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Image compression context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.onerror = () => reject(new Error('Could not load selected image file.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

// =============================================================================
// EXPRESS SERVER API: CHECKOUT CALCULATION & PAYSTACK VERIFICATION
// =============================================================================
export async function fetchGatewayHealth(): Promise<GatewayHealth> {
  try {
    const resp = await fetch('/api/health');
    if (!resp.ok) {
      return { status: 'degraded', paystackLiveConfigured: false, paystackMode: 'sandbox' };
    }
    return (await resp.json()) as GatewayHealth;
  } catch {
    return { status: 'offline', paystackLiveConfigured: false, paystackMode: 'sandbox' };
  }
}

export async function calculateCheckoutServerSide(payload: {
  items: { productId: string; variantId?: string; quantity: number }[];
  deliveryZoneId: string;
  promoCode?: string;
  resellerCode?: string;
}): Promise<ServerCheckoutCalculation> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch {
      // Proceed for public read paths
    }
  }
  const resp = await fetch('/api/checkout/calculate', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as ServerCheckoutCalculation & { error?: string };
  if (!resp.ok) {
    throw new Error(data.error || 'Server could not verify cart prices and stock.');
  }
  return data;
}

export async function initializePaystackServerSide(payload: {
  email: string;
  amountNgn: number;
  reference: string;
  orderNumber: string;
  channels?: string[];
}): Promise<{
  mode: 'live' | 'test' | 'sandbox';
  reference: string;
  authorizationUrl?: string;
  accessCode?: string;
  message?: string;
}> {
  const resp = await fetch('/api/payments/paystack/initialize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as {
    mode: 'live' | 'test' | 'sandbox';
    reference: string;
    authorizationUrl?: string;
    accessCode?: string;
    message?: string;
    error?: string;
  };
  if (!resp.ok) {
    throw new Error(data.error || 'Paystack initialization failed.');
  }
  return data;
}

export async function verifyPaystackServerSide(payload: {
  reference: string;
  expectedAmountNgn: number;
  simulateOutcome?: 'success' | 'failed';
  channel?: string;
}): Promise<{
  verified: boolean;
  source: string;
  status: PaymentStatus;
  reference: string;
  amountNgn: number;
  channel: string;
  signature: string;
  verifiedAt: string;
}> {
  const resp = await fetch('/api/payments/paystack/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await resp.json()) as {
    verified: boolean;
    source: string;
    status: PaymentStatus;
    reference: string;
    amountNgn: number;
    channel: string;
    signature: string;
    verifiedAt: string;
    error?: string;
  };
  if (!resp.ok && resp.status !== 402) {
    throw new Error(data.error || 'Server payment verification failed.');
  }
  return data;
}

// =============================================================================
// STOREFRONT CATALOGUE SNAPSHOT & LAUNCH SEEDING
// =============================================================================
export async function fetchStorefrontCatalog(isStaffMode = false): Promise<StorefrontSnapshot> {
  try {
    const catQuery = isStaffMode
      ? query(collection(db, 'categories'), limit(50))
      : query(collection(db, 'categories'), where('active', '==', true), limit(50));

    const venQuery = isStaffMode
      ? query(collection(db, 'vendors'), limit(100))
      : query(
          collection(db, 'vendors'),
          where('active', '==', true),
          where('status', '==', 'active'),
          limit(100),
        );

    const prodQuery = isStaffMode
      ? query(collection(db, 'products'), limit(200))
      : query(collection(db, 'products'), where('status', '==', 'Approved'), limit(200));

    const zoneQuery = isStaffMode
      ? query(collection(db, 'deliveryZones'), limit(30))
      : query(collection(db, 'deliveryZones'), where('active', '==', true), limit(30));

    const promoQuery = isStaffMode
      ? query(collection(db, 'promotions'), limit(30))
      : query(collection(db, 'promotions'), where('active', '==', true), limit(30));

    const [catSnap, venSnap, prodSnap, zoneSnap, promoSnap, settingsSnap] = await Promise.all([
      getDocs(catQuery),
      getDocs(venQuery),
      getDocs(prodQuery),
      getDocs(zoneQuery),
      getDocs(promoQuery),
      getDoc(doc(db, 'settings', 'default')).catch(() => null),
    ]);

    const hasCloudData =
      catSnap.size > 0 || prodSnap.size > 0 || venSnap.size > 0 || zoneSnap.size > 0;

    const settings =
      settingsSnap && settingsSnap.exists()
        ? (settingsSnap.data() as MarketplaceSettings)
        : DEFAULT_MARKETPLACE_SETTINGS;

    if (!hasCloudData) {
      return {
        categories: LAUNCH_CATEGORIES,
        vendors: LAUNCH_VENDORS,
        products: isStaffMode ? DRAFT_SAMPLE_PRODUCTS : LAUNCH_PRODUCTS,
        deliveryZones: LAUNCH_DELIVERY_ZONES,
        promotions: LAUNCH_PROMOTIONS,
        settings,
        fromFirestore: false,
      };
    }

    const categories: Category[] = (
      catSnap.size > 0
        ? catSnap.docs.map((d) => {
            const raw = d.data() as Partial<Category>;
            return {
              id: raw.id || d.id,
              name: raw.name || '',
              slug: raw.slug || d.id,
              description: raw.description || '',
              image: raw.image || '',
              subcategories: Array.isArray(raw.subcategories) ? raw.subcategories : [],
              featured: Boolean(raw.featured),
              sortOrder: Number(raw.sortOrder ?? 99),
              active: raw.active !== false,
              updatedAt: raw.updatedAt,
            };
          })
        : LAUNCH_CATEGORIES
    ).sort((a, b) => a.sortOrder - b.sortOrder);

    const vendors: Vendor[] =
      venSnap.size > 0
        ? venSnap.docs.map((d) => {
            const raw = d.data() as Partial<Vendor>;
            return {
              id: raw.id || d.id,
              ownerUid: raw.ownerUid || 'glittarz-system',
              name: raw.name || '',
              slug: raw.slug || d.id,
              tagline: raw.tagline || '',
              description: raw.description || '',
              location: raw.location || 'Lagos, Nigeria',
              monogram: raw.monogram || 'VN',
              fulfilmentWindow: raw.fulfilmentWindow || '24–48 hours',
              commissionPercent: Number(raw.commissionPercent ?? 0),
              status: raw.status || 'active',
              agreementSigned: Boolean(raw.agreementSigned),
              verified: Boolean(raw.verified),
              active: raw.active !== false,
              updatedAt: raw.updatedAt,
            };
          })
        : LAUNCH_VENDORS;

    const products = prodSnap.docs.map((d) => normalizeProduct(d.data() as Partial<Product>));

    const deliveryZones = (
      zoneSnap.size > 0
        ? zoneSnap.docs.map((d) => d.data() as DeliveryZone)
        : LAUNCH_DELIVERY_ZONES
    ).sort((a, b) => a.sortOrder - b.sortOrder);

    const promotions =
      promoSnap.size > 0
        ? promoSnap.docs.map((d) => d.data() as Promotion)
        : LAUNCH_PROMOTIONS;

    return {
      categories,
      vendors,
      products,
      deliveryZones,
      promotions,
      settings,
      fromFirestore: true,
    };
  } catch (error) {
    console.warn('Falling back to base marketplace configuration:', error);
    return {
      categories: LAUNCH_CATEGORIES,
      vendors: LAUNCH_VENDORS,
      products: isStaffMode ? DRAFT_SAMPLE_PRODUCTS : LAUNCH_PRODUCTS,
      deliveryZones: LAUNCH_DELIVERY_ZONES,
      promotions: LAUNCH_PROMOTIONS,
      settings: DEFAULT_MARKETPLACE_SETTINGS,
      fromFirestore: false,
    };
  }
}

export function normalizeProduct(raw: Partial<Product>): Product {
  return {
    id: raw.id || '',
    slug: raw.slug || '',
    sku: raw.sku || '',
    name: raw.name || '',
    brand: raw.brand || '',
    categoryId: raw.categoryId || '',
    subcategory: raw.subcategory || '',
    vendorId: raw.vendorId || 'vendor-glittarz-direct',
    vendorName: raw.vendorName || 'Glittarz Direct',
    vendorOwnerUid: raw.vendorOwnerUid || 'glittarz-system',
    description: raw.description || '',
    vendorBasePrice: Number(raw.vendorBasePrice || 0),
    markupPercent: Number(raw.markupPercent || 0),
    price: Number(raw.price || 0),
    compareAtPrice: Number(raw.compareAtPrice || 0),
    resellerCommissionPercent: Number(raw.resellerCommissionPercent || 0),
    resellerApprovedPrice: Number(raw.resellerApprovedPrice || 0),
    stock: Number(raw.stock || 0),
    lowStockThreshold: Number(raw.lowStockThreshold ?? 5),
    images: Array.isArray(raw.images) ? raw.images : [],
    variants: Array.isArray(raw.variants) ? raw.variants : [],
    specs: Array.isArray(raw.specs) ? raw.specs : [],
    weightKg: Number(raw.weightKg || 0),
    dimensions: raw.dimensions || '',
    featured: Boolean(raw.featured),
    trending: Boolean(raw.trending),
    status: raw.status || 'Draft',
    rejectionReason: raw.rejectionReason || '',
    averageRating: Number(raw.averageRating || 0),
    reviewCount: Number(raw.reviewCount || 0),
    youtubeUrl: raw.youtubeUrl || '',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

export async function checkSeedSentinel(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'launch_seed_v2'));
    return snap.exists() && snap.data()?.seeded === true;
  } catch {
    return false;
  }
}

/**
 * Seeds the 12 exact launch categories, Glittarz Direct vendor, 12 Draft zero-price/zero-stock
 * sample products (one per category), 6 Nigerian delivery zones, launch promo, and default settings.
 */
export async function syncLaunchCatalogToFirestore(uid: string, actorEmail: string): Promise<void> {
  const path = 'meta/launch_seed_v2';
  try {
    const batch = writeBatch(db);

    for (const cat of LAUNCH_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        updatedAt: serverTimestamp(),
      });
    }
    for (const ven of LAUNCH_VENDORS) {
      batch.set(doc(db, 'vendors', ven.id), {
        ...ven,
        updatedAt: serverTimestamp(),
      });
    }
    for (const draft of DRAFT_SAMPLE_PRODUCTS) {
      batch.set(doc(db, 'products', draft.id), {
        ...draft,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const zone of LAUNCH_DELIVERY_ZONES) {
      batch.set(doc(db, 'deliveryZones', zone.id), {
        ...zone,
        updatedAt: serverTimestamp(),
      });
    }
    for (const promo of LAUNCH_PROMOTIONS) {
      batch.set(doc(db, 'promotions', promo.id), {
        ...promo,
        updatedAt: serverTimestamp(),
      });
    }
    batch.set(doc(db, 'settings', 'default'), {
      ...DEFAULT_MARKETPLACE_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'meta', 'launch_seed_v2'), {
      seeded: true,
      seededBy: uid,
      updatedAt: serverTimestamp(),
    });

    const logId = `log_${Date.now()}`;
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      actorUid: uid,
      actorEmail,
      action: 'SEED_LAUNCH_CATALOG',
      entityType: 'system',
      entityId: 'launch_seed_v2',
      summary: 'Initialized 12 launch categories, 12 Draft zero-price/zero-stock product templates, 6 delivery zones, and settings.',
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =============================================================================
// AUDIT LOGS & NOTIFICATIONS
// =============================================================================
export async function writeAuditLog(entry: {
  actorUid: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
}): Promise<void> {
  const id = `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'auditLogs', id), {
      id,
      actorUid: entry.actorUid,
      actorEmail: entry.actorEmail.slice(0, 120),
      action: entry.action.slice(0, 80),
      entityType: entry.entityType.slice(0, 60),
      entityId: entry.entityId.slice(0, 128),
      summary: entry.summary.slice(0, 300),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Audit log write skipped:', err);
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'auditLogs'), limit(150)));
    return snap.docs
      .map((d) => d.data() as AuditLog)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'auditLogs');
  }
}

export async function createNotification(
  recipientUid: string,
  title: string,
  body: string,
): Promise<void> {
  const id = `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      recipientUid,
      title: title.slice(0, 120),
      body: body.slice(0, 360),
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Notification creation skipped:', err);
  }
}

export async function fetchUserNotifications(uid: string): Promise<NotificationItem[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notifications'), where('recipientUid', '==', uid), limit(50)),
    );
    return snap.docs
      .map((d) => d.data() as NotificationItem)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch {
    return [];
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${id}`);
  }
}

// =============================================================================
// PRODUCTS CRUD, VENDOR SUBMISSION & TRANSACTIONAL STOCK DEDUCTION
// =============================================================================
export async function saveProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
  isVendorSubmission = false,
): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const ref = doc(db, 'products', product.id);
    if (isNew) {
      await setDoc(ref, {
        ...product,
        status: isVendorSubmission
          ? product.status === 'Draft'
            ? 'Draft'
            : 'Pending Approval'
          : product.status,
        featured: isVendorSubmission ? false : product.featured,
        trending: isVendorSubmission ? false : product.trending,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (isVendorSubmission) {
      await updateDoc(ref, {
        name: product.name,
        brand: product.brand,
        description: product.description,
        vendorBasePrice: product.vendorBasePrice,
        stock: product.stock,
        lowStockThreshold: product.lowStockThreshold,
        images: product.images.slice(0, 6),
        variants: product.variants.slice(0, 20),
        specs: product.specs.slice(0, 16),
        weightKg: product.weightKg,
        dimensions: product.dimensions,
        status: product.status === 'Draft' ? 'Draft' : 'Pending Approval',
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(ref, {
      slug: product.slug,
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      categoryId: product.categoryId,
      subcategory: product.subcategory,
      vendorId: product.vendorId,
      vendorName: product.vendorName,
      vendorOwnerUid: product.vendorOwnerUid,
      description: product.description,
      vendorBasePrice: product.vendorBasePrice,
      markupPercent: product.markupPercent,
      price: product.price,
      compareAtPrice: product.compareAtPrice,
      resellerCommissionPercent: product.resellerCommissionPercent,
      resellerApprovedPrice: product.resellerApprovedPrice,
      stock: product.stock,
      lowStockThreshold: product.lowStockThreshold,
      images: product.images.slice(0, 6),
      variants: product.variants.slice(0, 20),
      specs: product.specs.slice(0, 16),
      weightKg: product.weightKg,
      dimensions: product.dimensions,
      featured: product.featured,
      trending: product.trending,
      status: product.status,
      rejectionReason: product.rejectionReason,
      averageRating: product.averageRating,
      reviewCount: product.reviewCount,
      youtubeUrl: product.youtubeUrl,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchVendorOwnedProducts(ownerUid: string): Promise<Product[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'products'), where('vendorOwnerUid', '==', ownerUid), limit(150)),
    );
    return snap.docs.map((d) => normalizeProduct(d.data() as Partial<Product>));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'products');
  }
}

/**
 * Atomic transactional stock deduction.
 * Prevents negative inventory and validates available stock on both base product & variant.
 */
export async function deductProductStockTransaction(
  items: { productId: string; variantId: string; quantity: number }[],
): Promise<void> {
  await runTransaction(db, async (tx) => {
    const grouped = new Map<string, { variantId: string; quantity: number }[]>();
    for (const item of items) {
      const list = grouped.get(item.productId) || [];
      list.push({ variantId: item.variantId, quantity: item.quantity });
      grouped.set(item.productId, list);
    }

    const snapshots: {
      ref: ReturnType<typeof doc>;
      data: Product;
      deductions: { variantId: string; quantity: number }[];
    }[] = [];

    for (const [productId, deductions] of grouped.entries()) {
      const ref = doc(db, 'products', productId);
      const snap = await tx.get(ref);
      if (!snap.exists()) {
        throw new Error(`Product "${productId}" no longer exists.`);
      }
      const data = normalizeProduct(snap.data() as Partial<Product>);
      if (data.status !== 'Approved') {
        throw new Error(`"${data.name}" is no longer available for purchase.`);
      }
      snapshots.push({ ref, data, deductions });
    }

    for (const { ref, data, deductions } of snapshots) {
      let nextVariants: ProductVariant[] = data.variants.map((v) => ({ ...v }));
      let totalDeducted = 0;

      for (const d of deductions) {
        totalDeducted += d.quantity;
        if (d.variantId && nextVariants.length > 0) {
          const idx = nextVariants.findIndex((v) => v.id === d.variantId);
          if (idx === -1) {
            throw new Error(`Variation not found for "${data.name}".`);
          }
          if (nextVariants[idx].stock < d.quantity) {
            throw new Error(
              `Insufficient stock for "${data.name}" (${nextVariants[idx].label}). Remaining: ${nextVariants[idx].stock}.`,
            );
          }
          const updatedVarStock = Math.max(0, nextVariants[idx].stock - d.quantity);
          nextVariants[idx] = {
            ...nextVariants[idx],
            stock: updatedVarStock,
            available: updatedVarStock > 0 ? nextVariants[idx].available : false,
          };
        }
      }

      const nextBaseStock =
        nextVariants.length > 0
          ? nextVariants.reduce((sum, v) => sum + Math.max(0, v.stock), 0)
          : data.stock - totalDeducted;

      if (nextBaseStock < 0) {
        throw new Error(`Insufficient stock for "${data.name}". Available: ${data.stock}.`);
      }

      tx.update(ref, {
        stock: Math.min(data.stock, Math.max(0, nextBaseStock)),
        variants: nextVariants,
        updatedAt: serverTimestamp(),
      });
    }
  });
}

// =============================================================================
// CATEGORIES, VENDORS, DELIVERY ZONES, PROMOTIONS, SETTINGS
// =============================================================================
export async function saveCategory(
  category: Omit<Category, 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    const ref = doc(db, 'categories', category.id);
    if (isNew) {
      await setDoc(ref, { ...category, updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        name: category.name,
        slug: category.slug,
        description: category.description,
        image: category.image,
        subcategories: category.subcategories.slice(0, 16),
        featured: category.featured,
        sortOrder: category.sortOrder,
        active: category.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function saveVendor(
  vendor: Omit<Vendor, 'updatedAt'>,
  isNew: boolean,
  isSelfRegistration = false,
): Promise<void> {
  const path = `vendors/${vendor.id}`;
  try {
    const ref = doc(db, 'vendors', vendor.id);
    if (isNew) {
      await setDoc(ref, {
        ...vendor,
        status: isSelfRegistration ? 'pending' : vendor.status,
        active: isSelfRegistration ? false : vendor.active,
        verified: isSelfRegistration ? false : vendor.verified,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    if (isSelfRegistration) {
      await updateDoc(ref, {
        tagline: vendor.tagline,
        description: vendor.description,
        location: vendor.location,
        fulfilmentWindow: vendor.fulfilmentWindow,
        updatedAt: serverTimestamp(),
      });
      return;
    }

    await updateDoc(ref, {
      name: vendor.name,
      slug: vendor.slug,
      tagline: vendor.tagline,
      description: vendor.description,
      location: vendor.location,
      monogram: vendor.monogram,
      fulfilmentWindow: vendor.fulfilmentWindow,
      commissionPercent: vendor.commissionPercent,
      status: vendor.status,
      agreementSigned: vendor.agreementSigned,
      verified: vendor.verified,
      active: vendor.active,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function fetchMyVendorProfiles(ownerUid: string): Promise<Vendor[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'vendors'), where('ownerUid', '==', ownerUid), limit(20)),
    );
    return snap.docs.map((d) => d.data() as Vendor);
  } catch {
    return [];
  }
}

export async function saveDeliveryZone(
  zone: Omit<DeliveryZone, 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `deliveryZones/${zone.id}`;
  try {
    const ref = doc(db, 'deliveryZones', zone.id);
    if (isNew) {
      await setDoc(ref, { ...zone, updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        name: zone.name,
        areas: zone.areas,
        fee: zone.fee,
        eta: zone.eta,
        active: zone.active,
        sortOrder: zone.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function savePromotion(
  promo: Omit<Promotion, 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `promotions/${promo.id}`;
  try {
    const ref = doc(db, 'promotions', promo.id);
    if (isNew) {
      await setDoc(ref, { ...promo, updatedAt: serverTimestamp() });
    } else {
      await updateDoc(ref, {
        code: promo.code,
        title: promo.title,
        description: promo.description,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        minOrderAmount: promo.minOrderAmount,
        active: promo.active,
        isHeroBanner: promo.isHeroBanner,
        bannerHeadline: promo.bannerHeadline,
        bannerSubtext: promo.bannerSubtext,
        bannerCtaLabel: promo.bannerCtaLabel,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function saveMarketplaceSettings(
  settings: Omit<MarketplaceSettings, 'updatedAt'>,
): Promise<void> {
  const path = `settings/${settings.id}`;
  try {
    const ref = doc(db, 'settings', settings.id);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        storeName: settings.storeName,
        supportWhatsApp: settings.supportWhatsApp,
        supportEmail: settings.supportEmail,
        defaultResellerCommissionPercent: settings.defaultResellerCommissionPercent,
        allowGuestCheckout: settings.allowGuestCheckout,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...settings,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// =============================================================================
// REVIEWS, WISHLIST & CLOUD CART
// =============================================================================
export async function fetchProductReviews(
  productId?: string,
  includeUnapproved = false,
): Promise<ProductReview[]> {
  try {
    let q;
    if (productId && !includeUnapproved) {
      q = query(
        collection(db, 'reviews'),
        where('productId', '==', productId),
        where('approved', '==', true),
        limit(100),
      );
    } else if (productId) {
      q = query(collection(db, 'reviews'), where('productId', '==', productId), limit(100));
    } else if (!includeUnapproved) {
      q = query(collection(db, 'reviews'), where('approved', '==', true), limit(150));
    } else {
      q = query(collection(db, 'reviews'), limit(150));
    }
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as ProductReview)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch {
    return [];
  }
}

export async function submitProductReview(params: {
  product: Product;
  userId: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<ProductReview> {
  const id = `rev_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const safeRating = Math.min(5, Math.max(1, Math.round(params.rating)));
  try {
    const reviewPayload = {
      id,
      productId: params.product.id,
      userId: params.userId,
      authorName: params.authorName.trim().slice(0, 80),
      rating: safeRating,
      comment: params.comment.trim().slice(0, 600),
      approved: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'reviews', id), reviewPayload);

    // Update product rating rollup
    const nextCount = (params.product.reviewCount || 0) + 1;
    const prevSum = (params.product.averageRating || 0) * (params.product.reviewCount || 0);
    const nextAvg = Number(((prevSum + safeRating) / nextCount).toFixed(2));
    try {
      await updateDoc(doc(db, 'products', params.product.id), {
        averageRating: Math.min(5, Math.max(0, nextAvg)),
        reviewCount: nextCount,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Non-fatal if product rollup races
    }

    return { ...reviewPayload, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reviews/${id}`);
  }
}

export async function moderateReview(reviewId: string, approved: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'reviews', reviewId), {
      approved,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reviews/${reviewId}`);
  }
}

export async function deleteReview(reviewId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'reviews', reviewId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `reviews/${reviewId}`);
  }
}

export async function fetchUserWishlist(uid: string): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'wishlists', uid));
    if (!snap.exists()) return [];
    const data = snap.data() as { productIds?: string[] };
    return Array.isArray(data.productIds) ? data.productIds : [];
  } catch {
    return [];
  }
}

export async function saveUserWishlist(uid: string, productIds: string[]): Promise<void> {
  const path = `wishlists/${uid}`;
  try {
    const ref = doc(db, 'wishlists', uid);
    const snap = await getDoc(ref);
    const bounded = Array.from(new Set(productIds)).slice(0, 100);
    if (snap.exists()) {
      await updateDoc(ref, { productIds: bounded, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { userId: uid, productIds: bounded, updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchUserCloudCart(uid: string): Promise<CartItem[]> {
  try {
    const snap = await getDoc(doc(db, 'carts', uid));
    if (!snap.exists()) return [];
    const data = snap.data() as { items?: CartItem[] };
    return Array.isArray(data.items) ? data.items : [];
  } catch {
    return [];
  }
}

export async function saveUserCloudCart(uid: string, items: CartItem[]): Promise<void> {
  try {
    const ref = doc(db, 'carts', uid);
    const snap = await getDoc(ref);
    const bounded = items.slice(0, 30);
    if (snap.exists()) {
      await updateDoc(ref, { items: bounded, updatedAt: serverTimestamp() });
    } else {
      await setDoc(ref, { userId: uid, items: bounded, updatedAt: serverTimestamp() });
    }
  } catch {
    // Non-blocking background cart sync
  }
}

// =============================================================================
// RESELLER SYSTEM (MODEL A COMMISSION & MODEL B MARGIN)
// =============================================================================
export async function lookupResellerCode(code: string): Promise<ResellerCode | null> {
  const clean = code.trim().toUpperCase();
  if (!VALIDATION.REFERRAL_CODE_REGEX.test(clean)) return null;
  try {
    const snap = await getDoc(doc(db, 'resellerCodes', clean));
    if (!snap.exists()) return null;
    const data = snap.data() as ResellerCode;
    return data.active ? data : null;
  } catch {
    return null;
  }
}

export async function fetchMyResellerProfile(uid: string): Promise<Reseller | null> {
  try {
    const snap = await getDoc(doc(db, 'resellers', uid));
    return snap.exists() ? (snap.data() as Reseller) : null;
  } catch {
    return null;
  }
}

export async function fetchAllResellers(): Promise<Reseller[]> {
  try {
    const snap = await getDocs(query(collection(db, 'resellers'), limit(150)));
    return snap.docs.map((d) => d.data() as Reseller);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'resellers');
  }
}

export async function enrollOrUpdateReseller(params: {
  uid: string;
  displayName: string;
  email: string;
  phone: string;
  referralCode: string;
  model: ResellerModel;
  bankDetails: string;
  isNew: boolean;
}): Promise<Reseller> {
  const cleanCode = params.referralCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!VALIDATION.REFERRAL_CODE_REGEX.test(cleanCode)) {
    throw new Error('Referral code must be 4–24 uppercase letters, numbers, dashes, or underscores.');
  }
  const path = `resellers/${params.uid}`;
  try {
    if (params.isNew) {
      const codeRef = doc(db, 'resellerCodes', cleanCode);
      const existingCode = await getDoc(codeRef);
      if (existingCode.exists()) {
        throw new Error(`Referral code "${cleanCode}" is already claimed. Choose another code.`);
      }
      const batch = writeBatch(db);
      const resellerDoc: Reseller = {
        id: params.uid,
        ownerUid: params.uid,
        displayName: params.displayName.trim().slice(0, 100),
        email: params.email.trim().slice(0, 120),
        phone: params.phone.trim().slice(0, 30),
        referralCode: cleanCode,
        model: params.model,
        bankDetails: params.bankDetails.trim().slice(0, 200),
        status: 'active',
        totalEarned: 0,
        pendingBalance: 0,
        paidOutTotal: 0,
      };
      batch.set(doc(db, 'resellers', params.uid), {
        ...resellerDoc,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(codeRef, {
        code: cleanCode,
        resellerId: params.uid,
        ownerUid: params.uid,
        model: params.model,
        active: true,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return resellerDoc;
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'resellers', params.uid), {
      displayName: params.displayName.trim().slice(0, 100),
      phone: params.phone.trim().slice(0, 30),
      model: params.model,
      bankDetails: params.bankDetails.trim().slice(0, 200),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'resellerCodes', cleanCode), {
      model: params.model,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    const updated = await getDoc(doc(db, 'resellers', params.uid));
    return updated.data() as Reseller;
  } catch (error) {
    if (error instanceof Error && error.message.includes('already claimed')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateResellerAdmin(
  resellerId: string,
  updates: Partial<Pick<Reseller, 'status' | 'totalEarned' | 'pendingBalance' | 'paidOutTotal'>>,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'resellers', resellerId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `resellers/${resellerId}`);
  }
}

export async function fetchCommissions(resellerOwnerUid?: string): Promise<Commission[]> {
  try {
    const q = resellerOwnerUid
      ? query(collection(db, 'commissions'), where('resellerOwnerUid', '==', resellerOwnerUid), limit(150))
      : query(collection(db, 'commissions'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Commission)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch {
    return [];
  }
}

export async function updateCommissionStatus(
  commission: Commission,
  status: CommissionStatus,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'commissions', commission.id), {
      status,
      updatedAt: serverTimestamp(),
    });
    // Sync reseller balance summary when approved or paid
    const resRef = doc(db, 'resellers', commission.resellerId);
    const resSnap = await getDoc(resRef);
    if (resSnap.exists()) {
      const res = resSnap.data() as Reseller;
      let totalEarned = res.totalEarned;
      let pendingBalance = res.pendingBalance;
      let paidOutTotal = res.paidOutTotal;
      if (commission.status === 'pending' && status === 'approved') {
        totalEarned += commission.commissionAmount;
        pendingBalance += commission.commissionAmount;
      } else if (commission.status === 'approved' && status === 'paid') {
        pendingBalance = Math.max(0, pendingBalance - commission.commissionAmount);
        paidOutTotal += commission.commissionAmount;
      } else if (commission.status === 'pending' && status === 'paid') {
        totalEarned += commission.commissionAmount;
        paidOutTotal += commission.commissionAmount;
      }
      await updateDoc(resRef, {
        totalEarned,
        pendingBalance,
        paidOutTotal,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `commissions/${commission.id}`);
  }
}

export async function fetchPayouts(payeeUid?: string): Promise<Payout[]> {
  try {
    const q = payeeUid
      ? query(collection(db, 'payouts'), where('payeeUid', '==', payeeUid), limit(100))
      : query(collection(db, 'payouts'), limit(150));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as Payout)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch {
    return [];
  }
}

export async function requestPayout(params: {
  payeeUid: string;
  payeeType: 'reseller' | 'vendor';
  payeeName: string;
  amount: number;
  bankDetails: string;
  note?: string;
}): Promise<Payout> {
  const id = `pay_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  try {
    const docData: Payout = {
      id,
      payeeUid: params.payeeUid,
      payeeType: params.payeeType,
      payeeName: params.payeeName.trim().slice(0, 100),
      amount: Math.max(1, Math.round(params.amount)),
      bankDetails: params.bankDetails.trim().slice(0, 200),
      status: 'pending',
      note: (params.note || '').trim().slice(0, 240),
    };
    await setDoc(doc(db, 'payouts', id), {
      ...docData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return { ...docData, createdAt: new Date().toISOString() };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `payouts/${id}`);
  }
}

export async function updatePayoutStatus(
  payoutId: string,
  status: PayoutStatus,
  note: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'payouts', payoutId), {
      status,
      note: note.trim().slice(0, 240),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `payouts/${payoutId}`);
  }
}

// =============================================================================
// USER PROFILE, ADDRESSES & STAFF RBAC
// =============================================================================
export async function ensureUserProfile(user: {
  uid: string;
  displayName: string | null;
  email: string | null;
}): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const profile: UserProfile = {
      uid: user.uid,
      displayName: (user.displayName || user.email?.split('@')[0] || 'Customer').slice(0, 100),
      email: (user.email || '').slice(0, 120),
      phone: '',
    };
    await setDoc(ref, {
      ...profile,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfile(
  uid: string,
  displayName: string,
  phone: string,
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: displayName.trim().slice(0, 100),
      phone: phone.trim().slice(0, 30),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchSavedAddresses(uid: string): Promise<SavedAddress[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users', uid, 'addresses'), limit(20)));
    return snap.docs.map((d) => d.data() as SavedAddress);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `users/${uid}/addresses`);
  }
}

export async function saveUserAddress(
  uid: string,
  address: Omit<SavedAddress, 'userId' | 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  const path = `users/${uid}/addresses/${address.id}`;
  try {
    const ref = doc(db, 'users', uid, 'addresses', address.id);
    if (isNew) {
      await setDoc(ref, {
        ...address,
        userId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        label: address.label,
        recipientName: address.recipientName,
        phone: address.phone,
        zoneId: address.zoneId,
        street: address.street,
        city: address.city,
        landmark: address.landmark,
        isDefault: address.isDefault,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteUserAddress(uid: string, addressId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'addresses', addressId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/addresses/${addressId}`);
  }
}

export async function fetchStaffRole(uid: string): Promise<StaffMember | null> {
  try {
    const snap = await getDoc(doc(db, 'staff', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as StaffMember;
    return data.active ? data : null;
  } catch {
    return null;
  }
}

export async function fetchAllStaff(): Promise<StaffMember[]> {
  try {
    const snap = await getDocs(query(collection(db, 'staff'), limit(100)));
    return snap.docs.map((d) => d.data() as StaffMember);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'staff');
  }
}

export async function upsertStaffMember(
  staff: { uid: string; email: string; displayName: string; role: StaffRole; active: boolean },
  isNew: boolean,
): Promise<void> {
  const path = `staff/${staff.uid}`;
  try {
    const ref = doc(db, 'staff', staff.uid);
    if (isNew) {
      await setDoc(ref, {
        ...staff,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: staff.email,
        displayName: staff.displayName,
        role: staff.role,
        active: staff.active,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function removeStaffMember(staffUid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'staff', staffUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `staff/${staffUid}`);
  }
}

export async function fetchAllCustomers(): Promise<UserProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'users'), limit(200)));
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'users');
  }
}

// =============================================================================
// ORDERS (ATOMIC CREATE WITH ORDER TRACKING, COMMISSION & NOTIFICATIONS)
// =============================================================================
export async function createCloudOrder(
  order: Omit<Order, 'createdAt' | 'updatedAt'>,
  deliveryEta: string,
  resellerInfo?: {
    resellerId: string;
    resellerOwnerUid: string;
    referralCode: string;
    model: ResellerModel;
    commissionAmount: number;
  } | null,
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', order.id);
    const trackingRef = doc(db, 'orderTracking', order.orderNumber);

    const itemCount = order.items.reduce((sum, item) => sum + item.quantity, 0);

    batch.set(orderRef, {
      ...order,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(trackingRef, {
      orderNumber: order.orderNumber,
      orderId: order.id,
      customerUid: order.customerUid,
      status: order.status,
      paymentStatus: order.paymentStatus,
      deliveryZoneName: order.deliveryZoneName,
      deliveryEta,
      itemCount,
      total: order.total,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Record reseller commission ONLY if valid, paid, and NOT self-referred!
    if (
      resellerInfo &&
      order.paymentStatus === 'Paid' &&
      resellerInfo.commissionAmount > 0 &&
      resellerInfo.resellerOwnerUid !== order.customerUid
    ) {
      const commissionRef = doc(db, 'commissions', order.id);
      batch.set(commissionRef, {
        id: order.id,
        orderId: order.id,
        orderNumber: order.orderNumber,
        resellerId: resellerInfo.resellerId,
        resellerOwnerUid: resellerInfo.resellerOwnerUid,
        customerUid: order.customerUid,
        referralCode: resellerInfo.referralCode,
        model: resellerInfo.model,
        orderTotal: order.total,
        commissionAmount: Math.round(resellerInfo.commissionAmount),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Customer notification
    const notifId = `notif_${order.id}`;
    batch.set(doc(db, 'notifications', notifId), {
      id: notifId,
      recipientUid: order.customerUid,
      title: `Order ${order.orderNumber} ${order.paymentStatus === 'Paid' ? 'Confirmed' : 'Created'}`,
      body:
        order.paymentStatus === 'Paid'
          ? `Payment verified via Paystack (${order.paymentMethod}). Preparing dispatch to ${order.deliveryZoneName}.`
          : `Payment status: ${order.paymentStatus}. Track your order using ${order.orderNumber}.`,
      read: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Audit log
    const logId = `log_${order.id}`;
    batch.set(doc(db, 'auditLogs', logId), {
      id: logId,
      actorUid: order.customerUid,
      actorEmail: order.customerEmail,
      action: 'ORDER_CREATED',
      entityType: 'order',
      entityId: order.orderNumber,
      summary: `Order ${order.orderNumber} placed (₦${order.total.toLocaleString('en-NG')}, ${order.paymentStatus} via ${order.paymentVerificationSource}).`,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerOrders(uid: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'orders'), where('customerUid', '==', uid), limit(100)),
    );
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchVendorOrders(vendorOwnerUid: string): Promise<Order[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'orders'),
        where('vendorOwnerUids', 'array-contains', vendorOwnerUid),
        limit(100),
      ),
    );
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchAllOrders(): Promise<Order[]> {
  try {
    const snap = await getDocs(query(collection(db, 'orders'), limit(200)));
    return snap.docs
      .map((d) => d.data() as Order)
      .sort((a, b) => timestampMs(b.createdAt) - timestampMs(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function lookupOrderTracking(orderNumber: string): Promise<OrderTracking | null> {
  const clean = orderNumber.trim().toUpperCase();
  if (!VALIDATION.ORDER_NUMBER_REGEX.test(clean)) return null;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', clean));
    return snap.exists() ? (snap.data() as OrderTracking) : null;
  } catch {
    return null;
  }
}

export async function updateOrderFulfilment(params: {
  order: Order;
  nextStatus: OrderStatus;
  nextPaymentStatus: PaymentStatus;
  actorName: string;
  note?: string;
  refundNote?: string;
  refundApprovedBy?: string;
  isAdminRefund?: boolean;
}): Promise<void> {
  const { order, nextStatus, nextPaymentStatus, actorName, note, refundNote, refundApprovedBy, isAdminRefund } = params;
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', order.id);
    const trackingRef = doc(db, 'orderTracking', order.orderNumber);

    const newEntry: OrderTimelineEntry = {
      status: nextStatus,
      note: note || `Order status updated to ${nextStatus}`,
      timestamp: new Date().toISOString(),
      actor: actorName,
    };
    const nextTimeline = [...(order.timeline || []), newEntry].slice(-25);

    const orderUpdates: Record<string, unknown> = {
      status: nextStatus,
      paymentStatus: nextPaymentStatus,
      timeline: nextTimeline,
      updatedAt: serverTimestamp(),
    };
    if (isAdminRefund && refundNote !== undefined) {
      orderUpdates.refundNote = refundNote.trim().slice(0, 300);
      orderUpdates.refundApprovedBy = (refundApprovedBy || actorName).trim().slice(0, 120);
    }

    batch.update(orderRef, orderUpdates);
    batch.update(trackingRef, {
      status: nextStatus,
      paymentStatus: nextPaymentStatus,
      updatedAt: serverTimestamp(),
    });

    // Notify customer of status update
    if (order.customerUid && order.customerUid !== 'guest') {
      const notifId = `notif_${order.id}_${Date.now()}`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        recipientUid: order.customerUid,
        title: `Order ${order.orderNumber}: ${nextStatus}`,
        body: newEntry.note,
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function customerOrderAction(
  order: Order,
  nextStatus: 'Cancelled' | 'Refund Requested',
  actorName: string,
  reason: string,
): Promise<void> {
  const path = `orders/${order.id}`;
  try {
    const batch = writeBatch(db);
    const newEntry: OrderTimelineEntry = {
      status: nextStatus,
      note: reason || `Customer marked order as ${nextStatus}`,
      timestamp: new Date().toISOString(),
      actor: actorName,
    };
    const nextTimeline = [...(order.timeline || []), newEntry].slice(-25);

    batch.update(doc(db, 'orders', order.id), {
      status: nextStatus,
      timeline: nextTimeline,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'orderTracking', order.orderNumber), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function timestampMs(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}
