import { User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NIGERIAN_STATES } from '../data/launchCatalog';
import {
  calculateCheckoutServerSide,
  createCloudOrder,
  deductProductStockTransaction,
  fetchGatewayHealth,
  GatewayHealth,
  initializePaystackServerSide,
  lookupResellerCode,
  ServerCheckoutCalculation,
  verifyPaystackServerSide,
} from '../services/marketplaceService';
import {
  CartItem,
  DeliveryZone,
  formatNaira,
  generateOrderNumber,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  MarketplaceSettings,
  Order,
  OrderItemSnapshot,
  PaymentMethod,
  Product,
  ProductVariant,
  Promotion,
  ResellerCode,
  SavedAddress,
  UserProfile,
  VALIDATION,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  promotions: Promotion[];
  settings: MarketplaceSettings;
  activeReferralCode: string;
  user: User | null;
  profile: UserProfile | null;
  savedAddresses: SavedAddress[];
  onClose: () => void;
  onUpdateQty: (key: string, nextQty: number) => void;
  onChangeItemVariant: (key: string, product: Product, variant: ProductVariant) => void;
  onRemoveItem: (key: string) => void;
  onClearCart: () => void;
  onOrderCompleted: (order: Order) => void;
  onSignIn: () => void;
}

type DrawerStep = 'cart' | 'checkout' | 'confirm';

