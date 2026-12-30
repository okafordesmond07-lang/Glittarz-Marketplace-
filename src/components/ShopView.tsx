import {
  Grid2x2,
  Heart,
  List,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Star,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  Category,
  formatNaira,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  Product,
  ViewRoute,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface ShopViewProps {
  categories: Category[];
  products: Product[];
  recentlyViewedIds: string[];
  wishlistIds: string[];
  initialSearch: string;
  initialCategoryId: string;
  initialSubcategory?: string;
  onClearInitialFilters: () => void;
  onSelectProduct: (slug: string) => void;
  onQuickAddToCart: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
  onNavigate: (view: ViewRoute) => void;
}

type SortOption = 'newest' | 'price-asc' | 'price-desc' | 'popularity';
type AvailabilityFilter = 'all' | 'in-stock' | 'out-of-stock';

export function ShopView({
  categories,
  products,
  recentlyViewedIds,
  wishlistIds,
  initialSearch,
  initialCategoryId,
  initialSubcategory = '',
  onClearInitialFilters,
  onSelectProduct,
  onQuickAddToCart,
  onToggleWishlist,
  onNavigate,
}: ShopViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategoryId, setSelectedCategoryId] = useState(initialCategoryId);
  const [selectedSubcategory, setSelectedSubcategory] = useState(initialSubcategory);
  const [selectedBrand, setSelectedBrand] = useState('');
  const [availability, setAvailability] = useState<AvailabilityFilter>('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'Approved' && p.price > 0),
    [products],
  );

  const activeCategory = useMemo(
    () => categories.find((c) => c.id === selectedCategoryId),
    [categories, selectedCategoryId],
  );

  const availableBrands = useMemo(() => {
    const set = new Set<string>();
    for (const p of approvedProducts) {
      if (p.brand && p.brand.trim()) set.add(p.brand.trim());
    }
    return Array.from(set).sort();
  }, [approvedProducts]);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of approvedProducts) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [approvedProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const min = minPrice ? Number(minPrice) : 0;
    const max = maxPrice ? Number(maxPrice) : Number.POSITIVE_INFINITY;

    const list = approvedProducts.filter((product) => {
      if (selectedCategoryId && product.categoryId !== selectedCategoryId) return false;
      if (selectedSubcategory && product.subcategory !== selectedSubcategory) return false;
      if (selectedBrand && product.brand !== selectedBrand) return false;

      const stock = getEffectiveProductStock(product);
      if (availability === 'in-stock' && stock <= 0) return false;
      if (availability === 'out-of-stock' && stock > 0) return false;

      const price = getEffectiveProductPrice(product);
      if (price < min || price > max) return false;

      if (q) {
        const hay = `${product.name} ${product.brand} ${product.sku} ${product.description} ${product.subcategory} ${product.vendorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return getEffectiveProductPrice(a) - getEffectiveProductPrice(b);
      if (sortBy === 'price-desc') return getEffectiveProductPrice(b) - getEffectiveProductPrice(a);
      if (sortBy === 'popularity') {
        const scoreA = (a.featured ? 20 : 0) + (a.trending ? 15 : 0) + (a.reviewCount || 0) * 3 + (a.averageRating || 0) * 2;
        const scoreB = (b.featured ? 20 : 0) + (b.trending ? 15 : 0) + (b.reviewCount || 0) * 3 + (b.averageRating || 0) * 2;
        return scoreB - scoreA;
      }
      return b.id.localeCompare(a.id);
    });
  }, [
    approvedProducts,
    searchQuery,
    selectedCategoryId,
    selectedSubcategory,
    selectedBrand,
    availability,
    minPrice,
    maxPrice,
    sortBy,
  ]);

  const recentlyViewedProducts = useMemo(
    () =>
      recentlyViewedIds
        .map((id) => approvedProducts.find((p) => p.id === id))
        .filter((p): p is Product => Boolean(p))
        .slice(0, 4),
    [recentlyViewedIds, approvedProducts],
  );

  const resetAllFilters = () => {
    setSearchQuery('');
    setSelectedCategoryId('');
    setSelectedSubcategory('');
    setSelectedBrand('');
    setAvailability('all');
    setMinPrice('');
    setMaxPrice('');
    setSortBy('newest');
    onClearInitialFilters();
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Page Title & Toolbar */}
      <div className="border-b border-[#E5E3DD] pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
            Glittarz Public Catalogue
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-[#111113] mt-1">
            {activeCategory
              ? selectedSubcategory
                ? `${activeCategory.name} — ${selectedSubcategory}`
                : activeCategory.name
              : 'All Approved Products'}
          </h1>
          <p className="text-sm text-[#52525B] mt-1">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'product' : 'products'} available across verified vendors.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, SKU, brand..."
              className="w-full bg-white border border-[#D4D2CC] pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#111113]"
            />
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort products"
            className="bg-white border border-[#D4D2CC] px-3 py-2 text-sm focus:outline-none focus:border-[#111113]"
          >
            <option value="newest">Sort: Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="popularity">Sort: Popularity</option>
          </select>

          <div className="inline-flex border border-[#D4D2CC] bg-white">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 cursor-pointer ${
                viewMode === 'grid' ? 'bg-[#111113] text-white' : 'text-[#52525B] hover:text-[#111113]'
              }`}
            >
              <Grid2x2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 cursor-pointer ${
                viewMode === 'list' ? 'bg-[#111113] text-white' : 'text-[#52525B] hover:text-[#111113]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowMobileFilters((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 border border-[#111113] text-xs font-semibold uppercase tracking-[0.08em] cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
          </button>
        </div>
      </div>

      {/* Main Layout: Sidebar Filters + Catalogue Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside
          className={`lg:col-span-3 space-y-6 ${
            showMobileFilters ? 'block' : 'hidden lg:block'
          }`}
        >
          {/* Categories */}
          <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113]">
                Categories (12)
              </h2>
              {selectedCategoryId && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId('');
                    setSelectedSubcategory('');
                  }}
                  className="text-xs text-[#8A5B06] hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <ul className="space-y-1.5 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategoryId('');
                    setSelectedSubcategory('');
                  }}
                  className={`w-full flex items-center justify-between py-1 text-left cursor-pointer ${
                    !selectedCategoryId
                      ? 'font-semibold text-[#111113]'
                      : 'text-[#52525B] hover:text-[#111113]'
                  }`}
                >
                  <span>All Departments</span>
                  <span className="font-mono text-xs text-[#71717A]">{approvedProducts.length}</span>
                </button>
              </li>
              {categories
                .filter((c) => c.active)
                .map((cat) => (
                  <li key={cat.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCategoryId(cat.id);
                        setSelectedSubcategory('');
                      }}
                      className={`w-full flex items-center justify-between py-1 text-left cursor-pointer ${
                        selectedCategoryId === cat.id
                          ? 'font-semibold text-[#8A5B06]'
                          : 'text-[#52525B] hover:text-[#111113]'
                      }`}
                    >
                      <span className="truncate pr-2">{cat.name}</span>
                      <span className="font-mono text-xs text-[#71717A] shrink-0">
                        {categoryCounts.get(cat.id) || 0}
                      </span>
                    </button>

                    {selectedCategoryId === cat.id && cat.subcategories.length > 0 && (
                      <ul className="pl-3 mt-1.5 space-y-1 border-l border-[#E5E3DD]">
                        {cat.subcategories.map((sub) => (
                          <li key={sub}>
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedSubcategory((prev) => (prev === sub ? '' : sub))
                              }
                              className={`text-xs text-left py-0.5 cursor-pointer ${
                                selectedSubcategory === sub
                                  ? 'font-semibold text-[#111113]'
                                  : 'text-[#71717A] hover:text-[#111113]'
                              }`}
                            >
                              {sub}
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
            </ul>
          </div>

          {/* Price Range Filter */}
          <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113]">
              Price Range (₦)
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="Min ₦"
                className="w-full border border-[#D4D2CC] px-2.5 py-2 text-xs font-mono"
              />
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Max ₦"
                className="w-full border border-[#D4D2CC] px-2.5 py-2 text-xs font-mono"
              />
            </div>
          </div>

          {/* Brand Filter */}
          <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113]">
              Brand
            </h2>
            <select
              value={selectedBrand}
              onChange={(e) => setSelectedBrand(e.target.value)}
              className="w-full border border-[#D4D2CC] px-3 py-2 text-xs bg-white"
            >
              <option value="">All Brands</option>
              {availableBrands.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>

          {/* Availability Filter */}
          <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#111113]">
              Availability
            </h2>
            <div className="space-y-2 text-xs">
              {(
                [
                  { id: 'all', label: 'All Approved Listings' },
                  { id: 'in-stock', label: 'In Stock Only' },
                  { id: 'out-of-stock', label: 'Out of Stock' },
                ] as const
              ).map((opt) => (
                <label key={opt.id} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="availability"
                    checked={availability === opt.id}
                    onChange={() => setAvailability(opt.id)}
                    className="accent-[#111113]"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={resetAllFilters}
            className="w-full py-2.5 border border-[#111113] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#111113] hover:text-white transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" /> Reset All Filters
          </button>
        </aside>

        {/* Product Results */}
        <div className="lg:col-span-9 space-y-10">
          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-[#E5E3DD] p-10 text-center space-y-4">
              <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                {approvedProducts.length === 0
                  ? 'No Approved Products Published Yet'
                  : 'No Products Match Your Filters'}
              </h2>
              <p className="text-sm text-[#52525B] max-w-md mx-auto">
                {approvedProducts.length === 0
                  ? 'Sample launch templates are held in Draft status with zero price and zero stock until approved by a Glittarz Administrator.'
                  : 'Try broadening your price range, clearing search keywords, or exploring another category.'}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                {approvedProducts.length > 0 ? (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                  >
                    Clear Filters
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => onNavigate('admin')}
                      className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                    >
                      Approve Products in Admin
                    </button>
                    <button
                      type="button"
                      onClick={() => onNavigate('vendors')}
                      className="px-5 py-2.5 border border-[#111113] text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer"
                    >
                      Submit via Vendor Portal
                    </button>
                  </>
                )}
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredProducts.map((product) => {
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
                    className="group bg-white border border-[#E5E3DD] hover:border-[#111113] transition-colors flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative aspect-[4/3] bg-[#F2F0EB] overflow-hidden">
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product.slug)}
                          className="w-full h-full block cursor-pointer"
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
                          aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}
                          className="absolute top-2.5 right-2.5 w-9 h-9 bg-white/90 hover:bg-white flex items-center justify-center border border-[#E5E3DD] cursor-pointer"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              wished ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#111113]'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="p-4 space-y-2">
                        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.1em] text-[#71717A]">
                          <span className="truncate">{product.vendorName}</span>
                          <span className={stock > 0 ? 'text-[#15803D] font-medium' : 'text-[#B91C1C] font-medium'}>
                            {stock > 0 ? `In Stock (${stock})` : 'Out of Stock'}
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

                        {product.reviewCount > 0 && (
                          <div className="flex items-center gap-1 text-xs text-[#52525B]">
                            <Star className="w-3.5 h-3.5 fill-[#F2B529] text-[#F2B529]" />
                            <span className="font-mono font-medium">{product.averageRating.toFixed(1)}</span>
                            <span className="text-[#71717A]">({product.reviewCount})</span>
                          </div>
                        )}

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

                    <div className="px-4 pb-4 pt-2">
                      <button
                        type="button"
                        disabled={stock <= 0}
                        onClick={() => onQuickAddToCart(product)}
                        className={`w-full py-2.5 text-xs font-semibold uppercase tracking-[0.1em] flex items-center justify-center gap-1.5 transition-colors ${
                          stock > 0
                            ? 'bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer'
                            : 'bg-[#E5E3DD] text-[#71717A] cursor-not-allowed'
                        }`}
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        {stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredProducts.map((product) => {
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
                    className="bg-white border border-[#E5E3DD] hover:border-[#111113] transition-colors grid grid-cols-1 sm:grid-cols-12"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.slug)}
                      className="sm:col-span-4 aspect-[4/3] sm:aspect-auto bg-[#F2F0EB] overflow-hidden cursor-pointer"
                    >
                      <ProductVisual
                        src={product.images[0]}
                        alt={product.name}
                        categoryId={product.categoryId}
                        title={product.name}
                        sku={product.sku}
                        className="w-full h-full"
                      />
                    </button>
                    <div className="sm:col-span-8 p-5 flex flex-col justify-between gap-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs text-[#71717A]">
                          <span>
                            {product.vendorName} &middot; {product.brand || 'Glittarz'} &middot;{' '}
                            <span className="font-mono">{product.sku}</span>
                          </span>
                          <span className={stock > 0 ? 'text-[#15803D] font-semibold' : 'text-[#B91C1C] font-semibold'}>
                            {stock > 0 ? `${stock} Available` : 'Out of Stock'}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectProduct(product.slug)}
                          className="text-left block cursor-pointer"
                        >
                          <h3 className="text-lg font-semibold text-[#111113] hover:text-[#8A5B06]">
                            {product.name}
                          </h3>
                        </button>
                        <p className="text-sm text-[#52525B] line-clamp-2">{product.description}</p>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#F0EFEA]">
                        <div className="flex items-baseline gap-2.5">
                          <span className="font-mono text-xl font-bold text-[#111113]">
                            {formatNaira(price)}
                          </span>
                          {product.compareAtPrice > price && (
                            <>
                              <span className="font-mono text-xs text-[#71717A] line-through">
                                {formatNaira(product.compareAtPrice)}
                              </span>
                              <span className="font-mono text-xs font-semibold text-[#8A5B06]">
                                -{discountPct}%
                              </span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onToggleWishlist(product.id)}
                            aria-label="Toggle wishlist"
                            className="p-2.5 border border-[#D4D2CC] hover:border-[#111113] cursor-pointer"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                wished ? 'fill-[#B91C1C] text-[#B91C1C]' : 'text-[#111113]'
                              }`}
                            />
                          </button>
                          <button
                            type="button"
                            disabled={stock <= 0}
                            onClick={() => onQuickAddToCart(product)}
                            className={`px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] flex items-center gap-1.5 ${
                              stock > 0
                                ? 'bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer'
                                : 'bg-[#E5E3DD] text-[#71717A] cursor-not-allowed'
                            }`}
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            {stock > 0 ? 'Add to Cart' : 'Out of Stock'}
                          </button>
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Recently Viewed Products */}
          {recentlyViewedProducts.length > 0 && (
            <div className="pt-8 border-t border-[#E5E3DD] space-y-5">
              <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                Recently Viewed
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {recentlyViewedProducts.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectProduct(item.slug)}
                    className="text-left bg-white border border-[#E5E3DD] hover:border-[#111113] transition-colors cursor-pointer"
                  >
                    <div className="aspect-[4/3] bg-[#F2F0EB]">
                      <ProductVisual
                        src={item.images[0]}
                        alt={item.name}
                        categoryId={item.categoryId}
                        title={item.name}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-semibold text-[#111113] line-clamp-1">{item.name}</p>
                      <p className="font-mono text-xs font-bold text-[#8A5B06] mt-1">
                        {formatNaira(getEffectiveProductPrice(item))}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
