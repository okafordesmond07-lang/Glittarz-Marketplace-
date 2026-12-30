import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { AuthModal } from './components/AuthModal';
import { CartCheckoutDrawer } from './components/CartCheckoutDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HelpView } from './components/HelpView';
import { HomeView } from './components/HomeView';
import { AccountTab, OrdersAccountView } from './components/OrdersAccountView';
import { ProductDetailView } from './components/ProductDetailView';
import { ResellerView } from './components/ResellerView';
import { ShopView } from './components/ShopView';
import { VendorView } from './components/VendorView';
import {
  BOOTSTRAP_OWNER_EMAIL,
  DEFAULT_MARKETPLACE_SETTINGS,
  LAUNCH_CATEGORIES,
  LAUNCH_DELIVERY_ZONES,
  LAUNCH_PRODUCTS,
  LAUNCH_PROMOTIONS,
  LAUNCH_VENDORS,
} from './data/launchCatalog';
import { auth } from './firebase';
import {
  ensureUserProfile,
  fetchCustomerOrders,
  fetchMyResellerProfile,
  fetchSavedAddresses,
  fetchStaffRole,
  fetchStorefrontCatalog,
  fetchUserCloudCart,
  fetchUserNotifications,
  fetchUserWishlist,
  saveUserCloudCart,
  saveUserWishlist,
} from './services/marketplaceService';
import {
  CartItem,
  Category,
  DeliveryZone,
  getEffectiveProductPrice,
  getEffectiveProductStock,
  MarketplaceSettings,
  NotificationItem,
  Order,
  Product,
  ProductVariant,
  Promotion,
  Reseller,
  SavedAddress,
  StaffRole,
  UserProfile,
  Vendor,
  ViewRoute,
} from './types';

