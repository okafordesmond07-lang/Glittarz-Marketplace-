import { User } from 'firebase/auth';
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  PackagePlus,
  Plus,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { STUDIO_PRODUCT_LIBRARY } from '../data/launchCatalog';
import {
  compressImageFile,
  fetchMyVendorProfiles,
  fetchVendorOrders,
  fetchVendorOwnedProducts,
  saveProduct,
  saveVendor,
} from '../services/marketplaceService';
import {
  Category,
  formatNaira,
  formatTimestamp,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  Order,
  Product,
  ProductSpec,
  ProductVariant,
  slugify,
  Vendor,
} from '../types';
import { ProductVisual } from './ProductVisual';

interface VendorViewProps {
  vendors: Vendor[];
  products: Product[];
  categories: Category[];
  selectedVendorSlug: string;
  user: User | null;
  onSelectVendorSlug: (slug: string) => void;
  onSelectProduct: (slug: string) => void;
  onQuickAddToCart: (product: Product) => void;
  onSignIn: () => void;
  onCatalogMutated: () => void;
}

export function VendorView({
  vendors,
  products,
  categories,
  selectedVendorSlug,
  user,
  onSelectVendorSlug,
  onSelectProduct,
  onQuickAddToCart,
  onSignIn,
  onCatalogMutated,
}: VendorViewProps) {
  const [mode, setMode] = useState<'directory' | 'portal'>('directory');
  const [myVendors, setMyVendors] = useState<Vendor[]>([]);
  const [myProducts, setMyProducts] = useState<Product[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [portalLoading, setPortalLoading] = useState(false);
  const [portalMsg, setPortalMsg] = useState('');
  const [portalErr, setPortalErr] = useState('');

  // Vendor Registration Form
  const [vName, setVName] = useState('');
  const [vTagline, setVTagline] = useState('');
  const [vDesc, setVDesc] = useState('');
  const [vLocation, setVLocation] = useState('Lagos, Nigeria');
  const [vWindow, setVWindow] = useState('24–48 hours dispatch');

  // Product Submission Form
  const [editingProductId, setEditingProductId] = useState('');
  const [pName, setPName] = useState('');
  const [pBrand, setPBrand] = useState('');
  const [pSku, setPSku] = useState('');
  const [pCatId, setPCatId] = useState(categories[0]?.id || 'cat-home-living');
  const [pSubcat, setPSubcat] = useState('');
  const [pDesc, setPDesc] = useState('');
  const [pCost, setPCost] = useState('0');
  const [pStock, setPStock] = useState('0');
  const [pLowStock, setPLowStock] = useState('5');
  const [pSubmitMode, setPSubmitMode] = useState<'Draft' | 'Pending Approval'>('Pending Approval');
  const [pImages, setPImages] = useState<string[]>([]);
  const [pVariants, setPVariants] = useState<ProductVariant[]>([]);
  const [pSpecs, setPSpecs] = useState<ProductSpec[]>([{ key: '', value: '' }]);

  const loadPortalData = async (uid: string) => {
    setPortalLoading(true);
    try {
      const [vens, prods, ords] = await Promise.all([
        fetchMyVendorProfiles(uid),
        fetchVendorOwnedProducts(uid),
        fetchVendorOrders(uid),
      ]);
      setMyVendors(vens);
      setMyProducts(prods);
      setMyOrders(ords);
    } finally {
      setPortalLoading(false);
    }
  };

  useEffect(() => {
    if (mode === 'portal' && user) {
      void loadPortalData(user.uid);
    }
  }, [mode, user]);

  const activeVendors = useMemo(
    () => vendors.filter((v) => v.active && v.status === 'active'),
    [vendors],
  );

  const selectedVendor = useMemo(
    () => activeVendors.find((v) => v.slug === selectedVendorSlug) || null,
    [activeVendors, selectedVendorSlug],
  );

  const approvedProducts = useMemo(
    () => products.filter((p) => p.status === 'Approved' && p.price > 0),
    [products],
  );

  const primaryVendor = myVendors[0] || null;
  const activeCat = categories.find((c) => c.id === pCatId);

  const handleRegisterVendor = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setPortalErr('');
    setPortalMsg('');
    if (vName.trim().length < 2) {
      setPortalErr('Enter your business or store name.');
      return;
    }
    try {
      const slug = slugify(vName);
      const id = `vendor-${slug}-${Date.now().toString(36).slice(-4)}`;
      const monogram = vName
        .trim()
        .split(/\s+/)
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2) || 'VN';

      await saveVendor(
        {
          id,
          ownerUid: user.uid,
          name: vName.trim(),
          slug,
          tagline: vTagline.trim() || 'Partner Vendor on Glittarz',
          description: vDesc.trim() || 'Verified supplier submitting products to Glittarz Marketplace.',
          location: vLocation.trim() || 'Lagos, Nigeria',
          monogram,
          fulfilmentWindow: vWindow.trim() || '24–48 hours',
          commissionPercent: 10,
          status: 'pending',
          agreementSigned: true,
          verified: false,
          active: false,
        },
        true,
        true,
      );
      setPortalMsg('Vendor registration submitted! Your store is now Pending Approval by Glittarz Admin.');
      setVName('');
      setVTagline('');
      setVDesc('');
      await loadPortalData(user.uid);
    } catch (err) {
      setPortalErr(err instanceof Error ? err.message : 'Unable to register vendor.');
    }
  };

  const handleImageUpload = async (fileList: FileList | null) => {
    if (!fileList) return;
    setPortalErr('');
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(fileList).slice(0, 4)) {
        const dataUrl = await compressImageFile(file, 800, 0.72);
        uploaded.push(dataUrl);
      }
      setPImages((prev) => [...prev, ...uploaded].slice(0, 6));
    } catch (err) {
      setPortalErr(err instanceof Error ? err.message : 'Image upload failed.');
    }
  };

  const handleSubmitProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!user || !primaryVendor) return;
    setPortalErr('');
    setPortalMsg('');
    if (pName.trim().length < 2 || pDesc.trim().length < 5) {
      setPortalErr('Product name (2+ chars) and description (5+ chars) are required.');
      return;
    }

    const isNew = !editingProductId;
    const id = editingProductId || `vprod_${Date.now().toString(36)}`;
    const slug = `${slugify(pName)}-${id.slice(-4)}`;
    const cleanSpecs = pSpecs.filter((s) => s.key.trim() && s.value.trim());
    const cleanVariants = pVariants.filter((v) => v.label.trim());
    const totalStock =
      cleanVariants.length > 0
        ? cleanVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0)
        : Math.max(0, Number(pStock || 0));

    try {
      await saveProduct(
        {
          id,
          slug,
          sku: (pSku.trim() || `VND-${id.slice(-5).toUpperCase()}`).slice(0, 40),
          name: pName.trim(),
          brand: pBrand.trim() || primaryVendor.name,
          categoryId: pCatId,
          subcategory: pSubcat.trim() || activeCat?.subcategories[0] || '',
          vendorId: primaryVendor.id,
          vendorName: primaryVendor.name,
          vendorOwnerUid: user.uid,
          description: pDesc.trim(),
          vendorBasePrice: Math.max(0, Number(pCost || 0)),
          markupPercent: 0,
          price: 0, // Glittarz Admin sets final selling price before Approved publication!
          compareAtPrice: 0,
          resellerCommissionPercent: 8,
          resellerApprovedPrice: 0,
          stock: totalStock,
          lowStockThreshold: Math.max(0, Number(pLowStock || 5)),
          images: pImages,
          variants: cleanVariants,
          specs: cleanSpecs,
          weightKg: 0,
          dimensions: '',
          featured: false,
          trending: false,
          status: pSubmitMode,
          rejectionReason: '',
          averageRating: 0,
          reviewCount: 0,
          youtubeUrl: '',
        },
        isNew,
        true,
      );

      setPortalMsg(
        isNew
          ? `Product submitted as "${pSubmitMode}". Glittarz Admin will review, set selling price, and approve.`
          : `Product updated and sent as "${pSubmitMode}" for review.`,
      );
      setEditingProductId('');
      setPName('');
      setPBrand('');
      setPSku('');
      setPDesc('');
      setPCost('0');
      setPStock('0');
      setPImages([]);
      setPVariants([]);
      setPSpecs([{ key: '', value: '' }]);
      await loadPortalData(user.uid);
      onCatalogMutated();
    } catch (err) {
      setPortalErr(err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  const loadProductForEdit = (prod: Product) => {
    setEditingProductId(prod.id);
    setPName(prod.name);
    setPBrand(prod.brand);
    setPSku(prod.sku);
    setPCatId(prod.categoryId);
    setPSubcat(prod.subcategory);
    setPDesc(prod.description);
    setPCost(String(prod.vendorBasePrice));
    setPStock(String(prod.stock));
    setPLowStock(String(prod.lowStockThreshold));
    setPImages(prod.images);
    setPVariants(prod.variants);
    setPSpecs(prod.specs.length > 0 ? prod.specs : [{ key: '', value: '' }]);
    setPSubmitMode('Pending Approval');
    setPortalMsg('');
  };

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Top Header & Directory/Portal Toggle */}
      <div className="border-b border-[#E5E3DD] pb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.16em] uppercase text-[#8A5B06]">
            Multi-Vendor Ecosystem
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-bold uppercase text-[#111113] mt-1">
            {mode === 'portal'
              ? 'Vendor Portal'
              : selectedVendor
              ? selectedVendor.name
              : 'Verified Partner Vendors'}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('directory');
              onSelectVendorSlug('');
            }}
            className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer ${
              mode === 'directory'
                ? 'bg-[#111113] text-[#F2B529]'
                : 'bg-white border border-[#D4D2CC] text-[#111113]'
            }`}
          >
            Storefronts Directory
          </button>
          <button
            type="button"
            onClick={() => setMode('portal')}
            className={`px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] cursor-pointer ${
              mode === 'portal'
                ? 'bg-[#111113] text-[#F2B529]'
                : 'bg-white border border-[#D4D2CC] text-[#111113]'
            }`}
          >
            Vendor Portal
          </button>
        </div>
      </div>

      {/* DIRECTORY OR SINGLE VENDOR STOREFRONT */}
      {mode === 'directory' && (
        <>
          {selectedVendor ? (
            <div className="space-y-8">
              <button
                type="button"
                onClick={() => onSelectVendorSlug('')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#111113] hover:text-[#8A5B06] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> All Partner Vendors
              </button>

              <div className="bg-[#000000] text-white p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="flex items-start gap-4">
                  <div className="w-16 h-16 bg-[#F2B529] text-[#000000] font-display text-2xl font-bold flex items-center justify-center shrink-0">
                    {selectedVendor.monogram}
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-3xl font-bold uppercase">{selectedVendor.name}</h2>
                      {selectedVendor.verified && (
                        <CheckCircle2 className="w-5 h-5 text-[#F2B529]" />
                      )}
                    </div>
                    <p className="text-sm text-white/75">{selectedVendor.tagline}</p>
                    <p className="text-xs text-white/60">
                      {selectedVendor.location} &middot; {selectedVendor.fulfilmentWindow}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-white/75 max-w-md leading-relaxed">
                  {selectedVendor.description}
                </p>
              </div>

              <div className="space-y-4">
                <h3 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                  Approved Products from {selectedVendor.name}
                </h3>
                {approvedProducts.filter((p) => p.vendorId === selectedVendor.id).length === 0 ? (
                  <div className="bg-white border border-[#E5E3DD] p-8 text-sm text-[#52525B]">
                    No publicly approved products from this vendor yet. New stock is currently in
                    Glittarz review.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    {approvedProducts
                      .filter((p) => p.vendorId === selectedVendor.id)
                      .map((prod) => {
                        const stock = getEffectiveProductStock(prod);
                        return (
                          <div key={prod.id} className="bg-white border border-[#E5E3DD] flex flex-col justify-between">
                            <div>
                              <button
                                type="button"
                                onClick={() => onSelectProduct(prod.slug)}
                                className="w-full aspect-[4/3] bg-[#F2F0EB] block cursor-pointer"
                              >
                                <ProductVisual
                                  src={prod.images[0]}
                                  alt={prod.name}
                                  categoryId={prod.categoryId}
                                  title={prod.name}
                                  className="w-full h-full"
                                />
                              </button>
                              <div className="p-4">
                                <p className="text-sm font-semibold text-[#111113] line-clamp-1">
                                  {prod.name}
                                </p>
                                <p className="font-mono text-sm font-bold text-[#111113] mt-1">
                                  {formatNaira(getEffectiveProductPrice(prod))}
                                </p>
                              </div>
                            </div>
                            <div className="px-4 pb-4">
                              <button
                                type="button"
                                disabled={stock <= 0}
                                onClick={() => onQuickAddToCart(prod)}
                                className="w-full py-2 bg-[#111113] text-white text-xs font-semibold uppercase disabled:opacity-40 cursor-pointer"
                              >
                                {stock > 0 ? 'Add to Bag' : 'Out of Stock'}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {activeVendors.map((vendor) => {
                const count = approvedProducts.filter((p) => p.vendorId === vendor.id).length;
                return (
                  <div
                    key={vendor.id}
                    className="bg-white border border-[#E5E3DD] hover:border-[#111113] p-6 flex flex-col justify-between gap-5 transition-colors"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="w-12 h-12 bg-[#111113] text-[#F2B529] font-display text-xl font-bold flex items-center justify-center">
                          {vendor.monogram}
                        </div>
                        <span className="font-mono text-xs text-[#71717A]">
                          {count} live {count === 1 ? 'item' : 'items'}
                        </span>
                      </div>
                      <div>
                        <h2 className="font-semibold text-lg text-[#111113]">{vendor.name}</h2>
                        <p className="text-xs text-[#71717A]">
                          {vendor.location} &middot; {vendor.fulfilmentWindow}
                        </p>
                      </div>
                      <p className="text-xs text-[#52525B] leading-relaxed line-clamp-3">
                        {vendor.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectVendorSlug(vendor.slug)}
                      className="w-full py-2.5 border border-[#111113] text-xs font-semibold uppercase tracking-[0.1em] hover:bg-[#111113] hover:text-white transition-colors cursor-pointer"
                    >
                      Open Storefront
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* VENDOR SELF-SERVICE PORTAL */}
      {mode === 'portal' && (
        <div className="space-y-8">
          {!user ? (
            <div className="bg-white border border-[#E5E3DD] p-8 sm:p-10 text-center space-y-4">
              <Store className="w-10 h-10 text-[#8A5B06] mx-auto" />
              <h2 className="font-display text-3xl font-bold uppercase text-[#111113]">
                Sign In to Access Your Vendor Portal
              </h2>
              <p className="text-sm text-[#52525B] max-w-lg mx-auto">
                Register your store, upload products with variations and stock for Glittarz Admin
                review, and monitor orders containing your supplied inventory.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-6 py-3 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
              >
                Sign In with Google
              </button>
            </div>
          ) : portalLoading ? (
            <p className="text-sm text-[#71717A]">Loading your vendor portal...</p>
          ) : !primaryVendor ? (
            <form
              onSubmit={handleRegisterVendor}
              className="max-w-2xl bg-white border border-[#E5E3DD] p-6 sm:p-8 space-y-4"
            >
              <h2 className="font-display text-2xl font-bold uppercase text-[#111113]">
                Register as a Glittarz Supplier
              </h2>
              <p className="text-xs text-[#52525B] leading-relaxed">
                New vendor profiles start in <strong>Pending Approval</strong> status until reviewed
                by Glittarz Administrators. You can begin preparing Draft / Pending Approval product
                submissions right away.
              </p>
              {portalErr && <p className="text-xs text-[#B91C1C]">{portalErr}</p>}
              {portalMsg && <p className="text-xs text-[#15803D]">{portalMsg}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  value={vName}
                  onChange={(e) => setVName(e.target.value)}
                  placeholder="Business / Store Name *"
                  className="border border-[#D4D2CC] px-3 py-2 text-sm"
                />
                <input
                  value={vLocation}
                  onChange={(e) => setVLocation(e.target.value)}
                  placeholder="City / State (e.g. Lagos, Nigeria)"
                  className="border border-[#D4D2CC] px-3 py-2 text-sm"
                />
              </div>
              <input
                value={vTagline}
                onChange={(e) => setVTagline(e.target.value)}
                placeholder="Short Tagline (e.g. Authentic Nigerian Leather Goods)"
                className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
              />
              <textarea
                rows={3}
                value={vDesc}
                onChange={(e) => setVDesc(e.target.value)}
                placeholder="Describe the products you supply and quality standards..."
                className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
              />
              <input
                value={vWindow}
                onChange={(e) => setVWindow(e.target.value)}
                placeholder="Dispatch / Fulfilment Window (e.g. 24-48 hours)"
                className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="px-6 py-3 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
              >
                Submit Vendor Application
              </button>
            </form>
          ) : (
            <div className="space-y-8">
              {/* Vendor Profile Banner */}
              <div className="bg-[#000000] text-white p-6 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] text-[#F2B529]">
                    Vendor Storefront Status: {primaryVendor.status.toUpperCase()}
                  </p>
                  <h2 className="font-display text-3xl font-bold uppercase mt-1">
                    {primaryVendor.name}
                  </h2>
                  <p className="text-xs text-white/70 mt-1">
                    {primaryVendor.location} &middot; Fulfilment: {primaryVendor.fulfilmentWindow}
                  </p>
                </div>
                <div className="flex gap-6 text-xs">
                  <div>
                    <p className="text-white/55 uppercase">Submitted Items</p>
                    <p className="font-mono text-xl font-bold text-[#F2B529]">{myProducts.length}</p>
                  </div>
                  <div>
                    <p className="text-white/55 uppercase">Vendor Orders</p>
                    <p className="font-mono text-xl font-bold text-white">{myOrders.length}</p>
                  </div>
                </div>
              </div>

              {portalErr && (
                <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-3.5 text-xs">
                  {portalErr}
                </div>
              )}
              {portalMsg && (
                <div className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] p-3.5 text-xs">
                  {portalMsg}
                </div>
              )}

              {/* Product Submission Form */}
              <form
                onSubmit={handleSubmitProduct}
                className="bg-white border border-[#E5E3DD] p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-[#F0EFEA] pb-3">
                  <h3 className="font-display text-2xl font-semibold uppercase text-[#111113] flex items-center gap-2">
                    <PackagePlus className="w-5 h-5 text-[#8A5B06]" />
                    {editingProductId ? 'Edit Product Submission' : 'Submit New Product for Approval'}
                  </h3>
                  {editingProductId && (
                    <button
                      type="button"
                      onClick={() => setEditingProductId('')}
                      className="text-xs text-[#8A5B06] hover:underline cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <p className="text-xs text-[#52525B]">
                  Vendor submissions enter as <strong>Draft</strong> or <strong>Pending Approval</strong>.
                  Glittarz Administrators review details, set final Naira selling prices, and publish approved products.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    placeholder="Product Name *"
                    className="border border-[#D4D2CC] px-3 py-2 text-sm sm:col-span-2"
                  />
                  <input
                    value={pSku}
                    onChange={(e) => setPSku(e.target.value)}
                    placeholder="SKU (e.g. VND-1001)"
                    className="border border-[#D4D2CC] px-3 py-2 text-sm font-mono"
                  />
                  <input
                    value={pBrand}
                    onChange={(e) => setPBrand(e.target.value)}
                    placeholder="Brand Name"
                    className="border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                  <select
                    value={pCatId}
                    onChange={(e) => {
                      setPCatId(e.target.value);
                      const c = categories.find((x) => x.id === e.target.value);
                      setPSubcat(c?.subcategories[0] || '');
                    }}
                    className="border border-[#D4D2CC] px-3 py-2 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={pSubcat}
                    onChange={(e) => setPSubcat(e.target.value)}
                    placeholder="Subcategory"
                    className="border border-[#D4D2CC] px-3 py-2 text-sm"
                  />
                </div>

                <textarea
                  rows={3}
                  value={pDesc}
                  onChange={(e) => setPDesc(e.target.value)}
                  placeholder="Detailed product description, warranty & materials *"
                  className="w-full border border-[#D4D2CC] px-3 py-2 text-sm"
                />

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                      Your Supply Cost (₦)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pCost}
                      onChange={(e) => setPCost(e.target.value)}
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                      Available Stock
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pStock}
                      onChange={(e) => setPStock(e.target.value)}
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                      Low Stock Alert
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={pLowStock}
                      onChange={(e) => setPLowStock(e.target.value)}
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] uppercase text-[#71717A] block mb-1">
                      Submission Status
                    </label>
                    <select
                      value={pSubmitMode}
                      onChange={(e) => setPSubmitMode(e.target.value as 'Draft' | 'Pending Approval')}
                      className="w-full border border-[#D4D2CC] px-3 py-2 text-sm bg-white"
                    >
                      <option value="Pending Approval">Pending Approval</option>
                      <option value="Draft">Save as Draft</option>
                    </select>
                  </div>
                </div>

                {/* Image Upload */}
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#71717A] block">
                    Product Images (Auto-Compressed)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#111113] text-xs font-semibold uppercase cursor-pointer hover:bg-[#111113] hover:text-white">
                      <Upload className="w-3.5 h-3.5" /> Upload Photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        className="hidden"
                        onChange={(e) => handleImageUpload(e.target.files)}
                      />
                    </label>
                    {pImages.map((img, i) => (
                      <div key={i} className="relative w-14 h-14 border border-[#D4D2CC]">
                        <img src={img} alt="Preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setPImages((prev) => prev.filter((_, idx) => idx !== i))}
                          className="absolute -top-2 -right-2 bg-[#B91C1C] text-white w-5 h-5 text-[10px] flex items-center justify-center cursor-pointer"
                        >
                          x
                        </button>
                      </div>
                    ))}
                  </div>
                  <div className="pt-2 space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#71717A]">
                      Or Attach Studio Packshot (1-Click):
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {STUDIO_PRODUCT_LIBRARY.map((asset) => {
                        const attached = pImages.includes(asset.imageUrl);
                        return (
                          <button
                            key={asset.id}
                            type="button"
                            onClick={() => {
                              if (!attached) {
                                setPImages((prev) => [...prev, asset.imageUrl].slice(0, 6));
                              }
                            }}
                            className={`flex items-center gap-2 p-1.5 border text-left text-[11px] cursor-pointer ${
                              attached
                                ? 'border-[#15803D] bg-[#F0FDF4] text-[#166534]'
                                : 'border-[#D4D2CC] bg-white hover:border-[#111113]'
                            }`}
                          >
                            <img
                              src={asset.imageUrl}
                              alt={asset.label}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 object-cover bg-white border border-[#E5E3DD] shrink-0"
                            />
                            <span className="line-clamp-2 leading-tight font-medium">
                              {attached ? 'Attached' : asset.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Variations Builder */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#71717A]">
                      Variations (Size / Colour / Storage / Model)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPVariants((prev) => [
                          ...prev,
                          {
                            id: `var_${Date.now().toString(36)}_${prev.length}`,
                            sku: `${pSku || 'SKU'}-V${prev.length + 1}`,
                            label: '',
                            attributes: {},
                            stock: 0,
                            priceAdjustment: 0,
                            available: true,
                          },
                        ])
                      }
                      className="text-xs font-semibold text-[#8A5B06] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Variation
                    </button>
                  </div>
                  {pVariants.map((v, idx) => (
                    <div key={v.id} className="grid grid-cols-12 gap-2 items-center">
                      <input
                        value={v.label}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, label: e.target.value } : x)),
                          )
                        }
                        placeholder="Label (e.g. Size L / Black)"
                        className="col-span-5 border border-[#D4D2CC] px-2.5 py-1.5 text-xs"
                      />
                      <input
                        value={v.sku}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, sku: e.target.value } : x)),
                          )
                        }
                        placeholder="SKU"
                        className="col-span-3 border border-[#D4D2CC] px-2.5 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="number"
                        min={0}
                        value={v.stock}
                        onChange={(e) =>
                          setPVariants((prev) =>
                            prev.map((x, i) =>
                              i === idx ? { ...x, stock: Math.max(0, Number(e.target.value)) } : x,
                            ),
                          )
                        }
                        placeholder="Stock"
                        className="col-span-3 border border-[#D4D2CC] px-2.5 py-1.5 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={() => setPVariants((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 text-[#B91C1C] cursor-pointer flex justify-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                {/* Specs Builder */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#71717A]">
                      Specifications
                    </span>
                    <button
                      type="button"
                      onClick={() => setPSpecs((prev) => [...prev, { key: '', value: '' }])}
                      className="text-xs font-semibold text-[#8A5B06] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Spec
                    </button>
                  </div>
                  {pSpecs.map((spec, idx) => (
                    <div key={idx} className="grid grid-cols-12 gap-2">
                      <input
                        value={spec.key}
                        onChange={(e) =>
                          setPSpecs((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, key: e.target.value } : x)),
                          )
                        }
                        placeholder="Spec Name (e.g. Material)"
                        className="col-span-5 border border-[#D4D2CC] px-2.5 py-1.5 text-xs"
                      />
                      <input
                        value={spec.value}
                        onChange={(e) =>
                          setPSpecs((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x)),
                          )
                        }
                        placeholder="Value (e.g. Stainless Steel)"
                        className="col-span-6 border border-[#D4D2CC] px-2.5 py-1.5 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setPSpecs((prev) => prev.filter((_, i) => i !== idx))}
                        className="col-span-1 text-[#B91C1C] cursor-pointer flex justify-center items-center"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  className="px-6 py-3 bg-[#F2B529] text-[#000000] text-xs font-bold uppercase tracking-[0.12em] hover:bg-[#DFBA6B] cursor-pointer"
                >
                  {editingProductId ? 'Update Product Submission' : 'Submit Product to Glittarz Review'}
                </button>
              </form>

              {/* My Submitted Products Table */}
              <div className="bg-white border border-[#E5E3DD] p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                  My Submitted Products ({myProducts.length})
                </h3>
                {myProducts.length === 0 ? (
                  <p className="text-xs text-[#52525B]">You have not submitted any products yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[#FAF9F6] border-b border-[#E5E3DD] uppercase text-[#71717A]">
                        <tr>
                          <th className="py-2.5 px-3">Product</th>
                          <th className="py-2.5 px-3">Supply Cost</th>
                          <th className="py-2.5 px-3">Glittarz Price</th>
                          <th className="py-2.5 px-3">Stock</th>
                          <th className="py-2.5 px-3">Approval Status</th>
                          <th className="py-2.5 px-3 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EFEA]">
                        {myProducts.map((prod) => (
                          <tr key={prod.id}>
                            <td className="py-3 px-3">
                              <p className="font-semibold text-[#111113]">{prod.name}</p>
                              <p className="font-mono text-[11px] text-[#71717A]">{prod.sku}</p>
                              {prod.status === 'Rejected' && prod.rejectionReason && (
                                <p className="text-[11px] text-[#B91C1C] mt-0.5">
                                  Note: {prod.rejectionReason}
                                </p>
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono">{formatNaira(prod.vendorBasePrice)}</td>
                            <td className="py-3 px-3 font-mono">
                              {prod.price > 0 ? formatNaira(prod.price) : 'Pending Admin'}
                            </td>
                            <td className="py-3 px-3 font-mono">{prod.stock}</td>
                            <td className="py-3 px-3 font-semibold uppercase text-[#8A5B06]">
                              {prod.status}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => loadProductForEdit(prod)}
                                className="text-[#111113] font-semibold hover:text-[#8A5B06] underline cursor-pointer"
                              >
                                Edit
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Orders Containing Vendor's Products */}
              <div className="bg-white border border-[#E5E3DD] p-6 space-y-4">
                <h3 className="font-display text-2xl font-semibold uppercase text-[#111113] flex items-center gap-2">
                  <ClipboardList className="w-5 h-5 text-[#8A5B06]" /> Orders Containing Your Products ({myOrders.length})
                </h3>
                {myOrders.length === 0 ? (
                  <p className="text-xs text-[#52525B]">
                    No customer orders containing your supplied products yet.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {myOrders.map((ord) => {
                      const vendorItems = ord.items.filter(
                        (i) => i.vendorOwnerUid === user.uid || i.vendorId === primaryVendor.id,
                      );
                      return (
                        <div key={ord.id} className="border border-[#E5E3DD] p-4 space-y-2 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-mono font-bold text-[#111113]">
                              {ord.orderNumber}
                            </span>
                            <span className="font-semibold uppercase text-[#8A5B06]">
                              {ord.status} &middot; {ord.paymentStatus}
                            </span>
                          </div>
                          <p className="text-[#71717A]">
                            Destination: {ord.deliveryZoneName} ({ord.deliveryCity}) &middot;{' '}
                            {formatTimestamp(ord.createdAt)}
                          </p>
                          <div className="pt-1 space-y-1">
                            {vendorItems.map((vi, idx) => (
                              <div key={idx} className="flex justify-between">
                                <span>
                                  {vi.name} x{vi.quantity}
                                  {vi.variantSummary ? ` (${vi.variantSummary})` : ''}
                                </span>
                                <span className="font-mono font-semibold">
                                  Cost: {formatNaira(vi.vendorBasePrice * vi.quantity)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
