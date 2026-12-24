import { User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  Check,
  Database,
  Download,
  Layers,
  MessageSquare,
  Package,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Store,
  Tag,
  Trash2,
  Truck,
  Upload,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { STUDIO_PRODUCT_LIBRARY } from '../data/launchCatalog';
import {
  checkSeedSentinel,
  compressImageFile,
  deleteCategory,
  deleteProduct,
  deleteReview,
  fetchAllCustomers,
  fetchAllOrders,
  fetchAllResellers,
  fetchAllStaff,
  fetchAuditLogs,
  fetchCommissions,
  fetchPayouts,
  fetchProductReviews,
  fetchStorefrontCatalog,
  moderateReview,
  removeStaffMember,
  saveCategory,
  saveDeliveryZone,
  saveMarketplaceSettings,
  saveProduct,
  savePromotion,
  saveVendor,
  syncLaunchCatalogToFirestore,
  updateCommissionStatus,
  updateOrderFulfilment,
  updatePayoutStatus,
  updateResellerAdmin,
  upsertStaffMember,
  writeAuditLog,
} from '../services/marketplaceService';
import {
  ALL_ORDER_STATUSES,
  AuditLog,
  Category,
  Commission,
  DeliveryZone,
  formatNaira,
  formatTimestamp,
  MarketplaceSettings,
  Order,
  OrderStatus,
  PaymentStatus,
  Payout,
  Product,
  ProductReview,
  ProductSpec,
  ProductStatus,
  ProductVariant,
  Promotion,
  Reseller,
  slugify,
  StaffMember,
  StaffRole,
  UserProfile,
  Vendor,
} from '../types';

interface AdminDashboardViewProps {
  user: User | null;
  staffRole: StaffRole | null;
  isBootstrapOwner: boolean;
  onSignIn: () => void;
  onCatalogMutated: () => void;
}

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'subcategories'
  | 'vendors'
  | 'resellers'
  | 'customers'
  | 'orders'
  | 'payments'
  | 'commissions'
  | 'payouts'
  | 'promotions'
  | 'discounts'
  | 'reviews'
  | 'inventory'
  | 'delivery'
  | 'reports'
  | 'staff'
  | 'settings';

const SIDEBAR_SECTIONS: {
  id: AdminSection;
  label: string;
  roles: StaffRole[];
}[] = [
  { id: 'overview', label: '1. Overview', roles: ['super_admin', 'manager', 'product_manager', 'order_officer'] },
  { id: 'products', label: '2. Products', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'categories', label: '3. Categories', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'subcategories', label: '4. Subcategories', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'vendors', label: '5. Vendors', roles: ['super_admin', 'manager'] },
  { id: 'resellers', label: '6. Resellers', roles: ['super_admin', 'manager'] },
  { id: 'customers', label: '7. Customers', roles: ['super_admin', 'manager', 'order_officer'] },
  { id: 'orders', label: '8. Orders', roles: ['super_admin', 'manager', 'order_officer'] },
  { id: 'payments', label: '9. Payments', roles: ['super_admin', 'manager', 'order_officer'] },
  { id: 'commissions', label: '10. Commissions', roles: ['super_admin', 'manager'] },
  { id: 'payouts', label: '11. Payouts', roles: ['super_admin', 'manager'] },
  { id: 'promotions', label: '12. Promotions', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'discounts', label: '13. Discount Codes', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'reviews', label: '14. Reviews', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'inventory', label: '15. Inventory', roles: ['super_admin', 'manager', 'product_manager'] },
  { id: 'delivery', label: '16. Delivery Zones', roles: ['super_admin', 'manager'] },
  { id: 'reports', label: '17. Reports & CSV', roles: ['super_admin', 'manager', 'order_officer'] },
  { id: 'staff', label: '18. Staff & Roles', roles: ['super_admin', 'manager'] },
  { id: 'settings', label: '19. Settings & Audit', roles: ['super_admin', 'manager'] },
];

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminDashboardView({
  user,
  staffRole,
  isBootstrapOwner,
  onSignIn,
  onCatalogMutated,
}: AdminDashboardViewProps) {
  const effectiveRole: StaffRole | null = isBootstrapOwner ? 'super_admin' : staffRole;
  const hasAdminAccess = Boolean(
    effectiveRole && ['super_admin', 'manager', 'product_manager', 'order_officer'].includes(effectiveRole),
  );
  const isFullAdmin = effectiveRole === 'super_admin' || effectiveRole === 'manager';

  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(false);
  const [seeded, setSeeded] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Data collections
  const [categories, setCategories] = useState<Category[]>([]);
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>([]);
  const [promotions, setPromotions] = useState<Promotion[]>([]);
  const [settings, setSettings] = useState<MarketplaceSettings | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [resellers, setResellers] = useState<Reseller[]>([]);
  const [commissions, setCommissions] = useState<Commission[]>([]);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [staffList, setStaffList] = useState<StaffMember[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  // Product Editor Modal/Panel state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [productStatusFilter, setProductStatusFilter] = useState<'ALL' | ProductStatus>('ALL');

  // Category Form state
  const [catEditId, setCatEditId] = useState('');
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catImage, setCatImage] = useState('');
  const [catFeatured, setCatFeatured] = useState(true);
  const [catActive, setCatActive] = useState(true);
  const [catSubsInput, setCatSubsInput] = useState('');

  // Subcategory quick-add state
  const [subTargetCatId, setSubTargetCatId] = useState('');
  const [newSubName, setNewSubName] = useState('');

  // Promo / Discount form
  const [promoCode, setPromoCode] = useState('');
  const [promoTitle, setPromoTitle] = useState('');
  const [promoDesc, setPromoDesc] = useState('');
  const [promoType, setPromoType] = useState<'percent' | 'flat'>('percent');
  const [promoVal, setPromoVal] = useState('10');
  const [promoMin, setPromoMin] = useState('25000');
  const [promoHero, setPromoHero] = useState(false);
  const [promoHeadline, setPromoHeadline] = useState('');

  // Delivery Zone form
  const [zoneName, setZoneName] = useState('');
  const [zoneAreas, setZoneAreas] = useState('');
  const [zoneFee, setZoneFee] = useState('3500');
  const [zoneEta, setZoneEta] = useState('1-2 business days');

  // Staff form
  const [staffUidInput, setStaffUidInput] = useState('');
  const [staffEmailInput, setStaffEmailInput] = useState('');
  const [staffNameInput, setStaffNameInput] = useState('');
  const [staffRoleInput, setStaffRoleInput] = useState<StaffRole>('product_manager');

  // Order filter & quick status edit
  const [orderStatusFilter, setOrderStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [refundNoteMap, setRefundNoteMap] = useState<Record<string, string>>({});

  // Quick stock edit map
  const [restockMap, setRestockMap] = useState<Record<string, string>>({});

  const loadAllAdminData = async () => {
    if (!hasAdminAccess) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const [snap, isSeeded] = await Promise.all([
        fetchStorefrontCatalog(true),
        checkSeedSentinel(),
      ]);
      setCategories(snap.categories);
      setVendors(snap.vendors);
      setProducts(snap.products);
      setDeliveryZones(snap.deliveryZones);
      setPromotions(snap.promotions);
      setSettings(snap.settings);
      setSeeded(isSeeded);
      if (!subTargetCatId && snap.categories[0]) {
        setSubTargetCatId(snap.categories[0].id);
      }

      const [ords, custs, revs] = await Promise.all([
        effectiveRole !== 'product_manager' ? fetchAllOrders().catch(() => []) : Promise.resolve([]),
        fetchAllCustomers().catch(() => []),
        fetchProductReviews(undefined, true).catch(() => []),
      ]);
      setOrders(ords);
      setCustomers(custs);
      setReviews(revs);

      if (isFullAdmin) {
        const [res, comms, pays, stf, logs] = await Promise.all([
          fetchAllResellers().catch(() => []),
          fetchCommissions().catch(() => []),
          fetchPayouts().catch(() => []),
          fetchAllStaff().catch(() => []),
          fetchAuditLogs().catch(() => []),
        ]);
        setResellers(res);
        setCommissions(comms);
        setPayouts(pays);
        setStaffList(stf);
        setAuditLogs(logs);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user && hasAdminAccess) {
      void loadAllAdminData();
    }
  }, [user, hasAdminAccess]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setErrorMsg('');
    setTimeout(() => setStatusMsg(''), 4000);
  };

  const handleSeedLaunch = async () => {
    if (!user) return;
    setLoading(true);
    try {
      await syncLaunchCatalogToFirestore(user.uid, user.email || '');
      notify('Synced 12 launch categories, 12 Draft zero-price/zero-stock sample products, 6 delivery zones, and settings.');
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Seeding failed.');
    } finally {
      setLoading(false);
    }
  };

  // Start creating a new product
  const startNewProduct = () => {
    const id = `prod_${Date.now().toString(36)}`;
    const firstCat = categories[0];
    const firstVen = vendors[0];
    setIsNewProduct(true);
    setEditingProduct({
      id,
      slug: `product-${id.slice(-4)}`,
      sku: `GLZ-${id.slice(-5).toUpperCase()}`,
      name: '',
      brand: '',
      categoryId: firstCat?.id || 'cat-home-living',
      subcategory: firstCat?.subcategories[0] || '',
      vendorId: firstVen?.id || 'vendor-glittarz-direct',
      vendorName: firstVen?.name || 'Glittarz Direct',
      vendorOwnerUid: firstVen?.ownerUid || 'glittarz-system',
      description: '',
      vendorBasePrice: 0,
      markupPercent: 20,
      price: 0,
      compareAtPrice: 0,
      resellerCommissionPercent: settings?.defaultResellerCommissionPercent ?? 8,
      resellerApprovedPrice: 0,
      stock: 0,
      lowStockThreshold: 5,
      images: [],
      variants: [],
      specs: [{ key: '', value: '' }],
      weightKg: 0,
      dimensions: '',
      featured: false,
      trending: false,
      status: 'Draft',
      rejectionReason: '',
      averageRating: 0,
      reviewCount: 0,
      youtubeUrl: '',
    });
  };

  const handleSaveProductForm = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !user) return;
    if (editingProduct.name.trim().length < 2 || editingProduct.description.trim().length < 5) {
      setErrorMsg('Product name and description are required.');
      return;
    }
    if (editingProduct.status === 'Approved' && editingProduct.price <= 0) {
      setErrorMsg('Set a valid Glittarz selling price (> ₦0) before approving a product for the public storefront.');
      return;
    }

    try {
      const matchedVendor = vendors.find((v) => v.id === editingProduct.vendorId);
      const cleanSpecs = editingProduct.specs.filter((s) => s.key.trim() && s.value.trim());
      const cleanVariants = editingProduct.variants.filter((v) => v.label.trim());
      const derivedStock =
        cleanVariants.length > 0
          ? cleanVariants.reduce((sum, v) => sum + Math.max(0, Number(v.stock || 0)), 0)
          : Math.max(0, Number(editingProduct.stock || 0));

      const toSave: Omit<Product, 'createdAt' | 'updatedAt'> = {
        ...editingProduct,
        slug: slugify(editingProduct.slug || editingProduct.name),
        vendorName: matchedVendor?.name || editingProduct.vendorName || 'Glittarz Direct',
        vendorOwnerUid: matchedVendor?.ownerUid || editingProduct.vendorOwnerUid || 'glittarz-system',
        stock: derivedStock,
        specs: cleanSpecs,
        variants: cleanVariants,
      };

      await saveProduct(toSave, isNewProduct, false);
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        action: isNewProduct ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED',
        entityType: 'product',
        entityId: toSave.id,
        summary: `${toSave.name} saved as ${toSave.status} at ${formatNaira(toSave.price)} (stock: ${toSave.stock}).`,
      });
      setEditingProduct(null);
      setIsNewProduct(false);
      notify(`Saved "${toSave.name}" (${toSave.status}).`);
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  const quickChangeProductStatus = async (prod: Product, nextStatus: ProductStatus) => {
    if (!user) return;
    if (nextStatus === 'Approved' && prod.price <= 0) {
      setErrorMsg(`Open "${prod.name}" and enter a Glittarz selling price (> ₦0) & stock before approving.`);
      setIsNewProduct(false);
      setEditingProduct(prod);
      return;
    }
    try {
      await saveProduct(
        {
          ...prod,
          status: nextStatus,
          rejectionReason: nextStatus === 'Rejected' ? prod.rejectionReason || 'Requires updated pricing/images' : '',
        },
        false,
        false,
      );
      await writeAuditLog({
        actorUid: user.uid,
        actorEmail: user.email || '',
        action: `PRODUCT_${nextStatus.toUpperCase().replace(/\s+/g, '_')}`,
        entityType: 'product',
        entityId: prod.id,
        summary: `Product "${prod.name}" changed from ${prod.status} to ${nextStatus}.`,
      });
      notify(`"${prod.name}" marked as ${nextStatus}.`);
      await loadAllAdminData();
      onCatalogMutated();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  // KPI Metrics
  const kpis = useMemo(() => {
    const approvedCount = products.filter((p) => p.status === 'Approved').length;
    const pendingCount = products.filter((p) => p.status === 'Pending Approval' || p.status === 'Draft').length;
    const lowStockCount = products.filter((p) => p.stock <= p.lowStockThreshold).length;
    const paidOrders = orders.filter((o) => o.paymentStatus === 'Paid');
    const grossRevenue = paidOrders.reduce((sum, o) => sum + o.total, 0);
    const pendingComm = commissions.filter((c) => c.status === 'pending').reduce((s, c) => s + c.commissionAmount, 0);
    return { approvedCount, pendingCount, lowStockCount, paidOrdersCount: paidOrders.length, grossRevenue, pendingComm };
  }, [products, orders, commissions]);

  const categoryProductCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      map.set(p.categoryId, (map.get(p.categoryId) || 0) + 1);
    }
    return map;
  }, [products]);

  const visibleSections = SIDEBAR_SECTIONS.filter(
    (s) => effectiveRole && s.roles.includes(effectiveRole),
  );

  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-5">
        <Shield className="w-10 h-10 text-[#8A5B06] mx-auto" />
        <h1 className="font-display text-4xl font-bold uppercase text-[#111113]">
          Glittarz Staff Back Office
        </h1>
        <p className="text-sm text-[#52525B]">
          Role-based administration for Super Admins, Managers, Product Managers, and Order Officers.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-6 py-3 bg-[#111113] text-white text-xs font-semibold uppercase tracking-[0.12em] hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
        >
          Sign In with Google
        </button>
      </div>
    );
  }

  if (!hasAdminAccess) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
        <Shield className="w-10 h-10 text-[#B91C1C] mx-auto" />
        <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
          Restricted Staff Access
        </h1>
        <p className="text-sm text-[#52525B]">
          Signed in as <strong>{user.email}</strong> (Role: <span className="font-mono">{effectiveRole || 'customer'}</span>).
          Ask a Glittarz Super Admin to assign your staff UID (<span className="font-mono text-xs">{user.uid}</span>) in Staff Management.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-[1320px] mx-auto px-4 sm:px-6 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Sidebar Navigation (19 Sections) */}
        <aside className="lg:col-span-3 bg-[#000000] text-white p-4 space-y-4 lg:sticky lg:top-20">
          <div className="border-b border-white/10 pb-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#F2B529]">
              RBAC Back Office
            </p>
            <p className="font-display text-xl font-bold uppercase mt-0.5">Glittarz Admin</p>
            <p className="text-[11px] text-white/60 font-mono mt-0.5">
              Role: {effectiveRole?.toUpperCase()}
            </p>
          </div>

          <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
            {visibleSections.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`text-left px-3 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                  section === item.id
                    ? 'bg-[#F2B529] text-[#000000] font-bold'
                    : 'text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={loadAllAdminData}
            disabled={loading}
            className="w-full py-2 border border-white/20 text-[11px] font-semibold uppercase tracking-[0.1em] hover:border-[#F2B529] hover:text-[#F2B529] flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 space-y-6 min-w-0">
          {statusMsg && (
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] text-[#166534] p-3.5 text-xs font-medium">
              {statusMsg}
            </div>
          )}
          {errorMsg && (
            <div className="bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] p-3.5 text-xs font-medium">
              {errorMsg}
            </div>
          )}

          {/* 1. OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E3DD] pb-4">
                <div>
                  <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
                    Marketplace Operations Overview
                  </h1>
                  <p className="text-xs text-[#52525B]">
                    Real-time Firestore telemetry across catalogue, vendors, orders, and resellers.
                  </p>
                </div>
                {isFullAdmin && (
                  <button
                    type="button"
                    onClick={handleSeedLaunch}
                    disabled={loading}
                    className="px-4 py-2.5 bg-[#111113] text-[#F2B529] text-xs font-semibold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 hover:bg-[#F2B529] hover:text-[#000000] cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    {seeded ? 'Re-Sync 12 Categories & Draft Templates' : 'Initialize 12 Categories & Draft Templates'}
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="bg-white border border-[#E5E3DD] p-4">
                  <p className="text-[11px] uppercase text-[#71717A]">Approved Live Products</p>
                  <p className="font-mono text-2xl font-bold text-[#15803D] mt-1">{kpis.approvedCount}</p>
                </div>
                <div className="bg-white border border-[#E5E3DD] p-4">
                  <p className="text-[11px] uppercase text-[#71717A]">Draft / Pending Approval</p>
                  <p className="font-mono text-2xl font-bold text-[#8A5B06] mt-1">{kpis.pendingCount}</p>
                </div>
                <div className="bg-white border border-[#E5E3DD] p-4">
                  <p className="text-[11px] uppercase text-[#71717A]">Low / Zero Stock Items</p>
                  <p className="font-mono text-2xl font-bold text-[#B91C1C] mt-1">{kpis.lowStockCount}</p>
                </div>
                <div className="bg-white border border-[#E5E3DD] p-4">
                  <p className="text-[11px] uppercase text-[#71717A]">Verified Paid Orders</p>
                  <p className="font-mono text-2xl font-bold text-[#111113] mt-1">{kpis.paidOrdersCount}</p>
                </div>
                <div className="bg-white border border-[#E5E3DD] p-4">
                  <p className="text-[11px] uppercase text-[#71717A]">Verified Revenue (NGN)</p>
                  <p className="font-mono text-2xl font-bold text-[#111113] mt-1">
                    {formatNaira(kpis.grossRevenue)}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E3DD] p-4">
                  <p className="text-[11px] uppercase text-[#71717A]">Pending Commissions</p>
                  <p className="font-mono text-2xl font-bold text-[#8A5B06] mt-1">
                    {formatNaira(kpis.pendingComm)}
                  </p>
                </div>
              </div>

              <div className="bg-[#FFFDF5] border border-[#F2B529] p-5 text-xs text-[#3F3F46] space-y-2">
                <p className="font-bold uppercase text-[#111113]">
                  Workflow Reminder: Pricing &amp; Approval Control
                </p>
                <p>
                  All 12 seeded sample products begin in <strong>Draft</strong> status with{' '}
                  <strong>₦0 price</strong> and <strong>0 stock</strong> so unverified prices never
                  appear on the storefront. Open <strong>2. Products</strong> to set real Naira
                  pricing, stock, variations, and approve listings to publish them live.
                </p>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS MANAGEMENT & APPROVAL */}
          {section === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E3DD] pb-4">
                <div>
                  <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                    <Package className="w-6 h-6 text-[#8A5B06]" /> Product Catalogue &amp; Approval
                  </h1>
                  <p className="text-xs text-[#52525B]">
                    Approve vendor submissions, control Glittarz Naira selling prices, variations, and featured status.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={startNewProduct}
                  className="px-4 py-2.5 bg-[#F2B529] text-[#000000] text-xs font-bold uppercase tracking-[0.1em] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Add Product
                </button>
              </div>

              {/* Status Filter Tabs */}
              <div className="flex flex-wrap gap-2 text-xs">
                {(['ALL', 'Draft', 'Pending Approval', 'Approved', 'Rejected', 'Archived'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setProductStatusFilter(st)}
                      className={`px-3 py-1.5 font-semibold uppercase cursor-pointer ${
                        productStatusFilter === st
                          ? 'bg-[#111113] text-[#F2B529]'
                          : 'bg-white border border-[#D4D2CC] text-[#111113]'
                      }`}
                    >
                      {st} ({st === 'ALL' ? products.length : products.filter((p) => p.status === st).length})
                    </button>
                  ),
                )}
              </div>

              {/* Product Editor Form */}
              {editingProduct && (
                <form
                  onSubmit={handleSaveProductForm}
                  className="bg-white border-2 border-[#111113] p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#E5E3DD] pb-3">
                    <h2 className="font-display text-2xl font-bold uppercase text-[#111113]">
                      {isNewProduct ? 'Create Product' : `Edit: ${editingProduct.name}`}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="text-[#71717A] hover:text-[#111113] cursor-pointer"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <input
                      value={editingProduct.name}
                      onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                      placeholder="Product Name *"
                      className="border border-[#D4D2CC] px-3 py-2 sm:col-span-2"
                    />
                    <input
                      value={editingProduct.sku}
                      onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                      placeholder="SKU *"
                      className="border border-[#D4D2CC] px-3 py-2 font-mono"
                    />
                    <input
                      value={editingProduct.brand}
                      onChange={(e) => setEditingProduct({ ...editingProduct, brand: e.target.value })}
                      placeholder="Brand"
                      className="border border-[#D4D2CC] px-3 py-2"
                    />
                    <select
                      value={editingProduct.categoryId}
                      onChange={(e) => {
                        const c = categories.find((x) => x.id === e.target.value);
                        setEditingProduct({
                          ...editingProduct,
                          categoryId: e.target.value,
                          subcategory: c?.subcategories[0] || '',
                        });
                      }}
                      className="border border-[#D4D2CC] px-3 py-2 bg-white"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <input
                      value={editingProduct.subcategory}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, subcategory: e.target.value })
                      }
                      placeholder="Subcategory"
                      className="border border-[#D4D2CC] px-3 py-2"
                    />
                    <select
                      value={editingProduct.vendorId}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, vendorId: e.target.value })
                      }
                      className="border border-[#D4D2CC] px-3 py-2 bg-white"
                    >
                      {vendors.map((v) => (
                        <option key={v.id} value={v.id}>
                          Vendor: {v.name}
                        </option>
                      ))}
                    </select>
                    <select
                      value={editingProduct.status}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          status: e.target.value as ProductStatus,
                        })
                      }
                      className="border border-[#D4D2CC] px-3 py-2 bg-white font-semibold"
                    >
                      <option value="Draft">Draft</option>
                      <option value="Pending Approval">Pending Approval</option>
                      <option value="Approved">Approved (Live on Storefront)</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Archived">Archived</option>
                    </select>
                    <input
                      value={editingProduct.slug}
                      onChange={(e) => setEditingProduct({ ...editingProduct, slug: e.target.value })}
                      placeholder="URL Slug"
                      className="border border-[#D4D2CC] px-3 py-2 font-mono"
                    />
                  </div>

                  <textarea
                    rows={3}
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    placeholder="Product Description *"
                    className="w-full border border-[#D4D2CC] px-3 py-2 text-xs"
                  />

                  {/* Pricing, Markup & Reseller Controls */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Vendor Cost (₦)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.vendorBasePrice}
                        onChange={(e) => {
                          const cost = Math.max(0, Number(e.target.value));
                          const calcPrice = Math.round(
                            cost * (1 + (editingProduct.markupPercent || 0) / 100),
                          );
                          setEditingProduct({
                            ...editingProduct,
                            vendorBasePrice: cost,
                            price: cost > 0 ? calcPrice : editingProduct.price,
                          });
                        }}
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Markup (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.markupPercent}
                        onChange={(e) => {
                          const mk = Math.max(0, Number(e.target.value));
                          const calcPrice =
                            editingProduct.vendorBasePrice > 0
                              ? Math.round(editingProduct.vendorBasePrice * (1 + mk / 100))
                              : editingProduct.price;
                          setEditingProduct({
                            ...editingProduct,
                            markupPercent: mk,
                            price: calcPrice,
                          });
                        }}
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#111113] font-bold block mb-1">
                        Glittarz Selling Price (₦) *
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.price}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            price: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full border-2 border-[#111113] px-2.5 py-2 font-mono font-bold"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Compare-At Price (₦)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.compareAtPrice}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            compareAtPrice: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Stock Qty
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.stock}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            stock: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Low-Stock Alert
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.lowStockThreshold}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            lowStockThreshold: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Reseller Comm (%)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={50}
                        value={editingProduct.resellerCommissionPercent}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            resellerCommissionPercent: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase text-[#71717A] block mb-1">
                        Reseller Model B Floor (₦)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={editingProduct.resellerApprovedPrice}
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            resellerApprovedPrice: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-full border border-[#D4D2CC] px-2.5 py-2 font-mono"
                      />
                    </div>
                  </div>

                  {/* Flags & Rejection Reason */}
                  <div className="flex flex-wrap items-center gap-6 text-xs">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.featured}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, featured: e.target.checked })
                        }
                      />
                      Featured on Homepage
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.trending}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, trending: e.target.checked })
                        }
                      />
                      Trending Badge
                    </label>
                    {editingProduct.status === 'Rejected' && (
                      <input
                        value={editingProduct.rejectionReason}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, rejectionReason: e.target.value })
                        }
                        placeholder="Rejection reason for vendor..."
                        className="flex-1 border border-[#FECACA] px-3 py-1.5"
                      />
                    )}
                  </div>

                  {/* Product Images Upload */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#111113] text-xs font-semibold uppercase cursor-pointer">
                        <Upload className="w-3.5 h-3.5" /> Upload Product Image
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="hidden"
                          onChange={async (e) => {
                            if (!e.target.files) return;
                            const added: string[] = [];
                            for (const file of Array.from(e.target.files).slice(0, 4)) {
                              added.push(await compressImageFile(file, 800, 0.72));
                            }
                            setEditingProduct({
                              ...editingProduct,
                              images: [...editingProduct.images, ...added].slice(0, 6),
                            });
                          }}
                        />
                      </label>
                      {editingProduct.images.map((img, i) => (
                        <div key={i} className="relative w-12 h-12 border border-[#D4D2CC]">
                          <img src={img} alt="Product" className="w-full h-full object-cover" />
                          <button
                            type="button"
                            onClick={() =>
                              setEditingProduct({
                                ...editingProduct,
                                images: editingProduct.images.filter((_, idx) => idx !== i),
                              })
                            }
                            className="absolute -top-2 -right-2 bg-[#B91C1C] text-white w-4 h-4 text-[10px] cursor-pointer"
                          >
                            x
                          </button>
                        </div>
                      ))}
                    </div>
                    {/* Quick-Attach Studio Packshots (Small Fan, Tripod Stand, Power Bank, Smart Watch) */}
                    <div className="pt-2 space-y-1.5">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[#71717A]">
                        Or Attach Glittarz Studio Packshot (1-Click):
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {STUDIO_PRODUCT_LIBRARY.map((asset) => {
                          const attached = editingProduct.images.includes(asset.imageUrl);
                          return (
                            <button
                              key={asset.id}
                              type="button"
                              onClick={() => {
                                if (attached) return;
                                setEditingProduct({
                                  ...editingProduct,
                                  images: [...editingProduct.images, asset.imageUrl].slice(0, 6),
                                });
                              }}
                              className={`flex items-center gap-2 p-1.5 border text-left text-[11px] cursor-pointer transition-colors ${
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

                  {/* Variations Editor */}
                  <div className="space-y-2 border-t border-[#F0EFEA] pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase text-[#71717A]">
                        Variations ({editingProduct.variants.length})
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            variants: [
                              ...editingProduct.variants,
                              {
                                id: `var_${Date.now().toString(36)}_${editingProduct.variants.length}`,
                                sku: `${editingProduct.sku}-V${editingProduct.variants.length + 1}`,
                                label: '',
                                attributes: {},
                                stock: 0,
                                priceAdjustment: 0,
                                available: true,
                              },
                            ],
                          })
                        }
                        className="text-[#8A5B06] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Variation
                      </button>
                    </div>
                    {editingProduct.variants.map((v, idx) => (
                      <div key={v.id} className="grid grid-cols-12 gap-2 text-xs items-center">
                        <input
                          value={v.label}
                          onChange={(e) => {
                            const next = [...editingProduct.variants];
                            next[idx] = { ...v, label: e.target.value };
                            setEditingProduct({ ...editingProduct, variants: next });
                          }}
                          placeholder="Label (e.g. 256GB / Gold)"
                          className="col-span-4 border border-[#D4D2CC] px-2 py-1.5"
                        />
                        <input
                          value={v.sku}
                          onChange={(e) => {
                            const next = [...editingProduct.variants];
                            next[idx] = { ...v, sku: e.target.value };
                            setEditingProduct({ ...editingProduct, variants: next });
                          }}
                          placeholder="SKU"
                          className="col-span-2 border border-[#D4D2CC] px-2 py-1.5 font-mono"
                        />
                        <input
                          type="number"
                          min={0}
                          value={v.stock}
                          onChange={(e) => {
                            const next = [...editingProduct.variants];
                            const st = Math.max(0, Number(e.target.value));
                            next[idx] = { ...v, stock: st, available: st > 0 };
                            setEditingProduct({ ...editingProduct, variants: next });
                          }}
                          placeholder="Stock"
                          className="col-span-2 border border-[#D4D2CC] px-2 py-1.5 font-mono"
                        />
                        <input
                          type="number"
                          value={v.priceAdjustment}
                          onChange={(e) => {
                            const next = [...editingProduct.variants];
                            next[idx] = { ...v, priceAdjustment: Number(e.target.value) };
                            setEditingProduct({ ...editingProduct, variants: next });
                          }}
                          placeholder="+/- ₦"
                          className="col-span-2 border border-[#D4D2CC] px-2 py-1.5 font-mono"
                        />
                        <label className="col-span-1 flex items-center justify-center">
                          <input
                            type="checkbox"
                            checked={v.available}
                            onChange={(e) => {
                              const next = [...editingProduct.variants];
                              next[idx] = { ...v, available: e.target.checked };
                              setEditingProduct({ ...editingProduct, variants: next });
                            }}
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              variants: editingProduct.variants.filter((_, i) => i !== idx),
                            })
                          }
                          className="col-span-1 text-[#B91C1C] flex justify-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Specs Editor */}
                  <div className="space-y-2 border-t border-[#F0EFEA] pt-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold uppercase text-[#71717A]">Specifications</span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditingProduct({
                            ...editingProduct,
                            specs: [...editingProduct.specs, { key: '', value: '' }],
                          })
                        }
                        className="text-[#8A5B06] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add Spec
                      </button>
                    </div>
                    {editingProduct.specs.map((spec, idx) => (
                      <div key={idx} className="grid grid-cols-12 gap-2 text-xs">
                        <input
                          value={spec.key}
                          onChange={(e) => {
                            const next: ProductSpec[] = [...editingProduct.specs];
                            next[idx] = { ...spec, key: e.target.value };
                            setEditingProduct({ ...editingProduct, specs: next });
                          }}
                          placeholder="Key"
                          className="col-span-5 border border-[#D4D2CC] px-2 py-1.5"
                        />
                        <input
                          value={spec.value}
                          onChange={(e) => {
                            const next: ProductSpec[] = [...editingProduct.specs];
                            next[idx] = { ...spec, value: e.target.value };
                            setEditingProduct({ ...editingProduct, specs: next });
                          }}
                          placeholder="Value"
                          className="col-span-6 border border-[#D4D2CC] px-2 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditingProduct({
                              ...editingProduct,
                              specs: editingProduct.specs.filter((_, i) => i !== idx),
                            })
                          }
                          className="col-span-1 text-[#B91C1C] flex justify-center items-center cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-3 pt-2">
                    <button
                      type="submit"
                      className="px-6 py-2.5 bg-[#111113] text-[#F2B529] text-xs font-bold uppercase tracking-[0.12em] cursor-pointer"
                    >
                      Save Product
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingProduct(null)}
                      className="px-5 py-2.5 border border-[#D4D2CC] text-xs font-semibold uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Product Catalogue Table */}
              <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] border-b border-[#E5E3DD] uppercase text-[#71717A]">
                    <tr>
                      <th className="py-3 px-3">Product &amp; SKU</th>
                      <th className="py-3 px-3">Vendor</th>
                      <th className="py-3 px-3">Cost / Selling Price</th>
                      <th className="py-3 px-3">Stock</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EFEA]">
                    {products
                      .filter(
                        (p) => productStatusFilter === 'ALL' || p.status === productStatusFilter,
                      )
                      .map((prod) => (
                        <tr key={prod.id}>
                          <td className="py-3 px-3">
                            <p className="font-semibold text-[#111113]">{prod.name}</p>
                            <p className="font-mono text-[11px] text-[#71717A]">
                              {prod.sku} &middot; {prod.variants.length} vars
                            </p>
                          </td>
                          <td className="py-3 px-3 text-[#52525B]">{prod.vendorName}</td>
                          <td className="py-3 px-3 font-mono">
                            <p className="text-[#71717A]">Cost: {formatNaira(prod.vendorBasePrice)}</p>
                            <p className="font-bold text-[#111113]">
                              Sell: {formatNaira(prod.price)}
                            </p>
                          </td>
                          <td className="py-3 px-3 font-mono">
                            <span
                              className={
                                prod.stock <= prod.lowStockThreshold
                                  ? 'text-[#B91C1C] font-bold'
                                  : 'text-[#111113]'
                              }
                            >
                              {prod.stock}
                            </span>
                          </td>
                          <td className="py-3 px-3 font-semibold uppercase text-[#8A5B06]">
                            {prod.status}
                          </td>
                          <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => {
                                setIsNewProduct(false);
                                setEditingProduct(prod);
                              }}
                              className="text-[#111113] font-semibold underline cursor-pointer"
                            >
                              Edit
                            </button>
                            {prod.status !== 'Approved' && (
                              <button
                                type="button"
                                onClick={() => quickChangeProductStatus(prod, 'Approved')}
                                className="text-[#15803D] font-semibold underline cursor-pointer"
                              >
                                Approve
                              </button>
                            )}
                            {prod.status !== 'Rejected' && prod.status !== 'Approved' && (
                              <button
                                type="button"
                                onClick={() => quickChangeProductStatus(prod, 'Rejected')}
                                className="text-[#B91C1C] font-semibold underline cursor-pointer"
                              >
                                Reject
                              </button>
                            )}
                            {isFullAdmin && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await deleteProduct(prod.id);
                                  notify(`Deleted "${prod.name}".`);
                                  await loadAllAdminData();
                                  onCatalogMutated();
                                }}
                                className="text-[#71717A] hover:text-[#B91C1C] cursor-pointer"
                                aria-label="Delete product"
                              >
                                <Trash2 className="w-3.5 h-3.5 inline" />
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. CATEGORIES MANAGEMENT */}
          {section === 'categories' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Layers className="w-6 h-6 text-[#8A5B06]" /> Categories ({categories.length})
              </h1>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (catName.trim().length < 2) return;
                  const isNew = !catEditId;
                  const id = catEditId || `cat-${slugify(catName)}`;
                  await saveCategory(
                    {
                      id,
                      name: catName.trim(),
                      slug: slugify(catName),
                      description: catDesc.trim(),
                      image: catImage,
                      subcategories: catSubsInput
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                        .slice(0, 16),
                      featured: catFeatured,
                      sortOrder: isNew ? categories.length + 1 : categories.find((c) => c.id === id)?.sortOrder || 1,
                      active: catActive,
                    },
                    isNew,
                  );
                  setCatEditId('');
                  setCatName('');
                  setCatDesc('');
                  setCatImage('');
                  setCatSubsInput('');
                  notify(`Category "${catName}" saved.`);
                  await loadAllAdminData();
                  onCatalogMutated();
                }}
                className="bg-white border border-[#E5E3DD] p-5 space-y-3 text-xs"
              >
                <p className="font-semibold uppercase text-[#111113]">
                  {catEditId ? 'Edit Category' : 'Add New Category'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Category Name *"
                    className="border border-[#D4D2CC] px-3 py-2"
                  />
                  <input
                    value={catSubsInput}
                    onChange={(e) => setCatSubsInput(e.target.value)}
                    placeholder="Subcategories (comma separated)"
                    className="border border-[#D4D2CC] px-3 py-2"
                  />
                </div>
                <input
                  value={catDesc}
                  onChange={(e) => setCatDesc(e.target.value)}
                  placeholder="Short description"
                  className="w-full border border-[#D4D2CC] px-3 py-2"
                />
                <div className="flex flex-wrap items-center gap-5">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#111113] cursor-pointer font-semibold uppercase">
                    <Upload className="w-3.5 h-3.5" /> Category Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) setCatImage(await compressImageFile(file, 700, 0.72));
                      }}
                    />
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catFeatured}
                      onChange={(e) => setCatFeatured(e.target.checked)}
                    />
                    Feature on Homepage
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={catActive}
                      onChange={(e) => setCatActive(e.target.checked)}
                    />
                    Active
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="px-5 py-2 bg-[#111113] text-[#F2B529] font-bold uppercase cursor-pointer"
                  >
                    {catEditId ? 'Update Category' : 'Add Category'}
                  </button>
                  {catEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setCatEditId('');
                        setCatName('');
                        setCatDesc('');
                        setCatImage('');
                        setCatSubsInput('');
                      }}
                      className="px-4 py-2 border border-[#D4D2CC] uppercase cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {categories.map((cat) => (
                  <div key={cat.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#111113]">
                        {cat.sortOrder}. {cat.name}{' '}
                        <span className="font-mono text-xs text-[#71717A]">
                          ({categoryProductCounts.get(cat.id) || 0} products)
                        </span>
                      </p>
                      <p className="text-[#52525B] mt-0.5">{cat.subcategories.join(' · ')}</p>
                      <p className="text-[11px] text-[#8A5B06] mt-0.5">
                        {cat.active ? 'Active' : 'Inactive'} &middot;{' '}
                        {cat.featured ? 'Featured on Homepage' : 'Standard'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setCatEditId(cat.id);
                          setCatName(cat.name);
                          setCatDesc(cat.description);
                          setCatImage(cat.image || '');
                          setCatFeatured(cat.featured);
                          setCatActive(cat.active);
                          setCatSubsInput(cat.subcategories.join(', '));
                        }}
                        className="underline font-semibold cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await saveCategory({ ...cat, active: !cat.active }, false);
                          notify(`Toggled "${cat.name}" status.`);
                          await loadAllAdminData();
                          onCatalogMutated();
                        }}
                        className="underline text-[#8A5B06] cursor-pointer"
                      >
                        {cat.active ? 'Deactivate' : 'Activate'}
                      </button>
                      {isFullAdmin && (
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteCategory(cat.id);
                            notify(`Deleted category "${cat.name}".`);
                            await loadAllAdminData();
                            onCatalogMutated();
                          }}
                          className="text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. SUBCATEGORIES */}
          {section === 'subcategories' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
                Subcategory Management
              </h1>
              <div className="bg-white border border-[#E5E3DD] p-5 space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select
                    value={subTargetCatId}
                    onChange={(e) => setSubTargetCatId(e.target.value)}
                    className="border border-[#D4D2CC] px-3 py-2 bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="New Subcategory Name"
                    className="border border-[#D4D2CC] px-3 py-2"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const cat = categories.find((c) => c.id === subTargetCatId);
                      if (!cat || !newSubName.trim()) return;
                      const nextSubs = Array.from(
                        new Set([...cat.subcategories, newSubName.trim()]),
                      ).slice(0, 16);
                      await saveCategory({ ...cat, subcategories: nextSubs }, false);
                      setNewSubName('');
                      notify(`Added subcategory to ${cat.name}.`);
                      await loadAllAdminData();
                      onCatalogMutated();
                    }}
                    className="bg-[#111113] text-[#F2B529] font-bold uppercase px-4 py-2 cursor-pointer"
                  >
                    Add Subcategory
                  </button>
                </div>

                {categories.map((cat) => (
                  <div key={cat.id} className="border-t border-[#F0EFEA] pt-3">
                    <p className="font-semibold text-[#111113] mb-2">{cat.name}</p>
                    <div className="flex flex-wrap gap-2">
                      {cat.subcategories.map((sub) => (
                        <span
                          key={sub}
                          className="inline-flex items-center gap-1.5 border border-[#D4D2CC] bg-[#FAF9F6] px-2.5 py-1"
                        >
                          {sub}
                          <button
                            type="button"
                            onClick={async () => {
                              await saveCategory(
                                {
                                  ...cat,
                                  subcategories: cat.subcategories.filter((s) => s !== sub),
                                },
                                false,
                              );
                              await loadAllAdminData();
                              onCatalogMutated();
                            }}
                            className="text-[#B91C1C] cursor-pointer"
                          >
                            x
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. VENDORS */}
          {section === 'vendors' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Store className="w-6 h-6 text-[#8A5B06]" /> Vendor Directory &amp; Approvals ({vendors.length})
              </h1>
              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {vendors.map((v) => (
                  <div key={v.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#111113]">
                        {v.name}{' '}
                        <span className="font-mono text-[11px] uppercase text-[#8A5B06]">
                          [{v.status}]
                        </span>
                      </p>
                      <p className="text-[#52525B]">
                        {v.location} &middot; {v.fulfilmentWindow} &middot; Commission: {v.commissionPercent}%
                      </p>
                    </div>
                    <div className="flex gap-2">
                      {v.status !== 'active' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await saveVendor({ ...v, status: 'active', active: true, verified: true }, false, false);
                            notify(`Approved vendor "${v.name}".`);
                            await loadAllAdminData();
                            onCatalogMutated();
                          }}
                          className="px-3 py-1.5 bg-[#15803D] text-white font-semibold uppercase cursor-pointer"
                        >
                          Approve &amp; Verify
                        </button>
                      )}
                      {v.status === 'active' && (
                        <button
                          type="button"
                          onClick={async () => {
                            await saveVendor({ ...v, status: 'suspended', active: false }, false, false);
                            notify(`Suspended vendor "${v.name}".`);
                            await loadAllAdminData();
                            onCatalogMutated();
                          }}
                          className="px-3 py-1.5 border border-[#B91C1C] text-[#B91C1C] font-semibold uppercase cursor-pointer"
                        >
                          Suspend
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 6. RESELLERS */}
          {section === 'resellers' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
                Reseller Network ({resellers.length})
              </h1>
              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {resellers.length === 0 ? (
                  <p className="p-6 text-[#52525B]">No resellers enrolled yet.</p>
                ) : (
                  resellers.map((r) => (
                    <div key={r.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-semibold text-sm text-[#111113]">
                          {r.displayName}{' '}
                          <span className="font-mono text-[#8A5B06]">({r.referralCode})</span>
                        </p>
                        <p className="text-[#52525B]">
                          {r.email} &middot; Model: {r.model.toUpperCase()} &middot; Bank: {r.bankDetails || 'Not set'}
                        </p>
                        <p className="font-mono text-[11px] text-[#111113] mt-1">
                          Earned: {formatNaira(r.totalEarned)} | Pending: {formatNaira(r.pendingBalance)} | Paid: {formatNaira(r.paidOutTotal)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await updateResellerAdmin(r.id, {
                            status: r.status === 'active' ? 'suspended' : 'active',
                          });
                          await loadAllAdminData();
                        }}
                        className="px-3 py-1.5 border border-[#111113] font-semibold uppercase cursor-pointer"
                      >
                        {r.status === 'active' ? 'Suspend' : 'Activate'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 7. CUSTOMERS */}
          {section === 'customers' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Users className="w-6 h-6 text-[#8A5B06]" /> Customers ({customers.length})
              </h1>
              <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] border-b border-[#E5E3DD] uppercase text-[#71717A]">
                    <tr>
                      <th className="py-2.5 px-3">Customer</th>
                      <th className="py-2.5 px-3">Email</th>
                      <th className="py-2.5 px-3">Phone</th>
                      <th className="py-2.5 px-3">Orders</th>
                      <th className="py-2.5 px-3 text-right">Total Spend</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EFEA]">
                    {customers.map((c) => {
                      const cOrders = orders.filter((o) => o.customerUid === c.uid);
                      const spend = cOrders.filter((o) => o.paymentStatus === 'Paid').reduce((s, o) => s + o.total, 0);
                      return (
                        <tr key={c.uid}>
                          <td className="py-3 px-3 font-semibold text-[#111113]">{c.displayName}</td>
                          <td className="py-3 px-3 text-[#52525B]">{c.email}</td>
                          <td className="py-3 px-3 font-mono">{c.phone || '—'}</td>
                          <td className="py-3 px-3 font-mono">{cOrders.length}</td>
                          <td className="py-3 px-3 text-right font-mono font-bold">{formatNaira(spend)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 8. ORDERS (9 STATUSES + TIMELINE + REFUND AUDIT) */}
          {section === 'orders' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
                Orders Fulfilment ({orders.length})
              </h1>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {(['ALL', ...ALL_ORDER_STATUSES] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setOrderStatusFilter(st)}
                    className={`px-2.5 py-1 font-semibold uppercase cursor-pointer ${
                      orderStatusFilter === st
                        ? 'bg-[#111113] text-[#F2B529]'
                        : 'bg-white border border-[#D4D2CC] text-[#111113]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                {orders
                  .filter((o) => orderStatusFilter === 'ALL' || o.status === orderStatusFilter)
                  .map((ord) => (
                    <div key={ord.id} className="bg-white border border-[#E5E3DD] p-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <span className="font-mono text-sm font-bold text-[#111113]">
                            {ord.orderNumber}
                          </span>{' '}
                          &middot; {ord.customerName} ({ord.customerPhone}) &middot;{' '}
                          {ord.deliveryZoneName}
                        </div>
                        <span className="font-mono font-bold text-sm">{formatNaira(ord.total)}</span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          value={ord.status}
                          onChange={async (e) => {
                            const nextStatus = e.target.value as OrderStatus;
                            const nextPayment: PaymentStatus =
                              nextStatus === 'Refunded'
                                ? 'Refunded'
                                : nextStatus === 'Paid'
                                ? 'Paid'
                                : ord.paymentStatus;
                            await updateOrderFulfilment({
                              order: ord,
                              nextStatus,
                              nextPaymentStatus: nextPayment,
                              actorName: user.email || 'Admin',
                              refundNote: refundNoteMap[ord.id],
                              refundApprovedBy: user.email || 'Admin',
                              isAdminRefund: isFullAdmin && nextStatus === 'Refunded',
                            });
                            await writeAuditLog({
                              actorUid: user.uid,
                              actorEmail: user.email || '',
                              action: 'ORDER_STATUS_UPDATED',
                              entityType: 'order',
                              entityId: ord.orderNumber,
                              summary: `Order ${ord.orderNumber} updated to ${nextStatus}.`,
                            });
                            notify(`Updated ${ord.orderNumber} to ${nextStatus}.`);
                            await loadAllAdminData();
                          }}
                          className="border border-[#111113] px-2.5 py-1.5 font-semibold bg-white"
                        >
                          {ALL_ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>

                        {isFullAdmin && (
                          <input
                            value={refundNoteMap[ord.id] || ord.refundNote || ''}
                            onChange={(e) =>
                              setRefundNoteMap((prev) => ({ ...prev, [ord.id]: e.target.value }))
                            }
                            placeholder="Admin refund note (optional)"
                            className="flex-1 min-w-[200px] border border-[#D4D2CC] px-2.5 py-1.5"
                          />
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 9. PAYMENTS RECONCILIATION */}
          {section === 'payments' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
                Paystack Payments Ledger
              </h1>
              <div className="bg-white border border-[#E5E3DD] overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAF9F6] border-b border-[#E5E3DD] uppercase text-[#71717A]">
                    <tr>
                      <th className="py-2.5 px-3">Order #</th>
                      <th className="py-2.5 px-3">Paystack Reference</th>
                      <th className="py-2.5 px-3">Channel</th>
                      <th className="py-2.5 px-3">Verification Source</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EFEA]">
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td className="py-2.5 px-3 font-mono font-bold">{o.orderNumber}</td>
                        <td className="py-2.5 px-3 font-mono">{o.paymentReference}</td>
                        <td className="py-2.5 px-3">{o.paymentMethod}</td>
                        <td className="py-2.5 px-3 font-mono">{o.paymentVerificationSource}</td>
                        <td className="py-2.5 px-3 font-semibold uppercase">{o.paymentStatus}</td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold">
                          {formatNaira(o.total)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 10. COMMISSIONS */}
          {section === 'commissions' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113]">
                Reseller Commissions ({commissions.length})
              </h1>
              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {commissions.length === 0 ? (
                  <p className="p-6 text-[#52525B]">No commissions logged yet.</p>
                ) : (
                  commissions.map((c) => (
                    <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-mono font-bold text-[#111113]">
                          {c.orderNumber} &middot; Code: {c.referralCode}
                        </p>
                        <p className="text-[#52525B]">
                          Commission: <strong>{formatNaira(c.commissionAmount)}</strong> on Order {formatNaira(c.orderTotal)} &middot; Status: <strong className="uppercase">{c.status}</strong>
                        </p>
                      </div>
                      <div className="flex gap-2">
                        {c.status === 'pending' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateCommissionStatus(c, 'approved');
                              notify(`Approved commission for ${c.orderNumber}.`);
                              await loadAllAdminData();
                            }}
                            className="px-3 py-1.5 bg-[#15803D] text-white font-semibold uppercase cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {c.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updateCommissionStatus(c, 'paid');
                              notify(`Marked commission paid for ${c.orderNumber}.`);
                              await loadAllAdminData();
                            }}
                            className="px-3 py-1.5 bg-[#111113] text-[#F2B529] font-semibold uppercase cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 11. PAYOUTS */}
          {section === 'payouts' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Wallet className="w-6 h-6 text-[#8A5B06]" /> Payout Requests ({payouts.length})
              </h1>
              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {payouts.length === 0 ? (
                  <p className="p-6 text-[#52525B]">No payout requests submitted yet.</p>
                ) : (
                  payouts.map((p) => (
                    <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm text-[#111113]">
                          {p.payeeName} ({p.payeeType}) — <span className="font-mono">{formatNaira(p.amount)}</span>
                        </p>
                        <p className="text-[#52525B]">{p.bankDetails}</p>
                        <p className="uppercase text-[11px] font-bold text-[#8A5B06]">{p.status}</p>
                      </div>
                      <div className="flex gap-2">
                        {p.status === 'pending' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updatePayoutStatus(p.id, 'approved', 'Approved by Glittarz Finance');
                              await loadAllAdminData();
                            }}
                            className="px-3 py-1.5 bg-[#15803D] text-white font-semibold uppercase cursor-pointer"
                          >
                            Approve
                          </button>
                        )}
                        {p.status !== 'paid' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await updatePayoutStatus(p.id, 'paid', 'Disbursed to bank account');
                              await loadAllAdminData();
                            }}
                            className="px-3 py-1.5 bg-[#111113] text-[#F2B529] font-semibold uppercase cursor-pointer"
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 12 & 13. PROMOTIONS & DISCOUNT CODES */}
          {(section === 'promotions' || section === 'discounts') && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Tag className="w-6 h-6 text-[#8A5B06]" />
                {section === 'promotions' ? 'Homepage Promotions & Campaigns' : 'Discount Codes'}
              </h1>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const cleanCode = promoCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
                  if (!cleanCode || !promoTitle.trim()) return;
                  const id = `promo-${cleanCode.toLowerCase()}`;
                  await savePromotion(
                    {
                      id,
                      code: cleanCode,
                      title: promoTitle.trim(),
                      description: promoDesc.trim() || 'Storefront promotional discount.',
                      discountType: promoType,
                      discountValue: Math.max(0, Number(promoVal || 0)),
                      minOrderAmount: Math.max(0, Number(promoMin || 0)),
                      active: true,
                      isHeroBanner: promoHero,
                      bannerHeadline: promoHeadline.trim() || 'QUALITY. VALUE. DELIVERED.',
                      bannerSubtext: promoDesc.trim(),
                      bannerCtaLabel: 'Shop Offer',
                    },
                    true,
                  );
                  setPromoCode('');
                  setPromoTitle('');
                  setPromoDesc('');
                  notify(`Saved promotion "${cleanCode}".`);
                  await loadAllAdminData();
                  onCatalogMutated();
                }}
                className="bg-white border border-[#E5E3DD] p-5 space-y-3 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                    placeholder="Code (e.g. SAVE15) *"
                    className="border border-[#D4D2CC] px-3 py-2 font-mono uppercase"
                  />
                  <input
                    value={promoTitle}
                    onChange={(e) => setPromoTitle(e.target.value)}
                    placeholder="Campaign Title *"
                    className="border border-[#D4D2CC] px-3 py-2 sm:col-span-2"
                  />
                  <select
                    value={promoType}
                    onChange={(e) => setPromoType(e.target.value as 'percent' | 'flat')}
                    className="border border-[#D4D2CC] px-3 py-2 bg-white"
                  >
                    <option value="percent">Percentage (%)</option>
                    <option value="flat">Flat Naira (₦)</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={promoVal}
                    onChange={(e) => setPromoVal(e.target.value)}
                    placeholder="Discount Value"
                    className="border border-[#D4D2CC] px-3 py-2 font-mono"
                  />
                  <input
                    type="number"
                    min={0}
                    value={promoMin}
                    onChange={(e) => setPromoMin(e.target.value)}
                    placeholder="Min Order (₦)"
                    className="border border-[#D4D2CC] px-3 py-2 font-mono"
                  />
                </div>
                <input
                  value={promoDesc}
                  onChange={(e) => setPromoDesc(e.target.value)}
                  placeholder="Promo description"
                  className="w-full border border-[#D4D2CC] px-3 py-2"
                />
                <div className="flex items-center gap-4">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={promoHero}
                      onChange={(e) => setPromoHero(e.target.checked)}
                    />
                    Feature as Homepage Hero Banner
                  </label>
                  {promoHero && (
                    <input
                      value={promoHeadline}
                      onChange={(e) => setPromoHeadline(e.target.value)}
                      placeholder="Hero Headline"
                      className="flex-1 border border-[#D4D2CC] px-2.5 py-1.5"
                    />
                  )}
                </div>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#111113] text-[#F2B529] font-bold uppercase cursor-pointer"
                >
                  Create Promotion / Code
                </button>
              </form>

              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {promotions.map((p) => (
                  <div key={p.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono font-bold text-[#111113]">
                        {p.code} — {p.title}
                      </p>
                      <p className="text-[#52525B]">
                        {p.discountType === 'percent'
                          ? `${p.discountValue}% off`
                          : `${formatNaira(p.discountValue)} off`}{' '}
                        &middot; Min order {formatNaira(p.minOrderAmount)} &middot;{' '}
                        {p.isHeroBanner ? 'Hero Banner' : 'Coupon'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await savePromotion({ ...p, active: !p.active }, false);
                        await loadAllAdminData();
                        onCatalogMutated();
                      }}
                      className="underline font-semibold text-[#8A5B06] cursor-pointer"
                    >
                      {p.active ? 'Disable' : 'Activate'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 14. REVIEWS MODERATION */}
          {section === 'reviews' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <MessageSquare className="w-6 h-6 text-[#8A5B06]" /> Customer Reviews ({reviews.length})
              </h1>
              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {reviews.length === 0 ? (
                  <p className="p-6 text-[#52525B]">No customer reviews submitted yet.</p>
                ) : (
                  reviews.map((r) => (
                    <div key={r.id} className="p-4 flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#111113]">
                          {r.authorName} &middot; {r.rating}/5 Stars &middot;{' '}
                          <span className={r.approved ? 'text-[#15803D]' : 'text-[#B91C1C]'}>
                            {r.approved ? 'Visible' : 'Hidden'}
                          </span>
                        </p>
                        <p className="text-[#52525B] mt-1">{r.comment}</p>
                      </div>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await moderateReview(r.id, !r.approved);
                            await loadAllAdminData();
                          }}
                          className="underline font-semibold cursor-pointer"
                        >
                          {r.approved ? 'Hide' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteReview(r.id);
                            await loadAllAdminData();
                          }}
                          className="text-[#B91C1C] cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 15. INVENTORY & LOW-STOCK ALERTS */}
          {section === 'inventory' && (
            <div className="space-y-5">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <AlertTriangle className="w-6 h-6 text-[#B91C1C]" /> Inventory Control &amp; Low-Stock Alerts
              </h1>
              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {products
                  .slice()
                  .sort((a, b) => a.stock - b.stock)
                  .map((p) => (
                    <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-[#111113]">
                          {p.name} <span className="font-mono text-[#71717A]">({p.sku})</span>
                        </p>
                        <p
                          className={
                            p.stock <= p.lowStockThreshold
                              ? 'text-[#B91C1C] font-semibold'
                              : 'text-[#15803D]'
                          }
                        >
                          Stock: {p.stock} (Threshold: {p.lowStockThreshold}) &middot; Status: {p.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          value={restockMap[p.id] ?? String(p.stock)}
                          onChange={(e) =>
                            setRestockMap((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          className="w-20 border border-[#D4D2CC] px-2 py-1.5 font-mono"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStock = Math.max(0, Number(restockMap[p.id] ?? p.stock));
                            await saveProduct({ ...p, stock: nextStock }, false, false);
                            notify(`Updated stock for "${p.name}" to ${nextStock}.`);
                            await loadAllAdminData();
                            onCatalogMutated();
                          }}
                          className="px-3 py-1.5 bg-[#111113] text-[#F2B529] font-semibold uppercase inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" /> Update
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* 16. DELIVERY ZONES */}
          {section === 'delivery' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Truck className="w-6 h-6 text-[#8A5B06]" /> Delivery Zones ({deliveryZones.length})
              </h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!zoneName.trim()) return;
                  const id = `zone-${slugify(zoneName)}`;
                  await saveDeliveryZone(
                    {
                      id,
                      name: zoneName.trim(),
                      areas: zoneAreas.trim(),
                      fee: Math.max(0, Number(zoneFee || 0)),
                      eta: zoneEta.trim(),
                      active: true,
                      sortOrder: deliveryZones.length + 1,
                    },
                    true,
                  );
                  setZoneName('');
                  setZoneAreas('');
                  notify(`Saved zone "${zoneName}".`);
                  await loadAllAdminData();
                  onCatalogMutated();
                }}
                className="bg-white border border-[#E5E3DD] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
              >
                <input
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="Zone Name *"
                  className="border border-[#D4D2CC] px-3 py-2"
                />
                <input
                  type="number"
                  min={0}
                  value={zoneFee}
                  onChange={(e) => setZoneFee(e.target.value)}
                  placeholder="Flat Fee (₦)"
                  className="border border-[#D4D2CC] px-3 py-2 font-mono"
                />
                <input
                  value={zoneAreas}
                  onChange={(e) => setZoneAreas(e.target.value)}
                  placeholder="Covered Areas"
                  className="border border-[#D4D2CC] px-3 py-2"
                />
                <input
                  value={zoneEta}
                  onChange={(e) => setZoneEta(e.target.value)}
                  placeholder="ETA (e.g. 24-48 hours)"
                  className="border border-[#D4D2CC] px-3 py-2"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 py-2.5 bg-[#111113] text-[#F2B529] font-bold uppercase cursor-pointer"
                >
                  Add Delivery Zone
                </button>
              </form>

              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {deliveryZones.map((z) => (
                  <div key={z.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-sm text-[#111113]">
                        {z.name} — <span className="font-mono">{formatNaira(z.fee)}</span>
                      </p>
                      <p className="text-[#52525B]">
                        {z.areas} &middot; {z.eta}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await saveDeliveryZone({ ...z, active: !z.active }, false);
                        await loadAllAdminData();
                        onCatalogMutated();
                      }}
                      className="underline font-semibold text-[#8A5B06] cursor-pointer"
                    >
                      {z.active ? 'Disable' : 'Enable'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 17. REPORTS & CSV EXPORTS */}
          {section === 'reports' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-[#8A5B06]" /> Marketplace Reports &amp; Exports
              </h1>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      'glittarz-orders.csv',
                      ['OrderNumber', 'Customer', 'Zone', 'Subtotal', 'DeliveryFee', 'Discount', 'Total', 'PaymentStatus', 'OrderStatus', 'PaystackRef'],
                      orders.map((o) => [
                        o.orderNumber,
                        o.customerName,
                        o.deliveryZoneName,
                        o.subtotal,
                        o.deliveryFee,
                        o.discountAmount,
                        o.total,
                        o.paymentStatus,
                        o.status,
                        o.paymentReference,
                      ]),
                    )
                  }
                  className="bg-white border border-[#111113] p-5 text-left hover:bg-[#111113] hover:text-white transition-colors cursor-pointer space-y-1"
                >
                  <Download className="w-5 h-5 text-[#F2B529]" />
                  <p className="font-semibold text-sm">Export Orders CSV</p>
                  <p className="text-xs opacity-70">{orders.length} records</p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      'glittarz-products.csv',
                      ['SKU', 'Name', 'Brand', 'Vendor', 'Cost', 'SellingPrice', 'Stock', 'Status'],
                      products.map((p) => [
                        p.sku,
                        p.name,
                        p.brand,
                        p.vendorName,
                        p.vendorBasePrice,
                        p.price,
                        p.stock,
                        p.status,
                      ]),
                    )
                  }
                  className="bg-white border border-[#111113] p-5 text-left hover:bg-[#111113] hover:text-white transition-colors cursor-pointer space-y-1"
                >
                  <Download className="w-5 h-5 text-[#F2B529]" />
                  <p className="font-semibold text-sm">Export Products CSV</p>
                  <p className="text-xs opacity-70">{products.length} records</p>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    downloadCsv(
                      'glittarz-commissions.csv',
                      ['OrderNumber', 'ReferralCode', 'Model', 'OrderTotal', 'Commission', 'Status'],
                      commissions.map((c) => [
                        c.orderNumber,
                        c.referralCode,
                        c.model,
                        c.orderTotal,
                        c.commissionAmount,
                        c.status,
                      ]),
                    )
                  }
                  className="bg-white border border-[#111113] p-5 text-left hover:bg-[#111113] hover:text-white transition-colors cursor-pointer space-y-1"
                >
                  <Download className="w-5 h-5 text-[#F2B529]" />
                  <p className="font-semibold text-sm">Export Commissions CSV</p>
                  <p className="text-xs opacity-70">{commissions.length} records</p>
                </button>
              </div>
            </div>
          )}

          {/* 18. STAFF MANAGEMENT (7 RBAC ROLES) */}
          {section === 'staff' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Shield className="w-6 h-6 text-[#8A5B06]" /> Staff &amp; Role-Based Access Control
              </h1>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!staffUidInput.trim() || !staffEmailInput.trim()) return;
                  await upsertStaffMember(
                    {
                      uid: staffUidInput.trim(),
                      email: staffEmailInput.trim(),
                      displayName: staffNameInput.trim() || staffEmailInput.split('@')[0],
                      role: staffRoleInput,
                      active: true,
                    },
                    !staffList.some((s) => s.uid === staffUidInput.trim()),
                  );
                  setStaffUidInput('');
                  setStaffEmailInput('');
                  setStaffNameInput('');
                  notify('Saved staff role assignment.');
                  await loadAllAdminData();
                }}
                className="bg-white border border-[#E5E3DD] p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs"
              >
                <input
                  value={staffUidInput}
                  onChange={(e) => setStaffUidInput(e.target.value)}
                  placeholder="Firebase Auth UID *"
                  className="border border-[#D4D2CC] px-3 py-2 font-mono"
                />
                <input
                  value={staffEmailInput}
                  onChange={(e) => setStaffEmailInput(e.target.value)}
                  placeholder="Staff Email *"
                  className="border border-[#D4D2CC] px-3 py-2"
                />
                <input
                  value={staffNameInput}
                  onChange={(e) => setStaffNameInput(e.target.value)}
                  placeholder="Display Name"
                  className="border border-[#D4D2CC] px-3 py-2"
                />
                <select
                  value={staffRoleInput}
                  onChange={(e) => setStaffRoleInput(e.target.value as StaffRole)}
                  className="border border-[#D4D2CC] px-3 py-2 bg-white"
                >
                  <option value="super_admin">Super Admin</option>
                  <option value="manager">Manager</option>
                  <option value="product_manager">Product Manager</option>
                  <option value="order_officer">Order Officer</option>
                  <option value="vendor">Vendor</option>
                  <option value="reseller">Reseller</option>
                  <option value="customer">Customer</option>
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 py-2.5 bg-[#111113] text-[#F2B529] font-bold uppercase cursor-pointer"
                >
                  Assign Staff Role
                </button>
              </form>

              <div className="bg-white border border-[#E5E3DD] divide-y divide-[#F0EFEA] text-xs">
                {staffList.map((s) => (
                  <div key={s.uid} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-semibold text-[#111113]">
                        {s.displayName} ({s.email})
                      </p>
                      <p className="font-mono text-[11px] text-[#8A5B06] uppercase">
                        Role: {s.role} &middot; UID: {s.uid}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeStaffMember(s.uid);
                        await loadAllAdminData();
                      }}
                      className="text-[#B91C1C] underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 19. SETTINGS & IMMUTABLE AUDIT LOGS */}
          {section === 'settings' && settings && (
            <div className="space-y-8">
              <h1 className="font-display text-3xl font-bold uppercase text-[#111113] flex items-center gap-2">
                <Settings className="w-6 h-6 text-[#8A5B06]" /> Marketplace Settings &amp; Audit Logs
              </h1>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveMarketplaceSettings({
                    id: 'default',
                    storeName: settings.storeName,
                    supportWhatsApp: settings.supportWhatsApp,
                    supportEmail: settings.supportEmail,
                    defaultResellerCommissionPercent: settings.defaultResellerCommissionPercent,
                    allowGuestCheckout: settings.allowGuestCheckout,
                  });
                  notify('Marketplace settings updated.');
                  onCatalogMutated();
                }}
                className="bg-white border border-[#E5E3DD] p-5 space-y-3 text-xs"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="uppercase text-[#71717A] block mb-1">Store Name</label>
                    <input
                      value={settings.storeName}
                      onChange={(e) => setSettings({ ...settings, storeName: e.target.value })}
                      className="w-full border border-[#D4D2CC] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="uppercase text-[#71717A] block mb-1">Support Email</label>
                    <input
                      value={settings.supportEmail}
                      onChange={(e) => setSettings({ ...settings, supportEmail: e.target.value })}
                      className="w-full border border-[#D4D2CC] px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="uppercase text-[#71717A] block mb-1">WhatsApp Number</label>
                    <input
                      value={settings.supportWhatsApp}
                      onChange={(e) => setSettings({ ...settings, supportWhatsApp: e.target.value })}
                      className="w-full border border-[#D4D2CC] px-3 py-2 font-mono"
                    />
                  </div>
                  <div>
                    <label className="uppercase text-[#71717A] block mb-1">
                      Default Reseller Commission (%)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={settings.defaultResellerCommissionPercent}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          defaultResellerCommissionPercent: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full border border-[#D4D2CC] px-3 py-2 font-mono"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.allowGuestCheckout}
                    onChange={(e) =>
                      setSettings({ ...settings, allowGuestCheckout: e.target.checked })
                    }
                  />
                  Allow Guest Checkout without Login
                </label>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#111113] text-[#F2B529] font-bold uppercase cursor-pointer"
                >
                  Save Settings
                </button>
              </form>

              <div className="bg-white border border-[#E5E3DD] p-5 space-y-3">
                <h2 className="font-display text-2xl font-semibold uppercase text-[#111113]">
                  Immutable Audit Logs ({auditLogs.length})
                </h2>
                <div className="divide-y divide-[#F0EFEA] text-xs max-h-96 overflow-y-auto">
                  {auditLogs.length === 0 ? (
                    <p className="text-[#52525B] py-3">No audit events recorded yet.</p>
                  ) : (
                    auditLogs.map((log) => (
                      <div key={log.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                        <div>
                          <span className="font-mono font-bold text-[#8A5B06]">{log.action}</span>{' '}
                          <span className="text-[#111113]">{log.summary}</span>
                          <p className="text-[11px] text-[#71717A]">
                            Actor: {log.actorEmail || log.actorUid} &middot; Entity: {log.entityType}/{log.entityId}
                          </p>
                        </div>
                        <span className="font-mono text-[11px] text-[#71717A]">
                          {formatTimestamp(log.createdAt)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
