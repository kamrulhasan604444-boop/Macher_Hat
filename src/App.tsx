import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  DEFAULT_CUT_OPTIONS,
  INITIAL_CATEGORIES,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
  toBengaliNumber,
} from './data/initialData';
import type {
  AppLanguage,
  AppTheme,
  CartItem,
  Category,
  CustomerTab,
  CutOption,
  DeliverySlot,
  Order,
  PaymentMethod,
  Product,
  RatingEntry,
  ShopSettings,
  ViewMode,
} from './types';
import { CustomerHome } from './components/CustomerHome';
import { ProductDetail } from './components/ProductDetail';
import { CustomerBottomNav } from './components/CustomerBottomNav';
import { CartTab, OrdersTab, ProfileTab } from './components/CustomerTabs';
import type { SavedCustomerAddress } from './components/CustomerTabs';
import { AdminPanel } from './components/AdminPanel';
import { ADMIN_EMAIL, auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  createCategoryDoc,
  createOrderDoc,
  createProductDoc,
  deleteCategoryDoc,
  deleteProductDoc,
  fetchOrdersForUser,
  fetchStoreCatalog,
  fetchWishlist,
  saveShopSettingsDoc,
  saveWishlist,
  seedInitialStoreData,
  updateCategoryDoc,
  updateOrderStatusDoc,
  updateProductDoc,
} from './lib/firestoreService';

const STORAGE_KEY = 'macher_haat_store_v1';
const AVATAR_STORAGE_KEY = 'macher_haat_avatar_v1';

interface StoredLocalState {
  cart?: CartItem[];
  savedAddress?: SavedCustomerAddress;
  language?: AppLanguage;
  theme?: AppTheme;
  serviceRating?: RatingEntry | null;
  productRatings?: Record<string, RatingEntry>;
}

function readStoredState(): StoredLocalState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as StoredLocalState;
  } catch {
    return {};
  }
}

