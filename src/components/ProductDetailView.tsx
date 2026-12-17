import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  MessageCircle,
  Minus,
  Plus,
  Truck,
} from 'lucide-react';
import { useState } from 'react';
import {
  buildWhatsAppUrl,
  Category,
  DeliveryZone,
  formatNaira,
  Product,
  Vendor,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface ProductDetailViewProps {
  product: Product;
  category?: Category;
  vendor?: Vendor;
  relatedProducts: Product[];
  deliveryZones: DeliveryZone[];
  onBack: () => void;
  onAddToCart: (
    product: Product,
    quantity: number,
    variants: { size?: string; colour?: string; model?: string },
  ) => void;
  onOpenProduct: (slug: string) => void;
  onOpenVendor: (slug: string) => void;
}

export function ProductDetailView({
  product,
  category,
  vendor,
  relatedProducts,
  deliveryZones,
  onBack,
  onAddToCart,
  onOpenProduct,
  onOpenVendor,
}: ProductDetailViewProps) {
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState(product.sizes[0] || '');
  const [selectedColour, setSelectedColour] = useState(product.colours[0] || '');
  const [selectedModel, setSelectedModel] = useState(product.models[0] || '');
  const [quantity, setQuantity] = useState(1);
  const [copiedLink, setCopiedLink] = useState(false);
  const [selectedZoneId, setSelectedZoneId] = useState(deliveryZones[0]?.id || '');

  const activeZone = deliveryZones.find((z) => z.id === selectedZoneId) || deliveryZones[0];
  const shareUrl = `${window.location.origin}${window.location.pathname}?product=${encodeURIComponent(product.slug)}`;
  const whatsAppShareText = `Check out ${product.name} (${formatNaira(product.price)}) on Glittarz — The Marketplace: ${shareUrl}`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      setCopiedLink(false);
    }
  };

  const outOfStock = product.stock <= 0;

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-16">
      <div className="flex items-center justify-between gap-4 text-xs text-[#52525B]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 font-medium text-[#111113] hover:text-[#B87D0A] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Shop
        </button>
        <div className="flex items-center gap-2 truncate">
          <span>{category?.name || 'Catalogue'}</span>
          <span aria-hidden="true">/</span>
          <span>{product.subcategory || product.sku}</span>
        </div>
      </div>

      {/* Contiguous Purchase Module: Sticky Gallery Left + Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
        {/* Left: Product Gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div className="aspect-[4/3] w-full bg-[#F3F0E9] border border-[#E6E2D9] overflow-hidden">
            <ProductVisual
              src={product.images[activeImageIdx]}
              alt={product.name}
              categoryId={product.categoryId}
              title={product.name}
              sku={product.sku}
              className="w-full h-full"
            />
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-5 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setActiveImageIdx(idx)}
                  className={`aspect-[4/3] border overflow-hidden cursor-pointer ${
                    idx === activeImageIdx ? 'border-[#111113] ring-1 ring-[#111113]' : 'border-[#E6E2D9]'
                  }`}
                >
                  <ProductVisual
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    categoryId={product.categoryId}
                    title={product.name}
                    className="w-full h-full"
                  />
                </button>
              ))}
            </div>
          )}

          {product.youtubeUrl && (
            <div className="bg-white border border-[#E6E2D9] p-4 flex items-center justify-between gap-4">
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-[#111113]">Product Showcase Video</p>
                <p className="text-xs text-[#52525B]">
                  Watch the unboxing and demonstration linked to this product page.
                </p>
              </div>
              <a
                href={product.youtubeUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#111113] text-white text-xs font-medium hover:bg-[#F2B529] hover:text-[#000000] transition-colors whitespace-nowrap shrink-0"
              >
                <span>Watch on YouTube</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>

        {/* Right: Contiguous Purchase Module */}
        <div className="lg:col-span-5 bg-white border border-[#E6E2D9] p-6 sm:p-8 space-y-6">
          <div className="space-y-2 border-b border-[#F0ECE3] pb-5">
            <div className="flex items-center justify-between gap-2 text-xs text-[#52525B]">
              {vendor ? (
                <button
                  type="button"
                  onClick={() => onOpenVendor(vendor.slug)}
                  className="font-medium text-[#8A5B06] hover:underline cursor-pointer"
                >
                  {vendor.name} &middot; {vendor.location}
                </button>
              ) : (
                <span>Verified Marketplace Partner</span>
              )}
              <span className="font-mono text-[#71717A] tabular-nums">{product.sku}</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#111113] leading-tight">
              {product.name}
            </h1>

            <div className="flex items-baseline gap-3 pt-1">
              <span className="font-mono text-2xl font-bold text-[#111113] tabular-nums">
                {formatNaira(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <>
                  <span className="font-mono text-sm text-[#71717A] line-through tabular-nums">
                    {formatNaira(product.compareAtPrice)}
                  </span>
                  <span className="text-xs font-semibold text-[#8A5B06]">
                    Save {formatNaira(product.compareAtPrice - product.price)}
                  </span>
                </>
              )}
            </div>

            <p className="text-xs text-[#52525B]">
              {outOfStock
                ? 'Out of stock — check back soon'
                : `In stock (${product.stock} units ready for dispatch)`}
            </p>
          </div>

          <p className="text-sm text-[#3F3F46] leading-relaxed">{product.description}</p>

          {/* Variations */}
          <div className="space-y-4">
            {product.sizes.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#111113] block">
                  Size / Capacity: <span className="font-normal text-[#52525B]">{selectedSize}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.sizes.map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => setSelectedSize(size)}
                      className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        selectedSize === size
                          ? 'bg-[#000000] text-[#F2B529] border-[#000000]'
                          : 'bg-white text-[#111113] border-[#E6E2D9] hover:border-[#111113]'
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.colours.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#111113] block">
                  Colour / Finish: <span className="font-normal text-[#52525B]">{selectedColour}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.colours.map((colour) => (
                    <button
                      key={colour}
                      type="button"
                      onClick={() => setSelectedColour(colour)}
                      className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        selectedColour === colour
                          ? 'bg-[#000000] text-[#F2B529] border-[#000000]'
                          : 'bg-white text-[#111113] border-[#E6E2D9] hover:border-[#111113]'
                      }`}
                    >
                      {colour}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {product.models.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-[#111113] block">
                  Edition / Model: <span className="font-normal text-[#52525B]">{selectedModel}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {product.models.map((model) => (
                    <button
                      key={model}
                      type="button"
                      onClick={() => setSelectedModel(model)}
                      className={`px-3 py-2 text-xs font-medium border transition-colors cursor-pointer ${
                        selectedModel === model
                          ? 'bg-[#000000] text-[#F2B529] border-[#000000]'
                          : 'bg-white text-[#111113] border-[#E6E2D9] hover:border-[#111113]'
                      }`}
                    >
                      {model}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Quantity & Primary CTA */}
          <div className="flex items-stretch gap-3 pt-2">
            <div className="inline-flex items-center border border-[#E6E2D9] bg-[#FAF9F6]">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3 py-3 text-[#111113] hover:bg-[#EFECE4] cursor-pointer"
                aria-label="Decrease quantity"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums">
                {quantity}
              </span>
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))}
                className="px-3 py-3 text-[#111113] hover:bg-[#EFECE4] cursor-pointer"
                aria-label="Increase quantity"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={outOfStock}
              onClick={() =>
                onAddToCart(product, quantity, {
                  size: selectedSize || undefined,
                  colour: selectedColour || undefined,
                  model: selectedModel || undefined,
                })
              }
              className="flex-1 py-3 px-6 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] disabled:opacity-40 transition-colors cursor-pointer"
            >
              {outOfStock
                ? 'Out of Stock'
                : `Add to Bag — ${formatNaira(product.price * quantity)}`}
            </button>
          </div>

          {/* Delivery Zone Estimator */}
          {activeZone && (
            <div className="bg-[#FAF9F6] border border-[#E6E2D9] p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111113]">
                  <Truck className="w-3.5 h-3.5 text-[#8A5B06]" />
                  Delivery Estimator
                </span>
                <span className="font-mono text-xs font-semibold text-[#111113] tabular-nums">
                  {formatNaira(activeZone.fee)}
                </span>
              </div>
              <select
                value={activeZone.id}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                aria-label="Estimate delivery zone"
                className="w-full bg-white border border-[#E6E2D9] px-3 py-2 text-xs text-[#111113]"
              >
                {deliveryZones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name} — {formatNaira(zone.fee)} ({zone.eta})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#52525B]">
                Covers: {activeZone.areas} &middot; Estimated arrival: {activeZone.eta}
              </p>
            </div>
          )}

          {/* Shareable Product Links (WhatsApp + Direct Link) */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-[#F0ECE3]">
            <a
              href={buildWhatsAppUrl(whatsAppShareText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E6E2D9] text-xs font-medium text-[#111113] hover:border-[#111113] transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5 text-[#8A5B06]" />
              Share on WhatsApp
            </a>
            <button
              type="button"
              onClick={handleCopyLink}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E6E2D9] text-xs font-medium text-[#111113] hover:border-[#111113] transition-colors cursor-pointer"
            >
              {copiedLink ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Link Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy Product Link</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6 border-t border-[#E6E2D9] pt-12">
          <h2 className="font-display text-3xl font-bold text-[#111113]">Related Products</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
            {relatedProducts.slice(0, 3).map((item) => (
              <article
                key={item.id}
                className="group bg-white border border-[#E6E2D9] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onOpenProduct(item.slug)}
                  className="aspect-[4/3] w-full overflow-hidden bg-[#F3F0E9] cursor-pointer"
                >
                  <ProductVisual
                    src={item.images[0]}
                    alt={item.name}
                    categoryId={item.categoryId}
                    title={item.name}
                    sku={item.sku}
                    className="w-full h-full group-hover:scale-[1.03] transition-transform duration-300"
                  />
                </button>
                <div className="p-5 space-y-2">
                  <button
                    type="button"
                    onClick={() => onOpenProduct(item.slug)}
                    className="text-left block w-full cursor-pointer"
                  >
                    <h3 className="text-sm font-semibold text-[#111113] group-hover:text-[#B87D0A]">
                      {item.name}
                    </h3>
                  </button>
                  <p className="font-mono text-sm font-semibold text-[#111113] tabular-nums">
                    {formatNaira(item.price)}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
