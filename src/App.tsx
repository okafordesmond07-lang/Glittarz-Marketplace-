import { onAuthStateChanged, User } from 'firebase/auth';
import { useCallback, useEffect, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HelpView } from './components/HelpView';
import { HomeView } from './components/HomeView';
import { OrdersAccountView } from './components/OrdersAccountView';
import { ProductDetailView } from './components/ProductDetailView';
import { ShopView } from './components/ShopView';
import { VendorDirectoryView, VendorStorefrontView } from './components/VendorView';
import {
  LAUNCH_CATEGORIES,
  LAUNCH_DELIVERY_ZONES,
  LAUNCH_PRODUCTS,
  LAUNCH_PROMOTIONS,
  LAUNCH_VENDORS,
} from './data/launchCatalog';
import { auth, signInWithGooglePopup, signOutAccount } from './firebase';
import {
  ensureUserProfile,
  fetchCustomerOrders,
  fetchSavedAddresses,
  fetchStorefrontCatalog,
  resolveUserStaffRole,
} from './services/marketplaceService';
import {
  AppView,
  CartItem,
  Category,
  DeliveryZone,
  Order,
  Product,
  Promotion,
  SavedAddress,
  StaffRole,
  UserProfile,
  Vendor,
} from './types';

const CART_STORAGE_KEY = 'glittarz_marketplace_bag_v1';
const GUEST_ORDERS_STORAGE_KEY = 'glittarz_marketplace_guest_orders_v1';

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function MarketplaceShell() {
  const [view, setView] = useState<AppView>('home');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('all');
  const [shopSearch, setShopSearch] = useState<string>('');
  const [activeProductSlug, setActiveProductSlug] = useState<string>('');
  const [activeVendorSlug, setActiveVendorSlug] = useState<string>('');
  const [trackOrderNumber, setTrackOrderNumber] = useState<string>('');

  // Storefront Catalog State
  const [categories, setCategories] = useState<Category[]>(LAUNCH_CATEGORIES);
  const [vendors, setVendors] = useState<Vendor[]>(LAUNCH_VENDORS);
  const [products, setProducts] = useState<Product[]>(LAUNCH_PRODUCTS);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(LAUNCH_DELIVERY_ZONES);
  const [promotions, setPromotions] = useState<Promotion[]>(LAUNCH_PROMOTIONS);
  const [fromFirestore, setFromFirestore] = useState<boolean>(false);

  // Auth & Account State
  const [user, setUser] = useState<User | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [cloudOrders, setCloudOrders] = useState<Order[]>([]);

  // Cart & Guest Order State
  const [cart, setCart] = useState<CartItem[]>(() => loadStoredJson<CartItem[]>(CART_STORAGE_KEY, []));
  const [guestOrders, setGuestOrders] = useState<Order[]>(() =>
    loadStoredJson<Order[]>(GUEST_ORDERS_STORAGE_KEY, []),
  );
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string>('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((curr) => (curr === msg ? '' : curr));
    }, 2600);
  }, []);

  // Persist cart & guest orders locally
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_ORDERS_STORAGE_KEY, JSON.stringify(guestOrders));
    } catch {
      // ignore quota errors
    }
  }, [guestOrders]);

  const reloadCatalog = useCallback(async (asStaff = false) => {
    const snap = await fetchStorefrontCatalog(asStaff);
    setCategories(snap.categories);
    setVendors(snap.vendors);
    setProducts(snap.products);
    setDeliveryZones(snap.deliveryZones);
    setPromotions(snap.promotions);
    setFromFirestore(snap.fromFirestore);
  }, []);

  const refreshAccount = useCallback(async (activeUser: User | null) => {
    if (!activeUser) {
      setProfile(null);
      setSavedAddresses([]);
      setCloudOrders([]);
      setStaffRole(null);
      return;
    }
    const role = await resolveUserStaffRole(
      activeUser.uid,
      activeUser.email,
      activeUser.emailVerified,
    );
    setStaffRole(role);

    if (activeUser.emailVerified) {
      try {
        const userProf = await ensureUserProfile(
          activeUser.uid,
          activeUser.displayName || 'Customer',
          activeUser.email || '',
        );
        setProfile(userProf);
        const [addrs, ords] = await Promise.all([
          fetchSavedAddresses(activeUser.uid),
          fetchCustomerOrders(activeUser.uid),
        ]);
        setSavedAddresses(addrs);
        setCloudOrders(ords);
      } catch (err) {
        console.warn('Account sync warning:', err);
      }
    }
  }, []);

  // Initial load + URL deep-linking (?product=... or ?vendor=...)
  useEffect(() => {
    void reloadCatalog(false);
    const params = new URLSearchParams(window.location.search);
    const productParam = params.get('product');
    const vendorParam = params.get('vendor');
    if (productParam) {
      setActiveProductSlug(productParam);
      setView('product');
    } else if (vendorParam) {
      setActiveVendorSlug(vendorParam);
      setView('vendor-detail');
    }
  }, [reloadCatalog]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      void refreshAccount(nextUser);
    });
    return unsub;
  }, [refreshAccount]);

  // Reload full catalogue when entering staff view
  useEffect(() => {
    if (view === 'admin' && staffRole) {
      void reloadCatalog(true);
    }
  }, [view, staffRole, reloadCatalog]);

  const updateUrlParam = (key?: 'product' | 'vendor', value?: string) => {
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('product');
      url.searchParams.delete('vendor');
      if (key && value) {
        url.searchParams.set(key, value);
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // ignore in restricted iframe environments
    }
  };

  const navigate = (nextView: AppView) => {
    setView(nextView);
    if (nextView !== 'product' && nextView !== 'vendor-detail') {
      updateUrlParam();
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openProduct = (slug: string) => {
    setActiveProductSlug(slug);
    setView('product');
    updateUrlParam('product', slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openVendor = (slug: string) => {
    setActiveVendorSlug(slug);
    setView('vendor-detail');
    updateUrlParam('vendor', slug);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const selectCategory = (categoryId: string) => {
    setSelectedCategoryId(categoryId);
    setView('shop');
    updateUrlParam();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openShop = (search = '') => {
    setShopSearch(search);
    setSelectedCategoryId('all');
    setView('shop');
    updateUrlParam();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addToCart = (
    product: Product,
    quantity = 1,
    variants?: { size?: string; colour?: string; model?: string },
  ) => {
    const size = variants?.size ?? product.sizes[0];
    const colour = variants?.colour ?? product.colours[0];
    const model = variants?.model ?? product.models[0];

    setCart((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.selectedSize === size &&
          item.selectedColour === colour &&
          item.selectedModel === model,
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + quantity };
        return next;
      }
      return [
        ...prev,
        {
          productId: product.id,
          slug: product.slug,
          name: product.name,
          sku: product.sku,
          vendorId: product.vendorId,
          categoryId: product.categoryId,
          price: product.price,
          quantity,
          image: product.images[0] || '',
          selectedSize: size,
          selectedColour: colour,
          selectedModel: model,
        },
      ];
    });
    showToast(`Added "${product.name}" to bag`);
  };

  const handleUpdateQty = (index: number, qty: number) => {
    setCart((prev) => {
      if (qty <= 0) return prev.filter((_, i) => i !== index);
      const next = [...prev];
      next[index] = { ...next[index], quantity: qty };
      return next;
    });
  };

  const handleRemoveItem = (index: number) => {
    setCart((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSignIn = async () => {
    try {
      await signInWithGooglePopup();
      showToast('Signed in successfully');
    } catch (err) {
      console.error('Sign-in cancelled or failed:', err);
    }
  };

  const handleSignOut = async () => {
    await signOutAccount();
    showToast('Signed out');
  };

  const handleOrderCreated = (order: Order) => {
    if (order.isLocalGuest) {
      setGuestOrders((prev) => [order, ...prev]);
    } else {
      setCloudOrders((prev) => [order, ...prev]);
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const activeProduct = products.find((p) => p.slug === activeProductSlug);
  const activeVendor = vendors.find((v) => v.slug === activeVendorSlug);

  const relatedProducts = activeProduct
    ? products.filter(
        (p) =>
          p.id !== activeProduct.id &&
          p.status === 'published' &&
          (p.categoryId === activeProduct.categoryId || p.vendorId === activeProduct.vendorId),
      )
    : [];

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111113]">
      <Header
        currentView={view}
        cartCount={cartCount}
        onNavigate={navigate}
        onOpenCart={() => setCartOpen(true)}
      />

      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            products={products}
            categories={categories}
            vendors={vendors}
            deliveryZones={deliveryZones}
            promotions={promotions}
            onOpenProduct={openProduct}
            onQuickAdd={(p) => addToCart(p, 1)}
            onSelectCategory={selectCategory}
            onOpenShop={openShop}
            onOpenVendor={openVendor}
            onOpenVendorsDirectory={() => navigate('vendors')}
            onOpenAdmin={() => navigate('admin')}
          />
        )}

        {(view === 'shop' || (view === 'product' && !activeProduct)) && (
          <ShopView
            products={products}
            categories={categories}
            vendors={vendors}
            selectedCategoryId={selectedCategoryId}
            initialSearch={shopSearch}
            onSelectCategory={setSelectedCategoryId}
            onOpenProduct={openProduct}
            onQuickAdd={(p) => addToCart(p, 1)}
          />
        )}

        {view === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            category={categories.find((c) => c.id === activeProduct.categoryId)}
            vendor={vendors.find((v) => v.id === activeProduct.vendorId)}
            relatedProducts={relatedProducts}
            deliveryZones={deliveryZones}
            onBack={() => navigate('shop')}
            onAddToCart={(p, qty, vars) => {
              addToCart(p, qty, vars);
              setCartOpen(true);
            }}
            onOpenProduct={openProduct}
            onOpenVendor={openVendor}
          />
        )}

        {(view === 'vendors' || (view === 'vendor-detail' && !activeVendor)) && (
          <VendorDirectoryView
            vendors={vendors}
            products={products}
            onOpenVendor={openVendor}
          />
        )}

        {view === 'vendor-detail' && activeVendor && (
          <VendorStorefrontView
            vendor={activeVendor}
            products={products}
            categories={categories}
            onBack={() => navigate('vendors')}
            onOpenProduct={openProduct}
            onQuickAdd={(p) => addToCart(p, 1)}
          />
        )}

        {view === 'orders' && (
          <OrdersAccountView
            user={user}
            profile={profile}
            savedAddresses={savedAddresses}
            cloudOrders={cloudOrders}
            guestOrders={guestOrders}
            deliveryZones={deliveryZones}
            initialTrackNumber={trackOrderNumber}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onRefreshAccount={() => refreshAccount(user)}
          />
        )}

        {view === 'help' && <HelpView deliveryZones={deliveryZones} />}

        {view === 'admin' && (
          <AdminDashboardView
            user={user}
            staffRole={staffRole}
            fromFirestore={fromFirestore}
            products={products}
            categories={categories}
            vendors={vendors}
            deliveryZones={deliveryZones}
            promotions={promotions}
            guestOrders={guestOrders}
            onSignIn={handleSignIn}
            onReloadCatalog={() => reloadCatalog(true)}
          />
        )}
      </main>

      <Footer onNavigate={navigate} onSelectCategory={selectCategory} />

      <CartCheckoutDrawer
        open={cartOpen}
        items={cart}
        deliveryZones={deliveryZones}
        promotions={promotions}
        user={user}
        profile={profile}
        savedAddresses={savedAddresses}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={() => setCart([])}
        onSignIn={handleSignIn}
        onOrderCreated={handleOrderCreated}
        onTrackOrder={(orderNum) => {
          setTrackOrderNumber(orderNum);
          navigate('orders');
        }}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#000000] text-white border border-[#F2B529]/50 px-4 py-3 text-xs font-medium shadow-lg flex items-center gap-3"
        >
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="text-[#F2B529] font-semibold hover:underline cursor-pointer"
          >
            View Bag
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MarketplaceShell />
    </ErrorBoundary>
  );
}
