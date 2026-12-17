import { User } from 'firebase/auth';
import {
  CloudUpload,
  Download,
  Edit3,
  Plus,
  RefreshCw,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from 'react';
import {
  fetchAllOrdersForStaff,
  fetchStaffMembers,
  removeProduct,
  syncLaunchCatalogToFirestore,
  updateOrderStatusAndTracking,
  upsertCategory,
  upsertDeliveryZone,
  upsertProduct,
  upsertPromotion,
  upsertStaffMember,
  upsertVendor,
} from '../services/marketplaceService';
import {
  Category,
  compressImageFile,
  DeliveryZone,
  formatNaira,
  formatTimestamp,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductStatus,
  Promotion,
  slugify,
  StaffMember,
  StaffRole,
  Vendor,
} from '../types';

interface AdminDashboardViewProps {
  user: User | null;
  staffRole: StaffRole | null;
  fromFirestore: boolean;
  products: Product[];
  categories: Category[];
  vendors: Vendor[];
  deliveryZones: DeliveryZone[];
  promotions: Promotion[];
  guestOrders: Order[];
  onSignIn: () => Promise<void>;
  onReloadCatalog: () => Promise<void>;
}

type AdminTab =
  | 'overview'
  | 'products'
  | 'orders'
  | 'categories'
  | 'vendors'
  | 'promotions'
  | 'zones'
  | 'reports'
  | 'staff';

const ROLE_LABEL: Record<StaffRole, string> = {
  owner: 'Owner (Full Access)',
  manager: 'Operations Manager',
  order_officer: 'Order Officer',
  content_officer: 'Content Officer',
};

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join(
    '\n',
  );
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
  fromFirestore,
  products,
  categories,
  vendors,
  deliveryZones,
  promotions,
  guestOrders,
  onSignIn,
  onReloadCatalog,
}: AdminDashboardViewProps) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [cloudOrders, setCloudOrders] = useState<Order[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [syncingSeed, setSyncingSeed] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');

  // Product editor state
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [prodSizesText, setProdSizesText] = useState('');
  const [prodColoursText, setProdColoursText] = useState('');
  const [prodModelsText, setProdModelsText] = useState('');
  const [compressingImg, setCompressingImg] = useState(false);

  // Order filter & refund modal state
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [refundTarget, setRefundTarget] = useState<Order | null>(null);
  const [refundReason, setRefundReason] = useState('');

  // Category quick form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catSubs, setCatSubs] = useState('');

  // Vendor quick form
  const [venName, setVenName] = useState('');
  const [venTagline, setVenTagline] = useState('');
  const [venLocation, setVenLocation] = useState('Lagos');
  const [venWindow, setVenWindow] = useState('24-hour dispatch');

  // Promo quick form
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null);

  // Staff quick form
  const [newStaffUid, setNewStaffUid] = useState('');
  const [newStaffEmail, setNewStaffEmail] = useState('');
  const [newStaffName, setNewStaffName] = useState('');
  const [newStaffRole, setNewStaffRole] = useState<StaffRole>('order_officer');

  const isAdmin = staffRole === 'owner' || staffRole === 'manager';
  const canEditContent =
    staffRole === 'owner' || staffRole === 'manager' || staffRole === 'content_officer';
  const canManageOrders =
    staffRole === 'owner' || staffRole === 'manager' || staffRole === 'order_officer';

  const loadOperationalData = async () => {
    if (!user || !staffRole) return;
    setLoadingAdmin(true);
    try {
      const promises: Promise<void>[] = [];
      if (canManageOrders) {
        promises.push(
          fetchAllOrdersForStaff().then((list) => setCloudOrders(list)),
        );
      }
      if (isAdmin) {
        promises.push(
          fetchStaffMembers().then((list) => setStaffMembers(list)),
        );
      }
      await Promise.all(promises);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to load staff data.');
    } finally {
      setLoadingAdmin(false);
    }
  };

  useEffect(() => {
    void loadOperationalData();
  }, [user?.uid, staffRole]);

  const allOrders = useMemo(() => {
    const merged = [...cloudOrders, ...guestOrders];
    return merged.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }, [cloudOrders, guestOrders]);

  const kpis = useMemo(() => {
    const paidOrders = allOrders.filter((o) => o.paymentStatus === 'Paid');
    const grossRevenue = paidOrders.reduce((s, o) => s + o.total, 0);
    const pendingFulfilment = allOrders.filter(
      (o) => o.status === 'Pending' || o.status === 'Confirmed' || o.status === 'Processing',
    ).length;
    const liveProducts = products.filter((p) => p.status === 'published').length;
    return { grossRevenue, totalOrders: allOrders.length, pendingFulfilment, liveProducts };
  }, [allOrders, products]);

  const vendorById = useMemo(() => new Map(vendors.map((v) => [v.id, v])), [vendors]);
  const categoryById = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Access Gate
  if (!user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#E6E2D9] p-8 space-y-5">
          <div className="w-11 h-11 bg-[#000000] text-[#F2B529] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <h1 className="font-display text-4xl font-bold text-[#111113]">
            Marketplace Staff Back Office
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed">
            Sign in with your verified Google staff account to manage products, vendor markups,
            orders, delivery zones, promotions, reports, and team roles.
          </p>
          <button
            type="button"
            onClick={() => void onSignIn()}
            className="px-6 py-3 bg-[#000000] text-[#F2B529] text-sm font-semibold hover:bg-[#1D1D21] cursor-pointer"
          >
            Sign in with Google Staff Account
          </button>
        </div>
      </div>
    );
  }

  if (!staffRole) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16">
        <div className="bg-white border border-[#E6E2D9] p-8 space-y-4">
          <h1 className="font-display text-3xl font-bold text-[#111113]">
            Staff Authorization Required
          </h1>
          <p className="text-sm text-[#52525B] leading-relaxed">
            Signed in as <span className="font-semibold text-[#111113]">{user.email}</span>. Your
            account does not currently hold an active Marketplace staff role. Ask the Marketplace
            Owner to assign your Firebase UID (<span className="font-mono text-xs">{user.uid}</span>)
            under Staff &amp; Roles.
          </p>
        </div>
      </div>
    );
  }

  const handleSeedCloud = async () => {
    setSyncingSeed(true);
    setStatusMessage('');
    try {
      await syncLaunchCatalogToFirestore(user.uid);
      await onReloadCatalog();
      setStatusMessage('Base setup (12 categories, 6 delivery zones, and hero banner) synced to Firestore.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncingSeed(false);
    }
  };

  const openNewProductEditor = () => {
    const defaultCat = categories[0]?.id || 'cat-electronics';
    const defaultVen = vendors[0]?.id || 'glittarz-direct';
    setIsNewProduct(true);
    setEditingProduct({
      id: `prod-${Date.now().toString(36)}`,
      slug: '',
      sku: `GLM-${Math.floor(1000 + Math.random() * 9000)}`,
      name: '',
      categoryId: defaultCat,
      subcategory: categories[0]?.subcategories[0] || '',
      vendorId: defaultVen,
      description: '',
      vendorBasePrice: 0,
      markupPercent: 20,
      price: 0,
      stock: 1,
      images: [],
      sizes: [],
      colours: [],
      models: [],
      featured: false,
      status: 'published',
      youtubeUrl: '',
    });
    setProdSizesText('');
    setProdColoursText('');
    setProdModelsText('');
  };

  const openEditProduct = (prod: Product) => {
    setIsNewProduct(false);
    setEditingProduct({ ...prod });
    setProdSizesText(prod.sizes.join(', '));
    setProdColoursText(prod.colours.join(', '));
    setProdModelsText(prod.models.join(', '));
  };

  const handleProductImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    if (!editingProduct || !e.target.files?.[0]) return;
    setCompressingImg(true);
    try {
      const compressed = await compressImageFile(e.target.files[0], 720, 0.72);
      setEditingProduct({
        ...editingProduct,
        images: [compressed, ...editingProduct.images].slice(0, 6),
      });
    } finally {
      setCompressingImg(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    const finalProd: Product = {
      ...editingProduct,
      slug: editingProduct.slug.trim() || slugify(editingProduct.name),
      sizes: prodSizesText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
      colours: prodColoursText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
      models: prodModelsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 10),
    };
    await upsertProduct(finalProd, isNewProduct);
    setEditingProduct(null);
    await onReloadCatalog();
    setStatusMessage(`Saved product "${finalProd.name}".`);
  };

  const handleOrderStatusChange = async (
    order: Order,
    nextStatus: OrderStatus,
    nextPaymentStatus: PaymentStatus,
  ) => {
    if (order.isLocalGuest) {
      setStatusMessage('Guest demo orders stored in local browser cannot be modified in Firestore.');
      return;
    }
    await updateOrderStatusAndTracking(order, nextStatus, nextPaymentStatus);
    await loadOperationalData();
    setStatusMessage(`Updated ${order.orderNumber} to ${nextStatus} (${nextPaymentStatus}).`);
  };

  const handleConfirmRefund = async (e: FormEvent) => {
    e.preventDefault();
    if (!refundTarget || !user) return;
    await updateOrderStatusAndTracking(
      refundTarget,
      'Refunded',
      'Refunded',
      refundReason || 'Approved per 7-day return policy',
      user.email || user.displayName || 'Owner',
    );
    setRefundTarget(null);
    setRefundReason('');
    await loadOperationalData();
    setStatusMessage(`Refund audit recorded for ${refundTarget.orderNumber}.`);
  };

  const handleCreateCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    const slug = slugify(catName);
    await upsertCategory({
      id: `cat-${slug.slice(0, 24)}`,
      name: catName.trim(),
      slug,
      description: catDesc.trim() || `${catName.trim()} department.`,
      subcategories: catSubs
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 12),
      sortOrder: categories.length + 1,
      active: true,
    });
    setCatName('');
    setCatDesc('');
    setCatSubs('');
    await onReloadCatalog();
    setStatusMessage('Category saved to Firestore.');
  };

  const handleCreateVendor = async (e: FormEvent) => {
    e.preventDefault();
    if (!venName.trim()) return;
    const slug = slugify(venName);
    const monogram = venName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    await upsertVendor({
      id: `ven-${slug.slice(0, 24)}`,
      name: venName.trim(),
      slug,
      tagline: venTagline.trim() || 'Verified marketplace partner',
      description: venTagline.trim() || 'Partner studio managed by Glittarz operations.',
      location: venLocation.trim() || 'Lagos',
      monogram: monogram || 'VP',
      fulfilmentWindow: venWindow.trim() || '24-hour dispatch',
      agreementSigned: true,
      verified: true,
      active: true,
    });
    setVenName('');
    setVenTagline('');
    await onReloadCatalog();
    setStatusMessage('Partner vendor saved.');
  };

  const handleSavePromo = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPromo) return;
    await upsertPromotion(editingPromo);
    setEditingPromo(null);
    await onReloadCatalog();
    setStatusMessage(`Promotion "${editingPromo.code}" saved.`);
  };

  const handleAddStaff = async (e: FormEvent) => {
    e.preventDefault();
    if (!newStaffUid.trim() || !newStaffEmail.trim()) return;
    await upsertStaffMember({
      uid: newStaffUid.trim(),
      email: newStaffEmail.trim(),
      displayName: newStaffName.trim() || newStaffEmail.split('@')[0],
      role: newStaffRole,
      active: true,
    });
    setNewStaffUid('');
    setNewStaffEmail('');
    setNewStaffName('');
    await loadOperationalData();
    setStatusMessage('Staff member role updated.');
  };

  const filteredOrders =
    orderStatusFilter === 'all'
      ? allOrders
      : allOrders.filter((o) => o.status === orderStatusFilter || o.paymentStatus === orderStatusFilter);

  const tabs: { id: AdminTab; label: string; allowed: boolean }[] = [
    { id: 'overview', label: 'Overview', allowed: true },
    { id: 'products', label: `Products (${products.length})`, allowed: canEditContent },
    { id: 'orders', label: `Orders (${allOrders.length})`, allowed: canManageOrders },
    { id: 'categories', label: `Categories (${categories.length})`, allowed: canEditContent },
    { id: 'vendors', label: `Vendors (${vendors.length})`, allowed: isAdmin },
    { id: 'promotions', label: 'Promotions & Banners', allowed: canEditContent },
    { id: 'zones', label: 'Delivery Zones', allowed: isAdmin },
    { id: 'reports', label: 'Reports & Export', allowed: canManageOrders },
    { id: 'staff', label: 'Staff & Roles', allowed: isAdmin },
  ];

  return (
    <div className="max-w-[1240px] mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
      {/* Header Bar */}
      <div className="bg-[#0B0B0D] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#DFBA6B]">
            Back Office &middot; {ROLE_LABEL[staffRole]} &middot; {user.email}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Glittarz Marketplace Operations
          </h1>
          <p className="text-xs text-white/70">
            Manage vendor-supplied catalogue markups, order fulfilment, Nigerian delivery zones,
            campaign banners, and role-based team permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          {isAdmin && !fromFirestore && (
            <button
              type="button"
              disabled={syncingSeed}
              onClick={() => void handleSeedCloud()}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#F2B529] text-[#000000] text-xs font-semibold hover:bg-[#DFBA6B] disabled:opacity-50 cursor-pointer"
            >
              <CloudUpload className="w-4 h-4" />
              <span>{syncingSeed ? 'Syncing...' : 'Sync Base Setup to Firestore'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              void onReloadCatalog();
              void loadOperationalData();
            }}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/20 text-white text-xs font-medium hover:border-[#F2B529] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdmin ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-white border border-[#111113] px-4 py-3 text-xs text-[#111113] flex items-center justify-between gap-4">
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage('')}
            className="font-semibold hover:text-[#B87D0A] cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {tabs
          .filter((t) => t.allowed)
          .map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                tab === t.id
                  ? 'bg-[#000000] text-[#F2B529]'
                  : 'bg-white border border-[#E6E2D9] text-[#52525B] hover:text-[#111113]'
              }`}
            >
              {t.label}
            </button>
          ))}
      </div>

      {/* 1. OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-[#E6E2D9] p-6 space-y-1">
              <p className="text-xs text-[#52525B]">Verified Gross Sales</p>
              <p className="font-mono text-2xl font-bold text-[#111113] tabular-nums">
                {formatNaira(kpis.grossRevenue)}
              </p>
              <p className="text-[11px] text-[#71717A]">Paid Paystack &amp; Flutterwave orders</p>
            </div>
            <div className="bg-white border border-[#E6E2D9] p-6 space-y-1">
              <p className="text-xs text-[#52525B]">Total Orders</p>
              <p className="font-mono text-2xl font-bold text-[#111113] tabular-nums">
                {kpis.totalOrders}
              </p>
              <p className="text-[11px] text-[#71717A]">Cloud &amp; current session orders</p>
            </div>
            <div className="bg-white border border-[#E6E2D9] p-6 space-y-1">
              <p className="text-xs text-[#52525B]">Pending Fulfilment</p>
              <p className="font-mono text-2xl font-bold text-[#8A5B06] tabular-nums">
                {kpis.pendingFulfilment}
              </p>
              <p className="text-[11px] text-[#71717A]">Pending, Confirmed, or Processing</p>
            </div>
            <div className="bg-white border border-[#E6E2D9] p-6 space-y-1">
              <p className="text-xs text-[#52525B]">Published Products</p>
              <p className="font-mono text-2xl font-bold text-[#111113] tabular-nums">
                {kpis.liveProducts} / {products.length}
              </p>
              <p className="text-[11px] text-[#71717A]">
                {fromFirestore ? 'Live Firestore catalogue' : 'Ready to sync launch catalogue'}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E6E2D9] overflow-x-auto">
            <div className="px-5 py-4 border-b border-[#E6E2D9] flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-[#111113]">Recent Orders</h2>
              {canManageOrders && (
                <button
                  type="button"
                  onClick={() => setTab('orders')}
                  className="text-xs font-semibold text-[#8A5B06] hover:underline cursor-pointer"
                >
                  Manage All Orders &rarr;
                </button>
              )}
            </div>
            {allOrders.length === 0 ? (
              <p className="p-6 text-sm text-[#52525B]">
                No orders yet. Complete a test checkout from the storefront to verify order capture
                and payment reconciliation.
              </p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#E6E2D9] bg-[#FAF9F6] text-[#52525B]">
                    <th className="py-3 px-4 font-semibold">Order #</th>
                    <th className="py-3 px-4 font-semibold">Customer</th>
                    <th className="py-3 px-4 font-semibold">Zone</th>
                    <th className="py-3 px-4 font-semibold">Payment</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0ECE3]">
                  {allOrders.slice(0, 8).map((o) => (
                    <tr key={o.id}>
                      <td className="py-3 px-4 font-mono font-semibold text-[#111113]">
                        {o.orderNumber}
                      </td>
                      <td className="py-3 px-4 text-[#3F3F46]">{o.customerName}</td>
                      <td className="py-3 px-4 text-[#52525B]">{o.deliveryZoneName}</td>
                      <td className="py-3 px-4">
                        {o.paymentStatus} ({o.paymentGateway})
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#111113]">{o.status}</td>
                      <td className="py-3 px-4 font-mono font-semibold text-right tabular-nums">
                        {formatNaira(o.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* 2. PRODUCTS (Vendor Base Price + Marketplace Markup) */}
      {tab === 'products' && canEditContent && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111113]">
                Catalogue &amp; Vendor Markup Control
              </h2>
              <p className="text-xs text-[#52525B]">
                Set vendor cost, apply marketplace markup %, compress uploaded images automatically,
                and publish live in Naira.
              </p>
            </div>
            <button
              type="button"
              onClick={openNewProductEditor}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#000000] text-[#F2B529] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add Product
            </button>
          </div>

          {editingProduct && (
            <form
              onSubmit={handleSaveProduct}
              className="bg-white border border-[#111113] p-6 space-y-5"
            >
              <div className="flex items-center justify-between border-b border-[#E6E2D9] pb-3">
                <h3 className="font-display text-2xl font-bold text-[#111113]">
                  {isNewProduct ? 'Add New Product' : `Edit ${editingProduct.name}`}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="text-xs text-[#52525B] hover:text-[#111113] cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="md:col-span-2 space-y-1">
                  <label className="font-semibold text-[#111113] block">Product Title</label>
                  <input
                    required
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        name: e.target.value,
                        slug: isNewProduct ? slugify(e.target.value) : editingProduct.slug,
                      })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">SKU</label>
                  <input
                    required
                    value={editingProduct.sku}
                    onChange={(e) => setEditingProduct({ ...editingProduct, sku: e.target.value })}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">Category</label>
                  <select
                    value={editingProduct.categoryId}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, categoryId: e.target.value })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">Supplying Vendor</label>
                  <select
                    value={editingProduct.vendorId}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, vendorId: e.target.value })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  >
                    <option value="glittarz-direct">Glittarz Direct (Marketplace)</option>
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">Subcategory</label>
                  <input
                    value={editingProduct.subcategory}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, subcategory: e.target.value })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                {/* Vendor Base Price + Markup -> Live Naira Price */}
                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">Vendor Cost (₦)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingProduct.vendorBasePrice}
                    onChange={(e) => {
                      const base = Math.max(0, Number(e.target.value));
                      const retail = Math.round(base * (1 + editingProduct.markupPercent / 100));
                      setEditingProduct({
                        ...editingProduct,
                        vendorBasePrice: base,
                        price: retail,
                      });
                    }}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">
                    Marketplace Markup (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    required
                    value={editingProduct.markupPercent}
                    onChange={(e) => {
                      const pct = Math.max(0, Math.min(500, Number(e.target.value)));
                      const retail = Math.round(editingProduct.vendorBasePrice * (1 + pct / 100));
                      setEditingProduct({
                        ...editingProduct,
                        markupPercent: pct,
                        price: retail,
                      });
                    }}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#8A5B06] block">
                    Live Retail Price (₦)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#111113] px-3 py-2 text-sm font-mono font-bold"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">Stock Units</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingProduct.stock}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stock: Math.max(0, Number(e.target.value)) })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">Listing Status</label>
                  <select
                    value={editingProduct.status}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        status: e.target.value as ProductStatus,
                      })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  >
                    <option value="published">Published (Live)</option>
                    <option value="draft">Draft (Awaiting Review)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">
                    YouTube Video URL (Optional)
                  </label>
                  <input
                    value={editingProduct.youtubeUrl || ''}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, youtubeUrl: e.target.value })
                    }
                    placeholder="https://youtube.com/watch?v=..."
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                <div className="md:col-span-3 space-y-1">
                  <label className="font-semibold text-[#111113] block">Description</label>
                  <textarea
                    required
                    rows={3}
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, description: e.target.value })
                    }
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">
                    Sizes (comma-separated)
                  </label>
                  <input
                    value={prodSizesText}
                    onChange={(e) => setProdSizesText(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">
                    Colours (comma-separated)
                  </label>
                  <input
                    value={prodColoursText}
                    onChange={(e) => setProdColoursText(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-[#111113] block">
                    Models (comma-separated)
                  </label>
                  <input
                    value={prodModelsText}
                    onChange={(e) => setProdModelsText(e.target.value)}
                    className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                  />
                </div>

                <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[#F0ECE3]">
                  <div className="flex items-center gap-4">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 border border-[#E6E2D9] bg-[#FAF9F6] text-xs font-medium cursor-pointer hover:border-[#111113]">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {compressingImg
                          ? 'Compressing image...'
                          : `Upload Photo (Auto-compressed, ${editingProduct.images.length}/6)`}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleProductImageUpload(e)}
                        className="hidden"
                      />
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs text-[#111113] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingProduct.featured}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, featured: e.target.checked })
                        }
                        className="accent-[#111113]"
                      />
                      <span>Feature on Homepage</span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="px-6 py-2.5 bg-[#000000] text-[#F2B529] text-xs font-semibold cursor-pointer"
                  >
                    Save Product to Firestore
                  </button>
                </div>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E6E2D9] overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#E6E2D9] bg-[#FAF9F6] text-[#52525B]">
                  <th className="py-3 px-4 font-semibold">Product / SKU</th>
                  <th className="py-3 px-4 font-semibold">Vendor</th>
                  <th className="py-3 px-4 font-semibold text-right">Vendor Cost</th>
                  <th className="py-3 px-4 font-semibold text-right">Markup</th>
                  <th className="py-3 px-4 font-semibold text-right">Retail (₦)</th>
                  <th className="py-3 px-4 font-semibold text-right">Stock</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE3]">
                {products.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-10 px-6 text-center text-sm text-[#52525B]">
                      No products uploaded yet. Click <strong>Add Product</strong> above to upload
                      your first item with Naira pricing and auto-compressed photos.
                    </td>
                  </tr>
                )}
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-[#111113]">{p.name}</p>
                      <p className="text-[11px] text-[#71717A] font-mono">
                        {p.sku} · {categoryById.get(p.categoryId)?.name || p.categoryId}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-[#52525B]">
                      {vendorById.get(p.vendorId)?.name || p.vendorId}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right tabular-nums text-[#52525B]">
                      {formatNaira(p.vendorBasePrice)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right tabular-nums text-[#8A5B06]">
                      +{p.markupPercent}%
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-right tabular-nums text-[#111113]">
                      {formatNaira(p.price)}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right tabular-nums">{p.stock}</td>
                    <td className="py-3.5 px-4 capitalize text-[#111113]">{p.status}</td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-1.5 text-[#111113] hover:text-[#B87D0A] cursor-pointer"
                        aria-label={`Edit ${p.name}`}
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {isAdmin && fromFirestore && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removeProduct(p.id);
                            await onReloadCatalog();
                            setStatusMessage(`Removed "${p.name}".`);
                          }}
                          className="p-1.5 text-[#71717A] hover:text-red-700 cursor-pointer ml-1"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="w-4 h-4" />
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

      {/* 3. ORDERS & REFUNDS */}
      {tab === 'orders' && canManageOrders && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-2xl font-bold text-[#111113]">
              Order Fulfilment &amp; Refund Audit
            </h2>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="bg-white border border-[#E6E2D9] px-3 py-2 text-xs text-[#111113]"
            >
              <option value="all">All Orders ({allOrders.length})</option>
              <option value="Pending">Pending</option>
              <option value="Confirmed">Confirmed</option>
              <option value="Processing">Processing</option>
              <option value="In Transit">In Transit</option>
              <option value="Delivered">Delivered</option>
              <option value="Failed">Failed Payment</option>
              <option value="Refunded">Refunded</option>
            </select>
          </div>

          {refundTarget && isAdmin && (
            <form
              onSubmit={handleConfirmRefund}
              className="bg-white border border-[#111113] p-5 space-y-3"
            >
              <h3 className="font-display text-xl font-bold text-[#111113]">
                Approve Gateway Refund — {refundTarget.orderNumber} ({formatNaira(refundTarget.total)})
              </h3>
              <p className="text-xs text-[#52525B]">
                Refund decisions are recorded permanently against the order with your approver
                identity ({user.email}) for audit compliance.
              </p>
              <input
                required
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                placeholder="Reason for refund (e.g. Damaged item verified within 7-day return window)"
                className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
              />
              <div className="flex gap-3">
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#000000] text-[#F2B529] text-xs font-semibold cursor-pointer"
                >
                  Confirm Refund Audit
                </button>
                <button
                  type="button"
                  onClick={() => setRefundTarget(null)}
                  className="px-4 py-2 border border-[#E6E2D9] text-xs cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="space-y-3">
            {filteredOrders.length === 0 ? (
              <div className="bg-white border border-[#E6E2D9] p-8 text-sm text-[#52525B]">
                No orders match this filter.
              </div>
            ) : (
              filteredOrders.map((o) => (
                <div key={o.id} className="bg-white border border-[#E6E2D9] p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 text-xs">
                      <p className="font-mono font-bold text-sm text-[#111113]">
                        {o.orderNumber}{' '}
                        <span className="font-sans font-normal text-[#52525B]">
                          · {formatTimestamp(o.createdAt)}
                        </span>
                      </p>
                      <p className="text-[#111113] font-medium">
                        {o.customerName} · {o.customerPhone} · {o.customerEmail}
                      </p>
                      <p className="text-[#52525B]">
                        {o.deliveryZoneName}: {o.deliveryAddress}
                      </p>
                    </div>
                    <div className="text-right text-xs">
                      <p className="font-mono text-base font-bold text-[#111113] tabular-nums">
                        {formatNaira(o.total)}
                      </p>
                      <p className="text-[#52525B]">
                        {o.paymentGateway} ({o.paymentMethod}) ·{' '}
                        <span className="font-semibold text-[#111113]">{o.paymentStatus}</span>
                      </p>
                    </div>
                  </div>

                  {o.refundNote && (
                    <p className="text-xs bg-[#FAF9F6] border border-[#E6E2D9] p-2.5 text-[#52525B]">
                      Refund Audit ({o.refundApprovedBy}): {o.refundNote}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#F0ECE3] text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="text-[#52525B]">Status:</label>
                      <select
                        value={o.status}
                        disabled={o.isLocalGuest}
                        onChange={(e) =>
                          void handleOrderStatusChange(
                            o,
                            e.target.value as OrderStatus,
                            o.paymentStatus,
                          )
                        }
                        className="bg-[#FAF9F6] border border-[#E6E2D9] px-2.5 py-1.5 text-xs text-[#111113]"
                      >
                        {(['Pending', 'Confirmed', 'Processing', 'In Transit', 'Delivered', 'Cancelled', 'Refunded'] as OrderStatus[]).map(
                          (st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ),
                        )}
                      </select>

                      <label className="text-[#52525B] ml-2">Payment:</label>
                      <select
                        value={o.paymentStatus}
                        disabled={o.isLocalGuest}
                        onChange={(e) =>
                          void handleOrderStatusChange(
                            o,
                            o.status,
                            e.target.value as PaymentStatus,
                          )
                        }
                        className="bg-[#FAF9F6] border border-[#E6E2D9] px-2.5 py-1.5 text-xs text-[#111113]"
                      >
                        {(['Pending', 'Paid', 'Failed', 'Refunded'] as PaymentStatus[]).map((ps) => (
                          <option key={ps} value={ps}>
                            {ps}
                          </option>
                        ))}
                      </select>
                    </div>

                    {isAdmin && !o.isLocalGuest && o.status !== 'Refunded' && (
                      <button
                        type="button"
                        onClick={() => setRefundTarget(o)}
                        className="px-3 py-1.5 border border-[#111113] text-xs font-semibold text-[#111113] hover:bg-[#000000] hover:text-[#F2B529] cursor-pointer"
                      >
                        Record Refund
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 4. CATEGORIES */}
      {tab === 'categories' && canEditContent && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white border border-[#E6E2D9] divide-y divide-[#F0ECE3]">
            {categories.map((c) => (
              <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#111113]">{c.name}</p>
                  <p className="text-xs text-[#52525B]">{c.subcategories.join(' · ')}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await upsertCategory({ ...c, active: !c.active });
                    await onReloadCatalog();
                  }}
                  className="px-3 py-1.5 border border-[#E6E2D9] text-xs font-medium cursor-pointer"
                >
                  {c.active ? 'Visible' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateCategory}
            className="lg:col-span-4 bg-white border border-[#E6E2D9] p-5 space-y-3 text-xs"
          >
            <h3 className="font-display text-2xl font-bold text-[#111113]">Add Category</h3>
            <input
              required
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              placeholder="Category name"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <input
              value={catDesc}
              onChange={(e) => setCatDesc(e.target.value)}
              placeholder="Short description"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <input
              value={catSubs}
              onChange={(e) => setCatSubs(e.target.value)}
              placeholder="Subcategories (comma-separated)"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#000000] text-[#F2B529] font-semibold cursor-pointer"
            >
              Save Category
            </button>
          </form>
        </div>
      )}

      {/* 5. VENDORS */}
      {tab === 'vendors' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-3">
            {vendors.map((v) => (
              <div
                key={v.id}
                className="bg-white border border-[#E6E2D9] p-5 flex items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#111113]">
                    {v.name} <span className="font-normal text-[#52525B]">· {v.location}</span>
                  </p>
                  <p className="text-xs text-[#52525B]">{v.tagline}</p>
                  <p className="text-[11px] text-[#71717A]">
                    Agreement: {v.agreementSigned ? 'Signed' : 'Pending'} · {v.fulfilmentWindow}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await upsertVendor({ ...v, active: !v.active });
                    await onReloadCatalog();
                  }}
                  className="px-3 py-1.5 border border-[#E6E2D9] text-xs font-medium cursor-pointer shrink-0"
                >
                  {v.active ? 'Storefront Live' : 'Hidden'}
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreateVendor}
            className="lg:col-span-4 bg-white border border-[#E6E2D9] p-5 space-y-3 text-xs"
          >
            <h3 className="font-display text-2xl font-bold text-[#111113]">Add Partner Vendor</h3>
            <input
              required
              value={venName}
              onChange={(e) => setVenName(e.target.value)}
              placeholder="Vendor studio name"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <input
              value={venTagline}
              onChange={(e) => setVenTagline(e.target.value)}
              placeholder="Tagline / specialty"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <input
              value={venLocation}
              onChange={(e) => setVenLocation(e.target.value)}
              placeholder="City (e.g. Victoria Island, Lagos)"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <input
              value={venWindow}
              onChange={(e) => setVenWindow(e.target.value)}
              placeholder="Fulfilment window"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#000000] text-[#F2B529] font-semibold cursor-pointer"
            >
              Add Verified Partner
            </button>
          </form>
        </div>
      )}

      {/* 6. PROMOTIONS & BANNERS */}
      {tab === 'promotions' && canEditContent && (
        <div className="space-y-5">
          {editingPromo && (
            <form
              onSubmit={handleSavePromo}
              className="bg-white border border-[#111113] p-6 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-2xl font-bold text-[#111113]">
                  Edit Campaign &amp; Code ({editingPromo.code})
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingPromo(null)}
                  className="text-[#52525B] cursor-pointer"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <input
                  required
                  value={editingPromo.code}
                  onChange={(e) =>
                    setEditingPromo({ ...editingPromo, code: e.target.value.toUpperCase() })
                  }
                  placeholder="PROMO CODE"
                  className="bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono uppercase"
                />
                <input
                  required
                  value={editingPromo.title}
                  onChange={(e) => setEditingPromo({ ...editingPromo, title: e.target.value })}
                  placeholder="Campaign Title"
                  className="bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                />
                <input
                  type="number"
                  min={0}
                  value={editingPromo.discountValue}
                  onChange={(e) =>
                    setEditingPromo({ ...editingPromo, discountValue: Number(e.target.value) })
                  }
                  placeholder="Value"
                  className="bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono"
                />
                <input
                  value={editingPromo.bannerHeadline}
                  onChange={(e) =>
                    setEditingPromo({ ...editingPromo, bannerHeadline: e.target.value })
                  }
                  placeholder="Homepage Hero Headline"
                  className="md:col-span-3 bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                />
                <input
                  value={editingPromo.bannerSubtext}
                  onChange={(e) =>
                    setEditingPromo({ ...editingPromo, bannerSubtext: e.target.value })
                  }
                  placeholder="Homepage Hero Subtext"
                  className="md:col-span-3 bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
                />
              </div>
              <button
                type="submit"
                className="px-5 py-2.5 bg-[#000000] text-[#F2B529] font-semibold cursor-pointer"
              >
                Save Campaign
              </button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {promotions.map((promo) => (
              <div key={promo.id} className="bg-white border border-[#E6E2D9] p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="font-mono text-base font-bold text-[#111113]">{promo.code}</p>
                    <p className="text-sm font-medium text-[#111113]">{promo.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditingPromo({ ...promo })}
                    className="px-3 py-1.5 border border-[#E6E2D9] text-xs font-semibold hover:border-[#111113] cursor-pointer"
                  >
                    Edit Banner / Code
                  </button>
                </div>
                <p className="text-xs text-[#52525B]">{promo.description}</p>
                <p className="text-xs text-[#71717A]">
                  Min order: {formatNaira(promo.minOrderAmount)} ·{' '}
                  {promo.isHeroBanner ? 'Active Hero Campaign' : 'Checkout Discount Code'}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 7. DELIVERY ZONES */}
      {tab === 'zones' && isAdmin && (
        <div className="bg-white border border-[#E6E2D9] divide-y divide-[#F0ECE3]">
          {deliveryZones.map((zone) => (
            <div
              key={zone.id}
              className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#111113]">
                  {zone.name} · <span className="font-mono">{formatNaira(zone.fee)}</span>
                </p>
                <p className="text-xs text-[#52525B]">
                  {zone.areas} ({zone.eta})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await upsertDeliveryZone({ ...zone, fee: zone.fee + 500 });
                    await onReloadCatalog();
                  }}
                  className="px-3 py-1.5 border border-[#E6E2D9] text-xs font-mono cursor-pointer"
                >
                  +₦500
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await upsertDeliveryZone({ ...zone, fee: Math.max(0, zone.fee - 500) });
                    await onReloadCatalog();
                  }}
                  className="px-3 py-1.5 border border-[#E6E2D9] text-xs font-mono cursor-pointer"
                >
                  -₦500
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await upsertDeliveryZone({ ...zone, active: !zone.active });
                    await onReloadCatalog();
                  }}
                  className="px-3 py-1.5 border border-[#E6E2D9] text-xs font-semibold cursor-pointer"
                >
                  {zone.active ? 'Active' : 'Paused'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 8. REPORTS & CSV EXPORT */}
      {tab === 'reports' && canManageOrders && (
        <div className="space-y-6">
          <div className="bg-white border border-[#E6E2D9] p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#111113]">
                Commercial Reports &amp; Exports
              </h2>
              <p className="text-xs text-[#52525B]">
                Download CSV ledgers for accounting reconciliation, vendor settlement, and delivery
                logistics review.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'glittarz-orders-report.csv',
                    ['Order Number', 'Customer', 'Zone', 'Gateway', 'Payment Status', 'Order Status', 'Subtotal (NGN)', 'Delivery Fee (NGN)', 'Total (NGN)'],
                    allOrders.map((o) => [
                      o.orderNumber,
                      o.customerName,
                      o.deliveryZoneName,
                      o.paymentGateway,
                      o.paymentStatus,
                      o.status,
                      o.subtotal,
                      o.deliveryFee,
                      o.total,
                    ]),
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#000000] text-[#F2B529] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export Orders CSV
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadCsv(
                    'glittarz-catalogue-margins.csv',
                    ['SKU', 'Product', 'Vendor', 'Vendor Cost (NGN)', 'Markup %', 'Retail Price (NGN)', 'Stock', 'Status'],
                    products.map((p) => [
                      p.sku,
                      p.name,
                      vendorById.get(p.vendorId)?.name || p.vendorId,
                      p.vendorBasePrice,
                      p.markupPercent,
                      p.price,
                      p.stock,
                      p.status,
                    ]),
                  )
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#111113] text-[#111113] text-xs font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export Catalogue Margins CSV
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white border border-[#E6E2D9] p-6 space-y-3">
              <h3 className="font-display text-xl font-bold text-[#111113]">
                Inventory Value by Vendor
              </h3>
              <div className="divide-y divide-[#F0ECE3] text-xs">
                {vendors.map((v) => {
                  const vProds = products.filter((p) => p.vendorId === v.id);
                  const retailVal = vProds.reduce((s, p) => s + p.price * p.stock, 0);
                  const marginVal = vProds.reduce(
                    (s, p) => s + (p.price - p.vendorBasePrice) * p.stock,
                    0,
                  );
                  return (
                    <div key={v.id} className="py-3 flex justify-between gap-4">
                      <div>
                        <p className="font-semibold text-[#111113]">{v.name}</p>
                        <p className="text-[#71717A]">{vProds.length} listings</p>
                      </div>
                      <div className="text-right font-mono tabular-nums">
                        <p className="font-semibold text-[#111113]">{formatNaira(retailVal)}</p>
                        <p className="text-[#8A5B06]">Est. margin {formatNaira(marginVal)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-[#E6E2D9] p-6 space-y-3">
              <h3 className="font-display text-xl font-bold text-[#111113]">
                Orders by Delivery Zone
              </h3>
              <div className="divide-y divide-[#F0ECE3] text-xs">
                {deliveryZones.map((z) => {
                  const zOrders = allOrders.filter((o) => o.deliveryZoneId === z.id);
                  const zRev = zOrders.reduce((s, o) => s + o.total, 0);
                  return (
                    <div key={z.id} className="py-3 flex justify-between gap-4">
                      <span className="font-medium text-[#111113]">{z.name}</span>
                      <span className="font-mono tabular-nums text-[#52525B]">
                        {zOrders.length} orders · {formatNaira(zRev)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 9. STAFF & ROLES */}
      {tab === 'staff' && isAdmin && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white border border-[#E6E2D9] divide-y divide-[#F0ECE3]">
            <div className="p-4 bg-[#FAF9F6] text-xs text-[#52525B]">
              Bootstrapped Owner: <span className="font-semibold text-[#111113]">okafordesmond07@gmail.com</span> (Active)
            </div>
            {staffMembers.length === 0 ? (
              <p className="p-6 text-xs text-[#52525B]">
                No additional staff accounts assigned yet. Add your Operations Manager, Order
                Officer, or Content Officer on the right.
              </p>
            ) : (
              staffMembers.map((m) => (
                <div key={m.uid} className="p-4 flex items-center justify-between gap-4 text-xs">
                  <div>
                    <p className="font-semibold text-[#111113]">{m.displayName}</p>
                    <p className="text-[#52525B]">
                      {m.email} · {ROLE_LABEL[m.role]}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertStaffMember({ ...m, active: !m.active });
                      await loadOperationalData();
                    }}
                    className="px-3 py-1.5 border border-[#E6E2D9] font-medium cursor-pointer"
                  >
                    {m.active ? 'Active' : 'Suspended'}
                  </button>
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={handleAddStaff}
            className="lg:col-span-5 bg-white border border-[#E6E2D9] p-5 space-y-3 text-xs"
          >
            <h3 className="font-display text-2xl font-bold text-[#111113]">Assign Staff Role</h3>
            <input
              required
              value={newStaffUid}
              onChange={(e) => setNewStaffUid(e.target.value)}
              placeholder="Staff Firebase UID"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm font-mono"
            />
            <input
              required
              type="email"
              value={newStaffEmail}
              onChange={(e) => setNewStaffEmail(e.target.value)}
              placeholder="Staff Google Email"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <input
              required
              value={newStaffName}
              onChange={(e) => setNewStaffName(e.target.value)}
              placeholder="Full Name"
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            />
            <select
              value={newStaffRole}
              onChange={(e) => setNewStaffRole(e.target.value as StaffRole)}
              className="w-full bg-[#FAF9F6] border border-[#E6E2D9] px-3 py-2 text-sm"
            >
              <option value="manager">Manager (Operations &amp; Refunds)</option>
              <option value="order_officer">Order Officer (Fulfilment &amp; Tracking)</option>
              <option value="content_officer">Content Officer (Catalogue &amp; Banners)</option>
              <option value="owner">Owner (Full Access)</option>
            </select>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#000000] text-[#F2B529] font-semibold cursor-pointer"
            >
              Save Staff Access
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
