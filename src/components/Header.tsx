import { Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import { BRAND_LOGO_PATH } from '../data/launchCatalog';
import { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  cartCount: number;
  onNavigate: (view: AppView) => void;
  onOpenCart: () => void;
}

const NAV_ITEMS: { label: string; view: AppView }[] = [
  { label: 'Shop', view: 'shop' },
  { label: 'Vendors', view: 'vendors' },
  { label: 'Orders', view: 'orders' },
  { label: 'Help', view: 'help' },
  { label: 'Admin', view: 'admin' },
];

export function Header({ currentView, cartCount, onNavigate, onOpenCart }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#000000] text-white border-b border-white/10">
      <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Seamless Brand Mark */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="flex items-center shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2B529] focus-visible:outline-offset-2 cursor-pointer"
          aria-label="Glittarz The Marketplace Home"
        >
          <img
            src={BRAND_LOGO_PATH}
            alt="The Marketplace — Quality. Value. Delivered."
            referrerPolicy="no-referrer"
            className="h-11 sm:h-12 w-auto object-contain block"
          />
        </button>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const active =
              currentView === item.view ||
              (item.view === 'vendors' && currentView === 'vendor-detail') ||
              (item.view === 'shop' && currentView === 'product');
            return (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'text-[#F2B529] border-[#F2B529]'
                    : 'text-white/80 border-transparent hover:text-white hover:border-white/35'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single Primary Action (Shopping Bag) + mobile menu toggle */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#F2B529] text-[#000000] text-sm font-semibold hover:bg-[#DFBA6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            aria-label={`Open shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2} />
            <span>Bag</span>
            <span className="font-mono tabular-nums text-xs font-bold">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="md:hidden p-2.5 text-white/90 hover:text-[#F2B529] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="md:hidden bg-[#0A0A0B] border-t border-white/10 px-4 py-3">
          <div className="flex flex-col divide-y divide-white/10">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className={`text-left py-3 text-sm font-medium min-h-[44px] ${
                currentView === 'home' ? 'text-[#F2B529]' : 'text-white/85'
              }`}
            >
              Home
            </button>
            {NAV_ITEMS.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`text-left py-3 text-sm font-medium min-h-[44px] ${
                  currentView === item.view ? 'text-[#F2B529]' : 'text-white/85'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
}