const CART_STORAGE_KEY = 'glittarz_cart_v2';
const WISHLIST_STORAGE_KEY = 'glittarz_wishlist_v2';
const RECENT_STORAGE_KEY = 'glittarz_recent_v2';
const GUEST_ORDERS_KEY = 'glittarz_guest_orders_v2';
const REFERRAL_STORAGE_KEY = 'glittarz_ref_code_v2';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [view, setView] = useState<ViewRoute>('home');
  const [selectedProductSlug, setSelectedProductSlug] = useState('');
  const [selectedVendorSlug, setSelectedVendorSlug] = useState('');
  const [shopInitialSearch, setShopInitialSearch] = useState('');
  const [shopInitialCategoryId, setShopInitialCategoryId] = useState('');
  const [shopInitialSubcategory, setShopInitialSubcategory] = useState('');

  // Storefront data
  const [categories, setCategories] = useState<Category[]>(LAUNCH_CATEGORIES);
  const [vendors, setVendors] = useState<Vendor[]>(LAUNCH_VENDORS);
  const [products, setProducts] = useState<Product[]>(LAUNCH_PRODUCTS);
  const [deliveryZones, setDeliveryZones] = useState<DeliveryZone[]>(LAUNCH_DELIVERY_ZONES);
  const [promotions, setPromotions] = useState<Promotion[]>(LAUNCH_PROMOTIONS);
  const [settings, setSettings] = useState<MarketplaceSettings>(DEFAULT_MARKETPLACE_SETTINGS);

  // User, Auth & RBAC
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [staffRole, setStaffRole] = useState<StaffRole | null>(null);
  const [myResellerProfile, setMyResellerProfile] = useState<Reseller | null>(null);
  const [customerOrders, setCustomerOrders] = useState<Order[]>([]);
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  // Cart, Wishlist, Recently Viewed, Guest Orders & Reseller Referral Attribution
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [ordersInitialTab, setOrdersInitialTab] = useState<AccountTab>('orders');
  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readJsonStorage(CART_STORAGE_KEY, []));
  const [wishlistIds, setWishlistIds] = useState<string[]>(() => readJsonStorage(WISHLIST_STORAGE_KEY, []));
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() => readJsonStorage(RECENT_STORAGE_KEY, []));
  const [guestOrders, setGuestOrders] = useState<Order[]>(() => readJsonStorage(GUEST_ORDERS_KEY, []));
  const [activeReferralCode, setActiveReferralCode] = useState<string>(() => {
    try {
      return sessionStorage.getItem(REFERRAL_STORAGE_KEY) || '';
    } catch {
      return '';
    }
  });
  const [toast, setToast] = useState('');

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3000);
  }, []);

  const loadStorefront = useCallback(async () => {
    const snap = await fetchStorefrontCatalog(false);
    setCategories(snap.categories);
    setVendors(snap.vendors);
    setProducts(snap.products);
    setDeliveryZones(snap.deliveryZones);
    setPromotions(snap.promotions);
    setSettings(snap.settings);
  }, []);

  const loadAccountData = useCallback(async (u: User) => {
    try {
      const [prof, staff, ords, addrs, notifs, wish, resProf, cloudCart] = await Promise.all([
        ensureUserProfile(u),
        fetchStaffRole(u.uid),
        fetchCustomerOrders(u.uid),
        fetchSavedAddresses(u.uid),
        fetchUserNotifications(u.uid),
        fetchUserWishlist(u.uid),
        fetchMyResellerProfile(u.uid),
        fetchUserCloudCart(u.uid),
      ]);
      setProfile(prof);
      setStaffRole(staff?.role || null);
      setCustomerOrders(ords);
      setSavedAddresses(addrs);
      setNotifications(notifs);
      setMyResellerProfile(resProf);

      // Merge cloud wishlist with local wishlist
      setWishlistIds((local) => {
        const merged = Array.from(new Set([...local, ...wish]));
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(merged));
        return merged;
      });

      // Merge cloud cart if local cart is empty
      if (cloudCart.length > 0) {
        setCartItems((local) => (local.length > 0 ? local : cloudCart));
      }
    } catch (err) {
      console.warn('Account sync warning:', err);
    }
  }, []);

  useEffect(() => {
    void loadStorefront();

    // Parse URL parameters (?product=<slug>, ?vendor=<slug>, ?ref=<CODE>)
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam && /^[A-Za-z0-9_-]{4,24}$/.test(refParam.trim())) {
      const cleanRef = refParam.trim().toUpperCase();
      setActiveReferralCode(cleanRef);
      try {
        sessionStorage.setItem(REFERRAL_STORAGE_KEY, cleanRef);
      } catch {
        // ignore
      }
    }
    const prodParam = params.get('product');
    const vendorParam = params.get('vendor');
    if (prodParam) {
      setSelectedProductSlug(prodParam);
      setView('product');
    } else if (vendorParam) {
      setSelectedVendorSlug(vendorParam);
      setView('vendors');
    }

    const unsub = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        void loadAccountData(firebaseUser);
      } else {
        setProfile(null);
        setStaffRole(null);
        setCustomerOrders([]);
        setSavedAddresses([]);
        setNotifications([]);
        setMyResellerProfile(null);
      }
    });
    return () => unsub();
  }, [loadStorefront, loadAccountData]);

  // Persist cart to localStorage & Firestore for signed-in users
  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // ignore
    }
    if (user) {
      void saveUserCloudCart(user.uid, cartItems);
    }
  }, [cartItems, user]);

  const isBootstrapOwner = Boolean(
    user?.email && user.email.toLowerCase() === BOOTSTRAP_OWNER_EMAIL && user.emailVerified,
  );

  const handleSignIn = () => {
    setAuthModalOpen(true);
  };

  const handleOpenProfile = () => {
    setOrdersInitialTab('profile');
    setView('orders');
    updateUrlParams({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    await signOut(auth);
    showToast('Signed out.');
  };

  const updateUrlParams = (next: { product?: string; vendor?: string }) => {
    const url = new URL(window.location.href);
    url.searchParams.delete('product');
    url.searchParams.delete('vendor');
    if (next.product) url.searchParams.set('product', next.product);
    if (next.vendor) url.searchParams.set('vendor', next.vendor);
    if (activeReferralCode) url.searchParams.set('ref', activeReferralCode);
    window.history.replaceState({}, '', url.toString());
  };

  const handleNavigate = (nextView: ViewRoute) => {
    if (nextView === 'orders') {
      setOrdersInitialTab('orders');
    }
    setView(nextView);
    if (nextView !== 'product') {
      setSelectedProductSlug('');
    }
    if (nextView !== 'vendors') {
      setSelectedVendorSlug('');
    }
    updateUrlParams({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectProduct = (slug: string) => {
    setSelectedProductSlug(slug);
    setView('product');
    updateUrlParams({ product: slug });
    const found = products.find((p) => p.slug === slug);
    if (found) {
      setRecentlyViewedIds((prev) => {
        const next = [found.id, ...prev.filter((id) => id !== found.id)].slice(0, 8);
        try {
          localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectVendor = (slug: string) => {
    setSelectedVendorSlug(slug);
    setView('vendors');
    updateUrlParams({ vendor: slug });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [productId, ...prev];
      try {
        localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      if (user) {
        void saveUserWishlist(user.uid, next);
      }
      showToast(exists ? 'Removed from wishlist.' : 'Saved to wishlist.');
      return next;
    });
  };

  const handleAddToCart = (
    product: Product,
    variant: ProductVariant | null,
    quantity = 1,
  ) => {
    const activeVar =
      variant || product.variants.find((v) => v.available && v.stock > 0) || null;
    const availStock = getEffectiveProductStock(product, activeVar?.id);
    if (availStock <= 0) {
      showToast('This product is currently out of stock.');
      return;
    }

    const unitPrice = getEffectiveProductPrice(product, activeVar?.id);
    const key = `${product.id}::${activeVar?.id || 'base'}`;

    setCartItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        const nextQty = Math.min(availStock, existing.quantity + quantity);
        if (nextQty === existing.quantity) {
          showToast(`Maximum available stock (${availStock}) already in your bag.`);
          return prev;
        }
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: nextQty, stock: availStock, price: unitPrice } : i,
        );
      }
      const newItem: CartItem = {
        key,
        productId: product.id,
        slug: product.slug,
        name: product.name,
        sku: activeVar?.sku || product.sku,
        categoryId: product.categoryId,
        vendorId: product.vendorId,
        vendorName: product.vendorName,
        vendorOwnerUid: product.vendorOwnerUid,
        price: unitPrice,
        image: activeVar?.image || product.images[0] || '',
        quantity: Math.min(availStock, Math.max(1, quantity)),
        stock: availStock,
        variantId: activeVar?.id || '',
        variantLabel: activeVar?.label || '',
      };
      return [...prev, newItem];
    });

    showToast(`Added "${product.name}" to your bag.`);
    setCartOpen(true);
  };

  const handleUpdateCartQty = (key: string, nextQty: number) => {
    if (nextQty <= 0) {
      setCartItems((prev) => prev.filter((i) => i.key !== key));
      return;
    }
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.key !== key) return item;
        const liveProd = products.find((p) => p.id === item.productId);
        const maxStock = liveProd
          ? getEffectiveProductStock(liveProd, item.variantId)
          : item.stock;
        return { ...item, quantity: Math.min(maxStock, nextQty), stock: maxStock };
      }),
    );
  };

  const handleChangeCartVariant = (oldKey: string, product: Product, nextVariant: ProductVariant) => {
    const newKey = `${product.id}::${nextVariant.id}`;
    const newPrice = getEffectiveProductPrice(product, nextVariant.id);
    const newStock = getEffectiveProductStock(product, nextVariant.id);

    setCartItems((prev) => {
      const target = prev.find((i) => i.key === oldKey);
      if (!target) return prev;
      const existingNew = prev.find((i) => i.key === newKey);
      if (existingNew && newKey !== oldKey) {
        const mergedQty = Math.min(newStock, existingNew.quantity + target.quantity);
        return prev
          .filter((i) => i.key !== oldKey)
          .map((i) =>
            i.key === newKey ? { ...i, quantity: mergedQty, stock: newStock, price: newPrice } : i,
          );
      }
      return prev.map((i) =>
        i.key === oldKey
          ? {
              ...i,
              key: newKey,
              variantId: nextVariant.id,
              variantLabel: nextVariant.label,
              sku: nextVariant.sku || product.sku,
              price: newPrice,
              stock: newStock,
              quantity: Math.min(newStock, i.quantity),
              image: nextVariant.image || i.image,
            }
          : i,
      );
    });
  };

  const activeProduct = useMemo(
    () => products.find((p) => p.slug === selectedProductSlug) || null,
    [products, selectedProductSlug],
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, i) => sum + i.quantity, 0),
    [cartItems],
  );

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  );

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#FAF9F6] text-[#111113]">
        <Header
          currentView={view}
          categories={categories}
          products={products}
          cartCount={cartCount}
          unreadNotifications={unreadNotifications}
          user={user}
          onNavigate={handleNavigate}
          onSearchCatalog={(q) => {
            setShopInitialSearch(q);
            setShopInitialCategoryId('');
            setShopInitialSubcategory('');
            setView('shop');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectCategory={(catId, sub) => {
            setShopInitialCategoryId(catId);
            setShopInitialSubcategory(sub || '');
            setShopInitialSearch('');
            setView('shop');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onSelectProduct={handleSelectProduct}
          onOpenCart={() => setCartOpen(true)}
          onOpenProfile={handleOpenProfile}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
        />

        {toast && (
          <div
            role="status"
            className="fixed bottom-5 right-5 z-50 bg-[#000000] text-[#F2B529] border border-[#F2B529]/40 px-4 py-3 text-xs font-semibold shadow-xl"
          >
            {toast}
          </div>
        )}

        <main className="flex-1">
          {view === 'home' && (
            <HomeView
              categories={categories}
              products={products}
              vendors={vendors}
              promotions={promotions}
              deliveryZones={deliveryZones}
              wishlistIds={wishlistIds}
              onNavigate={handleNavigate}
              onSearchCatalog={(q) => {
                setShopInitialSearch(q);
                setShopInitialCategoryId('');
                setShopInitialSubcategory('');
                setView('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSelectCategory={(catId, sub) => {
                setShopInitialCategoryId(catId);
                setShopInitialSubcategory(sub || '');
                setShopInitialSearch('');
                setView('shop');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSelectProduct={handleSelectProduct}
              onSelectVendor={handleSelectVendor}
              onQuickAddToCart={(prod) => handleAddToCart(prod, null, 1)}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {view === 'shop' && (
            <ShopView
              key={`${shopInitialCategoryId}-${shopInitialSubcategory}-${shopInitialSearch}`}
              categories={categories}
              products={products}
              recentlyViewedIds={recentlyViewedIds}
              wishlistIds={wishlistIds}
              initialSearch={shopInitialSearch}
              initialCategoryId={shopInitialCategoryId}
              initialSubcategory={shopInitialSubcategory}
              onClearInitialFilters={() => {
                setShopInitialCategoryId('');
                setShopInitialSubcategory('');
                setShopInitialSearch('');
              }}
              onSelectProduct={handleSelectProduct}
              onQuickAddToCart={(prod) => handleAddToCart(prod, null, 1)}
              onToggleWishlist={handleToggleWishlist}
              onNavigate={handleNavigate}
            />
          )}

          {view === 'product' && activeProduct && (
            <ProductDetailView
              product={activeProduct}
              category={categories.find((c) => c.id === activeProduct.categoryId)}
              vendor={vendors.find((v) => v.id === activeProduct.vendorId)}
              relatedProducts={products.filter(
                (p) =>
                  p.id !== activeProduct.id &&
                  p.status === 'Approved' &&
                  p.categoryId === activeProduct.categoryId,
              )}
              deliveryZones={deliveryZones}
              settings={settings}
              user={user}
              myResellerProfile={myResellerProfile}
              wishlistIds={wishlistIds}
              onBackToShop={() => handleNavigate('shop')}
              onSelectProduct={handleSelectProduct}
              onSelectVendor={handleSelectVendor}
              onAddToCart={handleAddToCart}
              onToggleWishlist={handleToggleWishlist}
              onSignIn={handleSignIn}
            />
          )}

          {view === 'product' && !activeProduct && (
            <div className="max-w-xl mx-auto px-4 py-20 text-center space-y-4">
              <h1 className="font-display text-3xl font-bold uppercase">Product Not Available</h1>
              <p className="text-sm text-[#52525B]">
                This listing may still be in Draft review or has been archived by Glittarz.
              </p>
              <button
                type="button"
                onClick={() => handleNavigate('shop')}
                className="px-5 py-2.5 bg-[#111113] text-white text-xs font-semibold uppercase cursor-pointer"
              >
                Browse Approved Catalogue
              </button>
            </div>
          )}

          {view === 'vendors' && (
            <VendorView
              vendors={vendors}
              products={products}
              categories={categories}
              selectedVendorSlug={selectedVendorSlug}
              user={user}
              onSelectVendorSlug={(slug) => {
                setSelectedVendorSlug(slug);
                updateUrlParams(slug ? { vendor: slug } : {});
              }}
              onSelectProduct={handleSelectProduct}
              onQuickAddToCart={(prod) => handleAddToCart(prod, null, 1)}
              onSignIn={handleSignIn}
              onCatalogMutated={loadStorefront}
            />
          )}

          {view === 'resellers' && (
            <ResellerView
              user={user}
              myResellerProfile={myResellerProfile}
              products={products}
              settings={settings}
              onSignIn={handleSignIn}
              onResellerUpdated={() => {
                if (user) void loadAccountData(user);
              }}
            />
          )}

          {view === 'orders' && (
            <OrdersAccountView
              user={user}
              profile={profile}
              orders={customerOrders}
              guestOrders={guestOrders}
              savedAddresses={savedAddresses}
              notifications={notifications}
              wishlistIds={wishlistIds}
              products={products}
              deliveryZones={deliveryZones}
              settings={settings}
              initialTab={ordersInitialTab}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              onRefreshAccount={() => {
                if (user) void loadAccountData(user);
              }}
              onSelectProduct={handleSelectProduct}
              onQuickAddToCart={(prod) => handleAddToCart(prod, null, 1)}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {view === 'help' && <HelpView deliveryZones={deliveryZones} settings={settings} />}

          {view === 'admin' && (
            <AdminDashboardView
              user={user}
              staffRole={staffRole}
              isBootstrapOwner={isBootstrapOwner}
              onSignIn={handleSignIn}
              onCatalogMutated={loadStorefront}
            />
          )}
        </main>

        <Footer
          categories={categories}
          settings={settings}
          onNavigate={handleNavigate}
          onSelectCategory={(catId) => {
            setShopInitialCategoryId(catId);
            setShopInitialSearch('');
            setView('shop');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <CartCheckoutDrawer
          open={cartOpen}
          items={cartItems}
          products={products}
          deliveryZones={deliveryZones}
          promotions={promotions}
          settings={settings}
          activeReferralCode={activeReferralCode}
          user={user}
          profile={profile}
          savedAddresses={savedAddresses}
          onClose={() => setCartOpen(false)}
          onUpdateQty={handleUpdateCartQty}
          onChangeItemVariant={handleChangeCartVariant}
          onRemoveItem={(key) => setCartItems((prev) => prev.filter((i) => i.key !== key))}
          onClearCart={() => setCartItems([])}
          onOrderCompleted={(ord) => {
            if (!user) {
              setGuestOrders((prev) => {
                const next = [ord, ...prev].slice(0, 20);
                try {
                  localStorage.setItem(GUEST_ORDERS_KEY, JSON.stringify(next));
                } catch {
                  // ignore
                }
                return next;
              });
            } else {
              void loadAccountData(user);
            }
            void loadStorefront();
          }}
          onSignIn={handleSignIn}
        />

        <AuthModal
          open={authModalOpen}
          onClose={() => setAuthModalOpen(false)}
          onAuthSuccess={(msg) => showToast(msg)}
        />
      </div>
    </ErrorBoundary>
  );
}
