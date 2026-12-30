import {
  Baby,
  Briefcase,
  ChevronDown,
  ChevronRight,
  Footprints,
  Headphones,
  Home,
  Laptop,
  LogIn,
  LogOut,
  Menu,
  Search,
  Shirt,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Store,
  User as UserIcon,
  UtensilsCrossed,
  Watch,
  Wind,
  X,
} from 'lucide-react';
import { User } from 'firebase/auth';
import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { BRAND_LOGO_PATH, CATEGORY_REAL_SLIDES } from '../data/launchCatalog';
import { Category, Product, ViewRoute } from '../types';

interface HeaderProps {
  currentView: ViewRoute;
  categories: Category[];
  products: Product[];
  cartCount: number;
  unreadNotifications: number;
  user: User | null;
  onNavigate: (view: ViewRoute) => void;
  onSearchCatalog: (query: string) => void;
  onSelectCategory: (categoryId: string, subcategory?: string) => void;
  onSelectProduct: (slug: string) => void;
  onOpenCart: () => void;
  onOpenProfile: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

const PORTAL_LINKS: { label: string; view: ViewRoute }[] = [
  { label: 'Shop All', view: 'shop' },
  { label: 'Vendors', view: 'vendors' },
  { label: 'Resellers', view: 'resellers' },
  { label: 'Admin', view: 'admin' },
];

function CategoryIcon({ categoryId, className = 'w-5 h-5' }: { categoryId: string; className?: string }) {
  switch (categoryId) {
    case 'cat-home-living':
      return <Home className={className} strokeWidth={1.75} />;
    case 'cat-kitchen-dining':
      return <UtensilsCrossed className={className} strokeWidth={1.75} />;
    case 'cat-home-appliances':
      return <Wind className={className} strokeWidth={1.75} />;
    case 'cat-electronics':
      return <Headphones className={className} strokeWidth={1.75} />;
    case 'cat-phones-tablets':
      return <Smartphone className={className} strokeWidth={1.75} />;
    case 'cat-computers-accessories':
      return <Laptop className={className} strokeWidth={1.75} />;
    case 'cat-fashion-clothing':
      return <Shirt className={className} strokeWidth={1.75} />;
    case 'cat-bags-luggage':
      return <Briefcase className={className} strokeWidth={1.75} />;
    case 'cat-shoes-footwear':
      return <Footprints className={className} strokeWidth={1.75} />;
    case 'cat-beauty-personal-care':
      return <Sparkles className={className} strokeWidth={1.75} />;
    case 'cat-fashion-accessories':
      return <Watch className={className} strokeWidth={1.75} />;
    case 'cat-kids-toys-school':
      return <Baby className={className} strokeWidth={1.75} />;
    default:
      return <Store className={className} strokeWidth={1.75} />;
  }
}

function NigeriaFlagCircle() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="w-5 h-5 rounded-full shrink-0 border border-black/10"
      aria-hidden="true"
    >
      <rect x="0" y="0" width="8" height="24" fill="#008751" />
      <rect x="8" y="0" width="8" height="24" fill="#FFFFFF" />
      <rect x="16" y="0" width="8" height="24" fill="#008751" />
    </svg>
  );
}

function SupportSmileIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-5 h-5"
      aria-hidden="true"
    >
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
      <path d="M9.5 12.2c.6 1.1 1.5 1.6 2.5 1.6s1.9-.5 2.5-1.6" />
    </svg>
  );
}

