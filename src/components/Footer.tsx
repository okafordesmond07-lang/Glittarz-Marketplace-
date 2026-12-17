import { BRAND_LOGO_PATH } from '../data/launchCatalog';
import { AppView, buildWhatsAppUrl } from '../types';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onSelectCategory: (categoryId: string) => void;
}

export function Footer({ onNavigate, onSelectCategory }: FooterProps) {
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
            Curated everyday goods from verified Nigerian partner studios. Transparent Naira pricing,
            server-verified online payments, and flat zone-based delivery nationwide.
          </p>
          <div className="pt-1">
            <a
              href={buildWhatsAppUrl('Hello Glittarz Marketplace Support, I have a question about shopping on The Marketplace.')}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm font-medium text-[#F2B529] hover:text-[#DFBA6B] transition-colors"
            >
              WhatsApp Customer Support &rarr;
            </a>
          </div>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#DFBA6B]">
            Shop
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
            <li>
              <button
                type="button"
                onClick={() => onSelectCategory('cat-electronics')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Electronics &amp; Audio
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onSelectCategory('cat-watches')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Watches &amp; Jewellery
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onSelectCategory('cat-beauty')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Beauty &amp; Skincare
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onSelectCategory('cat-home')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Home &amp; Kitchen
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#DFBA6B]">
            Customers
          </h3>
          <ul className="space-y-2 text-sm text-white/75">
            <li>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Track Your Order
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('orders')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Account &amp; Addresses
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('vendors')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Partner Storefronts
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="hover:text-white transition-colors cursor-pointer"
              >
                Staff Back Office
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-xs font-semibold tracking-[0.14em] uppercase text-[#DFBA6B]">
            Policies &amp; Support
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
          <p>&copy; {new Date().getFullYear()} Glittarz — The Marketplace. All rights reserved.</p>
          <p>Lagos &amp; Abuja Fulfilment &middot; Prices in Nigerian Naira (₦)</p>
        </div>
      </div>
    </footer>
  );
}
