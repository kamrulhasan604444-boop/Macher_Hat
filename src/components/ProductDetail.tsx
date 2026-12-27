import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, Heart, MessageCircle, Phone, Star, Truck } from 'lucide-react';
import type {
  AppLanguage,
  CutOption,
  Product,
  RatingEntry,
  ShopSettings,
  SizeVariant,
} from '../types';
import {
  DEFAULT_CUT_OPTIONS,
  PRODUCT_IMAGE_MAP,
  formatPrice,
  getContrastText,
  toBengaliNumber,
  toWhatsAppDigits,
} from '../data/initialData';
import { ProductImage } from './ProductImage';

interface ProductDetailProps {
  product: Product;
  settings: ShopSettings;
  isWishlisted: boolean;
  language?: AppLanguage;
  productRating?: RatingEntry;
  onRateProduct?: (productId: string, stars: number, comment?: string) => void;
  onBack?: () => void;
  showBackButton?: boolean;
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, size: string, cut: CutOption, unitPrice: number) => void;
}

export function ProductDetail({
  product,
  settings,
  isWishlisted,
  language = 'bn',
  productRating,
  onRateProduct,
  onBack,
  showBackButton = true,
  onToggleWishlist,
  onAddToCart,
}: ProductDetailProps) {
  const isEn = language === 'en';
  const fmtPrice = (amt: number) => formatPrice(amt, isEn);
  const btnInk = getContrastText(settings.primaryColor);
  const galleryRef = useRef<HTMLDivElement | null>(null);
  const [activePhotoIdx, setActivePhotoIdx] = useState(0);
  const [ratingComment, setRatingComment] = useState(productRating?.comment ?? '');
  const [ratingSavedNotice, setRatingSavedNotice] = useState(false);

  const cutOptions = useMemo(
    () =>
      settings.cutOptions && settings.cutOptions.length > 0
        ? settings.cutOptions
        : DEFAULT_CUT_OPTIONS,
    [settings.cutOptions]
  );

  const galleryImages = useMemo<string[]>(() => {
    if (product.imageUrls && product.imageUrls.length > 0) {
      return product.imageUrls.filter(Boolean).slice(0, 4);
    }
    const single = product.imageUrl ?? PRODUCT_IMAGE_MAP[product.id];
    return single ? [single] : [];
  }, [product.id, product.imageUrl, product.imageUrls]);

  const sizeOptions = useMemo<SizeVariant[]>(() => {
    if (product.sizeVariants && product.sizeVariants.length > 0) {
      return product.sizeVariants;
    }
    return [
      {
        label: product.unit || '১ কেজি',
        price: product.price,
        originalPrice: product.originalPrice,
      },
      {
        label: '৫০০ গ্রাম',
        price: Math.round(product.price * 0.5),
        originalPrice: Math.round(product.originalPrice * 0.5),
      },
    ];
  }, [product.originalPrice, product.price, product.sizeVariants, product.unit]);

  const [selectedSizeIdx, setSelectedSizeIdx] = useState(0);
  const [selectedCutIdx, setSelectedCutIdx] = useState(0);

  useEffect(() => {
    setSelectedSizeIdx(0);
    setSelectedCutIdx(0);
    setActivePhotoIdx(0);
    setRatingComment(productRating?.comment ?? '');
    setRatingSavedNotice(false);
    if (galleryRef.current) {
      galleryRef.current.scrollTo({ left: 0 });
    }
  }, [product.id, productRating?.comment]);

  const activeVariant = sizeOptions[selectedSizeIdx] ?? sizeOptions[0];
  const activeCut = cutOptions[selectedCutIdx] ?? cutOptions[0];
  const cutDelta = Number(activeCut?.priceDelta ?? 0);
  const selectedCutLabel = isEn
    ? activeCut?.labelEn || activeCut?.label || 'Whole'
    : activeCut?.label || 'আস্ত মাছ';
  const basePrice = activeVariant?.price ?? product.price;
  const displayPrice = Math.max(1, basePrice + cutDelta);
  const baseComputedOriginal =
    product.discountPercent && product.discountPercent > 0
      ? Math.round(basePrice / (1 - product.discountPercent / 100))
      : basePrice;
  const baseOriginal =
    activeVariant?.originalPrice && activeVariant.originalPrice > basePrice
      ? activeVariant.originalPrice
      : baseComputedOriginal;
  const displayOriginalPrice = baseOriginal > basePrice ? baseOriginal + cutDelta : displayPrice;
  const selectedSizeLabel = activeVariant?.label ?? (product.unit || '১ কেজি');
  const outOfStock = product.stock <= 0;

  const handleGalleryScroll = () => {
    const container = galleryRef.current;
    if (!container || container.clientWidth === 0) return;
    const idx = Math.round(container.scrollLeft / container.clientWidth);
    if (idx !== activePhotoIdx && idx >= 0 && idx < galleryImages.length) {
      setActivePhotoIdx(idx);
    }
  };

  const scrollToPhoto = (idx: number) => {
    setActivePhotoIdx(idx);
    const container = galleryRef.current;
    if (container) {
      container.scrollTo({
        left: idx * container.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const waMessage = encodeURIComponent(
    `আসসালামু আলাইকুম, আমি "${product.name}" (${selectedSizeLabel}, ${activeCut?.label ?? selectedCutLabel}) অর্ডার করতে চাই। দাম: ৳${displayPrice}`
  );
  const waHref = `https://wa.me/${toWhatsAppDigits(settings.whatsappNumber || settings.shopPhone)}?text=${waMessage}`;
  const telHref = `tel:${(settings.shopPhone || '01700000000').replace(/\s+/g, '')}`;

  return (
    <div className="flex flex-col min-h-full bg-white">
      {/* Studio Photo Swipeable Gallery Header */}
      <div
        className="relative overflow-hidden min-h-[260px] sm:min-h-[285px] flex items-center justify-center"
        style={{ backgroundColor: product.bgColor }}
      >
        {galleryImages.length > 0 ? (
          <div
            ref={galleryRef}
            onScroll={handleGalleryScroll}
            className="w-full h-[285px] flex overflow-x-auto snap-x snap-mandatory no-scrollbar"
          >
            {galleryImages.map((src, idx) => (
              <div key={idx} className="w-full h-full shrink-0 snap-center">
                <ProductImage
                  src={src}
                  alt={`${product.name} ${idx + 1}`}
                  fishColor={product.fishColor}
                  className={`w-full h-[285px] object-cover ${outOfStock ? 'opacity-55 grayscale' : ''}`}
                  fallbackClassName="w-[210px] h-[132px] mx-auto my-auto"
                />
              </div>
            ))}
          </div>
        ) : (
          <ProductImage
            src={undefined}
            alt={product.name}
            fishColor={product.fishColor}
            className={`w-full h-[285px] object-cover ${outOfStock ? 'opacity-55 grayscale' : ''}`}
            fallbackClassName="w-[210px] h-[132px]"
          />
        )}

        {/* Top Floating Buttons */}
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
          {showBackButton && onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label="পেছনে যান"
              className="pointer-events-auto w-11 h-11 rounded-full bg-white/95 shadow-[0_4px_14px_rgba(15,23,42,0.12)] flex items-center justify-center text-[#181B24] hover:bg-white active:scale-95 transition"
            >
              <ChevronLeft className="w-5 h-5" strokeWidth={2.4} />
            </button>
          ) : (
            <span className="w-11 h-11 rounded-full bg-white/95 shadow-[0_4px_14px_rgba(15,23,42,0.12)] flex items-center justify-center text-[#181B24]">
              <ChevronLeft className="w-5 h-5" strokeWidth={2.4} />
            </span>
          )}

          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label="পছন্দের তালিকায় রাখুন"
            className="pointer-events-auto w-11 h-11 rounded-full bg-white/95 shadow-[0_4px_14px_rgba(15,23,42,0.12)] flex items-center justify-center text-[#E11D48] hover:bg-rose-50 active:scale-95 transition"
          >
            <Heart
              className="w-5 h-5"
              strokeWidth={2.2}
              fill={isWishlisted ? '#E11D48' : 'none'}
            />
          </button>
        </div>

        {/* Multi-photo indicator dots */}
        {galleryImages.length > 1 && (
          <div className="absolute bottom-10 left-1/2 -translate-x-1/2 flex items-center gap-1.5 bg-black/35 backdrop-blur-xs px-2.5 py-1 rounded-full">
            {galleryImages.map((_, idx) => (
              <button
                key={idx}
                type="button"
                aria-label={`ছবি ${idx + 1} দেখুন`}
                onClick={() => scrollToPhoto(idx)}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activePhotoIdx ? 'w-4 bg-[#FFD447]' : 'w-1.5 bg-white/75'
                }`}
              />
            ))}
          </div>
        )}

        {outOfStock && (
          <span className="absolute bottom-10 px-4 py-1.5 rounded-full bg-[#181B24]/85 text-white text-[13px] font-bold">
            {isEn ? 'Out of Stock' : 'স্টক শেষ'}
          </span>
        )}
      </div>

      {/* Rounded White Bottom Sheet */}
      <div className="flex-1 bg-white rounded-t-[32px] -mt-7 relative px-5 pt-6 pb-6 flex flex-col shadow-[0_-8px_28px_rgba(15,23,42,0.06)] animate-sheet-up">
        <div className="flex items-start justify-between gap-2">
          <h1 className="text-[24px] font-bold text-[#181B24] leading-tight">
            {product.name}
          </h1>
          <span className="text-[12px] font-medium text-[#64748B] whitespace-nowrap pt-1">
            {outOfStock
              ? isEn
                ? 'No stock'
                : 'স্টক নেই'
              : isEn
                ? `Stock: ${product.stock} kg`
                : `স্টক: ${toBengaliNumber(product.stock)} কেজি`}
          </span>
        </div>

        <div className="mt-1.5 flex items-baseline gap-2.5">
          <span
            className="text-[28px] font-bold leading-none tabular-nums"
            style={{ color: outOfStock ? '#94A3B8' : settings.primaryColor }}
          >
            {fmtPrice(displayPrice)}
          </span>
          {displayOriginalPrice > displayPrice && (
            <span className="text-[15px] text-[#8C93A0] line-through leading-none tabular-nums">
              {fmtPrice(displayOriginalPrice)}
            </span>
          )}
        </div>

        {product.description && (
          <p className="mt-3 text-[13.5px] leading-relaxed text-[#475569]">
            {product.description}
          </p>
        )}

        {/* Dynamic Size Selector */}
        <div className="mt-5">
          <h2 className="text-[15px] font-bold text-[#181B24]">
            {isEn ? 'Size & Price' : 'সাইজ ও দাম'}
          </h2>
          <div className="flex flex-wrap gap-2.5 mt-2.5">
            {sizeOptions.map((variant, idx) => {
              const active = idx === selectedSizeIdx;
              return (
                <button
                  key={`${variant.label}-${idx}`}
                  type="button"
                  onClick={() => setSelectedSizeIdx(idx)}
                  className={`min-h-[46px] px-4 py-1.5 rounded-[14px] text-[13px] font-bold transition active:scale-95 whitespace-nowrap shrink-0 flex flex-col items-center justify-center leading-tight ${
                    active ? 'shadow-sm' : 'bg-[#F1F3F6] text-[#181B24] hover:bg-[#E5E9EF]'
                  }`}
                  style={
                    active
                      ? { backgroundColor: settings.primaryColor, color: btnInk }
                      : undefined
                  }
                >
                  <span>{variant.label}</span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums mt-0.5 ${
                      active ? 'opacity-90' : 'text-[#64748B]'
                    }`}
                  >
                    {fmtPrice(variant.price)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Dynamic Cut Option Selector with Admin-Controlled Rate Adjustment */}
        <div className="mt-5">
          <h2 className="text-[15px] font-bold text-[#181B24]">
            {isEn ? 'How should we prepare it?' : 'মাছ কীভাবে নিবেন? (কাটার ধরন)'}
          </h2>
          <div className="flex flex-wrap gap-2.5 mt-2.5">
            {cutOptions.map((cut, idx) => {
              const active = selectedCutIdx === idx;
              const delta = Number(cut.priceDelta ?? 0);
              const deltaLabel =
                delta === 0
                  ? isEn
                    ? 'Free'
                    : 'ফ্রি'
                  : delta > 0
                    ? `+${fmtPrice(delta)}`
                    : `-${fmtPrice(Math.abs(delta))}`;
              return (
                <button
                  key={cut.id}
                  type="button"
                  onClick={() => setSelectedCutIdx(idx)}
                  className={`min-h-[48px] px-4 py-1.5 rounded-[14px] text-[13px] font-bold transition active:scale-95 whitespace-nowrap shrink-0 flex flex-col items-center justify-center leading-tight ${
                    active ? 'shadow-sm' : 'bg-[#F1F3F6] text-[#181B24] hover:bg-[#E5E9EF]'
                  }`}
                  style={
                    active
                      ? { backgroundColor: settings.primaryColor, color: btnInk }
                      : undefined
                  }
                >
                  <span>{isEn ? cut.labelEn || cut.label : cut.label}</span>
                  <span
                    className={`text-[11px] font-semibold tabular-nums mt-0.5 ${
                      active
                        ? 'opacity-90'
                        : delta < 0
                          ? 'text-emerald-600'
                          : delta > 0
                            ? 'text-[#B45309]'
                            : 'text-[#64748B]'
                    }`}
                  >
                    {deltaLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Delivery Info Strip */}
        <div className="mt-5 rounded-[16px] bg-[#EBF5EC] px-4 py-3 flex items-center gap-3">
          <Truck className="w-5 h-5 text-[#15803D] shrink-0" strokeWidth={2.2} />
          <p className="text-[13px] font-medium text-[#1F2937] leading-snug">
            {settings.deliveryNote}
          </p>
        </div>

        {/* Direct Call & WhatsApp Buttons */}
        <div className="grid grid-cols-2 gap-2.5 mt-3.5">
          <a
            href={telHref}
            className="h-[44px] rounded-[14px] bg-[#F1F4F8] hover:bg-[#E5E9EF] text-[#181B24] text-[13px] font-bold flex items-center justify-center gap-1.5 transition"
          >
            <Phone className="w-4 h-4 shrink-0" style={{ color: settings.primaryColor }} />
            <span>{isEn ? 'Call' : 'কল করুন'}</span>
          </a>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="h-[44px] rounded-[14px] bg-[#E8F8EE] hover:bg-[#D5F2E0] text-[#146C3A] text-[13px] font-bold flex items-center justify-center gap-1.5 transition"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WhatsApp</span>
          </a>
        </div>

        {/* Compact Product Rating Widget */}
        {onRateProduct && (
          <div className="mt-4 rounded-[18px] bg-[#F5F7F9] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-bold text-[#181B24]">
                {isEn ? 'Rate this product' : 'এই মাছটি রেটিং দিন'}
              </h2>
              {productRating && (
                <span className="text-[11px] font-bold text-[#B45309] tabular-nums">
                  {isEn
                    ? `${productRating.stars}/5 saved`
                    : `${toBengaliNumber(productRating.stars)}/৫ সেভ আছে`}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => {
                const filled = (productRating?.stars ?? 0) >= star;
                return (
                  <button
                    key={star}
                    type="button"
                    aria-label={isEn ? `Rate ${star} stars` : `${toBengaliNumber(star)} স্টার`}
                    onClick={() => {
                      onRateProduct(product.id, star, ratingComment.trim() || undefined);
                      setRatingSavedNotice(true);
                      window.setTimeout(() => setRatingSavedNotice(false), 1800);
                    }}
                    className="p-1 active:scale-90 transition"
                  >
                    <Star
                      className={`w-6 h-6 ${
                        filled ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-slate-300'
                      }`}
                      strokeWidth={2}
                    />
                  </button>
                );
              })}
            </div>
            {productRating && (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                  placeholder={isEn ? 'Short review (optional)' : 'সংক্ষিপ্ত মতামত লিখুন (ঐচ্ছিক)'}
                  maxLength={140}
                  className="flex-1 h-[36px] rounded-[10px] bg-white px-3 text-[12px] text-[#181B24] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                />
                <button
                  type="button"
                  onClick={() => {
                    onRateProduct(
                      product.id,
                      productRating.stars,
                      ratingComment.trim() || undefined
                    );
                    setRatingSavedNotice(true);
                    window.setTimeout(() => setRatingSavedNotice(false), 1800);
                  }}
                  className="h-[36px] px-3 rounded-[10px] text-white text-[12px] font-bold shrink-0"
                  style={{ backgroundColor: settings.primaryColor }}
                >
                  {ratingSavedNotice
                    ? isEn
                      ? 'Saved'
                      : 'সেভ'
                    : isEn
                      ? 'Save'
                      : 'জমা'}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Primary Add to Cart CTA */}
        <div className="mt-auto pt-5">
          <button
            type="button"
            disabled={outOfStock}
            onClick={() =>
              onAddToCart(
                product,
                selectedSizeLabel,
                activeCut?.label ?? selectedCutLabel,
                displayPrice
              )
            }
            className="w-full h-[54px] rounded-[18px] text-[17px] font-bold shadow-[0_8px_20px_rgba(0,118,100,0.22)] hover:opacity-95 active:scale-[0.98] disabled:bg-slate-300 disabled:text-white disabled:shadow-none disabled:cursor-not-allowed transition"
            style={
              outOfStock
                ? undefined
                : { backgroundColor: settings.primaryColor, color: btnInk }
            }
          >
            {outOfStock
              ? isEn
                ? 'Out of Stock — Check Later'
                : 'স্টক শেষ — পরে দেখুন'
              : isEn
                ? `Add to Cart · ${fmtPrice(displayPrice)}`
                : `কার্টে রাখুন · ${fmtPrice(displayPrice)}`}
          </button>
        </div>
      </div>
    </div>
  );
}
