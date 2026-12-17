import { ArrowRight, MessageCircle, Search, Upload } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { BRAND_LOGO_PATH } from '../data/launchCatalog';
import {
  buildWhatsAppUrl,
  Category,
  DeliveryZone,
  formatNaira,
  Product,
  Promotion,
  Vendor,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface HomeViewProps {
  products: Product[];
  categories: Category[];
  vendors: Vendor[];
  deliveryZones: DeliveryZone[];
  promotions: Promotion[];
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
  onSelectCategory: (categoryId: string) => void;
  onOpenShop: (search?: string) => void;
  onOpenVendor: (slug: string) => void;
  onOpenVendorsDirectory: () => void;
  onOpenAdmin: () => void;
}

export function HomeView({
  products,
  categories,
  vendors,
  deliveryZones,
  promotions,
  onOpenProduct,
  onQuickAdd,
  onSelectCategory,
  onOpenShop,
  onOpenVendor,
  onOpenVendorsDirectory,
  onOpenAdmin,
}: HomeViewProps) {
  const [heroSearch, setHeroSearch] = useState('');

  const activeBanner = promotions.find((p) => p.active && p.isHeroBanner) || promotions[0];
  const publishedProducts = products.filter((p) => p.status === 'published');
  const featuredProducts = publishedProducts.filter((p) => p.featured).slice(0, 6);
  const displayProducts =
    featuredProducts.length > 0 ? featuredProducts : publishedProducts.slice(0, 6);

  const activeVendors = vendors.filter((v) => v.active);
  const vendorById = new Map(vendors.map((v) => [v.id, v]));
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  const minZoneFee = deliveryZones.reduce(
    (min, z) => (z.active && z.fee < min ? z.fee : min),
    deliveryZones[0]?.fee ?? 2500,
  );

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onOpenShop(heroSearch.trim());
  };

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* SECTION 1: Editorial Split Hero Campaign */}
      <section className="bg-[#000000] text-white border-b border-white/10">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8 py-2">
            <div className="space-y-5">
              <p className="text-xs font-medium tracking-[0.18em] uppercase text-[#DFBA6B]">
                Glittarz Curated Commerce &middot; Nigeria
              </p>
              <h1 className="font-display text-[clamp(2.6rem,4.4vw,4.1rem)] font-bold leading-[0.98] tracking-tight text-white [text-wrap:balance]">
                {activeBanner?.bannerHeadline || 'Quality. Value. Delivered Across Nigeria.'}
              </h1>
              <p className="text-[15px] text-white/75 leading-relaxed max-w-[56ch]">
                {activeBanner?.bannerSubtext ||
                  'Discover vetted products priced clearly in Naira, checked by our quality team before dispatch, and delivered via flat-rate Nigerian zones.'}
              </p>
            </div>

            <div className="space-y-5">
              <form onSubmit={handleSearchSubmit} className="flex items-stretch max-w-md">
                <label htmlFor="hero-search" className="sr-only">
                  Search products in Naira
                </label>
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="hero-search"
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="Search the marketplace catalogue..."
                    className="w-full bg-[#141417] border border-white/15 pl-10 pr-3 py-3 text-sm text-white placeholder:text-white/45 focus:outline-none focus:border-[#F2B529]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-3 bg-[#F2B529] text-[#000000] text-sm font-semibold hover:bg-[#DFBA6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Search
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <button
                  type="button"
                  onClick={() => onOpenShop()}
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#F2B529] hover:text-[#DFBA6B] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>{activeBanner?.bannerCtaLabel || 'Browse Departments'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <p className="text-xs text-white/65">
                  12 launch departments &middot; Delivery from{' '}
                  <span className="font-mono text-[#DFBA6B] tabular-nums">
                    {formatNaira(minZoneFee)}
                  </span>
                </p>
              </div>
            </div>
          </div>

          {/* Right Brand & Launch Showcase Card (Zero fabricated product photography) */}
          <div className="lg:col-span-6 bg-[#0B0B0D] border border-white/10 p-8 sm:p-10 flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div className="border-b border-white/10 pb-6">
                <img
                  src={BRAND_LOGO_PATH}
                  alt="The Marketplace — Quality. Value. Delivered."
                  referrerPolicy="no-referrer"
                  className="h-16 sm:h-20 w-auto object-contain"
                />
              </div>

              <div className="grid grid-cols-2 gap-6">
                <div className="space-y-1">
                  <p className="font-mono text-2xl font-bold text-[#F2B529] tabular-nums">
                    {categories.length}
                  </p>
                  <p className="text-xs text-white/75">Starting Departments Ready</p>
                </div>
                <div className="space-y-1">
                  <p className="font-mono text-2xl font-bold text-[#F2B529] tabular-nums">
                    {deliveryZones.length}
                  </p>
                  <p className="text-xs text-white/75">Flat-Rate Nigerian Zones</p>
                </div>
                <div className="space-y-1">
                  <p className="font-mono text-2xl font-bold text-white tabular-nums">
                    {publishedProducts.length}
                  </p>
                  <p className="text-xs text-white/75">Live Products Published</p>
                </div>
                <div className="space-y-1">
                  <p className="font-mono text-2xl font-bold text-white tabular-nums">NGN (₦)</p>
                  <p className="text-xs text-white/75">Paystack &amp; Flutterwave Ready</p>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs">
              <span className="text-white/65">
                {publishedProducts.length === 0
                  ? 'Initial product inventory uploading soon'
                  : 'Curated & priced in Nigerian Naira'}
              </span>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1.5 text-[#F2B529] font-semibold hover:underline cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Manage Catalogue in Admin</span>
              </button>
            </div>
          </div>
        </div>

        {/* Full-width 12-department rail cleanly attached below hero split */}
        <div className="border-t border-white/10 bg-[#050506]">
          <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-3.5 flex items-center gap-2 overflow-x-auto">
            <span className="text-xs text-[#DFBA6B] font-medium whitespace-nowrap shrink-0 mr-2">
              Departments
            </span>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onSelectCategory(cat.id)}
                className="px-3 py-1.5 text-xs font-medium text-white/75 hover:text-[#000000] hover:bg-[#F2B529] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* SECTION 2: Live Catalogue or Clean Launch Readiness State */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E2D9] pb-5">
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-[#8A5B06]">Storefront Catalogue</p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111113]">
              {displayProducts.length > 0
                ? 'Featured in The Marketplace'
                : 'Launch Catalogue Preparing'}
            </h2>
          </div>
          {displayProducts.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenShop()}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111113] hover:text-[#B87D0A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>View all {publishedProducts.length} products</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </div>

        {displayProducts.length === 0 ? (
          <div className="space-y-8">
            <div className="bg-white border border-[#E6E2D9] p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h3 className="font-display text-2xl sm:text-3xl font-bold text-[#111113]">
                  First Product Drop Uploading Soon
                </h3>
                <p className="text-sm text-[#52525B] leading-relaxed">
                  All placeholder items have been cleared. Our team is uploading verified products,
                  Naira pricing, and images into the 12 launch departments below. Staff can upload
                  products immediately via the Admin Dashboard.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#000000] text-[#F2B529] text-xs font-semibold hover:bg-[#1D1D21] cursor-pointer"
                >
                  <Upload className="w-4 h-4" />
                  <span>Upload Products</span>
                </button>
                <a
                  href={buildWhatsAppUrl(
                    'Hello Glittarz — The Marketplace, please notify me when the launch catalogue goes live.',
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-5 py-3 border border-[#E6E2D9] bg-[#FAF9F6] text-xs font-semibold text-[#111113] hover:border-[#111113]"
                >
                  <MessageCircle className="w-4 h-4 text-[#8A5B06]" />
                  <span>WhatsApp Updates</span>
                </a>
              </div>
            </div>

            {/* Clean 12 Starting Departments Directory Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {categories.map((cat, index) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="text-left bg-white border border-[#E6E2D9] p-6 hover:border-[#111113] transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs text-[#71717A]">
                      <span className="font-mono tabular-nums">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <span>{cat.subcategories.length} subcategories</span>
                    </div>
                    <h3 className="font-display text-2xl font-bold text-[#111113]">{cat.name}</h3>
                    <p className="text-xs text-[#52525B] leading-relaxed">{cat.description}</p>
                  </div>
                  <p className="text-[11px] text-[#71717A] pt-3 border-t border-[#F0ECE3] truncate">
                    {cat.subcategories.join(' · ')}
                  </p>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {displayProducts.map((product) => {
              const vendor = vendorById.get(product.vendorId);
              const category = categoryById.get(product.categoryId);
              const outOfStock = product.stock <= 0;

              return (
                <article
                  key={product.id}
                  className="group bg-white border border-[#E6E2D9] flex flex-col transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProduct(product.slug)}
                    className="aspect-[4/3] w-full overflow-hidden bg-[#F3F0E9] block text-left cursor-pointer"
                  >
                    <ProductVisual
                      src={product.images[0]}
                      alt={product.name}
                      categoryId={product.categoryId}
                      title={product.name}
                      sku={product.sku}
                      className="w-full h-full transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs text-[#52525B]">
                        <span className="truncate">{category?.name || 'Curated'}</span>
                        <span aria-hidden="true">&middot;</span>
                        <span className="truncate">{vendor?.name || 'Glittarz Marketplace'}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProduct(product.slug)}
                        className="text-left block w-full cursor-pointer"
                      >
                        <h3 className="text-base font-semibold text-[#111113] group-hover:text-[#B87D0A] transition-colors line-clamp-2">
                          {product.name}
                        </h3>
                      </button>
                    </div>

                    <div className="flex items-end justify-between gap-3 pt-2 border-t border-[#F0ECE3]">
                      <div>
                        <div className="font-mono text-base font-semibold text-[#111113] tabular-nums">
                          {formatNaira(product.price)}
                        </div>
                        {product.compareAtPrice && product.compareAtPrice > product.price && (
                          <div className="font-mono text-xs text-[#71717A] line-through tabular-nums">
                            {formatNaira(product.compareAtPrice)}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onQuickAdd(product)}
                        className="px-4 py-2 text-xs font-semibold bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
                      >
                        {outOfStock ? 'Out of Stock' : 'Add to Bag'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: Verified Partner Storefronts + Marketplace Standards */}
      <section className="max-w-[1240px] mx-auto px-4 sm:px-6 space-y-10">
        {activeVendors.length > 0 && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start border-t border-[#E6E2D9] pt-12">
            <div className="lg:col-span-4 space-y-4">
              <p className="text-xs font-medium text-[#8A5B06]">Verified Vendor Network</p>
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111113] [text-wrap:balance]">
                Partner Storefronts Managed to One Standard
              </h2>
              <p className="text-sm text-[#52525B] leading-relaxed">
                Every partner studio on The Marketplace operates under a signed quality agreement.
                Pricing, imagery, and dispatch readiness are reviewed centrally before items go live.
              </p>
              <button
                type="button"
                onClick={onOpenVendorsDirectory}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#111113] hover:text-[#B87D0A] transition-colors cursor-pointer"
              >
                <span>Browse all partner storefronts</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-5">
              {activeVendors.map((vendor) => {
                const count = publishedProducts.filter((p) => p.vendorId === vendor.id).length;
                return (
                  <button
                    key={vendor.id}
                    type="button"
                    onClick={() => onOpenVendor(vendor.slug)}
                    className="text-left bg-white border border-[#E6E2D9] p-6 hover:border-[#111113] transition-colors flex flex-col justify-between gap-4 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="w-11 h-11 bg-[#0B0B0D] text-[#F2B529] font-display text-lg font-bold flex items-center justify-center shrink-0">
                        {vendor.monogram}
                      </div>
                      <span className="text-xs text-[#52525B] font-mono tabular-nums">
                        {count} {count === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-base font-semibold text-[#111113]">{vendor.name}</h3>
                      <p className="text-xs text-[#52525B] line-clamp-2">{vendor.tagline}</p>
                    </div>
                    <div className="text-xs text-[#52525B] pt-3 border-t border-[#F0ECE3] flex items-center justify-between">
                      <span>{vendor.location}</span>
                      <span className="text-[#8A5B06] font-medium">{vendor.fulfilmentWindow}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Operational Standards Strip */}
        <div className="bg-[#0B0B0D] text-white p-8 sm:p-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-1.5">
            <p className="font-display text-xl font-bold text-[#F2B529]">Verified Naira Payments</p>
            <p className="text-xs text-white/70 leading-relaxed">
              Paystack and Flutterwave card, bank transfer, and USSD checkout with automatic order reconciliation.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-xl font-bold text-[#F2B529]">Flat Delivery Zones</p>
            <p className="text-xs text-white/70 leading-relaxed">
              Clear upfront fees across Lagos Mainland, Island, Abuja, Port Harcourt, and interstate hubs.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-xl font-bold text-[#F2B529]">7-Day Return Window</p>
            <p className="text-xs text-white/70 leading-relaxed">
              Every approved refund is logged against your order number and processed with a full audit trail.
            </p>
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-xl font-bold text-[#F2B529]">Direct WhatsApp Care</p>
            <p className="text-xs text-white/70 leading-relaxed">
              Reach our Lagos order desk in one tap with your exact order reference or product link.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
