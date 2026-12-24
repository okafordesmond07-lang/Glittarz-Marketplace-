import { User } from 'firebase/auth';
import {
  Check,
  Copy,
  Share2,
  ShieldAlert,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  enrollOrUpdateReseller,
  fetchCommissions,
  fetchPayouts,
  requestPayout,
} from '../services/marketplaceService';
import {
  buildWhatsAppUrl,
  Commission,
  formatNaira,
  formatTimestamp,
  getEffectiveProductPrice,
  MarketplaceSettings,
  Payout,
  Product,
  Reseller,
  ResellerModel,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface ResellerViewProps {
  user: User | null;
  myResellerProfile: Reseller | null;
  products: Product[];
  settings: MarketplaceSettings;
  onSignIn: () => void;
  onResellerUpdated: () => void;
}

export function ResellerView({
  user,
  myResellerProfile,
  products,
  settings,
  onSignIn,
  onResellerUpdated,
}: ResellerViewProps) {
  const [displayName, setDisplayName] = useState(
    myResellerProfile?.displayName || user?.displayName || '',
  );
  const [phone, setPhone] = useState(myResellerProfile?.phone || '');
  const [referralCode, setReferralCode] = useState(
    myResellerProfile?.referralCode ||
      `GLZ${(user?.displayName || 'PRO').replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 5)}`,
  );
  const [model, setModel] = useState<ResellerModel>(myResellerProfile?.model || 'commission');
  const [bankDetails, setBankDetails] = useState(myResellerProfile?.bankDetails || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errMsg, setErrMsg] = useState('');

  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [payoutAmount, setPayoutAmount] = useState('');
  const [payoutNote, setPayoutNote] = useState('');
  const [copiedKey, setCopiedKey] = useState('');

  useEffect(() => {
    if (myResellerProfile) {
      setDisplayName(myResellerProfile.displayName);
      setPhone(myResellerProfile.phone);
      setReferralCode(myResellerProfile.referralCode);
      setModel(myResellerProfile.model);
      setBankDetails(myResellerProfile.bankDetails);
    }
  }, [myResellerProfile]);

  const loadLedger = async (uid: string) => {
    const [comms, pays] = await Promise.all([fetchCommissions(uid), fetchPayouts(uid)]);
    setCommissions(comms);
    setPayouts(pays);
  };

  useEffect(() => {
    if (user && myResellerProfile) {
      void loadLedger(user.uid);
    }
  }, [user, myResellerProfile]);

  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'Approved' && p.price > 0),
    [products],
  );

  const handleSaveReseller = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setErrMsg('');
    setFeedback('');
    setSaving(true);
    try {
      await enrollOrUpdateReseller({
        uid: user.uid,
        displayName: displayName.trim() || user.displayName || 'Glittarz Reseller',
        email: user.email || '',
        phone,
        referralCode,
        model,
        bankDetails,
        isNew: !myResellerProfile,
      });
      setFeedback(
        myResellerProfile
          ? 'Reseller profile & payout details updated.'
          : 'Welcome to the Glittarz Reseller Program! Your referral links are now active.',
      );
      onResellerUpdated();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save reseller profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleRequestPayout = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !myResellerProfile) return;
    const amt = Math.round(Number(payoutAmount || 0));
    if (amt <= 0) {
      setErrMsg('Enter a valid payout amount in Naira.');
      return;
    }
    if (!myResellerProfile.bankDetails || myResellerProfile.bankDetails.trim().length < 4) {
      setErrMsg('Add your Nigerian bank account details in your reseller profile first.');
      return;
    }
    setErrMsg('');
    try {
      await requestPayout({
        payeeUid: user.uid,
        payeeType: 'reseller',
        payeeName: myResellerProfile.displayName,
        amount: amt,
        bankDetails: myResellerProfile.bankDetails,
        note: payoutNote,
      });
      setPayoutAmount('');
      setPayoutNote('');
      setFeedback('Payout request submitted for Glittarz Admin approval.');
      await loadLedger(user.uid);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to submit payout request.');
    }
  };

  const copyLink = async (link: string, key: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(''), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const computeProductEarning = (prod: Product, resModel: ResellerModel) => {
    const selling = getEffectiveProductPrice(prod);
    if (resModel === 'margin' && prod.resellerApprovedPrice > 0 && selling > prod.resellerApprovedPrice) {
      return selling - prod.resellerApprovedPrice;
    }
    const pct = prod.resellerCommissionPercent || settings.defaultResellerCommissionPercent || 8;
    return Math.round((selling * pct) / 100);
  };

  const storefrontReferralUrl = myResellerProfile
    ? `${window.location.origin}${window.location.pathname}?ref=${encodeURIComponent(myResellerProfile.referralCode)}`
    : '';

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="border-b border-[#E5E3DD] pb-6">
        <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
          Affiliate &amp; Margin Partner Network
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-[#111113] mt-1">
          Glittarz Reseller Dashboard
        </h1>
        <p className="text-sm text-[#52525B] mt-2 max-w-2xl">
          Promote approved Glittarz products via unique shareable referral links and earn verified
          Naira commissions (Model A) or approved reseller price margins (Model B).
        </p>
      </div>

      {!user ? (
        <div className="bg-white border border-[#E5E3DD] p-8 sm:p-10 text-center space-y-4">
          <TrendingUp className="w-10 h-10 text-[#8A5B06] mx-auto" />
          <h2 className="font-display text-3xl font-bold uppercase text-[#111113]">
            Sign In to Activate Your Reseller Code
          </h2>
          <p className="text-sm text-[#52525B] max-w-lg mx-auto">
            Enroll once to choose Model A (Commission) or Model B (Price Margin), share product
            links on WhatsApp or social channels, and track payouts transparently.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="px-6 py-3 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      ) : (
        <div className="space-y-10">
          {errMsg && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-3.5 text-xs">
              {errMsg}
            </div>
          )}
          {feedback && (
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] p-3.5 text-xs">
              {feedback}
            </div>
          )}

          {/* KPI Strip if enrolled */}
          {myResellerProfile && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-[#000000] text-white p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#DFBA6B]">
                  Your Referral Code
                </p>
                <p className="font-mono text-2xl font-bold text-[#F2B529]">
                  {myResellerProfile.referralCode}
                </p>
                <button
                  type="button"
                  onClick={() => copyLink(storefrontReferralUrl, 'storefront')}
                  className="text-xs text-white/80 hover:text-[#F2B529] inline-flex items-center gap-1 pt-1 cursor-pointer"
                >
                  {copiedKey === 'storefront' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedKey === 'storefront' ? 'Storefront Link Copied' : 'Copy Storefront Link'}
                </button>
              </div>

              <div className="bg-white border border-[#E5E3DD] p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#71717A]">Total Earned</p>
                <p className="font-mono text-2xl font-bold text-[#111113]">
                  {formatNaira(myResellerProfile.totalEarned)}
                </p>
                <p className="text-xs text-[#52525B]">
                  Model: {myResellerProfile.model === 'commission' ? 'A (Commission %)' : 'B (Price Margin)'}
                </p>
              </div>

              <div className="bg-white border border-[#E5E3DD] p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
                  Pending Payout Balance
                </p>
                <p className="font-mono text-2xl font-bold text-[#8A5B06]">
                  {formatNaira(myResellerProfile.pendingBalance)}
                </p>
                <p className="text-xs text-[#52525B]">{commissions.length} attributed orders</p>
              </div>

              <div className="bg-white border border-[#E5E3DD] p-5 space-y-1">
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
                  Total Paid Out
                </p>
                <p className="font-mono text-2xl font-bold text-[#15803D]">
                  {formatNaira(myResellerProfile.paidOutTotal)}
                </p>
                <p className="text-xs text-[#52525B]">{payouts.length} payout requests</p>
              </div>
            </div>
          )}

          {/* Enrollment / Settings & Payout Request */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={handleSaveReseller}
              className="lg:col-span-7 bg-white border border-[#E5E3DD] p-6 space-y-4"
            >
              <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                {myResellerProfile ? 'Reseller Profile & Model Settings' : 'Enroll as a Glittarz Reseller'}
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                    Full Name / Brand Name
                  </label>
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                    Phone / WhatsApp
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08012345678"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                    Unique Referral Code
                  </label>
                  <input
                    value={referralCode}
                    disabled={Boolean(myResellerProfile)}
                    onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
                    placeholder="e.g. GLZCHIDI"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm font-mono uppercase disabled:bg-[#F5F4F0]"
                  />
                </div>
                <div>
                  <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                    Earning Model
                  </label>
                  <select
                    value={model}
                    onChange={(e) => setModel(e.target.value as ResellerModel)}
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm bg-white"
                  >
                    <option value="commission">Model A — Commission Based (% per sale)</option>
                    <option value="margin">Model B — Approved Price Margin</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                  Nigerian Bank Payout Details (Bank Name, Account Number, Account Name)
                </label>
                <input
                  value={bankDetails}
                  onChange={(e) => setBankDetails(e.target.value)}
                  placeholder="e.g. GTBank · 0123456789 · Chidi Okafor"
                  className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-6 py-3 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
              >
                {saving
                  ? 'Saving...'
                  : myResellerProfile
                  ? 'Save Reseller Settings'
                  : 'Activate Reseller Account'}
              </button>
            </form>

            {/* Payout Request & Anti-Fraud Safeguards */}
            <div className="lg:col-span-5 space-y-5">
              {myResellerProfile && (
                <form
                  onSubmit={handleRequestPayout}
                  className="bg-white border border-[#E5E3DD] p-6 space-y-3"
                >
                  <h3 className="font-display text-2xl font-semibold uppercase text-[#111113] flex items-center gap-2">
                    <Wallet className="w-5 h-5 text-[#8A5B06]" /> Request Payout
                  </h3>
                  <p className="text-xs text-[#52525B]">
                    Available approved balance:{' '}
                    <strong className="font-mono text-[#111113]">
                      {formatNaira(myResellerProfile.pendingBalance)}
                    </strong>
                  </p>
                  <input
                    type="number"
                    min={1000}
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="Amount in Naira (₦)"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-sm font-mono"
                  />
                  <input
                    value={payoutNote}
                    onChange={(e) => setPayoutNote(e.target.value)}
                    placeholder="Optional note for Finance team"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-xs"
                  />
                  <button
                    type="submit"
                    className="w-full py-2.5 bg-[#F2B529] text-[#000000] text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#DFBA6B] cursor-pointer"
                  >
                    Submit Payout Request
                  </button>
                </form>
              )}

              <div className="bg-[#111113] text-white p-5 space-y-2 text-xs">
                <p className="font-semibold uppercase tracking-[0.12em] text-[#F2B529] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4" /> Attribution &amp; Anti-Fraud Policy
                </p>
                <p className="text-white/75 leading-relaxed">
                  Commissions are recorded once per verified Paid order. Self-referrals (buying
                  through your own referral code) and duplicate commission claims are strictly
                  blocked at the database security rules level.
                </p>
              </div>
            </div>
          </div>

          {/* Approved Product Promo Catalog */}
          {myResellerProfile && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase text-[#111113]">
                Promote Approved Products ({approvedProducts.length})
              </h2>
              {approvedProducts.length === 0 ? (
                <div className="bg-white border border-[#E5E3DD] p-8 text-sm text-[#52525B]">
                  Approved products will appear here with instant referral links as soon as Glittarz
                  Administrators publish priced inventory.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {approvedProducts.map((prod) => {
                    const estEarn = computeProductEarning(prod, myResellerProfile.model);
                    const prodLink = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(prod.slug)}&ref=${encodeURIComponent(myResellerProfile.referralCode)}`;
                    return (
                      <div key={prod.id} className="bg-white border border-[#E5E3DD] flex flex-col justify-between">
                        <div>
                          <div className="aspect-[4/3] bg-[#F2F0EB]">
                            <ProductVisual
                              src={prod.images[0]}
                              alt={prod.name}
                              categoryId={prod.categoryId}
                              title={prod.name}
                              className="w-full h-full"
                            />
                          </div>
                          <div className="p-4 space-y-1.5">
                            <p className="text-sm font-semibold text-[#111113] line-clamp-1">
                              {prod.name}
                            </p>
                            <div className="flex justify-between text-xs">
                              <span className="text-[#71717A]">Selling Price</span>
                              <span className="font-mono font-bold text-[#111113]">
                                {formatNaira(getEffectiveProductPrice(prod))}
                              </span>
                            </div>
                            <div className="flex justify-between text-xs">
                              <span className="text-[#15803D] font-medium">Your Est. Earning</span>
                              <span className="font-mono font-bold text-[#15803D]">
                                {formatNaira(estEarn)}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="px-4 pb-4 flex gap-2">
                          <button
                            type="button"
                            onClick={() => copyLink(prodLink, prod.id)}
                            className="flex-1 py-2 bg-[#111113] text-[#F2B529] text-[11px] font-semibold uppercase flex items-center justify-center gap-1 cursor-pointer"
                          >
                            {copiedKey === prod.id ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedKey === prod.id ? 'Copied' : 'Copy Link'}
                          </button>
                          <a
                            href={buildWhatsAppUrl(
                              `Order ${prod.name} (${formatNaira(getEffectiveProductPrice(prod))}) on Glittarz Marketplace: ${prodLink}`,
                              settings.supportWhatsApp,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-3 py-2 border border-[#D4D2CC] hover:border-[#111113] flex items-center justify-center"
                            aria-label="Share referral link on WhatsApp"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Attributed Commissions & Payout History */}
          {myResellerProfile && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
                <h3 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                  Attributed Commissions ({commissions.length})
                </h3>
                {commissions.length === 0 ? (
                  <p className="text-xs text-[#52525B]">No referred orders recorded yet.</p>
                ) : (
                  <div className="divide-y divide-[#F0EFEA] text-xs">
                    {commissions.map((c) => (
                      <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-bold text-[#111113]">{c.orderNumber}</p>
                          <p className="text-[#71717A]">{formatTimestamp(c.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-[#15803D]">
                            +{formatNaira(c.commissionAmount)}
                          </p>
                          <p className="uppercase text-[10px] font-semibold text-[#8A5B06]">
                            {c.status}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
                <h3 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                  Payout History ({payouts.length})
                </h3>
                {payouts.length === 0 ? (
                  <p className="text-xs text-[#52525B]">No payout requests submitted yet.</p>
                ) : (
                  <div className="divide-y divide-[#F0EFEA] text-xs">
                    {payouts.map((p) => (
                      <div key={p.id} className="py-2.5 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-[#111113]">{p.bankDetails}</p>
                          <p className="text-[#71717A]">{formatTimestamp(p.createdAt)}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono font-bold text-[#111113]">
                            {formatNaira(p.amount)}
                          </p>
                          <p className="uppercase text-[10px] font-semibold text-[#8A5B06]">
                            {p.status}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
