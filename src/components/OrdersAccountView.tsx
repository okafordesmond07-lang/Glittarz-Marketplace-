import { User } from 'firebase/auth';
import {
  LogOut,
  MapPin,
  MessageCircle,
  Package,
  Plus,
  Search,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import {
  cancelOwnPendingOrder,
  deleteCustomerAddress,
  lookupPublicOrderTracking,
  saveCustomerAddress,
  updateUserProfile,
} from '../services/marketplaceService';
import {
  buildWhatsAppUrl,
  DeliveryZone,
  formatNaira,
  formatTimestamp,
  Order,
  OrderStatus,
  OrderTracking,
  SavedAddress,
  UserProfile,
} from '../types';

interface OrdersAccountViewProps {
  user: User | null;
  profile: UserProfile | null;
  savedAddresses: SavedAddress[];
  cloudOrders: Order[];
  guestOrders: Order[];
  deliveryZones: DeliveryZone[];
  initialTrackNumber: string;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onRefreshAccount: () => Promise<void>;
}

const PROGRESS_STEPS: OrderStatus[] = [
  'Pending',
  'Confirmed',
  'Processing',
  'In Transit',
  'Delivered',
];

export function OrdersAccountView({
  user,
  profile,
  savedAddresses,
  cloudOrders,
  guestOrders,
  deliveryZones,
  initialTrackNumber,
  onSignIn,
  onSignOut,
  onRefreshAccount,
}: OrdersAccountViewProps) {
  const [activeTab, setActiveTab] = useState<'track' | 'orders' | 'addresses' | 'profile'>('track');
  const [trackInput, setTrackInput] = useState(initialTrackNumber);
  const [trackedResult, setTrackedResult] = useState<OrderTracking | null>(null);
  const [trackError, setTrackError] = useState('');
  const [trackLoading, setTrackLoading] = useState(false);

  // Profile state
  const [profileName, setProfileName] = useState(profile?.displayName || '');
  const [profilePhone, setProfilePhone] = useState(profile?.phone || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  // New Address state
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState(profile?.displayName || '');
  const [addrPhone, setAddrPhone] = useState(profile?.phone || '');
  const [addrZoneId, setAddrZoneId] = useState(deliveryZones[0]?.id || 'zone-lagos-mainland');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('Lagos');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrMsg, setAddrMsg] = useState('');

  const [busyOrderId, setBusyOrderId] = useState('');

  useEffect(() => {
    setProfileName(profile?.displayName || user?.displayName || '');
    setProfilePhone(profile?.phone || '');
    setAddrRecipient((prev) => prev || profile?.displayName || user?.displayName || '');
    setAddrPhone((prev) => prev || profile?.phone || '');
  }, [profile, user]);

  useEffect(() => {
    if (initialTrackNumber) {
      setTrackInput(initialTrackNumber);
      void runTrackingLookup(initialTrackNumber);
    }
  }, [initialTrackNumber]);

  const runTrackingLookup = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    setTrackError('');
    setTrackedResult(null);
    if (!code) return;

    setTrackLoading(true);
    try {
      // Check local guest orders first
      const localMatch = [...guestOrders, ...cloudOrders].find(
        (o) => o.orderNumber.toUpperCase() === code,
      );
      if (localMatch) {
        const zone = deliveryZones.find((z) => z.id === localMatch.deliveryZoneId);
        setTrackedResult({
          orderNumber: localMatch.orderNumber,
          orderId: localMatch.id,
          customerUid: localMatch.customerUid,
          status: localMatch.status,
          paymentStatus: localMatch.paymentStatus,
          deliveryZoneName: localMatch.deliveryZoneName,
          deliveryEta: zone?.eta || '1-3 business days',
          itemCount: localMatch.items.reduce((s, i) => s + i.quantity, 0),
          total: localMatch.total,
          createdAt: localMatch.createdAt,
          updatedAt: localMatch.updatedAt,
        });
        setTrackLoading(false);
        return;
      }

      const cloudTrack = await lookupPublicOrderTracking(code);
      if (cloudTrack) {
        setTrackedResult(cloudTrack);
      } else {
        setTrackError('Order number not found. Check the format (e.g. GLM-2026-AB12CD).');
      }
    } catch {
      setTrackError('Could not retrieve tracking status right now. Please try again.');
    } finally {
      setTrackLoading(false);
    }
  };

  const handleTrackSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runTrackingLookup(trackInput);
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileSavedMsg('');
    await updateUserProfile(user.uid, profileName, profilePhone);
    await onRefreshAccount();
    setProfileSavedMsg('Profile updated.');
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setAddrMsg('');
    const id = `addr-${Date.now().toString(36)}`;
    await saveCustomerAddress(user.uid, {
      id,
      label: addrLabel,
      recipientName: addrRecipient,
      phone: addrPhone,
      zoneId: addrZoneId,
      street: addrStreet,
      city: addrCity,
      landmark: addrLandmark,
      isDefault: savedAddresses.length === 0,
    });
    setAddrStreet('');
    setAddrLandmark('');
    setAddrMsg('Address saved to your account.');
    await onRefreshAccount();
  };

  const handleCancelOrder = async (order: Order) => {
    if (!user || order.isLocalGuest) return;
    setBusyOrderId(order.id);
    try {
      await cancelOwnPendingOrder(order);
      await onRefreshAccount();
    } finally {
      setBusyOrderId('');
    }
  };

  const allOrders = [...cloudOrders, ...guestOrders];

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E2D9] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#8A5B06]">Customer Portal</p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#111113]">
            Orders &amp; Account
          </h1>
          <p className="text-sm text-[#52525B]">
            Track any order by reference number, or sign in with Google to manage saved addresses
            and order history.
          </p>
        </div>

        <div className="shrink-0">
          {user ? (
            <div className="flex items-center gap-3 bg-white border border-[#E6E2D9] px-4 py-2.5">
              <div className="text-right">
                <p className="text-xs font-semibold text-[#111113]">{user.displayName || 'Account'}</p>
                <p className="text-[11px] text-[#52525B]">{user.email}</p>
              </div>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="p-2 text-[#52525B] hover:text-[#111113] cursor-pointer"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => void onSignIn()}
              className="px-5 py-2.5 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] cursor-pointer"
            >
              Sign in with Google
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            { id: 'track', label: 'Track Order', icon: Search },
            { id: 'orders', label: `Order History (${allOrders.length})`, icon: Package },
            { id: 'addresses', label: `Saved Addresses (${savedAddresses.length})`, icon: MapPin },
            { id: 'profile', label: 'Profile', icon: UserIcon },
          ] as const
        ).map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setActiveTab(id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === id
                ? 'bg-[#000000] text-[#F2B529]'
                : 'bg-white border border-[#E6E2D9] text-[#52525B] hover:text-[#111113]'
            }`}
          >
            <Icon className="w-3.5 h-3.5" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PUBLIC & CLOUD ORDER TRACKER */}
      {activeTab === 'track' && (
        <div className="bg-white border border-[#E6E2D9] p-6 sm:p-8 space-y-6 max-w-3xl">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-[#111113]">
              Live Order Status Lookup
            </h2>
            <p className="text-xs text-[#52525B]">
              Enter your Marketplace order number (e.g. <span className="font-mono">GLM-2026-XXXXXX</span>)
              to view real-time fulfilment status and delivery ETA.
            </p>
          </div>

          <form onSubmit={handleTrackSubmit} className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={trackInput}
              onChange={(e) => setTrackInput(e.target.value.toUpperCase())}
              placeholder="GLM-2026-XXXXXX"
              className="flex-1 bg-[#FAF9F6] border border-[#E6E2D9] px-4 py-3 text-sm font-mono uppercase text-[#111113]"
            />
            <button
              type="submit"
              disabled={trackLoading}
              className="px-6 py-3 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {trackLoading ? 'Checking...' : 'Track Order'}
            </button>
          </form>

          {trackError && <p className="text-xs text-red-700">{trackError}</p>}

          {trackedResult && (
            <div className="border-t border-[#E6E2D9] pt-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-lg font-bold text-[#111113]">
                    {trackedResult.orderNumber}
                  </p>
                  <p className="text-xs text-[#52525B]">
                    {trackedResult.deliveryZoneName} &middot; ETA: {trackedResult.deliveryEta} &middot;{' '}
                    {trackedResult.itemCount} item(s)
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-base font-bold text-[#111113] tabular-nums">
                    {formatNaira(trackedResult.total)}
                  </p>
                  <p className="text-xs text-[#52525B]">
                    Payment: <span className="font-semibold text-[#111113]">{trackedResult.paymentStatus}</span>
                  </p>
                </div>
              </div>

              {trackedResult.status === 'Cancelled' || trackedResult.status === 'Refunded' ? (
                <div className="bg-[#FAF9F6] border border-[#E6E2D9] p-4 text-sm font-semibold text-[#111113]">
                  Current Status: {trackedResult.status}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PROGRESS_STEPS.map((stepName, idx) => {
                    const currentIdx = PROGRESS_STEPS.indexOf(trackedResult.status);
                    const reached = idx <= currentIdx;
                    return (
                      <div
                        key={stepName}
                        className={`p-3 border text-xs ${
                          reached
                            ? 'bg-[#000000] text-[#F2B529] border-[#000000] font-semibold'
                            : 'bg-[#FAF9F6] text-[#71717A] border-[#E6E2D9]'
                        }`}
                      >
                        <div className="font-mono text-[10px] opacity-70">0{idx + 1}</div>
                        <div>{stepName}</div>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#71717A]">
                  Updated {formatTimestamp(trackedResult.updatedAt)}
                </span>
                <a
                  href={buildWhatsAppUrl(
                    `Hello Glittarz Support, please help with an update on order ${trackedResult.orderNumber}.`,
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A5B06] hover:underline"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  Order-Specific WhatsApp Support
                </a>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: ORDER HISTORY */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          {allOrders.length === 0 ? (
            <div className="bg-white border border-[#E6E2D9] p-10 text-center space-y-3">
              <p className="font-display text-2xl font-bold text-[#111113]">No orders recorded yet</p>
              <p className="text-sm text-[#52525B]">
                {user
                  ? 'Your completed and pending orders will appear here automatically.'
                  : 'Sign in with Google to view synced cloud orders, or complete a checkout to see your guest receipt here.'}
              </p>
            </div>
          ) : (
            allOrders.map((order) => (
              <article
                key={order.id}
                className="bg-white border border-[#E6E2D9] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0ECE3] pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#52525B]">
                      <span className="font-mono font-bold text-sm text-[#111113]">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">&middot;</span>
                      <span>{formatTimestamp(order.createdAt)}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="font-semibold text-[#111113]">Status: {order.status}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span>Payment: {order.paymentStatus}</span>
                    </div>
                    <p className="text-xs text-[#52525B]">
                      {order.deliveryZoneName} — {order.deliveryAddress}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="font-mono text-base font-bold text-[#111113] tabular-nums">
                      {formatNaira(order.total)}
                    </p>
                    <p className="text-[11px] text-[#71717A]">
                      {order.paymentGateway} · {order.paymentMethod}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  {order.items.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="flex justify-between gap-4">
                      <span className="text-[#3F3F46]">
                        {item.quantity} &times; {item.name}
                        {item.variantSummary ? ` (${item.variantSummary})` : ''}
                      </span>
                      <span className="font-mono tabular-nums text-[#111113]">
                        {formatNaira(item.price * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {order.refundNote && (
                  <p className="text-xs text-[#52525B] bg-[#FAF9F6] border border-[#E6E2D9] p-3">
                    Refund Audit Note ({order.refundApprovedBy}): {order.refundNote}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#F0ECE3]">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => {
                        setTrackInput(order.orderNumber);
                        setActiveTab('track');
                        void runTrackingLookup(order.orderNumber);
                      }}
                      className="text-xs font-semibold text-[#111113] hover:text-[#B87D0A] cursor-pointer"
                    >
                      View Tracking Timeline
                    </button>
                    {!order.isLocalGuest && order.status === 'Pending' && (
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={() => void handleCancelOrder(order)}
                        className="text-xs font-medium text-red-700 hover:underline disabled:opacity-50 cursor-pointer"
                      >
                        {busyOrderId === order.id ? 'Cancelling...' : 'Cancel Pending Order'}
                      </button>
                    )}
                  </div>

                  <a
                    href={buildWhatsAppUrl(
                      `Hello Glittarz Support, I need assistance with order ${order.orderNumber} (${order.status}).`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8A5B06] hover:underline"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Order Support on WhatsApp
                  </a>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB 3: SAVED ADDRESSES */}
      {activeTab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {!user ? (
            <div className="lg:col-span-12 bg-white border border-[#E6E2D9] p-10 text-center space-y-4">
              <p className="font-display text-2xl font-bold text-[#111113]">
                Sign in to save Nigerian delivery addresses
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="px-5 py-2.5 bg-[#000000] text-[#F2B529] text-sm font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <>
              <div className="lg:col-span-7 space-y-3">
                {savedAddresses.length === 0 ? (
                  <div className="bg-white border border-[#E6E2D9] p-8 text-sm text-[#52525B]">
                    No saved addresses yet. Add your home or office delivery location on the right
                    for faster one-tap checkout.
                  </div>
                ) : (
                  savedAddresses.map((addr) => {
                    const zone = deliveryZones.find((z) => z.id === addr.zoneId);
                    return (
                      <div
                        key={addr.id}
                        className="bg-white border border-[#E6E2D9] p-5 flex items-start justify-between gap-4"
                      >
                        <div className="space-y-1 text-xs">
                          <p className="text-sm font-semibold text-[#111113]">
                            {addr.label} &middot; {addr.recipientName}
                          </p>
                          <p className="text-[#3F3F46]">
                            {addr.street}, {addr.city}
                          </p>
                          {addr.landmark && (
                            <p className="text-[#71717A]">Landmark: {addr.landmark}</p>
                          )}
                          <p className="text-[#52525B]">
                            {addr.phone} &middot; {zone?.name || addr.zoneId}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteCustomerAddress(user.uid, addr.id);
                            await onRefreshAccount();
                          }}
                          className="p-2 text-[#71717A] hover:text-red-700 cursor-pointer"
                          aria-label={`Delete ${addr.label} address`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>

              <form
                onSubmit={handleAddAddress}
                className="lg:col-span-5 bg-white border border-[#E6E2D9] p-6 space-y-4"
              >
                <h2 className="font-display text-2xl font-bold text-[#111113] flex items-center gap-2">
                  <Plus className="w-5 h-5 text-[#8A5B06]" />
                  Add Delivery Address
                </h2>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#111113] block">Label</label>
                    <input
                      required
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Home / Office"
                      className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-[#111113] block">City</label>
                    <input
                      required
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      placeholder="Lagos"
                      className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#111113] block">Recipient Name</label>
                  <input
                    required
                    value={addrRecipient}
                    onChange={(e) => setAddrRecipient(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#111113] block">Phone Number</label>
                  <input
                    required
                    value={addrPhone}
                    onChange={(e) => setAddrPhone(e.target.value)}
                    placeholder="0803 000 0000"
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#111113] block">Delivery Zone</label>
                  <select
                    value={addrZoneId}
                    onChange={(e) => setAddrZoneId(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  >
                    {deliveryZones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} ({formatNaira(z.fee)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#111113] block">Street Address</label>
                  <input
                    required
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    placeholder="House 12, Freedom Way"
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#111113] block">Landmark</label>
                  <input
                    value={addrLandmark}
                    onChange={(e) => setAddrLandmark(e.target.value)}
                    placeholder="Near Dome Church"
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                {addrMsg && <p className="text-xs text-emerald-800">{addrMsg}</p>}

                <button
                  type="submit"
                  className="w-full py-2.5 bg-[#000000] text-[#F2B529] text-sm font-semibold cursor-pointer"
                >
                  Save Address
                </button>
              </form>
            </>
          )}
        </div>
      )}

      {/* TAB 4: PROFILE */}
      {activeTab === 'profile' && (
        <div className="max-w-xl bg-white border border-[#E6E2D9] p-6 sm:p-8 space-y-5">
          {!user ? (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111113]">Customer Profile</h2>
              <p className="text-sm text-[#52525B]">
                Sign in with Google to save your contact number for faster delivery updates and
                order notifications.
              </p>
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="px-5 py-2.5 bg-[#000000] text-[#F2B529] text-sm font-semibold cursor-pointer"
              >
                Sign in with Google
              </button>
            </div>
          ) : (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-[#111113]">Account Details</h2>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#111113] block">Email (Verified)</label>
                <input
                  disabled
                  value={user.email || ''}
                  className="w-full bg-[#F3F0E9] border border-[#E6E2D9] px-3 py-2.5 text-sm text-[#52525B]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#111113] block">Full Name</label>
                <input
                  required
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#111113] block">
                  Phone / WhatsApp Number
                </label>
                <input
                  value={profilePhone}
                  onChange={(e) => setProfilePhone(e.target.value)}
                  placeholder="0803 000 0000"
                  className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2.5 text-sm"
                />
              </div>
              {profileSavedMsg && <p className="text-xs text-emerald-800">{profileSavedMsg}</p>}
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#000000] text-[#F2B529] text-sm font-semibold cursor-pointer"
              >
                Save Changes
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