export function Header({
  currentView,
  categories,
  products,
  cartCount,
  unreadNotifications,
  user,
  onNavigate,
  onSearchCatalog,
  onSelectCategory,
  onSelectProduct,
  onOpenCart,
  onOpenProfile,
  onSignIn,
  onSignOut,
}: HeaderProps) {
  const [megaOpen, setMegaOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [regionMenuOpen, setRegionMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [searchInput, setSearchInput] = useState('');

  const activeCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.active)
        .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
    [categories],
  );

  const [hoveredCategoryId, setHoveredCategoryId] = useState<string>(
    activeCategories[0]?.id || '',
  );

  const headerRef = useRef<HTMLElement | null>(null);
  const closeMegaTimer = useRef<number | null>(null);

  useEffect(() => {
    if (activeCategories.length > 0 && !activeCategories.some((c) => c.id === hoveredCategoryId)) {
      setHoveredCategoryId(activeCategories[0].id);
    }
  }, [activeCategories, hoveredCategoryId]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMegaOpen(false);
        setAccountMenuOpen(false);
        setRegionMenuOpen(false);
        setSearchFocused(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMegaOpen(false);
        setAccountMenuOpen(false);
        setRegionMenuOpen(false);
        setSearchFocused(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'Approved' && p.price > 0),
    [products],
  );

  const activeCategory = useMemo(
    () => activeCategories.find((c) => c.id === hoveredCategoryId) || activeCategories[0],
    [activeCategories, hoveredCategoryId],
  );

  const categoryProductCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of approvedProducts) {
      counts.set(p.categoryId, (counts.get(p.categoryId) || 0) + 1);
    }
    return counts;
  }, [approvedProducts]);

  // Resolve real photograph thumbnail for any category or subcategory
  const getCategoryCover = (cat: Category): { src: string; fit: 'cover' | 'contain' } => {
    const firstReal = CATEGORY_REAL_SLIDES[cat.id]?.[0];
    if (firstReal) {
      return { src: firstReal.imageUrl, fit: firstReal.fit || 'cover' };
    }
    return { src: cat.image || '', fit: 'cover' };
  };

  const getSubcategoryThumbnail = (
    cat: Category,
    sub: string,
    subIndex: number,
  ): { src: string; fit: 'cover' | 'contain' } => {
    const liveMatch = approvedProducts.find(
      (p) => p.categoryId === cat.id && p.subcategory === sub && p.images[0],
    );
    if (liveMatch?.images[0]) return { src: liveMatch.images[0], fit: 'cover' };

    const realSlides = CATEGORY_REAL_SLIDES[cat.id] || [];
    const exactMatch = realSlides.find(
      (s) => s.subcategory.toLowerCase() === sub.toLowerCase(),
    );
    if (exactMatch) {
      return { src: exactMatch.imageUrl, fit: exactMatch.fit || 'cover' };
    }
    if (realSlides.length > 0) {
      const picked = realSlides[subIndex % realSlides.length];
      return { src: picked.imageUrl, fit: picked.fit || 'cover' };
    }

    return { src: cat.image || '', fit: 'cover' };
  };

  // Search suggestions (matching categories, subcategories, and live products)
  const searchSuggestions = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    if (!q) {
      return {
        categories: activeCategories.slice(0, 4),
        subcategories: [
          { catId: 'cat-home-appliances', catName: 'Home Appliances', sub: 'Fans & Air Cooling' },
          { catId: 'cat-electronics', catName: 'Electronics', sub: 'Cameras & Tripods' },
          { catId: 'cat-phones-tablets', catName: 'Phones & Tablets', sub: 'Power Banks & Chargers' },
          { catId: 'cat-fashion-accessories', catName: 'Fashion Accessories', sub: 'Smart Watches' },
        ],
        products: approvedProducts.slice(0, 4),
      };
    }

    const matchedCats = activeCategories
      .filter((c) => c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q))
      .slice(0, 4);

    const matchedSubs: { catId: string; catName: string; sub: string }[] = [];
    for (const c of activeCategories) {
      for (const s of c.subcategories) {
        if (s.toLowerCase().includes(q)) {
          matchedSubs.push({ catId: c.id, catName: c.name, sub: s });
        }
      }
    }

    const matchedProds = approvedProducts
      .filter((p) =>
        `${p.name} ${p.brand} ${p.sku} ${p.subcategory}`.toLowerCase().includes(q),
      )
      .slice(0, 4);

    return {
      categories: matchedCats,
      subcategories: matchedSubs.slice(0, 5),
      products: matchedProds,
    };
  }, [searchInput, activeCategories, approvedProducts]);

  const openMegaMenu = () => {
    if (closeMegaTimer.current) {
      window.clearTimeout(closeMegaTimer.current);
      closeMegaTimer.current = null;
    }
    setAccountMenuOpen(false);
    setRegionMenuOpen(false);
    setSearchFocused(false);
    setMegaOpen(true);
  };

  const scheduleCloseMegaMenu = () => {
    if (closeMegaTimer.current) window.clearTimeout(closeMegaTimer.current);
    closeMegaTimer.current = window.setTimeout(() => {
      setMegaOpen(false);
    }, 150);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setSearchFocused(false);
    setMegaOpen(false);
    setMobileMenuOpen(false);
    onSearchCatalog(searchInput.trim());
  };

  const handlePickCategory = (categoryId: string, subcategory?: string) => {
    setMegaOpen(false);
    setSearchFocused(false);
    setMobileMenuOpen(false);
    onSelectCategory(categoryId, subcategory);
  };

  const handleNav = (view: ViewRoute) => {
    setMegaOpen(false);
    setAccountMenuOpen(false);
    setRegionMenuOpen(false);
    setMobileMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header ref={headerRef} className="w-full z-40">
      {/* Slim Non-Sticky Top Bar (Glittarz Obsidian Identity & Portal Links) */}
      <div className="hidden md:block bg-[#000000] text-white/80 border-b border-white/10">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-8 flex items-center justify-between text-[11px]">
          <div className="flex items-center gap-3 text-white/75">
            <span>Verified Multi-Vendor Catalogue</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span>Paystack Server-Verified Checkout</span>
            <span aria-hidden="true" className="text-white/30">·</span>
            <span>Nationwide Delivery in Naira (₦)</span>
          </div>
          <nav className="flex items-center gap-5 font-medium" aria-label="Marketplace Portals">
            {PORTAL_LINKS.map((item) => {
              const active =
                currentView === item.view ||
                (item.view === 'shop' && currentView === 'product');
              return (
                <button
                  key={item.view}
                  type="button"
                  onClick={() => handleNav(item.view)}
                  className={`whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#F2B529]' : 'text-white/80 hover:text-[#F2B529]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Main Sticky Temu-Matched Commerce Header */}
      <div className="sticky top-0 z-40 bg-white text-[#111113] border-b border-[#E5E3DD]">
        <div className="max-w-[1280px] mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3 lg:gap-5">
          {/* Left: Mobile Menu + Brand Mark + Temu-Style Categories Dropdown Trigger */}
          <div className="flex items-center gap-2 lg:gap-4 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-1.5 text-[#111113] hover:text-[#8A5B06] min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
              aria-label={mobileMenuOpen ? 'Close categories and menu' : 'Open categories and menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <button
              type="button"
              onClick={() => handleNav('home')}
              className="flex items-center bg-[#000000] rounded-md px-2 py-1 shrink-0 focus-visible:outline-2 focus-visible:outline-[#F2B529] focus-visible:outline-offset-2 cursor-pointer"
              aria-label="Glittarz The Marketplace Home"
            >
              <img
                src={BRAND_LOGO_PATH}
                alt="The Marketplace — Quality. Value. Delivered."
                referrerPolicy="no-referrer"
                className="h-7 sm:h-9 w-auto object-contain block"
              />
            </button>

            {/* Temu-Style "Categories v" Trigger */}
            <div
              className="hidden lg:block relative"
              onMouseEnter={openMegaMenu}
              onMouseLeave={scheduleCloseMegaMenu}
            >
              <button
                type="button"
                onClick={() => {
                  setMegaOpen((prev) => !prev);
                  setAccountMenuOpen(false);
                  setRegionMenuOpen(false);
                }}
                aria-expanded={megaOpen}
                aria-haspopup="true"
                className={`inline-flex items-center gap-1 px-2.5 py-2 text-[14px] font-medium whitespace-nowrap shrink-0 rounded-full transition-colors cursor-pointer ${
                  megaOpen
                    ? 'bg-[#F2F0EB] text-[#111113]'
                    : 'text-[#111113] hover:bg-[#F5F4F0]'
                }`}
              >
                <span>Categories</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    megaOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Center: Desktop/Tablet Temu-Style Pill Search Bar */}
          <div className="hidden md:block flex-1 max-w-[520px] min-w-0 relative">
            <form
              onSubmit={handleSearchSubmit}
              className="flex items-center w-full h-10 bg-white border-[1.8px] border-[#111113] rounded-full pl-4 pr-1 focus-within:ring-2 focus-within:ring-[#F2B529]/50 transition-shadow"
            >
              <input
                type="text"
                value={searchInput}
                onFocus={() => {
                  setSearchFocused(true);
                  setMegaOpen(false);
                  setAccountMenuOpen(false);
                  setRegionMenuOpen(false);
                }}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search mini fan, tripod stand, power bank, smart watch..."
                aria-label="Search Glittarz marketplace"
                className="flex-1 min-w-0 bg-transparent text-sm text-[#111113] placeholder:text-[#71717A] focus:outline-none pr-2"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  aria-label="Clear search"
                  className="p-1 text-[#71717A] hover:text-[#111113] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                aria-label="Search products"
                className="w-10 h-8 rounded-full bg-[#111113] hover:bg-[#27272A] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <Search className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </form>

            {/* Instant Search Dropdown */}
            {searchFocused && (
              <div className="absolute left-0 right-0 top-[calc(100%+6px)] bg-white border border-[#E5E3DD] shadow-xl rounded-xl p-4 z-50 space-y-4">
                {searchSuggestions.subcategories.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                      {searchInput.trim() ? 'Matching Subcategories' : 'Popular Departments'}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {searchSuggestions.subcategories.map((item) => (
                        <button
                          key={`${item.catId}-${item.sub}`}
                          type="button"
                          onClick={() => handlePickCategory(item.catId, item.sub)}
                          className="px-3 py-1.5 text-xs font-medium bg-[#F5F4F0] hover:bg-[#111113] hover:text-white text-[#111113] rounded-full transition-colors cursor-pointer"
                        >
                          {item.sub}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {searchSuggestions.categories.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                      Categories
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {searchSuggestions.categories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handlePickCategory(cat.id)}
                          className="flex items-center justify-between px-2.5 py-2 rounded-lg hover:bg-[#FAF9F6] text-left text-xs font-medium text-[#111113] cursor-pointer"
                        >
                          <span className="flex items-center gap-2 truncate">
                            <CategoryIcon categoryId={cat.id} className="w-3.5 h-3.5 text-[#8A5B06] shrink-0" />
                            <span className="truncate">{cat.name}</span>
                          </span>
                          <ChevronRight className="w-3.5 h-3.5 text-[#A1A1AA] shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {searchSuggestions.products.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-[#F0EFEA]">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#71717A]">
                      Approved Products
                    </p>
                    {searchSuggestions.products.map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          setSearchFocused(false);
                          onSelectProduct(prod.slug);
                        }}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg hover:bg-[#FAF9F6] text-left text-xs cursor-pointer"
                      >
                        <span className="font-medium text-[#111113] truncate pr-3">{prod.name}</span>
                        <span className="font-mono text-[#8A5B06] shrink-0">
                          ₦{prod.price.toLocaleString('en-NG')}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Right: Temu-Matched Utility Cluster (Orders & Account · Support · NG English · Cart) */}
          <div className="flex items-center gap-1.5 sm:gap-3 lg:gap-4 shrink-0">
            {/* Orders & Account */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setAccountMenuOpen((prev) => !prev);
                  setMegaOpen(false);
                  setRegionMenuOpen(false);
                }}
                aria-expanded={accountMenuOpen}
                className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-[#F5F4F0] transition-colors cursor-pointer min-h-[40px]"
              >
                {user?.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'Account avatar'}
                    referrerPolicy="no-referrer"
                    className="w-7 h-7 rounded-full object-cover border border-[#E5E3DD] shrink-0"
                  />
                ) : user ? (
                  <span className="w-7 h-7 rounded-full bg-[#111113] text-[#F2B529] text-xs font-bold flex items-center justify-center shrink-0">
                    {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
                  </span>
                ) : (
                  <UserIcon className="w-5 h-5 text-[#111113] shrink-0" strokeWidth={1.9} />
                )}
                <div className="hidden sm:flex flex-col text-left leading-[1.15]">
                  <span className="text-[12px] font-medium text-[#111113] whitespace-nowrap">
                    Orders &amp;
                  </span>
                  <span className="text-[12px] font-semibold text-[#111113] whitespace-nowrap flex items-center gap-1">
                    {user ? user.displayName?.split(' ')[0] || 'Account' : 'Account'}
                    {unreadNotifications > 0 && (
                      <span className="font-mono text-[10px] text-[#8A5B06]">
                        ({unreadNotifications})
                      </span>
                    )}
                  </span>
                </div>
              </button>

              {accountMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] w-64 bg-white border border-[#E5E3DD] shadow-xl rounded-xl py-2 z-50">
                  <div className="px-4 py-2.5 border-b border-[#F0EFEA] flex items-center gap-2.5">
                    {user?.photoURL ? (
                      <img
                        src={user.photoURL}
                        alt={user.displayName || 'Account avatar'}
                        referrerPolicy="no-referrer"
                        className="w-9 h-9 rounded-full object-cover border border-[#E5E3DD] shrink-0"
                      />
                    ) : (
                      <span className="w-9 h-9 rounded-full bg-[#111113] text-[#F2B529] text-xs font-bold flex items-center justify-center shrink-0">
                        {(user?.displayName || user?.email || 'G').charAt(0).toUpperCase()}
                      </span>
                    )}
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#111113] truncate">
                        {user ? user.displayName || user.email : 'Glittarz Account'}
                      </p>
                      <p className="text-[11px] text-[#71717A] truncate">
                        {user ? user.email : 'Google or Email & Password'}
                      </p>
                    </div>
                  </div>
                  <div className="py-1">
                    <button
                      type="button"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        onOpenProfile();
                      }}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#111113] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      My Profile &amp; Password Security
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('orders')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#111113] hover:bg-[#FAF9F6] flex items-center justify-between cursor-pointer"
                    >
                      <span>Orders &amp; Tracking</span>
                      {unreadNotifications > 0 && (
                        <span className="font-mono text-[11px] font-semibold text-[#8A5B06]">
                          {unreadNotifications}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('vendors')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#111113] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      Vendor Storefronts &amp; Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('resellers')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#111113] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      Reseller Commission Portal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('admin')}
                      className="w-full text-left px-4 py-2 text-xs font-medium text-[#111113] hover:bg-[#FAF9F6] cursor-pointer"
                    >
                      Glittarz Admin Dashboard
                    </button>
                  </div>
                  <div className="pt-1 border-t border-[#F0EFEA]">
                    {user ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onSignOut();
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-[#B91C1C] hover:bg-[#FEF2F2] flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" /> Sign Out
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onSignIn();
                        }}
                        className="w-full text-left px-4 py-2 text-xs font-semibold text-[#8A5B06] hover:bg-[#FAF9F6] flex items-center gap-2 cursor-pointer"
                      >
                        <LogIn className="w-3.5 h-3.5" /> Sign In / Create Account
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Smiling Chat Support Icon (exact Temu silhouette) */}
            <button
              type="button"
              onClick={() => handleNav('help')}
              title="Support, FAQ & WhatsApp Help"
              aria-label="Customer Support and Help"
              className={`p-2 rounded-full transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer ${
                currentView === 'help'
                  ? 'bg-[#F2F0EB] text-[#8A5B06]'
                  : 'text-[#111113] hover:bg-[#F5F4F0]'
              }`}
            >
              <SupportSmileIcon />
            </button>

            {/* Circular Nigerian Flag + English */}
            <div className="hidden md:block relative">
              <button
                type="button"
                onClick={() => {
                  setRegionMenuOpen((prev) => !prev);
                  setMegaOpen(false);
                  setAccountMenuOpen(false);
                }}
                aria-expanded={regionMenuOpen}
                className="flex items-center gap-1.5 px-2 py-1.5 rounded-full hover:bg-[#F5F4F0] transition-colors cursor-pointer min-h-[40px]"
              >
                <NigeriaFlagCircle />
                <span className="text-[13px] font-medium text-[#111113] whitespace-nowrap">
                  English
                </span>
              </button>

              {regionMenuOpen && (
                <div className="absolute right-0 top-[calc(100%+6px)] w-60 bg-white border border-[#E5E3DD] shadow-xl rounded-xl p-4 z-50 space-y-3">
                  <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#F0EFEA]">
                    <NigeriaFlagCircle />
                    <div>
                      <p className="text-xs font-semibold text-[#111113]">Nigeria (NG)</p>
                      <p className="text-[11px] text-[#71717A]">English · Nigerian Naira (₦)</p>
                    </div>
                  </div>
                  <p className="text-[11px] text-[#52525B] leading-relaxed">
                    All Glittarz prices include transparent Naira checkout via Paystack with
                    zone-based nationwide dispatch.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleNav('help')}
                    className="w-full py-2 text-xs font-semibold text-[#111113] bg-[#FAF9F6] hover:bg-[#111113] hover:text-white border border-[#E5E3DD] rounded-lg transition-colors cursor-pointer"
                  >
                    View Delivery Zones &amp; Fees
                  </button>
                </div>
              )}
            </div>

            {/* Shopping Cart Icon + Count */}
            <button
              type="button"
              onClick={onOpenCart}
              aria-label={`Open shopping cart with ${cartCount} items`}
              className="relative p-2 rounded-full hover:bg-[#F5F4F0] text-[#111113] transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center cursor-pointer"
            >
              <ShoppingCart className="w-[22px] h-[22px]" strokeWidth={1.9} />
              {cartCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#111113] text-[#F2B529] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Full-Width Pill Search Bar (fits cleanly on 320px+ screens without zooming) */}
        <div className="md:hidden px-3 pb-2.5">
          <form
            onSubmit={handleSearchSubmit}
            className="flex items-center w-full h-10 bg-white border-[1.6px] border-[#111113] rounded-full pl-3.5 pr-1"
          >
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search products or categories..."
              aria-label="Search Glittarz marketplace"
              className="flex-1 min-w-0 bg-transparent text-base text-[#111113] placeholder:text-[#71717A] focus:outline-none pr-2"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search"
                className="p-1 text-[#71717A] hover:text-[#111113] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <button
              type="submit"
              aria-label="Search products"
              className="w-9 h-8 rounded-full bg-[#111113] text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" strokeWidth={2.2} />
            </button>
          </form>
        </div>

        {/* Desktop Temu-Style 2-Pane Interactive Categories Mega Menu */}
        {megaOpen && activeCategory && (
          <div
            onMouseEnter={openMegaMenu}
            onMouseLeave={scheduleCloseMegaMenu}
            className="hidden lg:block absolute left-0 right-0 top-full bg-white border-b border-[#E5E3DD] shadow-2xl z-50"
          >
            <div className="max-w-[1280px] mx-auto px-6 py-5">
              <div className="grid grid-cols-12 border border-[#ECEAE4] rounded-xl overflow-hidden bg-white min-h-[440px] max-h-[540px]">
                {/* Left Pane: All 12 Categories */}
                <div className="col-span-3 bg-[#FAF9F6] border-r border-[#ECEAE4] overflow-y-auto py-2">
                  {activeCategories.map((cat) => {
                    const isSelected = cat.id === activeCategory.id;
                    const count = categoryProductCounts.get(cat.id) || 0;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onMouseEnter={() => setHoveredCategoryId(cat.id)}
                        onClick={() => handlePickCategory(cat.id)}
                        className={`w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-[13px] transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-white text-[#111113] font-semibold'
                            : 'text-[#3F3F46] hover:bg-white/70 hover:text-[#111113]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`shrink-0 ${
                              isSelected ? 'text-[#8A5B06]' : 'text-[#71717A]'
                            }`}
                          >
                            <CategoryIcon categoryId={cat.id} className="w-4 h-4" />
                          </span>
                          <span className="truncate">{cat.name}</span>
                        </span>
                        <span className="flex items-center gap-1 shrink-0">
                          {count > 0 && (
                            <span className="font-mono text-[11px] text-[#71717A] tabular-nums">
                              {count}
                            </span>
                          )}
                          <ChevronRight
                            className={`w-3.5 h-3.5 ${
                              isSelected ? 'text-[#111113]' : 'text-[#A1A1AA]'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Right Pane: Subcategories Visual Grid & Featured Category Preview */}
                <div className="col-span-9 p-6 overflow-y-auto flex flex-col justify-between gap-6">
                  <div className="space-y-5">
                    <div className="flex items-center justify-between gap-4 border-b border-[#F0EFEA] pb-3.5">
                      <div>
                        <h3 className="text-lg font-bold text-[#111113]">
                          {activeCategory.name}
                        </h3>
                        <p className="text-xs text-[#71717A] mt-0.5">
                          {activeCategory.description}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePickCategory(activeCategory.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#111113] hover:text-[#8A5B06] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        All in {activeCategory.name}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Temu-Style Circular Visual Subcategory Tiles (Real Photographs) */}
                    <div className="grid grid-cols-4 gap-5">
                      {(() => {
                        const cover = getCategoryCover(activeCategory);
                        return (
                          <button
                            type="button"
                            onClick={() => handlePickCategory(activeCategory.id)}
                            className="group flex flex-col items-center text-center gap-2.5 cursor-pointer"
                          >
                            <div className="w-24 h-24 rounded-full bg-white border border-[#E5E3DD] group-hover:border-[#111113] overflow-hidden flex items-center justify-center transition-colors">
                              {cover.src ? (
                                <img
                                  src={cover.src}
                                  alt={activeCategory.name}
                                  referrerPolicy="no-referrer"
                                  className={`w-full h-full ${
                                    cover.fit === 'contain' ? 'object-contain p-2 bg-white' : 'object-cover'
                                  }`}
                                />
                              ) : (
                                <CategoryIcon
                                  categoryId={activeCategory.id}
                                  className="w-8 h-8 text-[#8A5B06]"
                                />
                              )}
                            </div>
                            <span className="text-xs font-semibold text-[#111113] group-hover:text-[#8A5B06] leading-snug">
                              Shop All {activeCategory.name}
                            </span>
                          </button>
                        );
                      })()}

                      {activeCategory.subcategories.map((sub, subIdx) => {
                        const thumb = getSubcategoryThumbnail(activeCategory, sub, subIdx);
                        return (
                          <button
                            key={sub}
                            type="button"
                            onClick={() => handlePickCategory(activeCategory.id, sub)}
                            className="group flex flex-col items-center text-center gap-2.5 cursor-pointer"
                          >
                            <div className="w-24 h-24 rounded-full bg-white border border-[#E5E3DD] group-hover:border-[#111113] overflow-hidden flex items-center justify-center transition-colors">
                              {thumb.src ? (
                                <img
                                  src={thumb.src}
                                  alt={sub}
                                  referrerPolicy="no-referrer"
                                  className={`w-full h-full ${
                                    thumb.fit === 'contain' ? 'object-contain p-2 bg-white' : 'object-cover'
                                  }`}
                                />
                              ) : (
                                <div className="w-full h-full bg-[#FAF9F6] flex flex-col items-center justify-center text-[#52525B] group-hover:text-[#8A5B06] transition-colors">
                                  <CategoryIcon
                                    categoryId={activeCategory.id}
                                    className="w-7 h-7"
                                  />
                                </div>
                              )}
                            </div>
                            <span className="text-xs font-medium text-[#27272A] group-hover:text-[#8A5B06] leading-snug line-clamp-2">
                              {sub}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Bottom Strip inside Mega Menu: Quick Studio/Approved Showcase */}
                  <div className="pt-4 border-t border-[#F0EFEA] flex items-center justify-between gap-4 text-xs">
                    <span className="text-[#71717A]">
                      {categoryProductCounts.get(activeCategory.id) || 0} approved live listings in{' '}
                      <strong className="text-[#111113]">{activeCategory.name}</strong>
                    </span>
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => handleNav('vendors')}
                        className="font-medium text-[#52525B] hover:text-[#111113] cursor-pointer"
                      >
                        Supply to this category
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePickCategory(activeCategory.id)}
                        className="px-4 py-1.5 rounded-full bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] font-semibold transition-colors cursor-pointer"
                      >
                        Explore Department
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Temu-Style 2-Column Category Browser & Portal Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-x-0 top-[106px] sm:top-[114px] md:top-16 bottom-0 bg-white z-50 flex flex-col border-t border-[#E5E3DD]">
          {/* Quick Portal Strip */}
          <div className="px-4 py-2.5 bg-[#000000] text-white flex items-center gap-4 overflow-x-auto text-xs font-medium shrink-0">
            <button
              type="button"
              onClick={() => handleNav('home')}
              className={`whitespace-nowrap shrink-0 ${
                currentView === 'home' ? 'text-[#F2B529]' : 'text-white/85'
              }`}
            >
              Home
            </button>
            {PORTAL_LINKS.map((item) => (
              <button
                key={item.view}
                type="button"
                onClick={() => handleNav(item.view)}
                className={`whitespace-nowrap shrink-0 ${
                  currentView === item.view ? 'text-[#F2B529]' : 'text-white/85'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNav('orders')}
              className={`whitespace-nowrap shrink-0 ${
                currentView === 'orders' ? 'text-[#F2B529]' : 'text-white/85'
              }`}
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => handleNav('help')}
              className={`whitespace-nowrap shrink-0 ${
                currentView === 'help' ? 'text-[#F2B529]' : 'text-white/85'
              }`}
            >
              Support
            </button>
          </div>

          {/* 2-Column Category + Subcategory Mobile Browser */}
          <div className="flex-1 grid grid-cols-12 min-h-0">
            <div className="col-span-5 bg-[#FAF9F6] border-r border-[#E5E3DD] overflow-y-auto py-1">
              {activeCategories.map((cat) => {
                const isSelected = cat.id === activeCategory?.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setHoveredCategoryId(cat.id)}
                    className={`w-full px-3 py-3 text-left text-xs leading-snug border-b border-[#F0EFEA] ${
                      isSelected
                        ? 'bg-white font-semibold text-[#111113]'
                        : 'text-[#52525B]'
                    }`}
                  >
                    {cat.name}
                  </button>
                );
              })}
            </div>

            {activeCategory && (
              <div className="col-span-7 p-4 overflow-y-auto space-y-4">
                <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#F0EFEA]">
                  <h3 className="text-sm font-bold text-[#111113]">{activeCategory.name}</h3>
                  <button
                    type="button"
                    onClick={() => handlePickCategory(activeCategory.id)}
                    className="text-xs font-semibold text-[#8A5B06] whitespace-nowrap"
                  >
                    View All
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3.5">
                  {activeCategory.subcategories.map((sub, subIdx) => {
                    const thumb = getSubcategoryThumbnail(activeCategory, sub, subIdx);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handlePickCategory(activeCategory.id, sub)}
                        className="flex flex-col items-center text-center gap-1.5"
                      >
                        <div className="w-16 h-16 rounded-full bg-white border border-[#E5E3DD] overflow-hidden flex items-center justify-center">
                          {thumb.src ? (
                            <img
                              src={thumb.src}
                              alt={sub}
                              referrerPolicy="no-referrer"
                              className={`w-full h-full ${
                                thumb.fit === 'contain' ? 'object-contain p-1.5 bg-white' : 'object-cover'
                              }`}
                            />
                          ) : (
                            <CategoryIcon
                              categoryId={activeCategory.id}
                              className="w-6 h-6 text-[#8A5B06]"
                            />
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-[#27272A] leading-tight line-clamp-2">
                          {sub}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