export default function App() {
  const [settings, setSettings] = useState<ShopSettings>(INITIAL_SETTINGS);
  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [cart, setCart] = useState<CartItem[]>(() => readStoredState().cart ?? []);
  const [savedAddress, setSavedAddress] = useState<SavedCustomerAddress>(
    () => readStoredState().savedAddress ?? { name: '', phone: '', address: '' }
  );
  const [language, setLanguage] = useState<AppLanguage>(() =>
    readStoredState().language === 'en' ? 'en' : 'bn'
  );
  const [theme, setTheme] = useState<AppTheme>(() =>
    readStoredState().theme === 'dark' ? 'dark' : 'light'
  );
  const [serviceRating, setServiceRating] = useState<RatingEntry | null>(
    () => readStoredState().serviceRating ?? null
  );
  const [productRatings, setProductRatings] = useState<Record<string, RatingEntry>>(
    () => readStoredState().productRatings ?? {}
  );
  const [customerAvatar, setCustomerAvatar] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(AVATAR_STORAGE_KEY);
    } catch {
      return null;
    }
  });
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [hasFirestoreData, setHasFirestoreData] = useState(false);
  const [firestoreProductIds, setFirestoreProductIds] = useState<string[]>([]);
  const [firestoreOrderIds, setFirestoreOrderIds] = useState<string[]>([]);
  const [isSeeding, setIsSeeding] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>('customer');
  const [customerTab, setCustomerTab] = useState<CustomerTab>('home');
  const [selectedProductId, setSelectedProductId] = useState<string>('ilish');
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isAdmin = Boolean(
    authUser && authUser.emailVerified && authUser.email === ADMIN_EMAIL
  );
  const isEn = language === 'en';
  const darkClass = theme === 'dark' ? 'customer-dark' : '';

  // Never allow non-admin users to stay on the admin view
  useEffect(() => {
    if (authReady && !isAdmin && viewMode === 'admin') {
      setViewMode('customer');
    }
  }, [authReady, isAdmin, viewMode]);

  // Persist shopping cart, address, preferences, and ratings locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ cart, savedAddress, language, theme, serviceRating, productRatings })
      );
    } catch {
      // Ignore storage quota issues in preview iframes
    }
  }, [cart, savedAddress, language, theme, serviceRating, productRatings]);

  // Persist customer profile avatar separately to isolate storage quota
  useEffect(() => {
    try {
      if (customerAvatar) {
        window.localStorage.setItem(AVATAR_STORAGE_KEY, customerAvatar);
      } else {
        window.localStorage.removeItem(AVATAR_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota issues in preview iframes
    }
  }, [customerAvatar]);

  // Track Firebase auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setAuthUser(user);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load public catalog from Firestore (keep demo data visible until seeded)
  useEffect(() => {
    let active = true;
    fetchStoreCatalog()
      .then((catalog) => {
        if (!active) return;
        if (catalog.hasFirestoreData) {
          setHasFirestoreData(true);
          if (catalog.categories.length > 0) setCategories(catalog.categories);
          if (catalog.products.length > 0) {
            setFirestoreProductIds(catalog.products.map((p) => p.id));
            setProducts(catalog.products);
            setSelectedProductId((prev) =>
              catalog.products.some((p) => p.id === prev) ? prev : catalog.products[0].id
            );
          }
          if (catalog.settings) setSettings(catalog.settings);
        }
      })
      .catch(() => {
        // Fallback smoothly to demo data if offline or rules still syncing
      });
    return () => {
      active = false;
    };
  }, []);

  // Load user orders & wishlist when authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    let active = true;
    Promise.all([
      fetchOrdersForUser(authUser.uid, isAdmin),
      fetchWishlist(authUser.uid),
    ])
      .then(([loadedOrders, loadedWishlist]) => {
        if (!active) return;
        setFirestoreOrderIds(loadedOrders.map((o) => o.id));
        if (loadedOrders.length > 0) {
          setOrders(loadedOrders);
        } else {
          setOrders(INITIAL_ORDERS);
        }
        setWishlistIds(loadedWishlist);
      })
      .catch(() => {
        // Keep demo orders visible if permission/offline issue occurs
      });
    return () => {
      active = false;
    };
  }, [authReady, authUser, isAdmin]);

  const showToast = (message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2400);
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('লগইন সফল হয়েছে');
    } catch {
      showToast('লগইন বাতিল হয়েছে বা সম্পন্ন হয়নি');
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
      setWishlistIds([]);
      setFirestoreOrderIds([]);
      setOrders(INITIAL_ORDERS);
      setViewMode('customer');
      showToast('লগআউট সম্পন্ন হয়েছে');
    } catch {
      showToast('লগআউট করা যায়নি');
    }
  };

  const handleSeedDatabase = async () => {
    if (!isAdmin) return;
    setIsSeeding(true);
    try {
      await seedInitialStoreData();
      setHasFirestoreData(true);
      setFirestoreProductIds(INITIAL_PRODUCTS.map((p) => p.id));
      setCategories(INITIAL_CATEGORIES);
      setProducts(INITIAL_PRODUCTS);
      setSettings(INITIAL_SETTINGS);
      showToast('ডেমো ডেটা Firebase-এ সংরক্ষিত হয়েছে');
    } catch {
      showToast('ডেটাবেজ চালু করা যায়নি');
    } finally {
      setIsSeeding(false);
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const selectedProduct =
    products.find((p) => p.id === selectedProductId) ?? products[0] ?? INITIAL_PRODUCTS[0];

  const handleToggleWishlist = (productId: string) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(productId);
      const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
      showToast(exists ? 'পছন্দের তালিকা থেকে সরানো হয়েছে' : 'পছন্দের তালিকায় যোগ হয়েছে');
      if (authUser && authUser.emailVerified) {
        void saveWishlist(authUser.uid, next).catch(() => {});
      }
      return next;
    });
  };

  const handleAddToCart = (
    product: Product,
    size: string,
    cut: CutOption,
    unitPrice: number
  ) => {
    const key = `${product.id}-${size}-${cut}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.id === key);
      if (existing) {
        return prev.map((i) => (i.id === key ? { ...i, quantity: i.quantity + 1 } : i));
      }
      return [
        ...prev,
        {
          id: key,
          productId: product.id,
          name: product.name,
          size,
          cut,
          unitPrice,
          quantity: 1,
          bgColor: product.bgColor,
          fishColor: product.fishColor,
          imageUrl: product.imageUrls?.[0] ?? product.imageUrl,
        },
      ];
    });
    showToast(`${product.name} কার্টে যোগ হয়েছে`);
  };

  const handleQuickAdd = (product: Product) => {
    if (product.stock <= 0) {
      showToast(isEn ? 'This fish is out of stock' : 'এই মাছটির স্টক এখন শেষ');
      return;
    }
    const defaultVariant = product.sizeVariants?.[0];
    const defaultCut =
      settings.cutOptions && settings.cutOptions.length > 0
        ? settings.cutOptions[0]
        : DEFAULT_CUT_OPTIONS[0];
    const basePrice = defaultVariant?.price ?? product.price;
    const unitPrice = Math.max(1, basePrice + Number(defaultCut?.priceDelta ?? 0));
    handleAddToCart(
      product,
      defaultVariant?.label ?? (product.unit || '১ কেজি'),
      defaultCut?.label ?? 'আস্ত মাছ',
      unitPrice
    );
  };

  const handleUpdateQty = (cartItemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === cartItemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartItemId: string) => {
    setCart((prev) => prev.filter((item) => item.id !== cartItemId));
  };

  const handlePlaceOrder = (details: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
    paymentTrxId?: string;
    deliverySlot: DeliverySlot;
    deliveryArea: string;
    deliveryFee: number;
  }) => {
    const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
    const fee = Math.max(0, Number(details.deliveryFee ?? 0));
    const total = subtotal + fee;
    const nextNum = 103 + orders.length;
    const summaryText = cart
      .map((i) => `${i.name.replace(' মাছ', '')} (${i.cut}) ${toBengaliNumber(i.quantity)}টি`)
      .join(', ');

    const newOrder: Order = {
      id: `ord-${Date.now()}`,
      orderNumber: `অর্ডার ${toBengaliNumber(nextNum)}`,
      summary: `${summaryText}, ৳${toBengaliNumber(total)}`,
      customerName: details.customerName,
      phone: details.phone,
      address: details.address,
      total,
      status: 'pending',
      paymentMethod: details.paymentMethod,
      paymentTrxId: details.paymentTrxId,
      deliverySlot: details.deliverySlot,
      deliveryArea: details.deliveryArea,
      deliveryFee: fee,
      createdAt: 'এইমাত্র',
      createdAtMs: Date.now(),
    };

    setOrders((prev) => [newOrder, ...prev]);
    setCart([]);

    if (authUser && authUser.emailVerified) {
      void createOrderDoc(newOrder, authUser.uid)
        .then(() => {
          setFirestoreOrderIds((prev) =>
            prev.includes(newOrder.id) ? prev : [newOrder.id, ...prev]
          );
          showToast('অর্ডার Firebase-এ সংরক্ষিত হয়েছে');
        })
        .catch(() => showToast('অর্ডার লোকালি যোগ হয়েছে'));
    } else {
      showToast('অর্ডার সফলভাবে সম্পন্ন হয়েছে');
    }
  };

  const handleAddProduct = (product: Omit<Product, 'id'>) => {
    const created: Product = { ...product, id: `prod-${Date.now()}` };
    setProducts((prev) => [created, ...prev]);
    if (isAdmin) {
      void createProductDoc(created)
        .then(() => {
          setHasFirestoreData(true);
          setFirestoreProductIds((prev) =>
            prev.includes(created.id) ? prev : [created.id, ...prev]
          );
          showToast(`${created.name} Firebase-এ যোগ হয়েছে`);
        })
        .catch(() => showToast('ডাটাবেজে যোগ করা যায়নি'));
    } else {
      showToast(`${created.name} যোগ করা হয়েছে`);
    }
  };

  const handleUpdateProduct = (updated: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (isAdmin && firestoreProductIds.includes(updated.id)) {
      void updateProductDoc(updated)
        .then(() => showToast(`${updated.name} আপডেট হয়েছে`))
        .catch(() => showToast('আপডেট সংরক্ষণ করা যায়নি'));
    } else {
      showToast(`${updated.name} আপডেট হয়েছে`);
    }
  };

  const handleDeleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    if (isAdmin && firestoreProductIds.includes(productId)) {
      void deleteProductDoc(productId)
        .then(() => {
          setFirestoreProductIds((prev) => prev.filter((id) => id !== productId));
          showToast('পণ্যটি Firebase থেকে মুছে ফেলা হয়েছে');
        })
        .catch(() => showToast('মুছে ফেলা যায়নি'));
    } else {
      showToast('পণ্যটি মুছে ফেলা হয়েছে');
    }
  };

  const handleAddCategory = (category: Omit<Category, 'id'>) => {
    const created: Category = { ...category, id: `cat-${Date.now()}` };
    setCategories((prev) => [...prev, created]);
    if (isAdmin) {
      void createCategoryDoc(created)
        .then(() => {
          setHasFirestoreData(true);
          showToast(`${created.name} ক্যাটাগরি যোগ হয়েছে`);
        })
        .catch(() => showToast('ডাটাবেজে যোগ করা যায়নি'));
    } else {
      showToast(`${created.name} ক্যাটাগরি যোগ হয়েছে`);
    }
  };

  const handleUpdateCategory = (updated: Category) => {
    setCategories((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    if (isAdmin && hasFirestoreData) {
      void updateCategoryDoc(updated)
        .then(() => showToast(`${updated.name} আপডেট হয়েছে`))
        .catch(() => showToast('ক্যাটাগরি আপডেট করা যায়নি'));
    } else {
      showToast(`${updated.name} আপডেট হয়েছে`);
    }
  };

  const handleDeleteCategory = (categoryId: string) => {
    setCategories((prev) => prev.filter((c) => c.id !== categoryId));
    if (isAdmin && hasFirestoreData) {
      void deleteCategoryDoc(categoryId)
        .then(() => showToast('ক্যাটাগরি Firebase থেকে মুছে ফেলা হয়েছে'))
        .catch(() => showToast('মুছে ফেলা যায়নি'));
    } else {
      showToast('ক্যাটাগরি মুছে ফেলা হয়েছে');
    }
  };

  const handleUpdateOrderStatus = (orderId: string, status: Order['status']) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
    const label =
      status === 'cancelled'
        ? isEn
          ? 'Order cancelled'
          : 'অর্ডারটি বাতিল করা হয়েছে'
        : status === 'preparing'
          ? 'মাছ কাটা শুরু হয়েছে'
          : status === 'on_the_way'
            ? 'ডেলিভারির পথে পাঠানো হয়েছে'
            : status === 'delivered'
              ? 'ডেলিভারি সম্পন্ন হয়েছে'
              : 'অর্ডার অপেক্ষমাণ করা হয়েছে';
    const canPersist =
      firestoreOrderIds.includes(orderId) &&
      (isAdmin || (Boolean(authUser?.emailVerified) && status === 'cancelled'));
    if (canPersist) {
      void updateOrderStatusDoc(orderId, status)
        .then(() => showToast(label))
        .catch(() => showToast(isEn ? 'Could not update order status' : 'অবস্থা আপডেট করা যায়নি'));
    } else {
      showToast(label);
    }
  };

  const handleCancelOrderByCustomer = (orderId: string) => {
    handleUpdateOrderStatus(orderId, 'cancelled');
  };

  const handleSaveServiceRating = (stars: number, comment?: string) => {
    setServiceRating({
      stars,
      comment,
      updatedAt: new Date().toISOString(),
    });
    showToast(isEn ? 'Thank you for your feedback!' : 'আপনার মতামতের জন্য ধন্যবাদ!');
  };

  const handleRateProduct = (productId: string, stars: number, comment?: string) => {
    setProductRatings((prev) => ({
      ...prev,
      [productId]: {
        stars,
        comment,
        updatedAt: new Date().toISOString(),
      },
    }));
    showToast(isEn ? 'Product rating saved' : 'পণ্যের রেটিং সেভ হয়েছে');
  };

  const handleUpdateSettings = (partial: Partial<ShopSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleSaveSettings = () => {
    if (!isAdmin) {
      void handleSignIn();
      return;
    }
    void saveShopSettingsDoc(settings)
      .then(() => {
        setHasFirestoreData(true);
        showToast('দোকানের সেটিংস সংরক্ষিত হয়েছে');
      })
      .catch(() => showToast('সেটিংস সংরক্ষণ করা যায়নি'));
  };

  const handleOpenProductOnCustomer = (productId: string) => {
    setSelectedProductId(productId);
    if (viewMode !== 'showcase') {
      setMobileDetailOpen(true);
    }
  };

  const renderAdminPanel = (onOpenCustomerApp?: () => void) => (
    <AdminPanel
      settings={settings}
      categories={categories}
      products={products}
      orders={orders}
      isSignedIn={Boolean(authUser)}
      isAdmin={isAdmin}
      userEmail={authUser?.email ?? null}
      hasFirestoreData={hasFirestoreData}
      isSeeding={isSeeding}
      onSignIn={() => void handleSignIn()}
      onSignOut={() => void handleSignOut()}
      onSeedDatabase={() => void handleSeedDatabase()}
      onAddProduct={handleAddProduct}
      onUpdateProduct={handleUpdateProduct}
      onDeleteProduct={handleDeleteProduct}
      onAddCategory={handleAddCategory}
      onUpdateCategory={handleUpdateCategory}
      onDeleteCategory={handleDeleteCategory}
      onUpdateOrderStatus={handleUpdateOrderStatus}
      onUpdateSettings={handleUpdateSettings}
      onSaveSettings={handleSaveSettings}
      onOpenCustomerApp={onOpenCustomerApp}
    />
  );

  const renderCustomerApp = (isShowcaseCard: boolean) => {
    if (!isShowcaseCard && mobileDetailOpen && selectedProduct) {
      return (
        <div className={`min-h-full ${darkClass}`}>
          <ProductDetail
            product={selectedProduct}
            settings={settings}
            isWishlisted={wishlistIds.includes(selectedProduct.id)}
            language={language}
            productRating={productRatings[selectedProduct.id]}
            onRateProduct={handleRateProduct}
            onBack={() => setMobileDetailOpen(false)}
            onToggleWishlist={handleToggleWishlist}
            onAddToCart={(product, size, cut, unitPrice) => {
              handleAddToCart(product, size, cut, unitPrice);
              setMobileDetailOpen(false);
              setCustomerTab('cart');
            }}
          />
        </div>
      );
    }

    return (
      <div className={`flex flex-col h-full ${darkClass}`}>
        <div className="flex-1 overflow-y-auto no-scrollbar">
          {customerTab === 'home' && (
            <CustomerHome
              settings={settings}
              categories={categories}
              products={products}
              wishlistIds={wishlistIds}
              language={language}
              isAdmin={isAdmin}
              onOpenAdmin={() => setViewMode('admin')}
              onSelectProduct={handleOpenProductOnCustomer}
              onQuickAdd={handleQuickAdd}
              onToggleWishlist={handleToggleWishlist}
            />
          )}

          {customerTab === 'cart' && (
            <CartTab
              settings={settings}
              cart={cart}
              savedAddress={savedAddress}
              language={language}
              onUpdateQty={handleUpdateQty}
              onRemoveItem={handleRemoveCartItem}
              onPlaceOrder={handlePlaceOrder}
              onGoHome={() => setCustomerTab('home')}
            />
          )}

          {customerTab === 'orders' && (
            <OrdersTab
              settings={settings}
              orders={orders}
              language={language}
              onCancelOrder={handleCancelOrderByCustomer}
            />
          )}

          {customerTab === 'profile' && (
            <ProfileTab
              settings={settings}
              ordersCount={orders.length}
              wishlistCount={wishlistIds.length}
              userEmail={authUser?.email ?? null}
              userName={authUser?.displayName ?? null}
              customerAvatar={customerAvatar}
              language={language}
              theme={theme}
              serviceRating={serviceRating}
              savedAddress={savedAddress}
              onChangeLanguage={setLanguage}
              onChangeTheme={setTheme}
              onUpdateAvatar={(dataUrl) => {
                setCustomerAvatar(dataUrl);
                showToast(
                  dataUrl
                    ? isEn
                      ? 'Profile photo updated'
                      : 'প্রোফাইল ছবি আপডেট হয়েছে'
                    : isEn
                      ? 'Profile photo removed'
                      : 'প্রোফাইল ছবি মুছে ফেলা হয়েছে'
                );
              }}
              onSaveServiceRating={handleSaveServiceRating}
              onSaveAddress={(addr) => {
                setSavedAddress(addr);
                showToast(isEn ? 'Delivery address saved' : 'ডেলিভারি ঠিকানা সংরক্ষিত হয়েছে');
              }}
              onGoOrders={() => setCustomerTab('orders')}
              onGoHome={() => setCustomerTab('home')}
              onSignIn={() => void handleSignIn()}
              onSignOut={() => void handleSignOut()}
            />
          )}
        </div>

        <CustomerBottomNav
          activeTab={customerTab}
          primaryColor={settings.primaryColor}
          cartCount={cartCount}
          language={language}
          onSelectTab={(tab) => {
            setMobileDetailOpen(false);
            setCustomerTab(tab);
          }}
        />
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#E9EDF2] text-[#181B24] flex flex-col">
      {/* Clean Desktop Top Bar: strictly customer-facing unless signed in as admin */}
      <header className="hidden lg:flex items-center justify-between gap-8 px-8 h-[64px] bg-white/95 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-40">
        <span
          className="text-[19px] font-bold tracking-tight whitespace-nowrap shrink-0"
          style={{ color: settings.primaryColor }}
        >
          {settings.shopName}
        </span>

        {isAdmin ? (
          <nav className="flex items-center gap-1 bg-[#F1F4F8] p-1 rounded-xl" aria-label="ভিউ মোড">
            <button
              type="button"
              onClick={() => {
                setMobileDetailOpen(false);
                setViewMode('customer');
              }}
              className={`px-4 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap shrink-0 transition ${
                viewMode === 'customer'
                  ? 'bg-white text-[#181B24] shadow-xs'
                  : 'text-[#64748B] hover:text-[#181B24]'
              }`}
            >
              গ্রাহক অ্যাপ
            </button>
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className={`px-4 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap shrink-0 transition ${
                viewMode === 'admin'
                  ? 'bg-[#18142C] text-[#FFD447] shadow-xs'
                  : 'text-[#64748B] hover:text-[#181B24]'
              }`}
            >
              অ্যাডমিন প্যানেল
            </button>
            <button
              type="button"
              onClick={() => setViewMode('showcase')}
              className={`px-4 py-1.5 rounded-lg text-[13px] font-bold whitespace-nowrap shrink-0 transition ${
                viewMode === 'showcase'
                  ? 'bg-white text-[#181B24] shadow-xs'
                  : 'text-[#64748B] hover:text-[#181B24]'
              }`}
            >
              ৩টি স্ক্রিন
            </button>
          </nav>
        ) : (
          <nav className="flex items-center gap-6 text-[14px] font-semibold text-[#475569]">
            <button
              type="button"
              onClick={() => {
                setMobileDetailOpen(false);
                setCustomerTab('home');
              }}
              className="hover:text-[#181B24] whitespace-nowrap shrink-0 transition"
            >
              {isEn ? 'Home' : 'হোম'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileDetailOpen(false);
                setCustomerTab('cart');
              }}
              className="hover:text-[#181B24] whitespace-nowrap shrink-0 transition"
            >
              {isEn ? 'Cart' : 'কার্ট'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileDetailOpen(false);
                setCustomerTab('orders');
              }}
              className="hover:text-[#181B24] whitespace-nowrap shrink-0 transition"
            >
              {isEn ? 'Orders' : 'অর্ডার'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileDetailOpen(false);
                setCustomerTab('profile');
              }}
              className="hover:text-[#181B24] whitespace-nowrap shrink-0 transition"
            >
              {isEn ? 'Profile' : 'আমি'}
            </button>
          </nav>
        )}

        {isAdmin ? (
          <button
            type="button"
            onClick={() => setViewMode(viewMode === 'admin' ? 'customer' : 'admin')}
            className="px-4 py-2 rounded-lg text-[13px] font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition"
            style={{
              backgroundColor: viewMode === 'admin' ? settings.primaryColor : '#FFD447',
              color: viewMode === 'admin' ? '#FFFFFF' : '#18142C',
            }}
          >
            {viewMode === 'admin' ? (isEn ? 'View Home' : 'হোম দেখুন') : 'অ্যাডমিন প্যানেল'}
          </button>
        ) : authUser ? (
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="px-4 py-2 rounded-lg text-[13px] font-bold text-[#181B24] bg-[#F1F4F8] hover:bg-[#E5E9EF] whitespace-nowrap shrink-0 transition"
          >
            {isEn ? 'Sign Out' : 'লগআউট'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="px-4 py-2 rounded-lg text-[13px] font-bold text-white whitespace-nowrap shrink-0 hover:opacity-90 transition"
            style={{ backgroundColor: settings.primaryColor }}
          >
            {isEn ? 'Sign In' : 'লগইন'}
          </button>
        )}
      </header>

      {/* One-Click Database Seed Bar (only visible to admin when database is empty) */}
      {authReady && isAdmin && !hasFirestoreData && (
        <div className="bg-[#18142C] text-white px-4 py-2.5 flex flex-wrap items-center justify-center gap-3 border-b border-white/10">
          <span className="text-[13px] font-medium text-center">
            অ্যাডমিন লগইন সম্পন্ন! ডেমো মাছগুলো ডাটাবেজে চালু করতে চাপ দিন:
          </span>
          <button
            type="button"
            disabled={isSeeding}
            onClick={() => void handleSeedDatabase()}
            className="h-[38px] px-4 rounded-full bg-[#A9E5B3] hover:bg-[#95D8A1] text-[#18142C] text-[13px] font-bold active:scale-95 disabled:opacity-60 transition whitespace-nowrap shrink-0"
          >
            {isSeeding ? 'চালু হচ্ছে...' : 'ডেমো ডেটা চালু করুন'}
          </button>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col">
        {/* Mobile View */}
        <div className={`lg:hidden flex-1 flex flex-col min-h-screen bg-[#F5F7F9] ${darkClass}`}>
          <div className="flex-1 flex flex-col">
            {isAdmin && viewMode === 'admin'
              ? renderAdminPanel(() => setViewMode('customer'))
              : renderCustomerApp(false)}
          </div>
        </div>

        {/* Desktop View */}
        <div className="hidden lg:flex flex-1 items-start justify-center px-8 py-8">
          {isAdmin && viewMode === 'showcase' && (
            <div className="w-full max-w-[1260px]">
              <div className="grid grid-cols-3 gap-7 items-start justify-items-center">
                <div className="w-full max-w-[375px] flex flex-col items-center">
                  <p className="text-[13px] font-bold text-[#475569] mb-3">হোম পেজ</p>
                  <div className={`w-full h-[760px] rounded-[36px] overflow-hidden bg-white shadow-[0_24px_60px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/10 flex flex-col ${darkClass}`}>
                    {renderCustomerApp(true)}
                  </div>
                </div>

                <div className="w-full max-w-[375px] flex flex-col items-center">
                  <p className="text-[13px] font-bold text-[#475569] mb-3">প্রোডাক্ট ডিটেইল</p>
                  <div className={`w-full h-[760px] rounded-[36px] overflow-hidden bg-white shadow-[0_24px_60px_rgba(15,23,42,0.14)] ring-1 ring-slate-900/10 overflow-y-auto no-scrollbar ${darkClass}`}>
                    {selectedProduct && (
                      <ProductDetail
                        product={selectedProduct}
                        settings={settings}
                        isWishlisted={wishlistIds.includes(selectedProduct.id)}
                        language={language}
                        productRating={productRatings[selectedProduct.id]}
                        onRateProduct={handleRateProduct}
                        showBackButton={false}
                        onToggleWishlist={handleToggleWishlist}
                        onAddToCart={(product, size, cut, unitPrice) => {
                          handleAddToCart(product, size, cut, unitPrice);
                        }}
                      />
                    )}
                  </div>
                </div>

                <div className="w-full max-w-[375px] flex flex-col items-center">
                  <p className="text-[13px] font-bold text-[#475569] mb-3">অ্যাডমিন প্যানেল</p>
                  <div className="relative w-full h-[760px] rounded-[36px] overflow-hidden bg-[#18142C] shadow-[0_24px_60px_rgba(24,20,44,0.3)] ring-1 ring-black/20 overflow-y-auto no-scrollbar">
                    {renderAdminPanel()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {(!isAdmin || viewMode === 'customer') && (
            <div className={`w-full max-w-[430px] h-[790px] rounded-[36px] overflow-hidden bg-white shadow-[0_24px_60px_rgba(15,23,42,0.15)] ring-1 ring-slate-900/10 flex flex-col ${darkClass}`}>
              {renderCustomerApp(false)}
            </div>
          )}

          {isAdmin && viewMode === 'admin' && (
            <div className="relative w-full max-w-[430px] h-[790px] rounded-[36px] overflow-hidden bg-[#18142C] shadow-[0_24px_60px_rgba(24,20,44,0.32)] ring-1 ring-black/20 overflow-y-auto no-scrollbar">
              {renderAdminPanel(() => setViewMode('customer'))}
            </div>
          )}
        </div>
      </div>

      {/* Subtle Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed top-20 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#181B24] text-white text-[13px] font-bold px-5 py-2.5 shadow-xl whitespace-nowrap animate-fade-fast"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
