import { BRAND_LOGO_PATH } from '../data/launchCatalog';
import { buildWhatsAppUrl, Category, MarketplaceSettings, ViewRoute } from '../types';

interface FooterProps {
  categories: Category[];
  settings: MarketplaceSettings;
  onNavigate: (view: ViewRoute) => void;
  onSelectCategory: (categoryId: string) => void;
}

export function Footer({
  categories,
  settings,
  onNavigate,
  onSelectCategory,
}: FooterProps) {
  const featuredFooterCats = categories.slice(0, 5);

  return (
    <footer className="bg-[#000000] text-white border-t border-white/10 mt-20">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-4">
          <img
            src={BRAND_LOGO_PATH}
            alt="The Marketplace — Quality. Value. Delivered."
            referrerPolicy="no-referrer"
            className="h-12 w-auto object-contain"
          />
          <p className="text-sm text-white/70 max-w-sm leading-relaxed">
            Multi-vendor Nigerian marketplace governed by Glittarz quality review, transparent Naira
            pricing, server-verified Paystack checkout, and zone-based nationwide delivery.
          </p>
          <div className="pt-1 flex flex-wrap gap-5">
            <a
              href={buildWhatsAppUrl(
                'Hello Glittarz Marketplace Support, I have a question about shopping on The Marketplace.',
                settings.supportWhatsApp,
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F2B529] hover:text-[#DFBA6B] transition-colors"
            >
              WhatsApp Support &rarr;
            </a>
            <a
              href={`mailto:${settings.supportEmail}`}
              className="text-sm text-white/70 hover:text-white transition-colors"
            >
              {settings.supportEmail}
            </a>
          </div>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#DFBA6B]">
            Catalogue
          </h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                All Products
              </button>
            </li>
            {featuredFooterCats.map((cat) => (
              <li key={cat.id}>
                <button
                  type="button"
                  onClick={() => onSelectCategory(cat.id)}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  {cat.name}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#DFBA6B]">
            Marketplace
          </h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('vendors')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Vendors &amp; Portal
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('resellers')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Reseller Program
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Orders &amp; Wishlist
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Admin Back Office
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#DFBA6B]">
            Support &amp; Policies
          </h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('help')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Delivery Zones &amp; Fees
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('help')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Returns &amp; Refunds Policy
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('help')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Frequently Asked Questions
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('help')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Privacy &amp; Terms
              </button>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-white/55">
          <p>&copy; {new Date().getFullYear()} {settings.storeName}. All rights reserved.</p>
          <p>Paystack Verified Naira Checkout &middot; Nationwide Nigerian Delivery</p>
        </div>
      </div>
    </footer>
  );
}
