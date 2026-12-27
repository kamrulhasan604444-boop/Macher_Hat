import { useEffect, useRef, useState } from 'react';
import { Bell, Heart, MapPin, Plus, Search, ShieldCheck, X } from 'lucide-react';
import type { AppLanguage, Category, Product, ShopSettings } from '../types';
import {
  PRODUCT_IMAGE_MAP,
  formatPrice,
  getContrastText,
  toBengaliNumber,
} from '../data/initialData';
import { BrandColorRibbon } from './BrandColorRibbon';
import { FishIcon } from './FishIcon';
import { ProductImage } from './ProductImage';

interface CustomerHomeProps {
  settings: ShopSettings;
  categories: Category[];
  products: Product[];
  wishlistIds: string[];
  language?: AppLanguage;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onSelectProduct: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function CustomerHome({
  settings,
  categories,
  products,
  wishlistIds,
  language = 'bn',
  isAdmin = false,
  onOpenAdmin,
  onSelectProduct,
  onQuickAdd,
  onToggleWishlist,
}: CustomerHomeProps) {
  const isEn = language === 'en';
  const fmtNum = (val: number | string) => (isEn ? String(val) : toBengaliNumber(val));
  const fmtPrice = (amount: number, useLatin = false) => formatPrice(amount, isEn || useLatin);
  const headerInk = getContrastText(settings.primaryColor);
  const isLightHeader = headerInk === '#181B24';
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showWishlistSheet, setShowWishlistSheet] = useState(false);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const productRefs = useRef<Record<string, HTMLElement | null>>({});

