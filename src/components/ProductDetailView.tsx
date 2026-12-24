import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Heart,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { fetchProductReviews, submitProductReview } from '../services/marketplaceService';
import {
  buildWhatsAppUrl,
  Category,
  DeliveryZone,
  formatNaira,
  formatTimestamp,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  MarketplaceSettings,
  Product,
  ProductReview,
  ProductVariant,
  Reseller,
  Vendor,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface ProductDetailViewProps {
  product: Product;
  category?: Category;
  vendor?: Vendor;
  relatedProducts: Product[];
  deliveryZones: DeliveryZone[];
  settings: MarketplaceSettings;
  user: User | null;
  myResellerProfile: Reseller | null;
  wishlistIds: string[];
  onBackToShop: () => void;
  onSelectProduct: (slug: string) => void;
  onSelectVendor: (slug: string) => void;
  onAddToCart: (product: Product, variant: ProductVariant | null, quantity: number) => void;
  onToggleWishlist: (productId: string) => void;
  onSignIn: () => void;
}

export function ProductDetailView({
  product,
  category,
  vendor,
  relatedProducts,
  deliveryZones,
  settings,
  user,
  myResellerProfile,
  wishlistIds,
  onBackToShop,
  onSelectProduct,
  onSelectVendor,
  onAddToCart,
  onToggleWishlist,
  onSignIn,
}: ProductDetailViewProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>(() => {
    const firstAvail = product.variants.find((v) => v.available && v.stock > 0);
    return firstAvail?.id || product.variants[0]?.id || '';
  });
  const [quantity, setQuantity] = useState(1);
  const [selectedZoneId, setSelectedZoneId] = useState(deliveryZones[0]?.id || '');
  const [copiedType, setCopiedType] = useState<'url' | 'ref' | null>(null);

  // Customer Reviews State
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState('');

  useEffect(() => {
    setActiveImageIdx(0);
    const firstAvail = product.variants.find((v) => v.available && v.stock > 0);
    setSelectedVariantId(firstAvail?.id || product.variants[0]?.id || '');
    setQuantity(1);
    setReviewMessage('');
    let active = true;
    setReviewsLoading(true);
    fetchProductReviews(product.id, false)
      .then((list) => {
        if (active) setReviews(list);
      })
      .finally(() => {
        if (active) setReviewsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [product]);

  const selectedVariant = useMemo(
    () => product.variants.find((v) => v.id === selectedVariantId) || null,
    [product.variants, selectedVariantId],
  );

  const effectivePrice = getEffectiveProductPrice(product, selectedVariant?.id);
  const effectiveStock = getEffectiveProductStock(product, selectedVariant?.id);
  const effectiveSku = selectedVariant?.sku || product.sku;
  const discountPct =
    product.compareAtPrice > effectivePrice
      ? Math.round(((product.compareAtPrice - effectivePrice) / product.compareAtPrice) * 100)
      : 0;
  const wished = wishlistIds.includes(product.id);

  const galleryImages = useMemo(() => {
    const imgs = [...product.images];
    if (selectedVariant?.image && !imgs.includes(selectedVariant.image)) {
      imgs.unshift(selectedVariant.image);
    }
    return imgs;
  }, [product.images, selectedVariant]);

  const activeZone = deliveryZones.find((z) => z.id === selectedZoneId) || deliveryZones[0];

  const shareUrl = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(product.slug)}`;
  const resellerShareUrl = myResellerProfile
    ? `${shareUrl}&ref=${encodeURIComponent(myResellerProfile.referralCode)}`
    : '';

  const copyLink = async (text: string, type: 'url' | 'ref') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2200);
    } catch {
      // Fallback ignored gracefully
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (commentInput.trim().length < 3) {
      setReviewMessage('Please enter at least 3 characters for your review.');
      return;
    }
    setSubmittingReview(true);
    setReviewMessage('');
    try {
      const created = await submitProductReview({
        product,
        userId: user.uid,
        authorName: user.displayName || user.email?.split('@')[0] || 'Verified Shopper',
        rating: ratingInput,
        comment: commentInput,
      });
      setReviews((prev) => [created, ...prev]);
      setCommentInput('');
      setRatingInput(5);
      setReviewMessage('Thank you! Your product review has been published.');
    } catch (err) {
      setReviewMessage(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 space-y-14">
      {/* Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E3DD] pb-4">
        <button
          type="button"
          onClick={onBackToShop}
          className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#111113] hover:text-[#8A5B06] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Catalogue
        </button>
        <div className="text-xs text-[#71717A] flex items-center gap-2">
          <span>{category?.name || 'Marketplace'}</span>
          {product.subcategory && (
            <>
              <span>/</span>
              <span>{product.subcategory}</span>
            </>
          )}
          <span>/</span>
          <span className="font-mono text-[#111113]">{effectiveSku}</span>
        </div>
      </div>

      {/* Top Two-Column PDP Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Image Gallery */}
        <div className="lg:col-span-6 space-y-3">
          <div className="aspect-square bg-[#F2F0EB] border border-[#E5E3DD] overflow-hidden">
            <ProductVisual
              src={galleryImages[activeImageIdx]}
              alt={product.name}
              categoryId={product.categoryId}
              title={product.name}
              sku={effectiveSku}
              className="w-full h-full"
            />
          </div>
          {galleryImages.length > 1 && (
            <div className="grid grid-cols-5 gap-2">
              {galleryImages.map((img, idx) => (
                <button
                  key={`${img.slice(0, 24)}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-square border overflow-hidden cursor-pointer ${
                    idx === activeImageIdx ? 'border-[#111113] ring-1 ring-[#111113]' : 'border-[#E5E3DD]'
                  }`}
                >
                  <img src={img} alt={`${product.name} view ${idx + 1}`} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Product Details & Purchase Controls */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#8A5B06]">
                {product.brand || 'Glittarz Verified'}
              </span>
              <span
                className={`text-xs font-semibold uppercase tracking-[0.1em] ${
                  effectiveStock > 0 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                }`}
              >
                {effectiveStock > 0 ? `${effectiveStock} units available` : 'Out of Stock'}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase text-[#111113] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-center gap-4 text-xs text-[#52525B] pt-1">
              <span className="font-mono">SKU: {effectiveSku}</span>
              <span className="inline-flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-[#F2B529] text-[#F2B529]" />
                <span className="font-mono font-semibold text-[#111113]">
                  {reviews.length > 0
                    ? (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length).toFixed(1)
                    : product.averageRating > 0
                    ? product.averageRating.toFixed(1)
                    : 'New'}
                </span>
                <span>({reviews.length || product.reviewCount} reviews)</span>
              </span>
            </div>
          </div>

          {/* Pricing Block */}
          <div className="bg-white border border-[#E5E3DD] p-5 flex flex-wrap items-baseline justify-between gap-4">
            <div className="flex items-baseline gap-3">
              <span className="font-mono text-3xl font-bold text-[#111113] tabular-nums">
                {formatNaira(effectivePrice)}
              </span>
              {product.compareAtPrice > effectivePrice && (
                <>
                  <span className="font-mono text-sm text-[#71717A] line-through tabular-nums">
                    {formatNaira(product.compareAtPrice)}
                  </span>
                  <span className="font-mono text-xs font-bold bg-[#000000] text-[#F2B529] px-2 py-0.5">
                    SAVE {discountPct}%
                  </span>
                </>
              )}
            </div>
            <span className="text-xs text-[#52525B]">VAT &amp; Glittarz inspection included</span>
          </div>

          <p className="text-sm text-[#3F3F46] leading-relaxed">{product.description}</p>

          {/* Variations Selector */}
          {product.variants.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold uppercase tracking-[0.12em] text-[#111113]">
                  Select Variation
                </span>
                {selectedVariant && (
                  <span className="text-[#52525B]">
                    {selectedVariant.label} ({selectedVariant.stock} left)
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {product.variants.map((variant) => {
                  const isSelected = variant.id === selectedVariantId;
                  const out = !variant.available || variant.stock <= 0;
                  const vPrice = Math.max(0, product.price + (variant.priceAdjustment || 0));
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`p-3 border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#111113] bg-[#111113] text-white'
                          : out
                          ? 'border-[#E5E3DD] bg-[#F5F4F0] text-[#71717A]'
                          : 'border-[#D4D2CC] bg-white hover:border-[#111113] text-[#111113]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold">{variant.label}</span>
                        <span className="font-mono text-xs tabular-nums">{formatNaira(vPrice)}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] mt-1 opacity-75">
                        <span className="font-mono">{variant.sku}</span>
                        <span>{out ? 'Unavailable' : `${variant.stock} in stock`}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <div className="inline-flex items-center border border-[#D4D2CC] bg-white">
              <button
                type="button"
                disabled={quantity <= 1 || effectiveStock <= 0}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="px-3.5 py-3 hover:bg-[#F2F0EB] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="px-5 font-mono text-sm font-semibold tabular-nums">{quantity}</span>
              <button
                type="button"
                disabled={quantity >= effectiveStock || effectiveStock <= 0}
                onClick={() => setQuantity((q) => Math.min(effectiveStock, q + 1))}
                aria-label="Increase quantity"
                className="px-3.5 py-3 hover:bg-[#F2F0EB] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={effectiveStock <= 0}
              onClick={() => onAddToCart(product, selectedVariant, quantity)}
              className={`flex-1 py-3 px-6 text-xs font-semibold uppercase tracking-[0.12em] flex items-center justify-center gap-2 transition-colors ${
                effectiveStock > 0
                  ? 'bg-[#F2B529] text-[#000000] hover:bg-[#DFBA6B] cursor-pointer'
                  : 'bg-[#E5E3DD] text-[#71717A] cursor-not-allowed'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              {effectiveStock > 0
                ? `Add to Bag — ${formatNaira(effectivePrice * quantity)}`
                : 'Currently Out of Stock'}
            </button>

            <button
              type="button"
              onClick={() => onToggleWishlist(product.id)}
              aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
              className="px-4 py-3 border border-[#111113] bg-white hover:bg-[#F2F0EB] flex items-center justify-center cursor-pointer"
            >
              <Heart className={`w-4 h-4 ${wished ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#111113]'}`} />
            </button>
          </div>

          {/* Share & Reseller Referral Link Bar */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#E5E3DD] text-xs">
            <button
              type="button"
              onClick={() => copyLink(shareUrl, 'url')}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D4D2CC] bg-white hover:border-[#111113] font-medium cursor-pointer"
            >
              {copiedType === 'url' ? <Check className="w-3.5 h-3.5 text-[#15803D]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedType === 'url' ? 'Product Link Copied' : 'Copy Product URL'}
            </button>

            <a
              href={buildWhatsAppUrl(
                `Check out ${product.name} (${formatNaira(effectivePrice)}) on Glittarz Marketplace: ${resellerShareUrl || shareUrl}`,
                settings.supportWhatsApp,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#D4D2CC] bg-white hover:border-[#111113] font-medium"
            >
              <Share2 className="w-3.5 h-3.5" /> Share / Ask on WhatsApp
            </a>

            {myResellerProfile && (
              <button
                type="button"
                onClick={() => copyLink(resellerShareUrl, 'ref')}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-[#111113] text-[#F2B529] font-semibold cursor-pointer"
              >
                {copiedType === 'ref' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedType === 'ref'
                  ? 'Reseller Link Copied!'
                  : `Copy Reseller Link (${product.resellerCommissionPercent}% comm.)`}
              </button>
            )}
          </div>

          {/* Delivery Estimator & Vendor Attribution */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-white border border-[#E5E3DD] p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A] flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#8A5B06]" /> Delivery Estimate
              </p>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full border border-[#D4D2CC] px-2.5 py-1.5 text-xs bg-white"
              >
                {deliveryZones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} — {formatNaira(z.fee)}
                  </option>
                ))}
              </select>
              {activeZone && (
                <p className="text-xs text-[#52525B]">
                  ETA: <strong className="text-[#111113]">{activeZone.eta}</strong> ({activeZone.areas})
                </p>
              )}
            </div>

            <div className="bg-white border border-[#E5E3DD] p-4 space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A] flex items-center gap-1.5">
                <Store className="w-3.5 h-3.5 text-[#8A5B06]" /> Supplied By
              </p>
              <p className="text-sm font-semibold text-[#111113]">
                {vendor?.name || product.vendorName || 'Glittarz Direct'}
              </p>
              <p className="text-xs text-[#52525B]">
                {vendor?.location || 'Lagos, Nigeria'} &middot;{' '}
                {vendor?.fulfilmentWindow || 'Verified dispatch'}
              </p>
              {vendor && (
                <button
                  type="button"
                  onClick={() => onSelectVendor(vendor.slug)}
                  className="text-xs font-semibold text-[#8A5B06] hover:underline cursor-pointer"
                >
                  Visit Vendor Storefront &rarr;
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Specifications & Customer Reviews */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 pt-8 border-t border-[#E5E3DD]">
        {/* Specs Table */}
        <div className="lg:col-span-5 space-y-4">
          <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
            Product Specifications
          </h2>
          <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-sm">
            <div className="grid grid-cols-2 px-4 py-3">
              <span className="text-[#71717A]">Brand</span>
              <span className="font-medium text-[#111113]">{product.brand || 'Glittarz Curated'}</span>
            </div>
            <div className="grid grid-cols-2 px-4 py-3">
              <span className="text-[#71717A]">Category</span>
              <span className="font-medium text-[#111113]">
                {category?.name || product.categoryId}
                {product.subcategory ? ` / ${product.subcategory}` : ''}
              </span>
            </div>
            {product.weightKg > 0 && (
              <div className="grid grid-cols-2 px-4 py-3">
                <span className="text-[#71717A]">Weight</span>
                <span className="font-mono text-[#111113]">{product.weightKg} kg</span>
              </div>
            )}
            {product.dimensions && (
              <div className="grid grid-cols-2 px-4 py-3">
                <span className="text-[#71717A]">Dimensions</span>
                <span className="font-mono text-[#111113]">{product.dimensions}</span>
              </div>
            )}
            {product.specs.map((s, idx) => (
              <div key={`${s.key}-${idx}`} className="grid grid-cols-2 px-4 py-3">
                <span className="text-[#71717A]">{s.key}</span>
                <span className="font-medium text-[#111113]">{s.value}</span>
              </div>
            ))}
          </div>

          <div className="bg-[#111113] text-white p-5 space-y-2 text-xs">
            <p className="font-semibold uppercase tracking-[0.12em] text-[#F2B529] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Glittarz Buyer Protection
            </p>
            <p className="text-white/75 leading-relaxed">
              Paystack payments are confirmed server-side before order dispatch. Eligible returns are
              handled within 7 days of delivery through your Glittarz Orders dashboard.
            </p>
          </div>
        </div>

        {/* Customer Reviews & Ratings */}
        <div className="lg:col-span-7 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
              Customer Reviews ({reviews.length})
            </h2>
          </div>

          {/* Review Submission Form */}
          <div className="bg-white border border-[#E5E3DD] p-5 space-y-4">
            <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-[#111113]">
              Write a Product Review
            </h3>
            {user ? (
              <form onSubmit={handleReviewSubmit} className="space-y-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#52525B]">Rating:</span>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRatingInput(star)}
                      aria-label={`Rate ${star} stars`}
                      className="cursor-pointer p-0.5"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          star <= ratingInput
                            ? 'fill-[#F2B529] text-[#F2B529]'
                            : 'text-[#D4D2CC]'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="font-mono text-xs text-[#111113] ml-1">{ratingInput}/5</span>
                </div>
                <textarea
                  rows={3}
                  value={commentInput}
                  onChange={(e) => setCommentInput(e.target.value)}
                  placeholder="Share product quality, fit, delivery speed, or helpful tips for other buyers..."
                  className="w-full border border-[#D4D2CC] p-3 text-sm focus:outline-none focus:border-[#111113]"
                />
                {reviewMessage && (
                  <p className="text-xs font-medium text-[#8A5B06]">{reviewMessage}</p>
                )}
                <button
                  type="submit"
                  disabled={submittingReview}
                  className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F2B529] hover:text-[#000000] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {submittingReview ? 'Submitting...' : 'Publish Review'}
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#52525B]">
                  Sign in with your Google account to rate and review verified products.
                </p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="px-4 py-2 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                >
                  Sign In to Review
                </button>
              </div>
            )}
          </div>

          {/* Reviews List */}
          {reviewsLoading ? (
            <p className="text-xs text-[#71717A]">Loading verified reviews...</p>
          ) : reviews.length === 0 ? (
            <div className="bg-white border border-[#E5E3DD] p-6 text-sm text-[#52525B]">
              No reviews yet for this item. Be the first shopper to share your feedback.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <article key={rev.id} className="bg-white border border-[#E5E3DD] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-[#111113]">{rev.authorName}</span>
                      <span className="inline-flex items-center gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`w-3.5 h-3.5 ${
                              i < rev.rating ? 'fill-[#F2B529] text-[#F2B529]' : 'text-[#E5E3DD]'
                            }`}
                          />
                        ))}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#71717A]">{formatTimestamp(rev.createdAt)}</span>
                  </div>
                  <p className="text-sm text-[#3F3F46] leading-relaxed">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="pt-8 border-t border-[#E5E3DD] space-y-6">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold uppercase text-[#111113]">
            Related Products
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {relatedProducts.slice(0, 4).map((rel) => (
              <button
                key={rel.id}
                type="button"
                onClick={() => onSelectProduct(rel.slug)}
                className="text-left bg-white border border-[#E5E3DD] hover:border-[#111113] transition-colors cursor-pointer"
              >
                <div className="aspect-[4/3] bg-[#F2F0EB]">
                  <ProductVisual
                    src={rel.images[0]}
                    alt={rel.name}
                    categoryId={rel.categoryId}
                    title={rel.name}
                    className="w-full h-full"
                  />
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#71717A] truncate">{rel.vendorName}</p>
                  <p className="text-sm font-semibold text-[#111113] line-clamp-1 mt-0.5">
                    {rel.name}
                  </p>
                  <p className="font-mono text-sm font-bold text-[#111113] mt-1.5">
                    {formatNaira(getEffectiveProductPrice(rel))}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
