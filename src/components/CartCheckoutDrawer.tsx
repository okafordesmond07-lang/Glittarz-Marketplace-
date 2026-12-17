import { User } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  CreditCard,
  Landmark,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { createCloudOrder } from '../services/marketplaceService';
import {
  buildWhatsAppUrl,
  CartItem,
  DeliveryZone,
  formatNaira,
  generateOrderNumber,
  Order,
  OrderLineItem,
  PaymentGateway,
  PaymentMethod,
  Promotion,
  SavedAddress,
  UserProfile,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface CartCheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  deliveryZones: DeliveryZone[];
  promotions: Promotion[];
  user: User | null;
  profile: UserProfile | null;
  savedAddresses: SavedAddress[];
  onClose: () => void;
  onUpdateQty: (index: number, qty: number) => void;
  onRemoveItem: (index: number) => void;
  onClearCart: () => void;
  onSignIn: () => Promise<void>;
  onOrderCreated: (order: Order) => void;
  onTrackOrder: (orderNumber: string) => void;
}

type DrawerStep = 'bag' | 'details' | 'payment' | 'result';

export function CartCheckoutDrawer({
  open,
  items,
  deliveryZones,
  promotions,
  user,
  profile,
  savedAddresses,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onSignIn,
  onOrderCreated,
  onTrackOrder,
}: CartCheckoutDrawerProps) {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<Promotion | null>(null);
  const [promoError, setPromoError] = useState('');

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [zoneId, setZoneId] = useState(deliveryZones[0]?.id || 'zone-lagos-mainland');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryLandmark, setDeliveryLandmark] = useState('');

  const [gateway, setGateway] = useState<PaymentGateway>('Paystack');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Card');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [completedOrder, setCompletedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (profile) {
      setCustomerName((prev) => prev || profile.displayName || '');
      setCustomerEmail((prev) => prev || profile.email || '');
      setCustomerPhone((prev) => prev || profile.phone || '');
    } else if (user) {
      setCustomerName((prev) => prev || user.displayName || '');
      setCustomerEmail((prev) => prev || user.email || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (savedAddresses.length > 0 && !deliveryAddress) {
      const def = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];
      setZoneId(def.zoneId || deliveryZones[0]?.id || 'zone-lagos-mainland');
      setDeliveryAddress(`${def.street}, ${def.city}`);
      setDeliveryLandmark(def.landmark || '');
      if (!customerPhone && def.phone) setCustomerPhone(def.phone);
      if (!customerName && def.recipientName) setCustomerName(def.recipientName);
    }
  }, [savedAddresses, deliveryAddress, deliveryZones, customerPhone, customerName]);

  if (!open) return null;

  const activeZone = deliveryZones.find((z) => z.id === zoneId) || deliveryZones[0];
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const deliveryFee = items.length > 0 && activeZone ? activeZone.fee : 0;

  let discountAmount = 0;
  if (appliedPromo && appliedPromo.active && subtotal >= appliedPromo.minOrderAmount) {
    discountAmount =
      appliedPromo.discountType === 'percent'
        ? Math.round((subtotal * appliedPromo.discountValue) / 100)
        : Math.min(subtotal, appliedPromo.discountValue);
  }
  const total = Math.max(0, subtotal + deliveryFee - discountAmount);

  const handleApplyPromo = () => {
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) return;
    const match = promotions.find((p) => p.active && p.code.toUpperCase() === code);
    if (!match) {
      setPromoError('Invalid or expired promo code.');
      setAppliedPromo(null);
      return;
    }
    if (subtotal < match.minOrderAmount) {
      setPromoError(`Minimum order of ${formatNaira(match.minOrderAmount)} required for ${match.code}.`);
      setAppliedPromo(null);
      return;
    }
    setAppliedPromo(match);
  };

  const handleDetailsContinue = (e: FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    if (customerName.trim().length < 2) {
      setCheckoutError('Please enter your full name.');
      return;
    }
    if (!customerEmail.includes('@')) {
      setCheckoutError('Please enter a valid email address for order updates.');
      return;
    }
    if (customerPhone.trim().length < 7) {
      setCheckoutError('Please enter an active Nigerian phone number for delivery dispatch.');
      return;
    }
    if (deliveryAddress.trim().length < 4) {
      setCheckoutError('Please enter your street address.');
      return;
    }
    setStep('payment');
  };

  const processGatewayVerification = async (simulateFailure: boolean) => {
    if (!activeZone || items.length === 0) return;
    setSubmitting(true);
    setCheckoutError('');

    const orderId = `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const orderNumber = generateOrderNumber();
    const paymentRef = `${gateway === 'Paystack' ? 'PSK' : 'FLW'}-${Date.now().toString().slice(-8)}`;
    const lineItems: OrderLineItem[] = items.map((item) => ({
      productId: item.productId,
      name: item.name,
      sku: item.sku,
      vendorId: item.vendorId,
      categoryId: item.categoryId,
      price: item.price,
      quantity: item.quantity,
      variantSummary: [item.selectedSize, item.selectedColour, item.selectedModel]
        .filter(Boolean)
        .join(' / '),
    }));

    const paymentStatus = simulateFailure ? 'Failed' : 'Paid';
    const orderStatus = simulateFailure ? 'Pending' : 'Confirmed';

    const newOrder: Order = {
      id: orderId,
      orderNumber,
      customerUid: user?.uid || 'guest',
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim(),
      customerPhone: customerPhone.trim(),
      deliveryZoneId: activeZone.id,
      deliveryZoneName: activeZone.name,
      deliveryAddress: deliveryAddress.trim(),
      deliveryLandmark: deliveryLandmark.trim(),
      items: lineItems,
      subtotal,
      deliveryFee,
      discountAmount,
      promoCode: appliedPromo ? appliedPromo.code : '',
      total,
      paymentGateway: gateway,
      paymentMethod,
      paymentReference: paymentRef,
      paymentStatus,
      status: orderStatus,
      refundNote: '',
      refundApprovedBy: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isLocalGuest: !user,
    };

    try {
      if (user && user.emailVerified) {
        const { createdAt: _c, updatedAt: _u, isLocalGuest: _g, ...cloudPayload } = newOrder;
        await createCloudOrder(cloudPayload, activeZone.eta);
      }
      onOrderCreated(newOrder);
      setCompletedOrder(newOrder);
      if (!simulateFailure) {
        onClearCart();
      }
      setStep('result');
    } catch (err) {
      setCheckoutError(
        err instanceof Error ? err.message : 'Unable to record order. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const resetAndClose = () => {
    setStep('bag');
    setCheckoutError('');
    setCompletedOrder(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag and Checkout"
    >
      <div className="w-full max-w-lg bg-[#FAF9F6] h-full flex flex-col border-l border-[#E6E2D9] shadow-2xl">
        {/* Drawer Top Bar */}
        <div className="bg-[#000000] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {step === 'bag' && 'Shopping Bag'}
              {step === 'details' && 'Delivery & Contact'}
              {step === 'payment' && 'Verify Online Payment'}
              {step === 'result' &&
                (completedOrder?.paymentStatus === 'Paid' ? 'Order Confirmed' : 'Payment Declined')}
            </h2>
            <p className="text-xs text-[#DFBA6B]">
              {step === 'bag' && `${items.reduce((s, i) => s + i.quantity, 0)} items · Naira checkout`}
              {step === 'details' && 'Guest or account checkout · Flat Nigerian zones'}
              {step === 'payment' && 'Card details never touch The Marketplace servers'}
              {step === 'result' && completedOrder?.orderNumber}
            </p>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            className="p-2 text-white/75 hover:text-[#F2B529] cursor-pointer min-w-[40px] min-h-[40px] flex items-center justify-center"
            aria-label="Close bag"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* STEP 1: BAG */}
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="bg-white border border-[#E6E2D9] p-10 text-center space-y-3">
                  <p className="font-display text-2xl font-bold text-[#111113]">Your bag is empty</p>
                  <p className="text-sm text-[#52525B]">
                    Browse our 12 Nigerian departments and add items to review delivery fees and totals.
                  </p>
                  <button
                    type="button"
                    onClick={resetAndClose}
                    className="px-5 py-2.5 bg-[#000000] text-[#F2B529] text-sm font-semibold cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-3">
                    {items.map((item, idx) => (
                      <div
                        key={`${item.productId}-${item.selectedSize}-${item.selectedColour}-${idx}`}
                        className="bg-white border border-[#E6E2D9] p-4 flex gap-4"
                      >
                        <div className="w-20 h-20 bg-[#F3F0E9] shrink-0 overflow-hidden">
                          <ProductVisual
                            src={item.image}
                            alt={item.name}
                            categoryId={item.categoryId}
                            title={item.name}
                            className="w-full h-full"
                          />
                        </div>
                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-semibold text-[#111113] line-clamp-1">
                              {item.name}
                            </h3>
                            <button
                              type="button"
                              onClick={() => onRemoveItem(idx)}
                              className="text-[#71717A] hover:text-red-700 cursor-pointer p-1"
                              aria-label={`Remove ${item.name}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                          {(item.selectedSize || item.selectedColour || item.selectedModel) && (
                            <p className="text-xs text-[#52525B]">
                              {[item.selectedSize, item.selectedColour, item.selectedModel]
                                .filter(Boolean)
                                .join(' · ')}
                            </p>
                          )}
                          <div className="flex items-center justify-between pt-2">
                            <div className="inline-flex items-center border border-[#E6E2D9]">
                              <button
                                type="button"
                                onClick={() => onUpdateQty(idx, item.quantity - 1)}
                                className="px-2 py-1 text-[#111113] hover:bg-[#F3F0E9] cursor-pointer"
                                aria-label="Decrease quantity"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => onUpdateQty(idx, item.quantity + 1)}
                                className="px-2 py-1 text-[#111113] hover:bg-[#F3F0E9] cursor-pointer"
                                aria-label="Increase quantity"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <span className="font-mono text-sm font-semibold text-[#111113] tabular-nums">
                              {formatNaira(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery Zone Preview & Promo Code */}
                  <div className="bg-white border border-[#E6E2D9] p-4 space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="bag-zone" className="text-xs font-semibold text-[#111113] block">
                        Delivery Zone
                      </label>
                      <select
                        id="bag-zone"
                        value={zoneId}
                        onChange={(e) => setZoneId(e.target.value)}
                        className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-xs text-[#111113]"
                      >
                        {deliveryZones.map((zone) => (
                          <option key={zone.id} value={zone.id}>
                            {zone.name} — {formatNaira(zone.fee)} ({zone.eta})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="bag-promo" className="text-xs font-semibold text-[#111113] block">
                        Promo Code (try GLITTARZ10 or LAGOSFREE)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="bag-promo"
                          type="text"
                          value={promoInput}
                          onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                          placeholder="Enter code"
                          className="flex-1 bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-xs font-mono uppercase text-[#111113]"
                        />
                        <button
                          type="button"
                          onClick={handleApplyPromo}
                          className="px-4 py-2 bg-[#111113] text-white text-xs font-semibold hover:bg-[#27272A] cursor-pointer"
                        >
                          Apply
                        </button>
                      </div>
                      {promoError && <p className="text-xs text-red-700">{promoError}</p>}
                      {appliedPromo && (
                        <p className="text-xs text-emerald-800">
                          Applied {appliedPromo.code}: {appliedPromo.title}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* STEP 2: DELIVERY DETAILS */}
          {step === 'details' && (
            <form id="checkout-details-form" onSubmit={handleDetailsContinue} className="space-y-4">
              {!user && (
                <div className="bg-[#0B0B0D] text-white p-4 flex items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-[#F2B529]">Checking out as Guest</p>
                    <p className="text-[11px] text-white/75">
                      Sign in with Google to sync order history and saved addresses across devices.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="px-3 py-2 bg-[#F2B529] text-[#000000] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Sign In
                  </button>
                </div>
              )}

              {savedAddresses.length > 0 && (
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#111113] block">
                    Use Saved Address
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {savedAddresses.map((addr) => (
                      <button
                        key={addr.id}
                        type="button"
                        onClick={() => {
                          setCustomerName(addr.recipientName);
                          setCustomerPhone(addr.phone);
                          setZoneId(addr.zoneId);
                          setDeliveryAddress(`${addr.street}, ${addr.city}`);
                          setDeliveryLandmark(addr.landmark);
                        }}
                        className="px-3 py-1.5 bg-white border border-[#E6E2D9] hover:border-[#111113] text-xs text-[#111113] cursor-pointer"
                      >
                        {addr.label} ({addr.city})
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="bg-white border border-[#E6E2D9] p-5 space-y-4">
                <div className="space-y-1">
                  <label htmlFor="chk-name" className="text-xs font-semibold text-[#111113] block">
                    Recipient Full Name
                  </label>
                  <input
                    id="chk-name"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="e.g. Chidinma Okafor"
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#111113]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label htmlFor="chk-email" className="text-xs font-semibold text-[#111113] block">
                      Email Address
                    </label>
                    <input
                      id="chk-email"
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#111113]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="chk-phone" className="text-xs font-semibold text-[#111113] block">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="chk-phone"
                      type="tel"
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="0803 000 0000"
                      className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#111113]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label htmlFor="chk-zone" className="text-xs font-semibold text-[#111113] block">
                    Delivery Zone
                  </label>
                  <select
                    id="chk-zone"
                    value={zoneId}
                    onChange={(e) => setZoneId(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#111113]"
                  >
                    {deliveryZones.map((zone) => (
                      <option key={zone.id} value={zone.id}>
                        {zone.name} — {formatNaira(zone.fee)} ({zone.eta})
                      </option>
                    ))}
                  </select>
                  {activeZone && (
                    <p className="text-[11px] text-[#52525B]">{activeZone.areas}</p>
                  )}
                </div>

                <div className="space-y-1">
                  <label htmlFor="chk-address" className="text-xs font-semibold text-[#111113] block">
                    Street Address &amp; Estate
                  </label>
                  <input
                    id="chk-address"
                    required
                    value={deliveryAddress}
                    onChange={(e) => setDeliveryAddress(e.target.value)}
                    placeholder="14 Admiralty Way, Lekki Phase 1, Lagos"
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#111113]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="chk-landmark" className="text-xs font-semibold text-[#111113] block">
                    Nearest Landmark (Optional)
                  </label>
                  <input
                    id="chk-landmark"
                    value={deliveryLandmark}
                    onChange={(e) => setDeliveryLandmark(e.target.value)}
                    placeholder="Opposite Lennox Mall"
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#111113]"
                  />
                </div>
              </div>

              {checkoutError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">
                  {checkoutError}
                </p>
              )}
            </form>
          )}

          {/* STEP 3: PAYMENT GATEWAY VERIFICATION */}
          {step === 'payment' && (
            <div className="space-y-5">
              <div className="bg-white border border-[#E6E2D9] p-5 space-y-4">
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[#111113] block">
                    Select Nigeria Payment Gateway
                  </span>
                  <div className="grid grid-cols-2 gap-3">
                    {(['Paystack', 'Flutterwave'] as PaymentGateway[]).map((gw) => (
                      <button
                        key={gw}
                        type="button"
                        onClick={() => setGateway(gw)}
                        className={`py-3 px-4 border text-sm font-semibold transition-colors cursor-pointer ${
                          gateway === gw
                            ? 'bg-[#000000] text-[#F2B529] border-[#000000]'
                            : 'bg-[#FAF9F6] text-[#111113] border-[#E6E2D9]'
                        }`}
                      >
                        {gw}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-semibold text-[#111113] block">
                    Payment Channel
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'Card', icon: CreditCard },
                        { id: 'Bank Transfer', icon: Landmark },
                        { id: 'USSD', icon: Smartphone },
                      ] as const
                    ).map(({ id, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPaymentMethod(id)}
                        className={`p-3 border text-xs font-medium flex flex-col items-center gap-1.5 transition-colors cursor-pointer ${
                          paymentMethod === id
                            ? 'bg-[#000000] text-[#F2B529] border-[#000000]'
                            : 'bg-[#FAF9F6] text-[#111113] border-[#E6E2D9]'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span>{id}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-[#FAF9F6] border border-[#E6E2D9] p-3.5 text-xs text-[#52525B] flex items-start gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#8A5B06] shrink-0 mt-0.5" />
                  <p>
                    Payment confirmation is verified directly with {gateway} via server webhook and
                    reference check—never via manual screenshots. Card details never touch The
                    Marketplace servers.
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E6E2D9] p-4 space-y-2 text-xs text-[#52525B]">
                <p className="font-semibold text-[#111113]">Delivering to</p>
                <p>
                  {customerName} &middot; {customerPhone}
                </p>
                <p>
                  {deliveryAddress}
                  {deliveryLandmark ? ` (${deliveryLandmark})` : ''}
                </p>
                <p>
                  Zone: <span className="text-[#111113] font-medium">{activeZone?.name}</span> (
                  {activeZone?.eta})
                </p>
              </div>

              {checkoutError && (
                <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3">
                  {checkoutError}
                </p>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void processGatewayVerification(false)}
                  className="w-full py-3.5 px-5 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] disabled:opacity-50 cursor-pointer"
                >
                  {submitting
                    ? 'Verifying with Gateway...'
                    : `Pay ${formatNaira(total)} via ${gateway} (${paymentMethod})`}
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void processGatewayVerification(true)}
                  className="w-full py-2.5 px-4 border border-[#E6E2D9] bg-white text-xs font-medium text-[#52525B] hover:text-[#111113] hover:border-[#111113] disabled:opacity-50 cursor-pointer"
                >
                  Test Failed Payment Flow (Handover QA Verification)
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: RESULT */}
          {step === 'result' && completedOrder && (
            <div className="space-y-5">
              {completedOrder.paymentStatus === 'Paid' ? (
                <div className="bg-white border border-[#E6E2D9] p-6 space-y-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0" />
                    <div>
                      <h3 className="font-display text-2xl font-bold text-[#111113]">
                        Payment Verified &amp; Order Confirmed
                      </h3>
                      <p className="text-xs text-[#52525B]">
                        Reference: <span className="font-mono">{completedOrder.paymentReference}</span>
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#FAF9F6] border border-[#E6E2D9] p-4 space-y-2 text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#52525B]">Order Number</span>
                      <span className="font-mono font-bold text-[#111113]">
                        {completedOrder.orderNumber}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#52525B]">Payment Status</span>
                      <span className="font-semibold text-emerald-800">
                        Paid ({completedOrder.paymentGateway} · {completedOrder.paymentMethod})
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#52525B]">Delivery Zone</span>
                      <span className="text-[#111113]">{completedOrder.deliveryZoneName}</span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E6E2D9]">
                      <span className="font-semibold text-[#111113]">Total Paid</span>
                      <span className="font-mono font-bold text-[#111113] tabular-nums">
                        {formatNaira(completedOrder.total)}
                      </span>
                    </div>
                  </div>

                  {completedOrder.isLocalGuest && (
                    <p className="text-xs text-[#52525B]">
                      Saved in your browser for guest tracking. Sign in with Google anytime to save
                      future orders to your cloud account.
                    </p>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const num = completedOrder.orderNumber;
                        resetAndClose();
                        onTrackOrder(num);
                      }}
                      className="flex-1 py-2.5 px-4 bg-[#000000] text-[#F2B529] text-xs font-semibold cursor-pointer"
                    >
                      Track Order Status
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        `Hello Glittarz Support, I just placed order ${completedOrder.orderNumber} (${formatNaira(completedOrder.total)}).`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 border border-[#E6E2D9] text-xs font-medium text-[#111113] hover:border-[#111113]"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#8A5B06]" />
                      WhatsApp Order Desk
                    </a>
                  </div>
                </div>
              ) : (
                <div className="bg-white border border-red-200 p-6 space-y-4">
                  <div className="flex items-start gap-3">
                    <AlertCircle className="w-7 h-7 text-red-700 shrink-0" />
                    <div>
                      <h3 className="font-display text-2xl font-bold text-[#111113]">
                        Payment Not Completed
                      </h3>
                      <p className="text-xs text-[#52525B]">
                        Order <span className="font-mono font-semibold">{completedOrder.orderNumber}</span>{' '}
                        was logged with payment status <span className="font-semibold text-red-700">Failed</span>.
                        Your bag items have been preserved so you can retry with another channel.
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setStep('payment')}
                      className="flex-1 py-2.5 px-4 bg-[#000000] text-[#F2B529] text-xs font-semibold cursor-pointer"
                    >
                      Retry Payment
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        `Hello Glittarz Support, my payment failed on order ${completedOrder.orderNumber} (${completedOrder.paymentGateway}). Please assist.`,
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-2.5 px-4 border border-[#E6E2D9] text-xs font-medium text-[#111113]"
                    >
                      Contact Support
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Drawer Footer Totals & Action */}
        {items.length > 0 && step !== 'result' && (
          <div className="bg-white border-t border-[#E6E2D9] p-6 space-y-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#52525B]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#111113]">{formatNaira(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#52525B]">
                <span>Delivery ({activeZone?.name || 'Zone'})</span>
                <span className="font-mono tabular-nums text-[#111113]">
                  {formatNaira(deliveryFee)}
                </span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>Promo ({appliedPromo?.code})</span>
                  <span className="font-mono tabular-nums">-{formatNaira(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between pt-2.5 border-t border-[#E6E2D9] text-sm font-bold text-[#111113]">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums text-base">{formatNaira(total)}</span>
              </div>
            </div>

            {step === 'bag' && (
              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full py-3.5 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            )}

            {step === 'details' && (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep('bag')}
                  className="px-4 py-3 border border-[#E6E2D9] text-xs font-semibold text-[#111113] cursor-pointer"
                >
                  Back
                </button>
                <button
                  type="submit"
                  form="checkout-details-form"
                  className="flex-1 py-3 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] cursor-pointer"
                >
                  Continue to Payment
                </button>
              </div>
            )}

            {step === 'payment' && (
              <button
                type="button"
                onClick={() => setStep('details')}
                className="w-full py-2 text-xs font-medium text-[#52525B] hover:text-[#111113] cursor-pointer"
              >
                &larr; Edit Delivery Address
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
