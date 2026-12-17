import { ArrowLeft, ArrowRight, CheckCircle2, MapPin } from 'lucide-react';
import { Category, formatNaira, Product, Vendor } from '../types';
import { ProductVisual } from './ProductVisual';

interface VendorDirectoryProps {
  vendors: Vendor[];
  products: Product[];
  onOpenVendor: (slug: string) => void;
}

export function VendorDirectoryView({ vendors, products, onOpenVendor }: VendorDirectoryProps) {
  const activeVendors = vendors.filter((v) => v.active);

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 border-b border-[#E6E2D9] pb-6">
        <p className="text-xs font-medium text-[#8A5B06]">Vendor-Managed Marketplace</p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#111113]">
          Verified Partner Storefronts
        </h1>
        <p className="text-sm text-[#52525B] max-w-2xl">
          Every merchant listed on Glittarz — The Marketplace is vetted for product authenticity,
          stock accuracy, and fulfilment speed. Pricing and imagery are curated centrally for a
          consistent shopping standard.
        </p>
      </div>

      {activeVendors.length === 0 ? (
        <div className="bg-white border border-[#E6E2D9] p-12 text-center space-y-3">
          <p className="text-xs font-medium text-[#8A5B06]">Storefront Onboarding</p>
          <h2 className="font-display text-3xl font-bold text-[#111113]">
            Partner Storefronts Launching Soon
          </h2>
          <p className="text-sm text-[#52525B] max-w-lg mx-auto leading-relaxed">
            No vendor storefronts have been published yet. Verified partner profiles added through
            the Admin Dashboard will appear here automatically with their branding and live catalog.
          </p>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {activeVendors.map((vendor) => {
          const vendorProducts = products.filter(
            (p) => p.vendorId === vendor.id && p.status === 'published',
          );
          return (
            <article
              key={vendor.id}
              className="bg-white border border-[#E6E2D9] p-7 flex flex-col justify-between gap-6"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 bg-[#000000] text-[#F2B529] font-display text-2xl font-bold flex items-center justify-center shrink-0">
                      {vendor.monogram}
                    </div>
                    <div>
                      <h2 className="font-display text-2xl font-bold text-[#111113]">
                        {vendor.name}
                      </h2>
                      <p className="text-xs text-[#52525B] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#8A5B06]" />
                        <span>{vendor.location}</span>
                        {vendor.verified && (
                          <>
                            <span aria-hidden="true">&middot;</span>
                            <span className="text-[#111113] font-medium">Verified Partner</span>
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-xs text-[#52525B] tabular-nums">
                    {vendorProducts.length} live
                  </span>
                </div>

                <p className="text-sm text-[#3F3F46] leading-relaxed">{vendor.description}</p>
              </div>

              <div className="pt-4 border-t border-[#F0ECE3] flex items-center justify-between gap-4">
                <span className="text-xs text-[#52525B]">Fulfilment: {vendor.fulfilmentWindow}</span>
                <button
                  type="button"
                  onClick={() => onOpenVendor(vendor.slug)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#000000] text-[#F2B529] text-xs font-semibold hover:bg-[#1D1D21] transition-colors cursor-pointer"
                >
                  <span>Visit Storefront</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </article>
          );
        })}
      </div>
      )}
    </div>
  );
}

interface VendorStorefrontProps {
  vendor: Vendor;
  products: Product[];
  categories: Category[];
  onBack: () => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function VendorStorefrontView({
  vendor,
  products,
  categories,
  onBack,
  onOpenProduct,
  onQuickAdd,
}: VendorStorefrontProps) {
  const vendorProducts = products.filter(
    (p) => p.vendorId === vendor.id && p.status === 'published',
  );
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  return (
    <div className="space-y-10">
      <section className="bg-[#0B0B0D] text-white border-b border-white/10">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-white/75 hover:text-[#F2B529] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            All Partner Storefronts
          </button>

          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="flex items-start gap-5">
              <div className="w-16 h-16 bg-[#F2B529] text-[#000000] font-display text-3xl font-bold flex items-center justify-center shrink-0">
                {vendor.monogram}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#DFBA6B]">
                  <span>{vendor.location}</span>
                  <span aria-hidden="true">&middot;</span>
                  <span>{vendor.fulfilmentWindow}</span>
                  {vendor.verified && (
                    <>
                      <span aria-hidden="true">&middot;</span>
                      <span className="inline-flex items-center gap-1 text-white">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#F2B529]" />
                        Verified Storefront
                      </span>
                    </>
                  )}
                </div>
                <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
                  {vendor.name}
                </h1>
                <p className="text-sm text-white/75 max-w-2xl leading-relaxed">
                  {vendor.description}
                </p>
              </div>
            </div>
            <div className="text-left md:text-right shrink-0">
              <p className="font-mono text-2xl font-bold text-[#F2B529] tabular-nums">
                {vendorProducts.length}
              </p>
              <p className="text-xs text-white/65">Approved products</p>
            </div>
          </div>
        </div>
      </section>

      <section className="max-w-[1240px] mx-auto px-4 sm:px-6">
        {vendorProducts.length === 0 ? (
          <div className="bg-white border border-[#E6E2D9] p-10 text-center text-sm text-[#52525B]">
            This partner storefront currently has no published items.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {vendorProducts.map((product) => (
              <article
                key={product.id}
                className="group bg-white border border-[#E6E2D9] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(product.slug)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#F3F0E9] cursor-pointer"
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
                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-[#52525B]">
                      {categoryById.get(product.categoryId)?.name || 'Catalogue'} &middot;{' '}
                      {product.subcategory}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product.slug)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h2 className="text-base font-semibold text-[#111113] group-hover:text-[#B87D0A]">
                        {product.name}
                      </h2>
                    </button>
                  </div>
                  <div className="flex items-end justify-between pt-3 border-t border-[#F0ECE3]">
                    <span className="font-mono text-base font-semibold text-[#111113] tabular-nums">
                      {formatNaira(product.price)}
                    </span>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onQuickAdd(product)}
                      className="px-4 py-2 text-xs font-semibold bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] disabled:opacity-40 cursor-pointer"
                    >
                      {product.stock <= 0 ? 'Sold Out' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