export function CartCheckoutDrawer({
  open,
  items,
  products,
  deliveryZones,
  promotions,
  settings,
  activeReferralCode,
  user,
  profile,
  savedAddresses,
  onClose,
  onUpdateQty,
  onChangeItemVariant,
  onRemoveItem,
  onClearCart,
  onOrderCompleted,
  onSignIn,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('cart');
  const [gatewayHealth, setGatewayHealth] = useState<GatewayHealth>({
    status: 'ok',
    paystackLiveConfigured: false,
    paystackMode: 'sandbox',
  });

  // Checkout fields
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryState, setDeliveryState] = useState('Lagos');
  const [deliveryCity, setDeliveryCity] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryLandmark, setDeliveryLandmark] = useState('');
  const [deliveryZoneId, setDeliveryZoneId] = useState(deliveryZones[0]?.id || '');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoFeedback, setPromoFeedback] = useState('');
  const [referralInput, setReferralInput] = useState(activeReferralCode);
  const [verifiedReseller, setVerifiedReseller] = useState<ResellerCode | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');

  const [serverCalc, setServerCalc] = useState<ServerCheckoutCalculation | null>(null);
  const [processing, setProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (!open) return;
    fetchGatewayHealth().then(setGatewayHealth);
  }, [open]);

  useEffect(() => {
    if (!deliveryZoneId && deliveryZones[0]) {
      setDeliveryZoneId(deliveryZones[0].id);
    }
  }, [deliveryZones, deliveryZoneId]);

  useEffect(() => {
    if (activeReferralCode) {
      setReferralInput(activeReferralCode);
    }
  }, [activeReferralCode]);

  useEffect(() => {
    if (profile || user) {
      setCustomerName((prev) => prev || profile?.displayName || user?.displayName || '');
      setCustomerEmail((prev) => prev || profile?.email || user?.email || '');
      setCustomerPhone((prev) => prev || profile?.phone || '');
    }
  }, [profile, user]);

  useEffect(() => {
    const defAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
    if (defAddr && !deliveryAddress) {
      setDeliveryAddress(defAddr.street);
      setDeliveryCity(defAddr.city);
      setDeliveryLandmark(defAddr.landmark);
      setDeliveryZoneId(defAddr.zoneId || deliveryZones[0]?.id || '');
      setCustomerName((prev) => prev || defAddr.recipientName);
      setCustomerPhone((prev) => prev || defAddr.phone);
    }
  }, [savedAddresses, deliveryAddress, deliveryZones]);

  useEffect(() => {
    const code = referralInput.trim().toUpperCase();
    if (!code) {
      setVerifiedReseller(null);
      return;
    }
    let active = true;
    lookupResellerCode(code).then((res) => {
      if (active) setVerifiedReseller(res);
    });
    return () => {
      active = false;
    };
  }, [referralInput]);

  const activeZone = useMemo(
    () => deliveryZones.find((z) => z.id === deliveryZoneId) || deliveryZones[0],
    [deliveryZones, deliveryZoneId],
  );

  const localSubtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [items],
  );

  const localDeliveryFee = activeZone ? activeZone.fee : 0;

  const localDiscount = useMemo(() => {
    if (!appliedPromo || !appliedPromo.active) return 0;
    if (localSubtotal < appliedPromo.minOrderAmount) return 0;
    return appliedPromo.discountType === 'percent'
      ? Math.round((localSubtotal * Math.min(100, appliedPromo.discountValue)) / 100)
      : Math.min(localSubtotal, appliedPromo.discountValue);
  }, [appliedPromo, localSubtotal]);

  const displayedSubtotal = serverCalc ? serverCalc.subtotal : localSubtotal;
  const displayedDeliveryFee = serverCalc ? serverCalc.deliveryFee : localDeliveryFee;
  const displayedDiscount = serverCalc ? serverCalc.discountAmount : localDiscount;
  const displayedTotal = serverCalc
    ? serverCalc.total
    : Math.max(0, localSubtotal + localDeliveryFee - localDiscount);

  const isSelfReferral = Boolean(
    verifiedReseller && user && verifiedReseller.ownerUid === user.uid,
  );

  const handleApplyPromo = () => {
    const code = promoInput.trim().toUpperCase();
    setPromoFeedback('');
    if (!code) {
      setAppliedPromo(null);
      return;
    }
    const found = promotions.find((p) => p.active && p.code.toUpperCase() === code);
    if (!found) {
      setAppliedPromo(null);
      setPromoFeedback('Discount code not found or inactive.');
      return;
    }
    if (localSubtotal < found.minOrderAmount) {
      setAppliedPromo(null);
      setPromoFeedback(`Minimum order of ${formatNaira(found.minOrderAmount)} required for ${found.code}.`);
      return;
    }
    setAppliedPromo(found);
    setServerCalc(null);
    setPromoFeedback(`Applied ${found.code} (${found.title}).`);
  };

  const proceedToCheckout = async () => {
    setErrorMsg('');
    // Validate live stock on every item before entering checkout
    for (const item of items) {
      const liveProd = products.find((p) => p.id === item.productId);
      if (!liveProd || liveProd.status !== 'Approved') {
        setErrorMsg(`"${item.name}" is no longer available in the approved catalogue.`);
        return;
      }
      const liveStock = getEffectiveProductStock(liveProd, item.variantId);
      if (liveStock < item.quantity) {
        setErrorMsg(
          `Insufficient stock for "${item.name}". Available: ${liveStock}, requested: ${item.quantity}.`,
        );
        return;
      }
    }

    setStep('checkout');

    // Run authoritative server-side checkout recalculation immediately
    try {
      const calc = await calculateCheckoutServerSide({
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId || undefined,
          quantity: i.quantity,
        })),
        deliveryZoneId: activeZone?.id || '',
        promoCode: appliedPromo?.code || '',
        resellerCode: verifiedReseller?.code || '',
      });
      setServerCalc(calc);
    } catch (err) {
      // Allow checkout to continue with clear feedback if product isn't synced yet
      console.warn('Server calculation notice:', err);
    }
  };

  const handlePlaceOrder = async (simulateOutcome: 'success' | 'failed') => {
    setErrorMsg('');

    if (!settings.allowGuestCheckout && !user) {
      setErrorMsg('Guest checkout is disabled by marketplace settings. Please sign in first.');
      return;
    }
    if (customerName.trim().length < 2) {
      setErrorMsg('Please enter the recipient’s full name.');
      return;
    }
    if (!VALIDATION.EMAIL_REGEX.test(customerEmail.trim())) {
      setErrorMsg('Please enter a valid email address for your order receipt.');
      return;
    }
    if (!VALIDATION.PHONE_REGEX.test(customerPhone.trim())) {
      setErrorMsg('Please enter a valid Nigerian phone number.');
      return;
    }
    if (deliveryAddress.trim().length < 4 || deliveryCity.trim().length < 2) {
      setErrorMsg('Please provide your delivery city and full street address.');
      return;
    }
    if (!activeZone) {
      setErrorMsg('Please select a valid delivery zone.');
      return;
    }

    setProcessing(true);
    try {
      // Step 1: Authoritative server-side price & stock calculation
      const authoritative = await calculateCheckoutServerSide({
        items: items.map((i) => ({
          productId: i.productId,
          variantId: i.variantId || undefined,
          quantity: i.quantity,
        })),
        deliveryZoneId: activeZone.id,
        promoCode: appliedPromo?.code || promoInput.trim().toUpperCase(),
        resellerCode: verifiedReseller?.code || '',
      });
      setServerCalc(authoritative);

      const orderNumber = generateOrderNumber();
      const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const paymentReference = `PSK_${Date.now()}_${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

      // Step 2: Initialize Paystack transaction on Express server
      const initResult = await initializePaystackServerSide({
        email: customerEmail.trim(),
        amountNgn: authoritative.total,
        reference: paymentReference,
        orderNumber,
        channels:
          paymentMethod === 'Card'
            ? ['card']
            : paymentMethod === 'Bank Transfer'
            ? ['bank_transfer', 'bank']
            : ['ussd'],
      });

      // Step 3: Verify payment status server-side (never trusting client claim)
      const verifyResult = await verifyPaystackServerSide({
        reference: initResult.reference,
        expectedAmountNgn: authoritative.total,
        simulateOutcome,
        channel: paymentMethod,
      });

      const isPaid = verifyResult.verified && verifyResult.status === 'Paid';

      // Build authoritative order snapshots with vendor attribution
      const snapshotItems: OrderItemSnapshot[] = authoritative.items.map((vi) => {
        const localItem = items.find(
          (ci) => ci.productId === vi.productId && (ci.variantId || '') === (vi.variantId || ''),
        );
        const prod = products.find((p) => p.id === vi.productId);
        return {
          productId: vi.productId,
          variantId: vi.variantId,
          sku: vi.sku,
          name: vi.name,
          vendorId: vi.vendorId,
          vendorName: vi.vendorName,
          vendorOwnerUid: prod?.vendorOwnerUid || localItem?.vendorOwnerUid || 'glittarz-system',
          categoryId: vi.categoryId,
          unitPrice: vi.unitPrice,
          vendorBasePrice: vi.vendorBasePrice,
          quantity: vi.quantity,
          variantSummary: vi.variantSummary,
          image: localItem?.image || prod?.images[0] || '',
        };
      });

      const vendorIds = Array.from(new Set(snapshotItems.map((i) => i.vendorId))).slice(0, 20);
      const vendorOwnerUids = Array.from(
        new Set(snapshotItems.map((i) => i.vendorOwnerUid).filter(Boolean)),
      ).slice(0, 20);

      // Calculate reseller commission (Model A percentage or Model B approved price margin)
      let resellerCommissionAmount = 0;
      const validReseller =
        verifiedReseller && !isSelfReferral && isPaid ? verifiedReseller : null;

      if (validReseller) {
        for (const vi of authoritative.items) {
          if (validReseller.model === 'margin' && vi.resellerApprovedPrice > 0 && vi.unitPrice > vi.resellerApprovedPrice) {
            resellerCommissionAmount += (vi.unitPrice - vi.resellerApprovedPrice) * vi.quantity;
          } else {
            const pct = vi.resellerCommissionPercent || settings.defaultResellerCommissionPercent || 0;
            resellerCommissionAmount += Math.round((vi.unitPrice * vi.quantity * pct) / 100);
          }
        }
      }

      // Step 4: Atomic transactional stock deduction when payment is verified & user signed in
      if (isPaid && user) {
        await deductProductStockTransaction(
          authoritative.items.map((i) => ({
            productId: i.productId,
            variantId: i.variantId,
            quantity: i.quantity,
          })),
        );
      }

      const nowIso = new Date().toISOString();
      const orderPayload: Omit<Order, 'createdAt' | 'updatedAt'> = {
        id: orderId,
        orderNumber,
        customerUid: user?.uid || 'guest',
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        deliveryZoneId: activeZone.id,
        deliveryZoneName: authoritative.deliveryZoneName,
        deliveryState,
        deliveryCity: deliveryCity.trim(),
        deliveryAddress: deliveryAddress.trim(),
        deliveryLandmark: deliveryLandmark.trim(),
        items: snapshotItems,
        vendorIds,
        vendorOwnerUids,
        subtotal: authoritative.subtotal,
        deliveryFee: authoritative.deliveryFee,
        discountAmount: authoritative.discountAmount,
        promoCode: authoritative.promoCode,
        total: authoritative.total,
        resellerCode: validReseller?.code || '',
        resellerId: validReseller?.resellerId || '',
        resellerCommissionAmount: Math.round(resellerCommissionAmount),
        paymentGateway: 'Paystack',
        paymentMethod,
        paymentReference: verifyResult.reference,
        paymentVerificationSource: verifyResult.source,
        paymentStatus: isPaid ? 'Paid' : 'Failed',
        status: isPaid ? 'Paid' : 'Pending Payment',
        timeline: [
          {
            status: 'Pending Payment',
            note: `Order created (${snapshotItems.reduce((s, i) => s + i.quantity, 0)} items).`,
            timestamp: nowIso,
            actor: customerName.trim(),
          },
          {
            status: isPaid ? 'Paid' : 'Pending Payment',
            note: isPaid
              ? `Paystack payment verified via ${verifyResult.source} (Ref: ${verifyResult.reference}).`
              : `Paystack payment failed or not confirmed (Ref: ${verifyResult.reference}).`,
            timestamp: nowIso,
            actor: 'Paystack Server Verifier',
          },
        ],
        refundNote: '',
        refundApprovedBy: '',
      };

      // Persist to Firestore if authenticated; save guest receipt locally otherwise
      if (user) {
        await createCloudOrder(
          orderPayload,
          authoritative.deliveryEta,
          validReseller && resellerCommissionAmount > 0
            ? {
                resellerId: validReseller.resellerId,
                resellerOwnerUid: validReseller.ownerUid,
                referralCode: validReseller.code,
                model: validReseller.model,
                commissionAmount: resellerCommissionAmount,
              }
            : null,
        );
      }

      const finalOrder: Order = { ...orderPayload, createdAt: nowIso, updatedAt: nowIso };
      setCompletedOrder(finalOrder);
      onOrderCompleted(finalOrder);
      if (isPaid) {
        onClearCart();
      }
      setStep('confirm');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setProcessing(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/60">
      <div className="w-full max-w-xl bg-[#FAF9F6] h-full flex flex-col shadow-2xl border-l border-[#E5E3DD]">
        {/* Drawer Header */}
        <div className="bg-[#000000] text-white px-5 py-4 flex items-center justify-between border-b border-white/10">
          <div className="flex items-center gap-3">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setErrorMsg('');
                }}
                aria-label="Back to cart"
                className="text-white/80 hover:text-[#F2B529] cursor-pointer"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
            )}
            <h2 className="font-display text-2xl font-bold uppercase tracking-wide">
              {step === 'cart'
                ? `Shopping Bag (${items.reduce((s, i) => s + i.quantity, 0)})`
                : step === 'checkout'
                ? 'Secure Paystack Checkout'
                : 'Order Confirmation'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              if (step === 'confirm') {
                setStep('cart');
                setCompletedOrder(null);
              }
              onClose();
            }}
            aria-label="Close drawer"
            className="p-2 text-white/80 hover:text-[#F2B529] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-3.5 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* STEP 1: CART */}
          {step === 'cart' && (
            <>
              {items.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <ShoppingBag className="w-10 h-10 text-[#A1A1AA] mx-auto" />
                  <h3 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                    Your Bag Is Empty
                  </h3>
                  <p className="text-sm text-[#52525B] max-w-xs mx-auto">
                    Browse approved marketplace products and add items to calculate delivery and checkout.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-6 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#52525B]">Stock validated against live inventory</span>
                    <button
                      type="button"
                      onClick={onClearCart}
                      className="text-[#B91C1C] font-medium hover:underline cursor-pointer"
                    >
                      Clear Cart
                    </button>
                  </div>

                  {items.map((item) => {
                    const liveProd = products.find((p) => p.id === item.productId);
                    const liveStock = liveProd
                      ? getEffectiveProductStock(liveProd, item.variantId)
                      : item.stock;
                    const availableVariants =
                      liveProd?.variants.filter((v) => v.available && v.stock > 0) || [];

                    return (
                      <div
                        key={item.key}
                        className="bg-white border border-[#E5E3DD] p-3.5 flex gap-3.5"
                      >
                        <div className="w-20 h-20 bg-[#F2F0EB] shrink-0 overflow-hidden">
                          <ProductVisual
                            src={item.image}
                            alt={item.name}
                            categoryId={item.categoryId}
                            title={item.name}
                            className="w-full h-full"
                          />
                        </div>

                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#111113] truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-[#71717A]">
                                {item.vendorName} &middot; {liveStock} available
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(item.key)}
                              aria-label="Remove item"
                              className="text-[#71717A] hover:text-[#B91C1C] cursor-pointer p-1"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          {/* Variation switcher directly in cart */}
                          {liveProd && availableVariants.length > 1 && (
                            <select
                              value={item.variantId}
                              onChange={(e) => {
                                const nextV = availableVariants.find((v) => v.id === e.target.value);
                                if (nextV) onChangeItemVariant(item.key, liveProd, nextV);
                              }}
                              aria-label={`Change variation for ${item.name}`}
                              className="w-full border border-[#D4D2CC] px-2 py-1 text-xs bg-[#FAF9F6]"
                            >
                              {availableVariants.map((v) => (
                                <option key={v.id} value={v.id}>
                                  {v.label} — {formatNaira(getEffectiveProductPrice(liveProd, v.id))} ({v.stock} left)
                                </option>
                              ))}
                            </select>
                          )}
                          {item.variantLabel && availableVariants.length <= 1 && (
                            <p className="text-xs text-[#52525B]">Variation: {item.variantLabel}</p>
                          )}

                          <div className="flex items-center justify-between pt-1">
                            <div className="inline-flex items-center border border-[#D4D2CC]">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(item.key, item.quantity - 1)}
                                className="px-2.5 py-1 hover:bg-[#F2F0EB] cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="px-3 font-mono text-xs font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                disabled={item.quantity >= liveStock}
                                onClick={() => onUpdateQty(item.key, item.quantity + 1)}
                                className="px-2.5 py-1 hover:bg-[#F2F0EB] disabled:opacity-35 cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                            <span className="font-mono text-sm font-bold text-[#111113] tabular-nums">
                              {formatNaira(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {/* STEP 2: CHECKOUT */}
          {step === 'checkout' && (
            <div className="space-y-5">
              {/* Guest vs Account Banner */}
              {!user && (
                <div className="bg-white border border-[#E5E3DD] p-3.5 flex items-center justify-between gap-3">
                  <div className="text-xs text-[#52525B]">
                    <strong className="text-[#111113]">Checking out as Guest.</strong> Sign in to
                    sync orders, saved addresses &amp; cloud stock confirmation.
                  </div>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-3 py-1.5 bg-[#111113] text-white text-[11px] font-semibold uppercase shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {/* Saved Address Picker */}
              {savedAddresses.length > 0 && (
                <div className="bg-white border border-[#E5E3DD] p-4 space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A] block">
                    Quick Fill Saved Address
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(addr.recipientName);
                          setCustomerPhone(addr.phone);
                          setDeliveryZoneId(addr.zoneId);
                          setDeliveryAddress(addr.street);
                          setDeliveryCity(addr.city);
                          setDeliveryLandmark(addr.landmark);
                        }}
                        className="px-3 py-1.5 border border-[#D4D2CC] hover:border-[#111113] text-xs font-medium bg-[#FAF9F6] cursor-pointer"
                      >
                        {addr.label}: {addr.city}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Customer Details */}
              <div className="bg-white border border-[#E5E3DD] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113]">
                  1. Customer &amp; Delivery Details
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Full Name *"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="Email Address *"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                  <input
                    type="tel"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="Phone Number (e.g. 08012345678) *"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                  <select
                    value={deliveryState}
                    onChange={(e) => setDeliveryState(e.target.value)}
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm bg-white"
                  >
                    {NIGERIAN_STATES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={deliveryCity}
                    onChange={(e) => setDeliveryCity(e.target.value)}
                    placeholder="City / Area *"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                  <select
                    value={deliveryZoneId}
                    onChange={(e) => {
                      setDeliveryZoneId(e.target.value);
                      setServerCalc(null);
                    }}
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm bg-white"
                  >
                    {deliveryZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} — {formatNaira(zone.fee)} ({zone.eta})
                      </option>
                    ))}
                  </select>
                </div>
                <input
                  type="text"
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="House Number & Street Address *"
                  className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  value={deliveryLandmark}
                  onChange={(e) => setDeliveryLandmark(e.target.value)}
                  placeholder="Nearest Landmark / Delivery Instructions (Optional)"
                  className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                />
              </div>

              {/* Promo Code & Reseller Attribution */}
              <div className="bg-white border border-[#E5E3DD] p-4 space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-[#8A5B06]" /> 2. Discount &amp; Reseller Code
                </h3>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Promo code (e.g. GLITTARZ10)"
                    className="flex-1 border border-[#D4D2CC] px-3 py-2 text-xs font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="px-4 py-2 bg-[#111113] text-white text-xs font-semibold uppercase cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback && (
                  <p className="text-xs font-medium text-[#8A5B06]">{promoFeedback}</p>
                )}

                <div className="pt-2 border-t border-[#F0EFEA] space-y-1.5">
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#71717A] block">
                    Reseller Referral Code (Optional)
                  </label>
                  <input
                    type="text"
                    value={referralInput}
                    onChange={(e) => setReferralInput(e.target.value.toUpperCase())}
                    placeholder="Auto-filled from reseller link"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-xs font-mono uppercase"
                  />
                  {verifiedReseller && !isSelfReferral && (
                    <p className="text-xs text-[#15803D]">
                      Verified reseller attribution: <strong>{verifiedReseller.code}</strong>
                    </p>
                  )}
                  {isSelfReferral && (
                    <p className="text-xs text-[#B91C1C]">
                      Self-referrals are not eligible for reseller commissions.
                    </p>
                  )}
                </div>
              </div>

              {/* Paystack Payment Channel */}
              <div className="bg-white border border-[#E5E3DD] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113] flex items-center gap-1.5">
                    <CreditCard className="w-3.5 h-3.5 text-[#8A5B06]" /> 3. Paystack Naira Payment
                  </h3>
                  <span className="font-mono text-[11px] text-[#71717A]">
                    {gatewayHealth.paystackLiveConfigured
                      ? `Paystack ${gatewayHealth.paystackMode.toUpperCase()}`
                      : 'Server QA Verification'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['Card', 'Bank Transfer', 'USSD'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`py-2.5 px-2 text-xs font-semibold border transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'bg-[#111113] text-[#F2B529] border-[#111113]'
                          : 'bg-white text-[#111113] border-[#D4D2CC] hover:border-[#111113]'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>

                <p className="text-[11px] text-[#52525B] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#15803D] shrink-0" />
                  Totals are recalculated on the server and payment status is verified server-side.
                </p>
              </div>
            </div>
          )}

          {/* STEP 3: ORDER CONFIRMATION */}
          {step === 'confirm' && completedOrder && (
            <div className="bg-white border border-[#E5E3DD] p-6 space-y-5">
              <div className="flex items-start gap-3">
                {completedOrder.paymentStatus === 'Paid' ? (
                  <CheckCircle2 className="w-7 h-7 text-[#15803D] shrink-0" />
                ) : (
                  <AlertCircle className="w-7 h-7 text-[#B91C1C] shrink-0" />
                )}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A5B06]">
                    {completedOrder.paymentStatus === 'Paid'
                      ? 'Payment Verified & Order Confirmed'
                      : 'Payment Failed — Order Saved as Pending'}
                  </p>
                  <h3 className="font-display text-3xl font-bold text-[#111113] mt-1">
                    {completedOrder.orderNumber}
                  </h3>
                  <p className="text-xs text-[#52525B] mt-1">
                    Paystack Ref: <span className="font-mono">{completedOrder.paymentReference}</span>
                  </p>
                </div>
              </div>

              <div className="border-t border-b border-[#E5E3DD] py-4 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Status</span>
                  <span className="font-semibold text-[#111113]">{completedOrder.status}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Payment Verification</span>
                  <span className="font-mono text-[#111113]">
                    {completedOrder.paymentStatus} ({completedOrder.paymentMethod})
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Delivery Zone</span>
                  <span className="text-[#111113]">{completedOrder.deliveryZoneName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#71717A]">Total Charged</span>
                  <span className="font-mono font-bold text-[#111113]">
                    {formatNaira(completedOrder.total)}
                  </span>
                </div>
              </div>

              <p className="text-xs text-[#52525B] leading-relaxed">
                Keep your order number <strong className="font-mono text-[#111113]">{completedOrder.orderNumber}</strong>{' '}
                to track dispatch progress in the Orders section anytime.
              </p>

              <button
                type="button"
                onClick={() => {
                  setStep('cart');
                  setCompletedOrder(null);
                  onClose();
                }}
                className="w-full py-3 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>

        {/* Sticky Footer Summary */}
        {step !== 'confirm' && items.length > 0 && (
          <div className="bg-white border-t border-[#E5E3DD] p-5 space-y-3">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#52525B]">
                <span>Subtotal</span>
                <span className="font-mono font-medium text-[#111113] tabular-nums">
                  {formatNaira(displayedSubtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#52525B]">
                <span>Delivery ({activeZone?.name || 'Zone'})</span>
                <span className="font-mono font-medium text-[#111113] tabular-nums">
                  {formatNaira(displayedDeliveryFee)}
                </span>
              </div>
              {displayedDiscount > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount ({appliedPromo?.code || serverCalc?.promoCode})</span>
                  <span className="font-mono font-semibold tabular-nums">
                    -{formatNaira(displayedDiscount)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-sm font-bold text-[#111113] pt-2 border-t border-[#E5E3DD]">
                <span>Total (NGN)</span>
                <span className="font-mono text-base tabular-nums">{formatNaira(displayedTotal)}</span>
              </div>
            </div>

            {step === 'cart' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onClose}
                  className="py-3 border border-[#111113] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F2F0EB] cursor-pointer"
                >
                  Continue Shopping
                </button>
                <button
                  type="button"
                  onClick={proceedToCheckout}
                  className="py-3 bg-[#F2B529] text-[#000000] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#DFBA6B] cursor-pointer"
                >
                  Proceed to Checkout
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  disabled={processing}
                  onClick={() => handlePlaceOrder('success')}
                  className="w-full py-3 bg-[#F2B529] text-[#000000] text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#DFBA6B] disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {processing
                    ? 'Verifying & Confirming...'
                    : `Pay ${formatNaira(displayedTotal)} with Paystack`}
                </button>
                {!gatewayHealth.paystackLiveConfigured && (
                  <button
                    type="button"
                    disabled={processing}
                    onClick={() => handlePlaceOrder('failed')}
                    className="w-full py-2 border border-[#D4D2CC] text-[11px] font-medium text-[#52525B] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    QA Test: Simulate Failed Paystack Payment
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
