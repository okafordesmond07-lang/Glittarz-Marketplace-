import { User } from 'firebase/auth';
import {
  Bell,
  Check,
  Eye,
  EyeOff,
  Heart,
  KeyRound,
  Lock,
  MapPin,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  formatFirebaseAuthError,
  linkGoogleToCurrentAccount,
  linkPasswordToCurrentAccount,
  sendAccountPasswordReset,
  updateAccountPassword,
  updateAuthDisplayName,
} from '../firebase';
import {
  customerOrderAction,
  deleteUserAddress,
  lookupOrderTracking,
  markNotificationRead,
  saveUserAddress,
  updateUserProfile,
} from '../services/marketplaceService';
import {
  buildWhatsAppUrl,
  DeliveryZone,
  formatNaira,
  formatTimestamp,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  MarketplaceSettings,
  NotificationItem,
  ORDER_STATUS_SEQUENCE,
  Order,
  OrderTracking,
  Product,
  SavedAddress,
  UserProfile,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface OrdersAccountViewProps {
  user: User | null;
  profile: UserProfile | null;
  orders: Order[];
  guestOrders: Order[];
  savedAddresses: SavedAddress[];
  notifications: NotificationItem[];
  wishlistIds: string[];
  products: Product[];
  deliveryZones: DeliveryZone[];
  settings: MarketplaceSettings;
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshAccount: () => void;
  onSelectProduct: (slug: string) => void;
  onQuickAddToCart: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  initialTab?: AccountTab;
}

export type AccountTab = 'orders' | 'wishlist' | 'notifications' | 'addresses' | 'profile';

export function OrdersAccountView({
  user,
  profile,
  orders,
  guestOrders,
  savedAddresses,
  notifications,
  wishlistIds,
  products,
  deliveryZones,
  settings,
  onSignIn,
  onSignOut,
  onRefreshAccount,
  onSelectProduct,
  onQuickAddToCart,
  onToggleWishlist,
  initialTab = 'orders',
}: OrdersAccountViewProps) {
  const [activeTab, setActiveTab] = useState<AccountTab>(initialTab);
  const [trackCode, setTrackCode] = useState('');
  const [trackResult, setTrackResult] = useState<OrderTracking | null>(null);
  const [trackError, setTrackError] = useState('');
  const [searchingTrack, setSearchingTrack] = useState(false);

  // Profile state
  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [phone, setPhone] = useState(profile?.phone || '');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');
  const [profileError, setProfileError] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // Password & Security state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [securityBusy, setSecurityBusy] = useState(false);
  const [securitySuccess, setSecuritySuccess] = useState('');
  const [securityError, setSecurityError] = useState('');

  // New Address state
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrRecipient, setAddrRecipient] = useState(profile?.displayName || '');
  const [addrPhone, setAddrPhone] = useState(profile?.phone || '');
  const [addrZoneId, setAddrZoneId] = useState(deliveryZones[0]?.id || '');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrCity, setAddrCity] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrMsg, setAddrMsg] = useState('');

  const [actionBusyId, setActionBusyId] = useState('');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setDisplayName(profile?.displayName || user?.displayName || '');
    setPhone(profile?.phone || '');
    setAddrRecipient((prev) => prev || profile?.displayName || user?.displayName || '');
    setAddrPhone((prev) => prev || profile?.phone || '');
  }, [profile, user]);

  const linkedProviders = useMemo(
    () => (user?.providerData || []).map((p) => p.providerId),
    [user],
  );
  const hasGoogleProvider = linkedProviders.includes('google.com');
  const hasPasswordProvider = linkedProviders.includes('password');

  const allVisibleOrders = useMemo(() => {
    const combined = [...orders, ...guestOrders];
    const seen = new Set<string>();
    return combined.filter((o) => {
      if (seen.has(o.orderNumber)) return false;
      seen.add(o.orderNumber);
      return true;
    });
  }, [orders, guestOrders]);

  const wishlistProducts = useMemo(
    () => products.filter((p) => wishlistIds.includes(p.id) && p.status === 'Approved'),
    [products, wishlistIds],
  );

  const handleTrackLookup = async (e: FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    const clean = trackCode.trim().toUpperCase();
    if (!clean) return;
    setSearchingTrack(true);
    try {
      const localMatch = allVisibleOrders.find((o) => o.orderNumber.toUpperCase() === clean);
      const cloud = await lookupOrderTracking(clean);
      if (cloud) {
        setTrackResult(cloud);
      } else if (localMatch) {
        setTrackResult({
          orderNumber: localMatch.orderNumber,
          orderId: localMatch.id,
          customerUid: localMatch.customerUid,
          status: localMatch.status,
          paymentStatus: localMatch.paymentStatus,
          deliveryZoneName: localMatch.deliveryZoneName,
          deliveryEta: 'Standard zone ETA',
          itemCount: localMatch.items.reduce((s, i) => s + i.quantity, 0),
          total: localMatch.total,
          createdAt: localMatch.createdAt,
        });
      } else {
        setTrackError('Order number not found. Check format (e.g. GLM-2026-XXXXXX).');
      }
    } finally {
      setSearchingTrack(false);
    }
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setProfileError('');
    setProfileSavedMsg('');
    if (displayName.trim().length < 2) {
      setProfileError('Enter a display name of at least 2 characters.');
      return;
    }
    setSavingProfile(true);
    try {
      await Promise.all([
        updateUserProfile(user.uid, displayName, phone),
        updateAuthDisplayName(displayName),
      ]);
      setProfileSavedMsg('Profile updated successfully.');
      onRefreshAccount();
      setTimeout(() => setProfileSavedMsg(''), 3000);
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSetOrChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSecurityError('');
    setSecuritySuccess('');

    if (newPassword.length < 8) {
      setSecurityError('New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityError('New passwords do not match.');
      return;
    }

    setSecurityBusy(true);
    try {
      if (hasPasswordProvider) {
        if (!currentPassword) {
          setSecurityError('Enter your current password to verify your identity.');
          setSecurityBusy(false);
          return;
        }
        await updateAccountPassword(currentPassword, newPassword);
        setSecuritySuccess('Password changed successfully.');
      } else {
        await linkPasswordToCurrentAccount(newPassword);
        setSecuritySuccess(
          'Password linked to your Google account. You can now sign in with either Google or email & password.',
        );
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      onRefreshAccount();
    } catch (err) {
      setSecurityError(formatFirebaseAuthError(err));
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleSendResetEmail = async () => {
    if (!user?.email) return;
    setSecurityError('');
    setSecuritySuccess('');
    setSecurityBusy(true);
    try {
      await sendAccountPasswordReset(user.email);
      setSecuritySuccess(`Password reset email sent to ${user.email}.`);
    } catch (err) {
      setSecurityError(formatFirebaseAuthError(err));
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleLinkGoogle = async () => {
    setSecurityError('');
    setSecuritySuccess('');
    setSecurityBusy(true);
    try {
      await linkGoogleToCurrentAccount();
      setSecuritySuccess('Google account connected successfully.');
      onRefreshAccount();
    } catch (err) {
      setSecurityError(formatFirebaseAuthError(err));
    } finally {
      setSecurityBusy(false);
    }
  };

  const handleAddAddress = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (addrStreet.trim().length < 4 || addrCity.trim().length < 2) {
      setAddrMsg('Enter both city and street address.');
      return;
    }
    const id = `addr_${Date.now()}`;
    await saveUserAddress(
      user.uid,
      {
        id,
        label: addrLabel.trim() || 'Home',
        recipientName: addrRecipient.trim() || profile?.displayName || 'Customer',
        phone: addrPhone.trim() || profile?.phone || '08000000000',
        zoneId: addrZoneId || deliveryZones[0]?.id || 'zone-lagos-island',
        street: addrStreet.trim(),
        city: addrCity.trim(),
        landmark: addrLandmark.trim(),
        isDefault: savedAddresses.length === 0,
      },
      true,
    );
    setAddrStreet('');
    setAddrCity('');
    setAddrLandmark('');
    setAddrMsg('Address saved.');
    onRefreshAccount();
  };

  const handleOrderAction = async (
    order: Order,
    nextStatus: 'Cancelled' | 'Refund Requested',
    reason: string,
  ) => {
    setActionBusyId(order.id);
    try {
      await customerOrderAction(order, nextStatus, profile?.displayName || user?.email || 'Customer', reason);
      onRefreshAccount();
    } finally {
      setActionBusyId('');
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header */}
      <div className="border-b border-[#E5E3DD] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
            Customer Portal &amp; Order Tracking
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-[#111113] mt-1">
            Orders &amp; Account
          </h1>
        </div>
        {user ? (
          <div className="flex items-center gap-3.5 text-xs">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || user.displayName || 'Account avatar'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-[#E5E3DD] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#111113] text-[#F2B529] font-display text-base font-bold flex items-center justify-center shrink-0">
                {(profile?.displayName || user.displayName || user.email || 'U')
                  .charAt(0)
                  .toUpperCase()}
              </div>
            )}
            <div className="text-left sm:text-right">
              <p className="font-semibold text-[#111113]">{profile?.displayName || user.displayName || 'Customer'}</p>
              <p className="text-[#71717A]">{user.email}</p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="px-4 py-2 border border-[#111113] font-semibold uppercase tracking-[0.1em] hover:bg-[#111113] hover:text-white cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
          >
            Sign In / Create Account
          </button>
        )}
      </div>

      {/* Public PII-Free Order Tracker */}
      <section className="bg-[#000000] text-white p-6 sm:p-8 space-y-4">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#F2B529]">
            Instant Order Status Lookup
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase">
            Track Any Glittarz Order Number
          </h2>
        </div>

        <form onSubmit={handleTrackLookup} className="flex flex-col sm:flex-row gap-2 max-w-xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={trackCode}
              onChange={(e) => setTrackCode(e.target.value.toUpperCase())}
              placeholder="Enter Order Number (e.g. GLM-2026-AB12CD)"
              className="w-full bg-white/10 border border-white/20 text-white placeholder:text-white/45 pl-10 pr-3 py-2.5 text-sm font-mono uppercase focus:outline-none focus:border-[#F2B529]"
            />
          </div>
          <button
            type="submit"
            disabled={searchingTrack}
            className="px-6 py-2.5 bg-[#F2B529] text-[#000000] text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#DFBA6B] cursor-pointer"
          >
            {searchingTrack ? 'Checking...' : 'Track Order'}
          </button>
        </form>

        {trackError && <p className="text-xs text-[#FCA5A5]">{trackError}</p>}

        {trackResult && (
          <div className="bg-white/5 border border-white/15 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-lg font-bold text-[#F2B529]">
                  {trackResult.orderNumber}
                </span>
                <p className="text-xs text-white/70 mt-0.5">
                  Zone: {trackResult.deliveryZoneName} ({trackResult.deliveryEta}) &middot;{' '}
                  {trackResult.itemCount} items &middot; {formatNaira(trackResult.total)}
                </p>
              </div>
              <div className="text-right text-xs">
                <p className="font-semibold text-white uppercase">{trackResult.status}</p>
                <p className="text-white/65">Payment: {trackResult.paymentStatus}</p>
              </div>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-2">
              {ORDER_STATUS_SEQUENCE.map((stage, idx) => {
                const currentIdx = ORDER_STATUS_SEQUENCE.indexOf(trackResult.status);
                const reached = currentIdx >= idx;
                return (
                  <div
                    key={stage}
                    className={`p-2 border text-[10px] font-semibold uppercase tracking-[0.06em] ${
                      reached
                        ? 'border-[#F2B529] bg-[#F2B529]/15 text-[#F2B529]'
                        : 'border-white/15 text-white/45'
                    }`}
                  >
                    {stage}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Account Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E5E3DD] pb-3">
        {(
          [
            { id: 'orders', label: `Orders (${allVisibleOrders.length})`, Icon: Package },
            { id: 'wishlist', label: `Wishlist (${wishlistProducts.length})`, Icon: Heart },
            { id: 'notifications', label: `Notifications (${unreadCount})`, Icon: Bell },
            { id: 'addresses', label: `Addresses (${savedAddresses.length})`, Icon: MapPin },
            { id: 'profile', label: 'Profile & Security', Icon: UserIcon },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === tab.id
                ? 'bg-[#111113] text-[#F2B529]'
                : 'bg-white border border-[#E5E3DD] text-[#111113] hover:border-[#111113]'
            }`}
          >
            <tab.Icon className="w-3.5 h-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-5">
          {allVisibleOrders.length === 0 ? (
            <div className="bg-white border border-[#E5E3DD] p-8 text-center text-sm text-[#52525B]">
              No orders placed yet. Your completed Paystack orders and timelines will appear here.
            </div>
          ) : (
            allVisibleOrders.map((order) => (
              <article key={order.id} className="bg-white border border-[#E5E3DD] p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#F0EFEA] pb-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-lg font-bold text-[#111113]">
                        {order.orderNumber}
                      </span>
                      <span className="text-xs font-semibold uppercase tracking-[0.08em] text-[#8A5B06]">
                        {order.status}
                      </span>
                    </div>
                    <p className="text-xs text-[#71717A] mt-1">
                      {formatTimestamp(order.createdAt)} &middot; Paystack ({order.paymentMethod}):{' '}
                      <strong className="text-[#111113]">{order.paymentStatus}</strong> &middot; Ref:{' '}
                      <span className="font-mono">{order.paymentReference}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-xl font-bold text-[#111113]">
                      {formatNaira(order.total)}
                    </p>
                    <p className="text-xs text-[#71717A]">{order.deliveryZoneName}</p>
                  </div>
                </div>

                {/* Line Items */}
                <div className="divide-y divide-[#F0EFEA] text-sm">
                  {order.items.map((item, idx) => (
                    <div key={`${item.productId}-${idx}`} className="py-2.5 flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#111113]">
                          {item.name}{' '}
                          {item.variantSummary ? (
                            <span className="text-xs text-[#71717A]">({item.variantSummary})</span>
                          ) : null}
                        </p>
                        <p className="text-xs text-[#71717A]">
                          Vendor: {item.vendorName} &middot; Qty: {item.quantity} &middot; SKU: {item.sku}
                        </p>
                      </div>
                      <span className="font-mono font-semibold text-[#111113] shrink-0">
                        {formatNaira(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Order Timeline */}
                {order.timeline && order.timeline.length > 0 && (
                  <div className="bg-[#FAF9F6] border border-[#E5E3DD] p-4 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                      Order Timeline
                    </p>
                    <ul className="space-y-1.5 text-xs">
                      {order.timeline.map((t, idx) => (
                        <li key={idx} className="flex flex-wrap items-baseline justify-between gap-2">
                          <span>
                            <strong className="text-[#111113]">{t.status}:</strong> {t.note}
                          </span>
                          <span className="font-mono text-[11px] text-[#71717A]">
                            {formatTimestamp(t.timestamp)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Order Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <a
                    href={buildWhatsAppUrl(
                      `Hello Glittarz Support, I need assistance with Order ${order.orderNumber} (Status: ${order.status}).`,
                      settings.supportWhatsApp,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-[#8A5B06] hover:underline"
                  >
                    WhatsApp Order Support &rarr;
                  </a>

                  <div className="flex items-center gap-2">
                    {user && order.customerUid === user.uid && order.status === 'Pending Payment' && (
                      <button
                        type="button"
                        disabled={actionBusyId === order.id}
                        onClick={() => handleOrderAction(order, 'Cancelled', 'Cancelled by customer prior to payment')}
                        className="px-3.5 py-2 border border-[#B91C1C] text-[#B91C1C] text-xs font-semibold uppercase cursor-pointer"
                      >
                        Cancel Order
                      </button>
                    )}
                    {user && order.customerUid === user.uid && order.status === 'Delivered' && (
                      <button
                        type="button"
                        disabled={actionBusyId === order.id}
                        onClick={() =>
                          handleOrderAction(
                            order,
                            'Refund Requested',
                            'Customer submitted return/refund request within 7-day window',
                          )
                        }
                        className="px-3.5 py-2 border border-[#111113] text-[#111113] text-xs font-semibold uppercase cursor-pointer"
                      >
                        Request Refund
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* TAB: WISHLIST */}
      {activeTab === 'wishlist' && (
        <div>
          {wishlistProducts.length === 0 ? (
            <div className="bg-white border border-[#E5E3DD] p-8 text-center text-sm text-[#52525B]">
              Your wishlist is empty. Tap the heart icon on any product to save it here.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {wishlistProducts.map((product) => {
                const stock = getEffectiveProductStock(product);
                return (
                  <div key={product.id} className="bg-white border border-[#E5E3DD] flex flex-col justify-between">
                    <div>
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product.slug)}
                        className="w-full aspect-[4/3] bg-[#F2F0EB] block cursor-pointer"
                      >
                        <ProductVisual
                          src={product.images[0]}
                          alt={product.name}
                          categoryId={product.categoryId}
                          title={product.name}
                          className="w-full h-full"
                        />
                      </button>
                      <div className="p-4">
                        <p className="text-sm font-semibold text-[#111113] line-clamp-1">{product.name}</p>
                        <p className="font-mono text-sm font-bold text-[#111113] mt-1">
                          {formatNaira(getEffectiveProductPrice(product))}
                        </p>
                      </div>
                    </div>
                    <div className="px-4 pb-4 flex gap-2">
                      <button
                        type="button"
                        disabled={stock <= 0}
                        onClick={() => onQuickAddToCart(product)}
                        className="flex-1 py-2 bg-[#111113] text-white text-xs font-semibold uppercase flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" /> Add
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-label="Remove from wishlist"
                        className="px-3 py-2 border border-[#D4D2CC] hover:border-[#B91C1C] text-[#B91C1C] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: NOTIFICATIONS */}
      {activeTab === 'notifications' && (
        <div className="space-y-3">
          {!user ? (
            <div className="bg-white border border-[#E5E3DD] p-8 text-sm text-[#52525B]">
              Sign in to view real-time order and marketplace notifications.
            </div>
          ) : notifications.length === 0 ? (
            <div className="bg-white border border-[#E5E3DD] p-8 text-sm text-[#52525B]">
              No notifications yet.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 border flex items-start justify-between gap-4 ${
                  n.read ? 'bg-white border-[#E5E3DD]' : 'bg-[#FFFDF5] border-[#F2B529]'
                }`}
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#111113]">{n.title}</p>
                  <p className="text-xs text-[#52525B]">{n.body}</p>
                  <p className="text-[11px] text-[#71717A]">{formatTimestamp(n.createdAt)}</p>
                </div>
                {!n.read && (
                  <button
                    type="button"
                    onClick={async () => {
                      await markNotificationRead(n.id);
                      onRefreshAccount();
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#111113] hover:text-[#8A5B06] shrink-0 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Mark Read
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB: ADDRESSES */}
      {activeTab === 'addresses' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-6 space-y-3">
            {!user ? (
              <div className="bg-white border border-[#E5E3DD] p-6 text-sm text-[#52525B]">
                Sign in to save Nigerian delivery addresses for faster checkout.
              </div>
            ) : savedAddresses.length === 0 ? (
              <div className="bg-white border border-[#E5E3DD] p-6 text-sm text-[#52525B]">
                No saved addresses yet. Add one on the right.
              </div>
            ) : (
              savedAddresses.map((addr) => (
                <div key={addr.id} className="bg-white border border-[#E5E3DD] p-4 flex justify-between gap-4">
                  <div className="text-xs space-y-1">
                    <p className="font-semibold text-sm text-[#111113]">
                      {addr.label} — {addr.recipientName}
                    </p>
                    <p className="text-[#52525B]">
                      {addr.street}, {addr.city}
                    </p>
                    {addr.landmark && <p className="text-[#71717A]">Landmark: {addr.landmark}</p>}
                    <p className="font-mono text-[#71717A]">{addr.phone}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteUserAddress(user.uid, addr.id);
                      onRefreshAccount();
                    }}
                    className="text-[#B91C1C] hover:opacity-75 p-1 cursor-pointer self-start"
                    aria-label="Delete address"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>

          {user && (
            <form onSubmit={handleAddAddress} className="lg:col-span-6 bg-white border border-[#E5E3DD] p-5 space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113]">
                Add Delivery Address
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={addrLabel}
                  onChange={(e) => setAddrLabel(e.target.value)}
                  placeholder="Label (Home / Office)"
                  className="border border-[#D4D2CC] px-3 py-2 text-xs"
                />
                <input
                  value={addrRecipient}
                  onChange={(e) => setAddrRecipient(e.target.value)}
                  placeholder="Recipient Name"
                  className="border border-[#D4D2CC] px-3 py-2 text-xs"
                />
                <input
                  value={addrPhone}
                  onChange={(e) => setAddrPhone(e.target.value)}
                  placeholder="Phone Number"
                  className="border border-[#D4D2CC] px-3 py-2 text-xs"
                />
                <select
                  value={addrZoneId}
                  onChange={(e) => setAddrZoneId(e.target.value)}
                  className="border border-[#D4D2CC] px-3 py-2 text-xs bg-white"
                >
                  {deliveryZones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </div>
              <input
                value={addrStreet}
                onChange={(e) => setAddrStreet(e.target.value)}
                placeholder="Street Address *"
                className="w-full border border-[#D4D2CC] px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  value={addrCity}
                  onChange={(e) => setAddrCity(e.target.value)}
                  placeholder="City *"
                  className="border border-[#D4D2CC] px-3 py-2 text-xs"
                />
                <input
                  value={addrLandmark}
                  onChange={(e) => setAddrLandmark(e.target.value)}
                  placeholder="Nearest Landmark"
                  className="border border-[#D4D2CC] px-3 py-2 text-xs"
                />
              </div>
              {addrMsg && <p className="text-xs text-[#8A5B06]">{addrMsg}</p>}
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
              >
                Save Address
              </button>
            </form>
          )}
        </div>
      )}

      {/* TAB: PROFILE & PASSWORD SECURITY */}
      {activeTab === 'profile' && (
        <div>
          {!user ? (
            <div className="max-w-lg bg-white border border-[#E5E3DD] p-6 space-y-4">
              <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                Profile &amp; Account Security
              </h2>
              <p className="text-sm text-[#52525B] leading-relaxed">
                Sign in with Google or create an Email &amp; Password account to manage your display
                name, Nigerian phone number, delivery addresses, and login security.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
              >
                Sign In / Create Account
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Customer Profile Details */}
              <div className="lg:col-span-6 bg-white border border-[#E5E3DD] p-6 space-y-5">
                <div className="flex items-center gap-4 pb-4 border-b border-[#F0EFEA]">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={displayName || 'Customer profile photo'}
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 rounded-full object-cover border border-[#E5E3DD] shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-full bg-[#111113] text-[#F2B529] font-display text-2xl font-bold flex items-center justify-center shrink-0">
                      {(displayName || user.email || 'U').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="font-display text-2xl font-semibold uppercase text-[#111113] truncate">
                      {displayName || user.displayName || 'Glittarz Member'}
                    </h2>
                    <p className="text-xs text-[#71717A] truncate">{user.email}</p>
                    <p className="text-[11px] text-[#52525B] mt-1">
                      Sign-in methods:{' '}
                      <strong className="text-[#111113]">
                        {[
                          hasGoogleProvider ? 'Google' : null,
                          hasPasswordProvider ? 'Email & Password' : null,
                        ]
                          .filter(Boolean)
                          .join(' · ') || 'Active'}
                      </strong>
                    </p>
                  </div>
                </div>

                <form onSubmit={handleProfileSave} className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#71717A] block mb-1">
                      Full / Display Name
                    </label>
                    <input
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm focus:outline-none focus:border-[#111113]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#71717A] block mb-1">
                      Nigerian Phone Number (for Delivery &amp; WhatsApp Updates)
                    </label>
                    <input
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0803 123 4567"
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm focus:outline-none focus:border-[#111113]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#71717A] block mb-1">
                      Account Email {user.emailVerified ? '· Verified' : ''}
                    </label>
                    <input
                      value={user.email || ''}
                      disabled
                      className="w-full border border-[#E5E3DD] bg-[#F5F4F0] px-3 py-2 text-sm text-[#71717A]"
                    />
                  </div>
                  {profileError && <p className="text-xs text-[#B91C1C] font-medium">{profileError}</p>}
                  {profileSavedMsg && (
                    <p className="text-xs text-[#15803D] font-semibold">{profileSavedMsg}</p>
                  )}
                  <button
                    type="submit"
                    disabled={savingProfile}
                    className="px-5 py-2.5 bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] text-xs font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {savingProfile ? 'Saving...' : 'Update Profile'}
                  </button>
                </form>
              </div>

              {/* Right Column: Password & Sign-In Security */}
              <div className="lg:col-span-6 bg-white border border-[#E5E3DD] p-6 space-y-5">
                <div className="pb-4 border-b border-[#F0EFEA] space-y-1">
                  <div className="flex items-center gap-2 text-[#111113]">
                    <ShieldCheck className="w-5 h-5 text-[#8A5B06]" />
                    <h2 className="font-display text-2xl font-semibold uppercase">
                      Password &amp; Sign-In Security
                    </h2>
                  </div>
                  <p className="text-xs text-[#52525B] leading-relaxed">
                    {hasGoogleProvider && !hasPasswordProvider
                      ? 'You signed in with Google, so Google protects your password automatically. You can optionally set a Glittarz password below if you also want to sign in with email and password.'
                      : 'Update your Glittarz password or send a secure password reset link to your email.'}
                  </p>
                </div>

                <form onSubmit={handleSetOrChangePassword} className="space-y-3.5">
                  {hasPasswordProvider && (
                    <div>
                      <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#71717A] block mb-1">
                        Current Password
                      </label>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showPasswords ? 'text' : 'password'}
                          value={currentPassword}
                          onChange={(e) => setCurrentPassword(e.target.value)}
                          placeholder="Enter current password"
                          autoComplete="current-password"
                          className="w-full border border-[#D4D2CC] pl-9 pr-10 py-2 text-sm focus:outline-none focus:border-[#111113]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#71717A] block mb-1">
                      {hasPasswordProvider ? 'New Password' : 'Create Glittarz Password (Optional)'}
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPasswords ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        autoComplete="new-password"
                        className="w-full border border-[#D4D2CC] pl-9 pr-10 py-2 text-sm focus:outline-none focus:border-[#111113]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPasswords((v) => !v)}
                        aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#71717A] hover:text-[#111113] cursor-pointer"
                      >
                        {showPasswords ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold uppercase tracking-[0.1em] text-[#71717A] block mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      autoComplete="new-password"
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm focus:outline-none focus:border-[#111113]"
                    />
                  </div>

                  {securityError && (
                    <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B] leading-relaxed">
                      {securityError}
                    </div>
                  )}
                  {securitySuccess && (
                    <div className="p-3 bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534] leading-relaxed">
                      {securitySuccess}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="submit"
                      disabled={securityBusy}
                      className="px-5 py-2.5 bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] text-xs font-semibold uppercase tracking-[0.1em] transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {securityBusy
                        ? 'Updating...'
                        : hasPasswordProvider
                          ? 'Change Password'
                          : 'Set Account Password'}
                    </button>

                    {hasPasswordProvider && (
                      <button
                        type="button"
                        disabled={securityBusy}
                        onClick={handleSendResetEmail}
                        className="px-4 py-2.5 border border-[#111113] text-[#111113] hover:bg-[#FAF9F6] text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer disabled:opacity-50"
                      >
                        Send Reset Email
                      </button>
                    )}

                    {!hasGoogleProvider && (
                      <button
                        type="button"
                        disabled={securityBusy}
                        onClick={handleLinkGoogle}
                        className="px-4 py-2.5 border border-[#111113] text-[#111113] hover:bg-[#FAF9F6] text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer disabled:opacity-50"
                      >
                        Connect Google Account
                      </button>
                    )}
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
