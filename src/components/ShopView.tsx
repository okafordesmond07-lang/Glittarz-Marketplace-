import { Search, SlidersHorizontal, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Category, formatNaira, Product, Vendor } from '../types';
import { ProductVisual } from './ProductVisual';

interface ShopViewProps {
  products: Product[];
  categories: Category[];
  vendors: Vendor[];
  selectedCategoryId: string;
  initialSearch: string;
  onSelectCategory: (categoryId: string) => void;
  onOpenProduct: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'name';

export function ShopView({
  products,
  categories,
  vendors,
  selectedCategoryId,
  initialSearch,
  onSelectCategory,
  onOpenProduct,
  onQuickAdd,
}: ShopViewProps) {
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedVendorId, setSelectedVendorId] = useState('all');
  const [selectedSubcategory, setSelectedSubcategory] = useState('all');
  const [maxPrice, setMaxPrice] = useState<number>(350000);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  const vendorById = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const activeCategory = categories.find((c) => c.id === selectedCategoryId);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.status !== 'published') return false;
      if (selectedCategoryId !== 'all' && p.categoryId !== selectedCategoryId) return false;
      if (selectedSubcategory !== 'all' && p.subcategory !== selectedSubcategory) return false;
      if (selectedVendorId !== 'all' && p.vendorId !== selectedVendorId) return false;
      if (p.price > maxPrice) return false;
      if (inStockOnly && p.stock <= 0) return false;
      if (q) {
        const vendorName = vendorById.get(p.vendorId)?.name.toLowerCase() || '';
        const catName = categoryById.get(p.categoryId)?.name.toLowerCase() || '';
        const hay = `${p.name} ${p.description} ${p.sku} ${p.subcategory} ${vendorName} ${catName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return Number(b.featured) - Number(a.featured);
    });
  }, [
    products,
    searchQuery,
    selectedCategoryId,
    selectedSubcategory,
    selectedVendorId,
    maxPrice,
    inStockOnly,
    sortBy,
    vendorById,
    categoryById,
  ]);

  const clearFilters = () => {
    setSearchQuery('');
    onSelectCategory('all');
    setSelectedSubcategory('all');
    setSelectedVendorId('all');
    setMaxPrice(350000);
    setInStockOnly(false);
    setSortBy('featured');
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Header & Search Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E6E2D9] pb-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#8A5B06]">
            {activeCategory ? activeCategory.name : 'Complete Catalogue'}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-[#111113]">
            {activeCategory ? activeCategory.name : 'Shop The Marketplace'}
          </h1>
          <p className="text-sm text-[#52525B] max-w-xl">
            {activeCategory
              ? activeCategory.description
              : 'Browse all 12 curated departments priced transparently in Nigerian Naira.'}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full lg:w-auto">
          <div className="relative flex-1 sm:w-72">
            <Search className="w-4 h-4 text-[#71717A] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter by product, SKU, or brand..."
              className="w-full bg-white border border-[#E6E2D9] pl-10 pr-3 py-2.5 text-sm text-[#111113] focus:outline-none focus:border-[#111113]"
            />
          </div>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
            aria-label="Sort products"
            className="bg-white border border-[#E6E2D9] px-3.5 py-2.5 text-sm text-[#111113] focus:outline-none focus:border-[#111113] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="name">Name: A to Z</option>
          </select>
        </div>
      </div>

      {/* Category Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => {
            onSelectCategory('all');
            setSelectedSubcategory('all');
          }}
          className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            selectedCategoryId === 'all'
              ? 'bg-[#000000] text-[#F2B529]'
              : 'bg-white border border-[#E6E2D9] text-[#52525B] hover:text-[#111113]'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => {
              onSelectCategory(cat.id);
              setSelectedSubcategory('all');
            }}
            className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategoryId === cat.id
                ? 'bg-[#000000] text-[#F2B529]'
                : 'bg-white border border-[#E6E2D9] text-[#52525B] hover:text-[#111113]'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Sub-filter Toolbar */}
      <div className="bg-white border border-[#E6E2D9] p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#111113]">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            Filters
          </span>

          {activeCategory && activeCategory.subcategories.length > 0 && (
            <select
              value={selectedSubcategory}
              onChange={(e) => setSelectedSubcategory(e.target.value)}
              aria-label="Subcategory filter"
              className="bg-[#FAF9F6] border border-[#E6E2D9] px-2.5 py-1.5 text-xs text-[#111113]"
            >
              <option value="all">All Subcategories</option>
              {activeCategory.subcategories.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              ))}
            </select>
          )}

          <select
            value={selectedVendorId}
            onChange={(e) => setSelectedVendorId(e.target.value)}
            aria-label="Vendor filter"
            className="bg-[#FAF9F6] border border-[#E6E2D9] px-2.5 py-1.5 text-xs text-[#111113]"
          >
            <option value="all">All Partner Vendors</option>
            {vendors
              .filter((v) => v.active)
              .map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
          </select>

          <label className="flex items-center gap-2 text-[#52525B]">
            <span>Max Price:</span>
            <input
              type="range"
              min={20000}
              max={350000}
              step={5000}
              value={maxPrice}
              onChange={(e) => setMaxPrice(Number(e.target.value))}
              className="accent-[#111113] w-28"
            />
            <span className="font-mono font-semibold text-[#111113] tabular-nums">
              {formatNaira(maxPrice)}
            </span>
          </label>

          <label className="inline-flex items-center gap-1.5 text-[#52525B] cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-[#111113]"
            />
            <span>In stock only</span>
          </label>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#52525B]">
          <span className="font-mono tabular-nums">
            {filteredProducts.length} {filteredProducts.length === 1 ? 'result' : 'results'}
          </span>
          {(selectedCategoryId !== 'all' ||
            selectedVendorId !== 'all' ||
            searchQuery ||
            maxPrice < 350000 ||
            inStockOnly) && (
            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 text-[#111113] font-medium hover:text-[#B87D0A] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Product Grid */}
      {products.filter((p) => p.status === 'published').length === 0 ? (
        <div className="bg-white border border-[#E6E2D9] p-12 text-center space-y-4">
          <p className="text-xs font-medium text-[#8A5B06]">
            {activeCategory ? activeCategory.name : 'Glittarz — The Marketplace'}
          </p>
          <h2 className="font-display text-3xl font-bold text-[#111113]">
            Products Uploading Soon
          </h2>
          <p className="text-sm text-[#52525B] max-w-lg mx-auto leading-relaxed">
            No live products have been uploaded to this department yet. Once products are added in
            the Admin Dashboard (or imported from your official product sheet), they will appear here
            with Naira pricing, variations, and zone delivery options.
          </p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white border border-[#E6E2D9] p-12 text-center space-y-4">
          <h2 className="font-display text-2xl font-bold text-[#111113]">
            No products match those filters
          </h2>
          <p className="text-sm text-[#52525B] max-w-md mx-auto">
            Try widening your Naira price limit or clearing your active department filter to see
            all available products.
          </p>
          <button
            type="button"
            onClick={clearFilters}
            className="px-5 py-2.5 bg-[#000000] text-white text-sm font-medium hover:bg-[#1D1D21] cursor-pointer"
          >
            Clear All Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-7">
          {filteredProducts.map((product) => {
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
                      <span className="truncate">{category?.name || 'Marketplace'}</span>
                      <span aria-hidden="true">&middot;</span>
                      <span className="truncate">{vendor?.name || 'Verified Partner'}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenProduct(product.slug)}
                      className="text-left block w-full cursor-pointer"
                    >
                      <h2 className="text-base font-semibold text-[#111113] group-hover:text-[#B87D0A] transition-colors line-clamp-2">
                        {product.name}
                      </h2>
                    </button>
                    <p className="text-xs text-[#71717A] line-clamp-2">{product.description}</p>
                  </div>

                  <div className="flex items-end justify-between gap-3 pt-3 border-t border-[#F0ECE3]">
                    <div>
                      <div className="font-mono text-base font-semibold text-[#111113] tabular-nums">
                        {formatNaira(product.price)}
                      </div>
                      <div className="text-[11px] text-[#71717A]">
                        {outOfStock ? 'Currently unavailable' : `${product.stock} in stock`}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className="px-4 py-2 text-xs font-semibold bg-[#111113] text-white hover:bg-[#F2B529] hover:text-[#000000] disabled:opacity-40 transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[38px]"
                    >
                      {outOfStock ? 'Sold Out' : 'Add to Bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
