import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Tag,
  Truck,
} from 'lucide-react';
import { FormEvent, useMemo, useRef, useState } from 'react';
import { CATEGORY_REAL_SLIDES, STUDIO_PRODUCT_LIBRARY } from '../data/launchCatalog';
import {
  Category,
  DeliveryZone,
  formatNaira,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  Product,
  Promotion,
  Vendor,
  ViewRoute,
} from '../types';
import { CategorySlideCard } from './CategorySlideCard';
import { ProductVisual } from './ProductVisual';

interface HomeViewProps {
  categories: Category[];
  products: Product[];
  vendors: Vendor[];
  promotions: Promotion[];
  deliveryZones: DeliveryZone[];
  wishlistIds: string[];
  onNavigate: (view: ViewRoute) => void;
  onSearchCatalog: (query: string) => void;
  onSelectCategory: (categoryId: string, subcategory?: string) => void;
  onSelectProduct: (slug: string) => void;
  onSelectVendor: (slug: string) => void;
  onQuickAddToCart: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function HomeView({
  categories,
  products,
  vendors,
  promotions,
  deliveryZones,
  wishlistIds,
  onNavigate,
  onSearchCatalog,
  onSelectCategory,
  onSelectProduct,
  onSelectVendor,
  onQuickAddToCart,
  onToggleWishlist,
}: HomeViewProps) {
  const [heroQuery, setHeroQuery] = useState('');
  const categoryRailRef = useRef<HTMLDivElement | null>(null);

  const scrollCategoryRail = (direction: 'left' | 'right') => {
    const el = categoryRailRef.current;
    if (!el) return;
    const distance = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({
      left: direction === 'left' ? -distance : distance,
      behavior: 'smooth',
    });
  };

  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'Approved' && p.price > 0),
    [products],
  );

  const heroBanner = useMemo(
    () => promotions.find((p) => p.active && p.isHeroBanner) || promotions.find((p) => p.active),
    [promotions],
  );

  const activeCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.active)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
    [categories],
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of approvedProducts) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [approvedProducts]);

  const featuredProducts = useMemo(
    () => approvedProducts.filter((p) => p.featured).slice(0, 4),
    [approvedProducts],
  );

  const trendingProducts = useMemo(
    () => approvedProducts.filter((p) => p.trending).slice(0, 4),
    [approvedProducts],
  );

  const newArrivals = useMemo(() => approvedProducts.slice(0, 4), [approvedProducts]);

  const specialOfferProducts = useMemo(
    () => approvedProducts.filter((p) => p.compareAtPrice > p.price).slice(0, 4),
    [approvedProducts],
  );

  const activeVendors = useMemo(
    () => vendors.filter((v) => v.active && v.status === 'active').slice(0, 4),
    [vendors],
  );

  const lowestZoneFee = useMemo(() => {
    const active = deliveryZones.filter((z) => z.active);
    if (active.length === 0) return 2500;
    return Math.min(...active.map((z) => z.fee));
  }, [deliveryZones]);

  const handleHeroSearch = (e: FormEvent) => {
    e.preventDefault();
    onSearchCatalog(heroQuery.trim());
  };

  const renderProductRow = (title: string, eyebrow: string, list: Product[]) => {
    if (list.length === 0) return null;
    return (
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-16">
        <div className="flex items-end justify-between gap-4 border-b border-[#E5E3DD] pb-4 mb-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
              {eyebrow}
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111113] uppercase mt-1">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111113] hover:text-[#8A5B06] transition-colors cursor-pointer"
          >
            View All <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {list.map((product) => {
            const stock = getEffectiveProductStock(product);
            const price = getEffectiveProductPrice(product);
            const discountPct =
              product.compareAtPrice > price
                ? Math.round(((product.compareAtPrice - price) / product.compareAtPrice) * 100)
                : 0;
            const wished = wishlistIds.includes(product.id);

            return (
              <article
                key={product.id}
                className="group bg-white border border-[#E5E3DD] flex flex-col justify-between transition-colors hover:border-[#111113]"
              >
                <div>
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#F2F0EB]">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.slug)}
                      className="w-full h-full block text-left cursor-pointer"
                    >
                      <ProductVisual
                        src={product.images[0]}
                        alt={product.name}
                        categoryId={product.categoryId}
                        title={product.name}
                        sku={product.sku}
                        className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                      />
                    </button>
                    {discountPct > 0 && (
                      <span className="absolute top-2.5 left-2.5 bg-[#000000] text-[#F2B529] font-mono text-[11px] font-semibold px-2 py-0.5">
                        -{discountPct}%
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={wished ? 'Remove from wishlist' : 'Save to wishlist'}
                      className="absolute top-2.5 right-2.5 w-9 h-9 bg-white/90 hover:bg-white text-[#111113] flex items-center justify-center border border-[#E5E3DD] cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${wished ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#111113]'}`}
                      />
                    </button>
                  </div>

                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px] uppercase tracking-[0.12em] text-[#71717A]">
                      <span className="truncate">{product.vendorName || 'Glittarz Direct'}</span>
                      <span className={stock > 0 ? 'text-[#15803D] font-medium' : 'text-[#B91C1C] font-medium'}>
                        {stock > 0 ? `${stock} in stock` : 'Out of stock'}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.slug)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h3 className="font-semibold text-sm text-[#111113] line-clamp-2 group-hover:text-[#8A5B06] transition-colors">
                        {product.name}
                      </h3>
                    </button>

                    <div className="flex items-baseline gap-2 pt-1">
                      <span className="font-mono text-base font-bold text-[#111113] tabular-nums">
                        {formatNaira(price)}
                      </span>
                      {product.compareAtPrice > price && (
                        <span className="font-mono text-xs text-[#71717A] line-through tabular-nums">
                          {formatNaira(product.compareAtPrice)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={stock <= 0}
                    onClick={() => onQuickAddToCart(product)}
                    className={`w-full py-2.5 px-3 text-xs font-semibold uppercase tracking-[0.1em] flex items-center justify-center gap-1.5 transition-colors ${
                      stock > 0
                        ? 'bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer'
                        : 'bg-[#E5E3DD] text-[#71717A] cursor-not-allowed'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    {stock > 0 ? 'Add to Bag' : 'Unavailable'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="bg-[#FAF9F6]">
      {/* Obsidian Editorial Hero */}
      <section className="bg-[#000000] text-white border-b border-white/10">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 sm:py-20 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-6">
            <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#DFBA6B]">
              Glittarz — Nigeria’s Managed Multi-Vendor Marketplace
            </p>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-bold uppercase tracking-tight leading-[0.95]">
              {heroBanner?.bannerHeadline || 'QUALITY. VALUE. DELIVERED.'}
            </h1>
            <p className="text-sm sm:text-base text-white/75 max-w-xl leading-relaxed">
              {heroBanner?.bannerSubtext ||
                'Shop verified Nigerian vendors with Glittarz pricing oversight, live stock controls, server-verified Paystack Naira payments, and dependable nationwide delivery.'}
            </p>

            {/* Primary Search Bar */}
            <form onSubmit={handleHeroSearch} className="flex flex-col sm:flex-row gap-2 max-w-xl pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={heroQuery}
                  onChange={(e) => setHeroQuery(e.target.value)}
                  placeholder="Search products, brands, SKU, or categories..."
                  className="w-full bg-white/10 border border-white/20 text-white placeholder:text-white/45 pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#F2B529]"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3 bg-[#F2B529] text-[#000000] font-semibold text-sm uppercase tracking-[0.1em] hover:bg-[#DFBA6B] transition-colors cursor-pointer shrink-0"
              >
                Search Catalogue
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-white/70">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#F2B529]" />
                Server-Verified Paystack Checkout
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-4 h-4 text-[#F2B529]" />
                Delivery from {formatNaira(lowestZoneFee)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Store className="w-4 h-4 text-[#F2B529]" />
                Admin-Reviewed Vendor Catalogue
              </span>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#0D0D0F] border border-white/12 p-6 sm:p-8 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <span className="text-xs font-semibold tracking-[0.16em] uppercase text-[#DFBA6B]">
                Active Marketplace Offer
              </span>
              {heroBanner && (
                <span className="font-mono text-xs text-[#F2B529] font-semibold">
                  CODE: {heroBanner.code}
                </span>
              )}
            </div>

            {heroBanner ? (
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold uppercase tracking-wide">
                  {heroBanner.title}
                </h2>
                <p className="text-sm text-white/70 leading-relaxed">{heroBanner.description}</p>
              </div>
            ) : (
              <div className="space-y-2">
                <h2 className="font-display text-2xl font-semibold uppercase tracking-wide">
                  12 Curated Launch Categories
                </h2>
                <p className="text-sm text-white/70 leading-relaxed">
                  Every product is inspected, priced transparently in Naira, and tracked from order
                  confirmation to doorstep delivery.
                </p>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/10">
              <button
                type="button"
                onClick={() => onNavigate('vendors')}
                className="px-4 py-3 border border-white/25 text-xs font-semibold uppercase tracking-[0.1em] hover:border-[#F2B529] hover:text-[#F2B529] transition-colors cursor-pointer text-center"
              >
                Sell as a Vendor
              </button>
              <button
                type="button"
                onClick={() => onNavigate('resellers')}
                className="px-4 py-3 border border-white/25 text-xs font-semibold uppercase tracking-[0.1em] hover:border-[#F2B529] hover:text-[#F2B529] transition-colors cursor-pointer text-center"
              >
                Earn as Reseller
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Temu-Style Horizontal Sliding Circular Category Strip (Real Photographs) */}
      <section className="bg-white border-b border-[#E5E3DD]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[#111113]">
              Browse Departments
            </h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scrollCategoryRail('left')}
                aria-label="Scroll categories left"
                className="w-8 h-8 rounded-full border border-[#D4D2CC] hover:border-[#111113] hover:bg-[#111113] hover:text-white text-[#111113] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scrollCategoryRail('right')}
                aria-label="Scroll categories right"
                className="w-8 h-8 rounded-full border border-[#D4D2CC] hover:border-[#111113] hover:bg-[#111113] hover:text-white text-[#111113] flex items-center justify-center transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            ref={categoryRailRef}
            className="flex items-start gap-5 overflow-x-auto pb-2 scroll-smooth snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {activeCategories.map((cat) => {
              const firstReal = CATEGORY_REAL_SLIDES[cat.id]?.[0];
              const imgUrl = firstReal?.imageUrl || cat.image;
              const fit = firstReal?.fit === 'contain' ? 'object-contain p-2 bg-white' : 'object-cover';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="group snap-start shrink-0 w-24 sm:w-28 flex flex-col items-center text-center gap-2 cursor-pointer"
                >
                  <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-white border border-[#E5E3DD] group-hover:border-[#111113] shadow-xs overflow-hidden flex items-center justify-center transition-all group-hover:-translate-y-0.5">
                    {imgUrl ? (
                      <img
                        src={imgUrl}
                        alt={cat.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className={`w-full h-full ${fit} group-hover:scale-105 transition-transform duration-300`}
                      />
                    ) : (
                      <ProductVisual
                        src=""
                        alt={cat.name}
                        categoryId={cat.id}
                        title={cat.name}
                        className="w-full h-full"
                      />
                    )}
                  </div>
                  <span className="text-xs font-medium text-[#27272A] group-hover:text-[#8A5B06] leading-snug line-clamp-2">
                    {cat.name}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Featured Launch Categories — Interactive Real-Photo Slider on Every Category */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-14">
        <div className="flex items-end justify-between gap-4 border-b border-[#E5E3DD] pb-4 mb-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
              12 Launch Departments &middot; Slide Each Category to Preview
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111113] uppercase mt-1">
              Shop by Category
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111113] hover:text-[#8A5B06] transition-colors cursor-pointer"
          >
            All 12 Categories <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {activeCategories.map((cat) => (
            <CategorySlideCard
              key={cat.id}
              category={cat}
              itemCount={categoryCounts.get(cat.id) || 0}
              onSelectCategory={onSelectCategory}
            />
          ))}
        </div>
      </section>

      {/* Catalog Sections OR Jumia-Style Studio Preview Awaiting Admin Pricing */}
      {approvedProducts.length === 0 ? (
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-16 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E5E3DD] pb-4">
            <div>
              <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
                Studio Packshot Preview &middot; Ready for Admin Pricing
              </p>
              <h2 className="font-display text-3xl sm:text-4xl font-semibold uppercase text-[#111113] mt-1">
                Upcoming Flagship Listings
              </h2>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="px-4 py-2.5 bg-[#111113] text-[#F2B529] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#F2B529] hover:text-[#000000] transition-colors cursor-pointer"
              >
                Set Prices &amp; Approve in Admin
              </button>
              <button
                type="button"
                onClick={() => onNavigate('vendors')}
                className="px-4 py-2.5 border border-[#111113] text-[#111113] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#111113] hover:text-white transition-colors cursor-pointer"
              >
                Vendor Portal
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {STUDIO_PRODUCT_LIBRARY.map((item) => (
              <article
                key={item.id}
                className="group bg-white border border-[#E5E3DD] hover:border-[#111113] transition-colors flex flex-col justify-between"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-white border-b border-[#F0EFEA] overflow-hidden">
                    <img
                      src={item.imageUrl}
                      alt={item.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <span className="absolute top-2.5 left-2.5 bg-[#000000] text-[#F2B529] text-[10px] font-semibold uppercase tracking-[0.12em] px-2 py-0.5">
                      Draft &middot; Coming Soon
                    </span>
                  </div>
                  <div className="p-4 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[#71717A]">
                      <span>{item.subcategory}</span>
                      <span className="font-mono">{item.sku}</span>
                    </div>
                    <h3 className="font-semibold text-sm text-[#111113] line-clamp-2">
                      {item.label}
                    </h3>
                    <p className="text-xs font-medium text-[#8A5B06] pt-1">
                      Naira price &amp; stock pending Admin entry
                    </p>
                  </div>
                </div>
                <div className="px-4 pb-4">
                  <button
                    type="button"
                    onClick={() => onNavigate('admin')}
                    className="w-full py-2.5 border border-[#111113] text-[#111113] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#111113] hover:text-[#F2B529] transition-colors cursor-pointer"
                  >
                    Configure Price in Admin
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : (
        <>
          {renderProductRow('Featured Products', 'Admin Curated', featuredProducts)}
          {renderProductRow('Trending Now', 'High Demand', trendingProducts)}
          {renderProductRow('New Arrivals', 'Recently Approved', newArrivals)}
          {renderProductRow('Special Offers', 'Price Drops', specialOfferProducts)}
        </>
      )}

      {/* Active Promo Offers Strip */}
      {promotions.filter((p) => p.active).length > 0 && (
        <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-16">
          <div className="bg-[#111113] text-white p-6 sm:p-8 border border-white/10">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-1">
                <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#F2B529] flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5" /> Active Discount Codes
                </p>
                <h2 className="font-display text-2xl sm:text-3xl uppercase font-semibold">
                  Save at Checkout with Verified Offers
                </h2>
              </div>
              <div className="flex flex-wrap gap-3">
                {promotions
                  .filter((p) => p.active)
                  .slice(0, 3)
                  .map((promo) => (
                    <div
                      key={promo.id}
                      className="bg-white/5 border border-white/15 px-4 py-3 min-w-[200px]"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-sm font-bold text-[#F2B529]">
                          {promo.code}
                        </span>
                        <span className="font-mono text-xs text-white/80">
                          {promo.discountType === 'percent'
                            ? `${promo.discountValue}% OFF`
                            : `${formatNaira(promo.discountValue)} OFF`}
                        </span>
                      </div>
                      <p className="text-xs text-white/65 mt-1">
                        Min. order {formatNaira(promo.minOrderAmount)}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Vendor Highlights */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 pt-16 pb-6">
        <div className="flex items-end justify-between gap-4 border-b border-[#E5E3DD] pb-4 mb-8">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
              Verified Suppliers
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111113] uppercase mt-1">
              Partner Vendors
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('vendors')}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111113] hover:text-[#8A5B06] transition-colors cursor-pointer"
          >
            All Vendors &amp; Portal <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {activeVendors.map((vendor) => (
            <button
              key={vendor.id}
              type="button"
              onClick={() => onSelectVendor(vendor.slug)}
              className="text-left bg-white border border-[#E5E3DD] hover:border-[#111113] p-5 transition-colors flex flex-col justify-between gap-4 cursor-pointer"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="w-11 h-11 bg-[#111113] text-[#F2B529] font-display text-lg font-bold flex items-center justify-center">
                    {vendor.monogram}
                  </div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#15803D]">
                    {vendor.verified ? 'Verified' : 'Active'}
                  </span>
                </div>
                <div>
                  <h3 className="font-semibold text-base text-[#111113]">{vendor.name}</h3>
                  <p className="text-xs text-[#71717A] mt-0.5">{vendor.location}</p>
                </div>
                <p className="text-xs text-[#52525B] line-clamp-2 leading-relaxed">
                  {vendor.tagline || vendor.description}
                </p>
              </div>
              <div className="pt-3 border-t border-[#F0EFEA] flex items-center justify-between text-xs font-medium text-[#111113]">
                <span>{vendor.fulfilmentWindow}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