  // Recent products carousel (swipeable + auto-slide)
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const recentSlides = products.slice(0, 5);
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    if (recentSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => {
        const next = (prev + 1) % recentSlides.length;
        const container = carouselRef.current;
        if (container) {
          container.scrollTo({
            left: next * container.clientWidth,
            behavior: 'smooth',
          });
        }
        return next;
      });
    }, 4200);
    return () => window.clearInterval(timer);
  }, [recentSlides.length]);

  const handleCarouselScroll = () => {
    const container = carouselRef.current;
    if (!container || container.clientWidth === 0) return;
    const idx = Math.round(container.scrollLeft / container.clientWidth);
    if (idx !== activeSlide && idx >= 0 && idx < recentSlides.length) {
      setActiveSlide(idx);
    }
  };

  const scrollToSlide = (idx: number) => {
    setActiveSlide(idx);
    const container = carouselRef.current;
    if (container) {
      container.scrollTo({
        left: idx * container.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  // Show only categories Admin chose to display on Home
  const homeCategories = categories.filter((c) => c.showOnHome !== false);

  const visibleProducts = products.filter((product) => {
    const matchesSearch =
      searchQuery.trim() === '' ||
      product.name.toLowerCase().includes(searchQuery.trim().toLowerCase());
    const matchesCategory =
      selectedCategoryId === null || product.categoryId === selectedCategoryId;
    return matchesSearch && matchesCategory;
  });

  const wishlistProducts = products.filter((p) => wishlistIds.includes(p.id));

  // Smooth scroll-reveal transition for product cards as the user scrolls up
  useEffect(() => {
    const visibleIds = visibleProducts.map((p) => p.id);
    if (visibleIds.length === 0) return;

    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      const all: Record<string, boolean> = {};
      for (const id of visibleIds) all[id] = true;
      setRevealedIds((prev) => ({ ...prev, ...all }));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: Record<string, boolean> = {};
        let found = false;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = (entry.target as HTMLElement).dataset.productId;
            if (id) {
              newlyVisible[id] = true;
              found = true;
            }
            observer.unobserve(entry.target);
          }
        }
        if (found) {
          setRevealedIds((prev) => ({ ...prev, ...newlyVisible }));
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px 40px 0px' }
    );

    for (const id of visibleIds) {
      const el = productRefs.current[id];
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, [selectedCategoryId, searchQuery, products.length]);

  return (
    <div className="relative flex flex-col bg-[#F5F7F9] min-h-full pb-20">
      {/* Curved Primary Header with optional mini multi-color ribbon */}
      <header
        className="rounded-b-[28px] overflow-hidden shadow-[0_6px_20px_rgba(0,118,100,0.16)]"
        style={{ backgroundColor: settings.primaryColor, color: headerInk }}
      >
        {settings.showColorRibbon !== false && <BrandColorRibbon />}
        <div className="px-4 pt-4 pb-5">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {/* Circular Shop Logo */}
            <div className="w-11 h-11 rounded-full bg-[#FFD447] text-[#181B24] overflow-hidden flex items-center justify-center shrink-0 shadow-sm ring-2 ring-white/30">
              {settings.logoUrl ? (
                <ProductImage
                  src={settings.logoUrl}
                  alt={settings.shopName}
                  fishColor="#181B24"
                  className="w-full h-full object-cover"
                  fallbackClassName="w-7 h-5"
                />
              ) : (
                <FishIcon color="#007664" className="w-7 h-5" />
              )}
            </div>

            <div className="min-w-0">
              <h1 className="text-[21px] font-bold leading-tight tracking-tight truncate">
                {settings.shopName}
              </h1>
              <p
                className={`mt-0.5 flex items-center gap-1 text-[12px] font-medium ${
                  isLightHeader ? 'text-[#181B24]/80' : 'text-white/90'
                }`}
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                <span className="truncate">
                  {isEn ? 'Delivery' : 'ডেলিভারি'}: {settings.deliveryLocation}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowNotifications((prev) => !prev);
                setShowWishlistSheet(false);
              }}
              aria-label={isEn ? 'Notifications' : 'নোটিফিকেশন'}
              className={`relative w-10 h-10 rounded-full active:scale-95 transition flex items-center justify-center ${
                isLightHeader ? 'bg-black/10 hover:bg-black/15' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              <Bell className="w-5 h-5" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowWishlistSheet((prev) => !prev);
                setShowNotifications(false);
              }}
              aria-label={isEn ? 'Wishlist' : 'পছন্দের তালিকা'}
              className={`relative w-10 h-10 rounded-full active:scale-95 transition flex items-center justify-center ${
                isLightHeader ? 'bg-black/10 hover:bg-black/15' : 'bg-white/15 hover:bg-white/25'
              }`}
            >
              <Heart
                className="w-5 h-5"
                strokeWidth={2}
                fill={wishlistIds.length > 0 ? headerInk : 'none'}
              />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#FFD447] text-[#181B24] text-[10px] font-bold flex items-center justify-center tabular-nums">
                  {fmtNum(wishlistIds.length)}
                </span>
              )}
            </button>
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                aria-label={isEn ? 'Open Admin Panel' : 'অ্যাডমিন প্যানেল খুলুন'}
                title={isEn ? 'Admin Panel' : 'অ্যাডমিন প্যানেল'}
                className="w-10 h-10 rounded-full bg-[#FFD447] hover:bg-[#F5C730] text-[#18142C] active:scale-95 transition flex items-center justify-center shadow-md ring-1 ring-black/10"
              >
                <ShieldCheck className="w-5 h-5" strokeWidth={2.4} />
              </button>
            )}
          </div>
        </div>

        {/* Search Input */}
        <div className="mt-4 relative">
          <Search
            className="w-[18px] h-[18px] text-[#7A8292] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
            strokeWidth={2.2}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isEn ? 'Search fish, shrimp or dry fish' : 'মাছ, চিংড়ি বা শুঁটকি খুঁজুন'}
            className="w-full h-[46px] rounded-[16px] bg-white pl-11 pr-9 text-[15px] text-[#181B24] placeholder:text-[#7A8292] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={isEn ? 'Clear search' : 'খোঁজা মুছুন'}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-slate-100 flex items-center justify-center text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        </div>
      </header>

      {/* Notifications Drawer */}
      {showNotifications && (
        <div className="mx-4 mt-3 bg-white rounded-[20px] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.08)] animate-fade-fast">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[15px] font-bold text-[#181B24]">
              {isEn ? 'Notifications' : 'নোটিফিকেশন'}
            </h2>
            <button
              type="button"
              onClick={() => setShowNotifications(false)}
              className="text-[#7A8292] hover:text-[#181B24] p-1"
              aria-label={isEn ? 'Close' : 'বন্ধ করুন'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-2.5 text-[13px]">
            <div className="pb-2.5 border-b border-slate-100">
              <p className="font-semibold text-[#181B24]">
                {isEn ? 'Fresh fish collection arrived' : 'তাজা মাছের নতুন কালেকশন এসেছে'}
              </p>
              <p className="text-[#7A8292] text-[12px]">
                {isEn
                  ? 'bKash, Nagad & Cash on Delivery available.'
                  : 'বিকাশ, নগদ ও ক্যাশ অন ডেলিভারি চালু আছে।'}
              </p>
            </div>
            <div>
              <p className="font-semibold text-[#181B24]">
                {isEn ? 'Morning, Noon & Afternoon delivery' : 'সকাল, দুপুর ও বিকেলে ডেলিভারি'}
              </p>
              <p className="text-[#7A8292] text-[12px]">
                {isEn ? 'Pick your preferred slot and order easily.' : 'পছন্দের সময় বেছে সহজেই অর্ডার করুন।'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Wishlist Popover */}
      {showWishlistSheet && (
        <div className="mx-4 mt-3 bg-white rounded-[20px] p-4 shadow-[0_10px_28px_rgba(0,0,0,0.08)] animate-fade-fast">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-[15px] font-bold text-[#181B24]">
              {isEn ? 'Wishlist' : 'পছন্দের তালিকা'}
            </h2>
            <button
              type="button"
              onClick={() => setShowWishlistSheet(false)}
              className="text-[#7A8292] hover:text-[#181B24] p-1"
              aria-label={isEn ? 'Close' : 'বন্ধ করুন'}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {wishlistProducts.length === 0 ? (
            <p className="text-[13px] text-[#7A8292] py-2">
              {isEn ? 'No fish in your wishlist yet.' : 'এখনো কোনো মাছ পছন্দের তালিকায় নেই।'}
            </p>
          ) : (
            <div className="space-y-2">
              {wishlistProducts.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 py-1.5 border-b last:border-b-0 border-slate-100"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowWishlistSheet(false);
                      onSelectProduct(item.id);
                    }}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1"
                  >
                    <span
                      className="w-11 h-11 rounded-[12px] overflow-hidden flex items-center justify-center shrink-0"
                      style={{ backgroundColor: item.bgColor }}
                    >
                      <ProductImage
                        src={item.imageUrls?.[0] ?? item.imageUrl ?? PRODUCT_IMAGE_MAP[item.id]}
                        alt={item.name}
                        fishColor={item.fishColor}
                        className="w-full h-full object-cover"
                        fallbackClassName="w-7 h-5"
                      />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[14px] font-bold text-[#181B24] truncate">
                        {item.name}
                      </span>
                      <span
                        className="block text-[12px] font-bold tabular-nums"
                        style={{ color: settings.primaryColor }}
                      >
                        {fmtPrice(item.price)}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(item.id)}
                    aria-label="তালিকা থেকে সরান"
                    className="p-2 text-rose-500 hover:bg-rose-50 rounded-full"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Main Content */}
      <main className="px-4 pt-4 flex-1">
        {/* 2. Swipeable Recent Uploads Carousel */}
        {recentSlides.length > 0 && !searchQuery && !selectedCategoryId && (
          <section aria-label={isEn ? 'Recently uploaded fish' : 'সম্প্রতি যোগ করা মাছ'} className="relative">
            <div
              ref={carouselRef}
              onScroll={handleCarouselScroll}
              className="flex overflow-x-auto snap-x snap-mandatory no-scrollbar rounded-[24px] shadow-[0_6px_18px_rgba(255,212,71,0.28)]"
            >
              {recentSlides.map((slide) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => onSelectProduct(slide.id)}
                  className="w-full shrink-0 snap-center bg-[#FFD447] hover:bg-[#FCCD35] transition pl-5 pr-3 py-4 flex items-center justify-between gap-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold text-[#4B3F00]">
                      {isEn ? 'New Upload' : 'নতুন আপলোড'}
                    </p>
                    <p className="text-[21px] sm:text-[23px] font-bold leading-[1.18] text-[#181B24] mt-0.5 truncate">
                      {slide.name}
                    </p>
                    <p className="mt-1 flex items-baseline gap-2 text-[14px] font-bold text-[#181B24] tabular-nums">
                      <span>{fmtPrice(slide.price)}</span>
                      <span className="text-[12px] font-medium text-[#3F3A1F]">
                        {slide.unit}
                      </span>
                    </p>
                  </div>
                  <div className="w-[132px] h-[96px] rounded-[18px] overflow-hidden shrink-0 shadow-[0_6px_14px_rgba(24,27,36,0.12)] bg-[#E5F2FD]">
                    <ProductImage
                      src={slide.imageUrls?.[0] ?? slide.imageUrl ?? PRODUCT_IMAGE_MAP[slide.id]}
                      alt={slide.name}
                      fishColor={slide.fishColor}
                      className="w-full h-full object-cover"
                      fallbackClassName="w-24 h-14 mx-auto my-auto"
                    />
                  </div>
                </button>
              ))}
            </div>

            {/* Carousel Dots */}
            {recentSlides.length > 1 && (
              <div className="flex items-center justify-center gap-1.5 mt-2.5">
                {recentSlides.map((slide, idx) => (
                  <button
                    key={slide.id}
                    type="button"
                    aria-label={`${slide.name} দেখুন`}
                    onClick={() => scrollToSlide(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === activeSlide ? 'w-5' : 'w-1.5 bg-slate-300'
                    }`}
                    style={
                      idx === activeSlide ? { backgroundColor: settings.primaryColor } : undefined
                    }
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* 3. Admin-Customized Categories — Equal Width Across Full App */}
        {homeCategories.length > 0 && (
          <section className="mt-4" aria-label={isEn ? 'Fish Categories' : 'মাছের ক্যাটাগরি'}>
            <div className="flex items-center justify-between mb-2.5">
              <h2 className="text-[16px] font-bold text-[#181B24]">
                {isEn ? 'Categories' : 'ক্যাটাগরি'}
              </h2>
              {selectedCategoryId && (
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId(null)}
                  className="text-[12px] font-bold hover:opacity-80"
                  style={{ color: settings.primaryColor }}
                >
                  {isEn ? 'Show all' : 'সব দেখান'}
                </button>
              )}
            </div>

            {homeCategories.length <= 5 ? (
              <div
                className="grid gap-2.5 w-full"
                style={{
                  gridTemplateColumns: `repeat(${homeCategories.length}, minmax(0, 1fr))`,
                }}
              >
                {homeCategories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setSelectedCategoryId((prev) => (prev === cat.id ? null : cat.id))
                      }
                      className="flex flex-col items-center w-full min-w-0 group focus:outline-none"
                    >
                      <span
                        className={`w-full max-w-[82px] aspect-square rounded-[20px] overflow-hidden flex items-center justify-center transition-all duration-200 shadow-[0_3px_10px_rgba(15,23,42,0.06)] ${
                          active
                            ? 'outline-2 outline-offset-2 scale-[0.96]'
                            : 'group-hover:scale-[1.03]'
                        }`}
                        style={{
                          backgroundColor: cat.bgColor,
                          ...(active ? { outlineColor: settings.primaryColor } : {}),
                        }}
                      >
                        {cat.logoUrl ? (
                          <ProductImage
                            src={cat.logoUrl}
                            alt={cat.name}
                            fishColor={cat.fishColor}
                            className="w-full h-full object-cover"
                            fallbackClassName="w-10 h-6"
                          />
                        ) : (
                          <FishIcon color={cat.fishColor} className="w-10 h-6" />
                        )}
                      </span>
                      <span
                        className="mt-1.5 text-[12px] font-semibold leading-tight text-center truncate w-full px-0.5"
                        style={{ color: active ? settings.primaryColor : '#1E2430' }}
                      >
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {homeCategories.map((cat) => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setSelectedCategoryId((prev) => (prev === cat.id ? null : cat.id))
                      }
                      className="flex flex-col items-center shrink-0 w-[19%] min-w-[68px] group focus:outline-none"
                    >
                      <span
                        className={`w-full aspect-square rounded-[20px] overflow-hidden flex items-center justify-center transition-all duration-200 shadow-[0_3px_10px_rgba(15,23,42,0.06)] ${
                          active
                            ? 'outline-2 outline-offset-2 scale-[0.96]'
                            : 'group-hover:scale-[1.03]'
                        }`}
                        style={{
                          backgroundColor: cat.bgColor,
                          ...(active ? { outlineColor: settings.primaryColor } : {}),
                        }}
                      >
                        {cat.logoUrl ? (
                          <ProductImage
                            src={cat.logoUrl}
                            alt={cat.name}
                            fishColor={cat.fishColor}
                            className="w-full h-full object-cover"
                            fallbackClassName="w-10 h-6"
                          />
                        ) : (
                          <FishIcon color={cat.fishColor} className="w-10 h-6" />
                        )}
                      </span>
                      <span
                        className="mt-1.5 text-[12px] font-semibold leading-tight text-center truncate w-full"
                        style={{ color: active ? settings.primaryColor : '#1E2430' }}
                      >
                        {cat.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 4. All Products Section */}
        <div className="flex items-center justify-between mt-5 mb-3">
          <h2 className="text-[19px] font-bold text-[#181B24] leading-tight">
            {selectedCategoryId
              ? categories.find((c) => c.id === selectedCategoryId)?.name ??
                (isEn ? 'All Products' : 'সব পণ্য')
              : searchQuery.trim()
                ? isEn
                  ? 'Search Results'
                  : 'খোঁজার ফলাফল'
                : isEn
                  ? 'All Products'
                  : 'সব পণ্য'}
          </h2>
          <span className="text-[12px] font-semibold text-[#64748B] tabular-nums">
            {isEn
              ? `${visibleProducts.length} items`
              : `${toBengaliNumber(visibleProducts.length)}টি পণ্য`}
          </span>
        </div>

        {/* All Products 2-Column Grid with Smooth Scroll-Reveal Transition */}
        {visibleProducts.length === 0 ? (
          <div className="bg-white rounded-[22px] p-8 text-center shadow-[0_4px_18px_rgba(0,0,0,0.03)]">
            <FishIcon color="#CBD5E1" className="w-16 h-10 mx-auto mb-2" />
            <p className="text-[14px] font-semibold text-[#181B24]">
              {isEn ? 'No fish found' : 'কোনো মাছ পাওয়া যায়নি'}
            </p>
            <p className="text-[12px] text-[#7A8292] mt-1">
              {isEn
                ? 'Try a different name or category.'
                : 'অন্য নাম বা ক্যাটাগরি দিয়ে চেষ্টা করুন।'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3.5">
            {visibleProducts.map((product, idx) => {
              const outOfStock = product.stock <= 0;
              const isVisible = idx < 2 || Boolean(revealedIds[product.id]);
              return (
                <article
                  key={product.id}
                  data-product-id={product.id}
                  ref={(el) => {
                    productRefs.current[product.id] = el;
                  }}
                  style={{ transitionDelay: `${(idx % 2) * 65}ms` }}
                  className={`product-reveal ${isVisible ? 'is-visible' : ''} bg-white rounded-[22px] overflow-hidden shadow-[0_4px_16px_rgba(15,23,42,0.05)] hover:shadow-[0_10px_24px_rgba(15,23,42,0.09)] flex flex-col`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="relative w-full h-[132px] overflow-hidden flex items-center justify-center transition hover:brightness-[0.98] focus:outline-none"
                    style={{ backgroundColor: product.bgColor }}
                  >
                    <ProductImage
                      src={product.imageUrls?.[0] ?? product.imageUrl ?? PRODUCT_IMAGE_MAP[product.id]}
                      alt={product.name}
                      fishColor={product.fishColor}
                      className={`w-full h-full object-cover ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                      fallbackClassName="w-[96px] h-[60px]"
                    />
                    {outOfStock ? (
                      <span className="absolute inset-x-0 bottom-0 bg-[#181B24]/80 text-white text-[11px] font-bold py-1 text-center">
                        {isEn ? 'Out of Stock' : 'স্টক শেষ'}
                      </span>
                    ) : product.discountPercent ? (
                      <span className="absolute top-2.5 left-2.5 rounded-full bg-[#FF7A00] text-[#111827] text-[11px] font-bold px-2.5 py-0.5 leading-tight tabular-nums shadow-xs">
                        -{product.discountPercent}%
                      </span>
                    ) : null}
                  </button>

                  <div className="p-3.5 flex flex-col flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectProduct(product.id)}
                      className="text-left focus:outline-none"
                    >
                      <h3 className="text-[15px] font-bold text-[#181B24] leading-snug truncate">
                        {product.name}
                      </h3>
                      <p className="text-[12px] text-[#7A8292] mt-0.5">
                        {outOfStock
                          ? isEn
                            ? 'Currently out of stock'
                            : 'বর্তমানে স্টক শেষ'
                          : product.unit}
                      </p>
                    </button>

                    <div className="mt-3 pt-1 flex items-end justify-between gap-1.5">
                      <div className="flex items-baseline gap-1 min-w-0">
                        <span
                          className="text-[17px] font-bold leading-none tabular-nums"
                          style={{ color: outOfStock ? '#94A3B8' : settings.primaryColor }}
                        >
                          {fmtPrice(product.price, product.useLatinPrice)}
                        </span>
                        {product.originalPrice > product.price && (
                          <span className="text-[11px] text-[#8C93A0] line-through leading-none tabular-nums truncate">
                            {fmtPrice(product.originalPrice, product.useLatinPrice)}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onQuickAdd(product)}
                        aria-label={
                          isEn ? `Add ${product.name} to cart` : `${product.name} কার্টে যোগ করুন`
                        }
                        className="w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 hover:opacity-90 active:scale-95 disabled:bg-slate-300 disabled:cursor-not-allowed transition"
                        style={
                          outOfStock
                            ? undefined
                            : { backgroundColor: settings.primaryColor, color: headerInk }
                        }
                      >
                        <Plus className="w-5 h-5" strokeWidth={2.5} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
