import { useRef, useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Globe,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Moon,
  Package,
  Pencil,
  Phone,
  Plus,
  ShoppingBag,
  Star,
  Sun,
  Trash2,
  Truck,
  XCircle,
} from 'lucide-react';
import type {
  AppLanguage,
  AppTheme,
  CartItem,
  Category,
  DeliverySlot,
  Order,
  PaymentMethod,
  Product,
  RatingEntry,
  ShopSettings,
} from '../types';
import {
  DEFAULT_DELIVERY_AREAS,
  DELIVERY_SLOTS,
  ORDER_STEPS,
  PAYMENT_METHODS,
  PRODUCT_IMAGE_MAP,
  formatBengaliCurrency,
  formatPrice,
  getContrastText,
  toBengaliNumber,
  toWhatsAppDigits,
} from '../data/initialData';
import { compressImageToDataUrl } from '../lib/imageUpload';
import { BrandColorRibbon } from './BrandColorRibbon';
import { ProductImage } from './ProductImage';

interface CategoriesTabProps {
  settings: ShopSettings;
  categories: Category[];
  products: Product[];
  onSelectProduct: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function CategoriesTab({
  settings,
  categories,
  products,
  onSelectProduct,
  onQuickAdd,
}: CategoriesTabProps) {
  const [activeCatId, setActiveCatId] = useState<string>('all');

  const filtered =
    activeCatId === 'all'
      ? products
      : products.filter((p) => p.categoryId === activeCatId);

  return (
    <div className="min-h-full bg-[#F5F7F9] pb-24">
      <div
        className="rounded-b-[26px] px-4 pt-6 pb-5 text-white"
        style={{ backgroundColor: settings.primaryColor }}
      >
        <h1 className="text-[22px] font-bold">সকল ক্যাটাগরি</h1>
        <p className="text-[13px] text-white/85 mt-0.5">
          পছন্দের মাছ বেছে নিন ও সরাসরি অর্ডার করুন
        </p>
      </div>

      <div className="px-4 pt-4">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setActiveCatId('all')}
            className={`min-h-[40px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition ${
              activeCatId === 'all' ? 'text-white shadow-sm' : 'bg-white text-[#181B24]'
            }`}
            style={activeCatId === 'all' ? { backgroundColor: settings.primaryColor } : undefined}
          >
            সব মাছ
          </button>
          {categories.map((cat) => {
            const active = activeCatId === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCatId(cat.id)}
                className={`min-h-[40px] px-4 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition ${
                  active ? 'text-white shadow-sm' : 'bg-white text-[#181B24]'
                }`}
                style={active ? { backgroundColor: settings.primaryColor } : undefined}
              >
                {cat.name}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-3.5 mt-4">
          {filtered.map((product) => {
            const outOfStock = product.stock <= 0;
            return (
              <article
                key={product.id}
                className="bg-white rounded-[22px] overflow-hidden shadow-[0_4px_16px_rgba(15,23,42,0.05)] flex flex-col"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product.id)}
                  className="relative w-full h-[120px] overflow-hidden flex items-center justify-center"
                  style={{ backgroundColor: product.bgColor }}
                >
                  <ProductImage
                    src={product.imageUrl ?? PRODUCT_IMAGE_MAP[product.id]}
                    alt={product.name}
                    fishColor={product.fishColor}
                    className={`w-full h-full object-cover ${outOfStock ? 'opacity-50 grayscale' : ''}`}
                    fallbackClassName="w-20 h-12"
                  />
                  {outOfStock ? (
                    <span className="absolute inset-x-0 bottom-0 bg-[#181B24]/80 text-white text-[10px] font-bold py-0.5 text-center">
                      স্টক শেষ
                    </span>
                  ) : product.discountPercent ? (
                    <span className="absolute top-2 left-2 rounded-full bg-[#FF7A00] text-[#111827] text-[10px] font-bold px-2 py-0.5 tabular-nums">
                      -{product.discountPercent}%
                    </span>
                  ) : null}
                </button>
                <div className="p-3 flex flex-col flex-1">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product.id)}
                    className="text-left"
                  >
                    <h3 className="text-[14px] font-bold text-[#181B24] truncate">{product.name}</h3>
                    <p className="text-[11px] text-[#7A8292]">
                      {outOfStock ? 'স্টক নেই' : product.unit}
                    </p>
                  </button>
                  <div className="mt-2.5 flex items-center justify-between">
                    <span
                      className="text-[16px] font-bold tabular-nums"
                      style={{ color: outOfStock ? '#94A3B8' : settings.primaryColor }}
                    >
                      {formatBengaliCurrency(product.price, false)}
                    </span>
                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      aria-label={`${product.name} যোগ করুন`}
                      className="w-9 h-9 rounded-[12px] text-white flex items-center justify-center active:scale-95 disabled:bg-slate-300 disabled:cursor-not-allowed transition"
                      style={outOfStock ? undefined : { backgroundColor: settings.primaryColor }}
                    >
                      <Plus className="w-4 h-4" strokeWidth={2.5} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface SavedCustomerAddress {
  name: string;
  phone: string;
  address: string;
}

interface CartTabProps {
  settings: ShopSettings;
  cart: CartItem[];
  savedAddress?: SavedCustomerAddress;
  language?: AppLanguage;
  onUpdateQty: (cartItemId: string, delta: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  onPlaceOrder: (details: {
    customerName: string;
    phone: string;
    address: string;
    paymentMethod: PaymentMethod;
    paymentTrxId?: string;
    deliverySlot: DeliverySlot;
    deliveryArea: string;
    deliveryFee: number;
  }) => void;
  onGoHome: () => void;
}

export function CartTab({
  settings,
  cart,
  savedAddress,
  language = 'bn',
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
  onGoHome,
}: CartTabProps) {
  const isEn = language === 'en';
  const fmtNum = (val: number | string) => (isEn ? String(val) : toBengaliNumber(val));
  const fmtCurr = (amt: number) =>
    isEn ? `৳${amt.toLocaleString('en-IN')}` : formatBengaliCurrency(amt);
  const fmtPrice = (amt: number) => formatPrice(amt, isEn);
  const headerInk = getContrastText(settings.primaryColor);
  const isLightHeader = headerInk === '#181B24';

  const deliveryAreas =
    settings.deliveryAreas && settings.deliveryAreas.length > 0
      ? settings.deliveryAreas
      : DEFAULT_DELIVERY_AREAS;

  const [customerName, setCustomerName] = useState(savedAddress?.name || 'কামরুল হাসান');
  const [phone, setPhone] = useState(savedAddress?.phone || '01700-123456');
  const [address, setAddress] = useState(
    savedAddress?.address || `সদর রোড, ${settings.deliveryLocation}`
  );
  const [selectedAreaId, setSelectedAreaId] = useState(deliveryAreas[0]?.id ?? 'sadar');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [paymentTrxId, setPaymentTrxId] = useState('');
  const [deliverySlot, setDeliverySlot] = useState<DeliverySlot>('সকাল (৮–১১টা)');
  const [orderPlaced, setOrderPlaced] = useState(false);

  const activeArea =
    deliveryAreas.find((a) => a.id === selectedAreaId) ?? deliveryAreas[0];
  const subtotal = cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const deliveryFee = cart.length > 0 ? Math.max(0, Number(activeArea?.charge ?? 60)) : 0;
  const total = subtotal + deliveryFee;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || !customerName.trim() || !phone.trim() || !address.trim()) return;
    onPlaceOrder({
      customerName: customerName.trim(),
      phone: phone.trim(),
      address: address.trim(),
      paymentMethod,
      paymentTrxId: paymentMethod !== 'cod' ? paymentTrxId.trim() : undefined,
      deliverySlot,
      deliveryArea: activeArea?.name ?? settings.deliveryLocation,
      deliveryFee,
    });
    setPaymentTrxId('');
    setOrderPlaced(true);
  };

  if (orderPlaced) {
    return (
      <div className="min-h-full bg-[#F5F7F9] flex flex-col items-center justify-center px-6 text-center pb-24">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center text-white mb-4 shadow-md"
          style={{ backgroundColor: settings.primaryColor }}
        >
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h2 className="text-[22px] font-bold text-[#181B24]">
          {isEn ? 'Order placed!' : 'অর্ডার সফল হয়েছে!'}
        </h2>
        <p className="text-[14px] text-[#64748B] mt-2 leading-relaxed">
          {isEn
            ? 'Your order has been received. Track live updates from the Orders tab.'
            : 'আপনার অর্ডারটি অ্যাডমিন প্যানেলে চলে গেছে। অর্ডার ট্যাব থেকে লাইভ অগ্রগতি দেখতে পারবেন।'}
        </p>
        <button
          type="button"
          onClick={() => {
            setOrderPlaced(false);
            onGoHome();
          }}
          className="mt-6 h-[48px] px-7 rounded-[16px] text-white text-[15px] font-bold"
          style={{ backgroundColor: settings.primaryColor }}
        >
          {isEn ? 'Back to Home' : 'হোমে ফিরে যান'}
        </button>
      </div>
    );
  }

  const activeMobileNumber =
    paymentMethod === 'bkash' ? settings.bkashNumber : settings.nagadNumber;

  return (
    <div className="min-h-full bg-[#F5F7F9] pb-24">
      <div
        className="rounded-b-[26px] overflow-hidden"
        style={{ backgroundColor: settings.primaryColor, color: headerInk }}
      >
        {settings.showColorRibbon !== false && <BrandColorRibbon compact />}
        <div className="px-4 pt-5 pb-5">
          <h1 className="text-[22px] font-bold">{isEn ? 'Your Cart' : 'আপনার কার্ট'}</h1>
          <p
            className={`text-[13px] mt-0.5 tabular-nums ${
              isLightHeader ? 'text-[#181B24]/80' : 'text-white/85'
            }`}
          >
            {isEn
              ? `${cart.reduce((s, i) => s + i.quantity, 0)} items total`
              : `মোট ${toBengaliNumber(cart.reduce((s, i) => s + i.quantity, 0))}টি আইটেম`}
          </p>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-3">
        {cart.length === 0 ? (
          <div className="bg-white rounded-[24px] p-8 text-center mt-4 shadow-[0_4px_16px_rgba(0,0,0,0.04)]">
            <ShoppingBag className="w-12 h-12 mx-auto text-slate-300 mb-3" />
            <p className="text-[16px] font-bold text-[#181B24]">
              {isEn ? 'Your cart is empty' : 'আপনার কার্ট খালি'}
            </p>
            <p className="text-[13px] text-[#7A8292] mt-1">
              {isEn ? 'Add fresh fish from the home screen.' : 'হোম পেজ থেকে তাজা মাছ যোগ করুন।'}
            </p>
            <button
              type="button"
              onClick={onGoHome}
              className="mt-5 h-[44px] px-6 rounded-[14px] text-white text-[14px] font-bold"
              style={{ backgroundColor: settings.primaryColor }}
            >
              {isEn ? 'Browse Fish' : 'মাছ দেখুন'}
            </button>
          </div>
        ) : (
          <>
            {cart.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-[20px] p-3.5 shadow-[0_4px_14px_rgba(15,23,42,0.04)] flex items-center gap-3"
              >
                <div
                  className="w-16 h-16 rounded-[16px] overflow-hidden flex items-center justify-center shrink-0"
                  style={{ backgroundColor: item.bgColor }}
                >
                  <ProductImage
                    src={item.imageUrl ?? PRODUCT_IMAGE_MAP[item.productId]}
                    alt={item.name}
                    fishColor={item.fishColor}
                    className="w-full h-full object-cover"
                    fallbackClassName="w-11 h-7"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-[15px] font-bold text-[#181B24] truncate">{item.name}</h3>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      aria-label="মুছুন"
                      className="text-slate-400 hover:text-rose-500 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <p className="text-[12px] text-[#7A8292]">
                    {item.size} · {item.cut}
                  </p>
                  <div className="mt-2 flex items-center justify-between">
                    <span
                      className="text-[15px] font-bold tabular-nums"
                      style={{ color: settings.primaryColor }}
                    >
                      {fmtPrice(item.unitPrice * item.quantity)}
                    </span>
                    <div className="flex items-center gap-1.5 bg-[#F1F3F6] rounded-[12px] p-1">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, -1)}
                        aria-label={isEn ? 'Decrease' : 'কমান'}
                        className="w-7 h-7 rounded-[8px] bg-white flex items-center justify-center text-[#181B24] shadow-xs"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-[13px] font-bold tabular-nums">
                        {fmtNum(item.quantity)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, 1)}
                        aria-label={isEn ? 'Increase' : 'বাড়ান'}
                        className="w-7 h-7 rounded-[8px] text-white flex items-center justify-center"
                        style={{ backgroundColor: settings.primaryColor }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            <form
              onSubmit={handleSubmit}
              className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] space-y-3.5"
            >
              <h2 className="text-[15px] font-bold text-[#181B24]">
                {isEn ? 'Delivery Area' : 'ডেলিভারি এলাকা'}
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {deliveryAreas.map((area) => {
                  const active = activeArea?.id === area.id;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => setSelectedAreaId(area.id)}
                      className={`rounded-[12px] px-3 py-2 text-left transition border ${
                        active
                          ? 'border-transparent shadow-xs'
                          : 'bg-[#F5F7F9] text-[#181B24] border-transparent hover:bg-[#EAEFF4]'
                      }`}
                      style={
                        active
                          ? { backgroundColor: settings.primaryColor, color: headerInk }
                          : undefined
                      }
                    >
                      <span className="block text-[12px] font-bold truncate">{area.name}</span>
                      <span
                        className={`block text-[11px] font-semibold tabular-nums mt-0.5 ${
                          active ? 'opacity-90' : 'text-[#64748B]'
                        }`}
                      >
                        {fmtCurr(area.charge)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <h2 className="text-[15px] font-bold text-[#181B24] pt-1">
                {isEn ? 'Delivery Slot' : 'ডেলিভারি সময়'}
              </h2>
              <div className="grid grid-cols-1 gap-2">
                {DELIVERY_SLOTS.map((slot) => {
                  const active = deliverySlot === slot;
                  return (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => setDeliverySlot(slot)}
                      className={`h-[40px] rounded-[12px] px-3.5 flex items-center justify-between text-[13px] font-bold transition ${
                        active
                          ? 'text-white'
                          : 'bg-[#F5F7F9] text-[#181B24] hover:bg-[#EAEFF4]'
                      }`}
                      style={active ? { backgroundColor: settings.primaryColor } : undefined}
                    >
                      <span className="flex items-center gap-2">
                        <Clock className="w-4 h-4 shrink-0" />
                        {slot}
                      </span>
                      {active && <Check className="w-4 h-4 shrink-0" />}
                    </button>
                  );
                })}
              </div>

              <h2 className="text-[15px] font-bold text-[#181B24] pt-1">
                {isEn ? 'Payment Method' : 'পেমেন্ট মাধ্যম'}
              </h2>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((pm) => {
                  const active = paymentMethod === pm.id;
                  return (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setPaymentMethod(pm.id)}
                      className={`rounded-[12px] px-2 py-2.5 text-center transition border ${
                        active
                          ? 'text-white border-transparent shadow-xs'
                          : 'bg-[#F5F7F9] text-[#181B24] border-transparent hover:bg-[#EAEFF4]'
                      }`}
                      style={active ? { backgroundColor: pm.accent } : undefined}
                    >
                      <span className="block text-[12px] font-bold leading-tight">
                        {isEn
                          ? pm.id === 'cod'
                            ? 'Cash On'
                            : pm.id === 'bkash'
                              ? 'bKash'
                              : 'Nagad'
                          : pm.id === 'cod'
                            ? 'ক্যাশ অন'
                            : pm.label}
                      </span>
                      <span
                        className={`block text-[10px] mt-0.5 leading-tight ${
                          active ? 'text-white/90' : 'text-[#64748B]'
                        }`}
                      >
                        {isEn ? (pm.id === 'cod' ? 'Pay later' : 'Send money') : pm.short}
                      </span>
                    </button>
                  );
                })}
              </div>

              {paymentMethod !== 'cod' && (
                <div className="rounded-[14px] bg-[#FFF5F7] border border-rose-100 p-3 space-y-2">
                  <p className="text-[12px] text-[#334155] leading-snug">
                    {paymentMethod === 'bkash'
                      ? isEn
                        ? 'bKash'
                        : 'বিকাশ'
                      : isEn
                        ? 'Nagad'
                        : 'নগদ'}{' '}
                    {isEn ? 'Personal' : 'পার্সোনাল নম্বর'}:{' '}
                    <strong className="tabular-nums text-[#181B24]">{activeMobileNumber}</strong>
                  </p>
                  <input
                    type="text"
                    value={paymentTrxId}
                    onChange={(e) => setPaymentTrxId(e.target.value)}
                    placeholder={isEn ? 'Transaction ID (optional)' : 'ট্রানজেকশন আইডি (ঐচ্ছিক)'}
                    className="w-full h-[38px] rounded-[10px] bg-white px-3 text-[13px] text-[#181B24] border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#D12053]"
                  />
                </div>
              )}

              <h2 className="text-[15px] font-bold text-[#181B24] pt-1">
                {isEn ? 'Delivery Details' : 'ডেলিভারি তথ্য'}
              </h2>
              <input
                type="text"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={isEn ? 'Your name' : 'আপনার নাম'}
                className="w-full h-[42px] rounded-[12px] bg-[#F5F7F9] px-3.5 text-[14px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#007664]"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder={isEn ? 'Phone number' : 'মোবাইল নম্বর'}
                className="w-full h-[42px] rounded-[12px] bg-[#F5F7F9] px-3.5 text-[14px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#007664]"
              />
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={isEn ? 'Full address' : 'পূর্ণ ঠিকানা'}
                className="w-full h-[42px] rounded-[12px] bg-[#F5F7F9] px-3.5 text-[14px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#007664]"
              />

              <div className="pt-2 border-t border-slate-100 space-y-1.5 text-[13px]">
                <div className="flex justify-between text-[#64748B]">
                  <span>{isEn ? 'Subtotal' : 'সাবটোটাল'}</span>
                  <span className="tabular-nums">{fmtCurr(subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#64748B]">
                  <span>{isEn ? 'Delivery Fee' : 'ডেলিভারি চার্জ'}</span>
                  <span className="tabular-nums">{fmtCurr(deliveryFee)}</span>
                </div>
                <div className="flex justify-between text-[16px] font-bold text-[#181B24] pt-1">
                  <span>{isEn ? 'Total' : 'মোট বিল'}</span>
                  <span className="tabular-nums" style={{ color: settings.primaryColor }}>
                    {fmtCurr(total)}
                  </span>
                </div>
              </div>

              <button
                type="submit"
                className="w-full h-[50px] rounded-[16px] text-white text-[16px] font-bold active:scale-[0.98] transition"
                style={{ backgroundColor: settings.primaryColor }}
              >
                {isEn ? 'Confirm Order' : 'অর্ডার নিশ্চিত করুন'}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

interface OrdersTabProps {
  settings: ShopSettings;
  orders: Order[];
  language?: AppLanguage;
  onCancelOrder?: (orderId: string) => void;
}

const PAYMENT_LABEL_MAP: Record<PaymentMethod, { bn: string; en: string }> = {
  cod: { bn: 'ক্যাশ অন ডেলিভারি', en: 'Cash on Delivery' },
  bkash: { bn: 'বিকাশ', en: 'bKash' },
  nagad: { bn: 'নগদ', en: 'Nagad' },
};

const ORDER_STEP_EN: Record<string, string> = {
  pending: 'Placed',
  preparing: 'Preparing',
  on_the_way: 'On the way',
  delivered: 'Delivered',
};

export function OrdersTab({ settings, orders, language = 'bn', onCancelOrder }: OrdersTabProps) {
  const isEn = language === 'en';
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const headerInk = getContrastText(settings.primaryColor);
  const isLightHeader = headerInk === '#181B24';
  const fmtCurr = (amt: number) =>
    isEn ? `৳${amt.toLocaleString('en-IN')}` : formatBengaliCurrency(amt);

  return (
    <div className="min-h-full bg-[#F5F7F9] pb-24">
      <div
        className="rounded-b-[26px] overflow-hidden"
        style={{ backgroundColor: settings.primaryColor, color: headerInk }}
      >
        {settings.showColorRibbon !== false && <BrandColorRibbon compact />}
        <div className="px-4 pt-5 pb-5">
          <h1 className="text-[22px] font-bold">{isEn ? 'My Orders' : 'আমার অর্ডার'}</h1>
          <p
            className={`text-[13px] mt-0.5 tabular-nums ${
              isLightHeader ? 'text-[#181B24]/80' : 'text-white/85'
            }`}
          >
            {isEn
              ? `Live tracking · ${orders.length} orders`
              : `লাইভ ট্র্যাকিং · মোট ${toBengaliNumber(orders.length)}টি অর্ডার`}
          </p>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-3.5">
        {orders.length === 0 ? (
          <div className="bg-white rounded-[22px] p-8 text-center shadow-[0_4px_14px_rgba(15,23,42,0.04)]">
            <Package className="w-10 h-10 mx-auto text-slate-300 mb-2" />
            <p className="text-[15px] font-bold text-[#181B24]">
              {isEn ? 'No orders yet' : 'এখনো কোনো অর্ডার নেই'}
            </p>
          </div>
        ) : (
          orders.map((order) => {
            const isCancelled = order.status === 'cancelled';
            const canCancel =
              Boolean(onCancelOrder) &&
              (order.status === 'pending' || order.status === 'preparing');
            const currentIndex = Math.max(
              0,
              ORDER_STEPS.findIndex((s) => s.id === order.status)
            );
            return (
              <div
                key={order.id}
                className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-10 h-10 rounded-[12px] flex items-center justify-center shrink-0"
                      style={
                        isCancelled
                          ? { backgroundColor: '#FFE4E6', color: '#E11D48' }
                          : { backgroundColor: '#E3F3F1', color: settings.primaryColor }
                      }
                    >
                      {isCancelled ? (
                        <XCircle className="w-5 h-5" />
                      ) : (
                        <Package className="w-5 h-5" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-[15px] font-bold text-[#181B24] truncate">
                        {order.orderNumber}
                      </h3>
                      <p className="text-[11px] text-[#7A8292]">
                        {order.createdAt}
                        {order.deliverySlot ? ` · ${order.deliverySlot}` : ''}
                        {order.deliveryArea ? ` · ${order.deliveryArea}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className="font-bold text-[15px] tabular-nums shrink-0"
                    style={{ color: isCancelled ? '#E11D48' : settings.primaryColor }}
                  >
                    {fmtCurr(order.total)}
                  </span>
                </div>

                <p className="mt-2.5 text-[13px] text-[#475569]">
                  {order.summary}
                  {order.paymentMethod
                    ? ` · ${isEn ? PAYMENT_LABEL_MAP[order.paymentMethod].en : PAYMENT_LABEL_MAP[order.paymentMethod].bn}`
                    : ''}
                </p>

                {isCancelled ? (
                  <div className="mt-3.5 rounded-[14px] bg-[#FFF5F7] border border-rose-200/70 px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-rose-600 flex items-center gap-1.5">
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>{isEn ? 'Order Cancelled' : 'অর্ডারটি বাতিল করা হয়েছে'}</span>
                    </span>
                  </div>
                ) : (
                  /* 4-Step Live Progress Tracker */
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <div className="relative grid grid-cols-4 gap-1">
                      <div className="absolute top-[11px] left-[12.5%] right-[12.5%] h-[3px] bg-slate-200 rounded-full" />
                      <div
                        className="absolute top-[11px] left-[12.5%] h-[3px] rounded-full transition-all"
                        style={{
                          backgroundColor: settings.primaryColor,
                          width: `${(currentIndex / (ORDER_STEPS.length - 1)) * 75}%`,
                        }}
                      />

                      {ORDER_STEPS.map((step, idx) => {
                        const done = idx <= currentIndex;
                        return (
                          <div
                            key={step.id}
                            className="relative flex flex-col items-center text-center"
                          >
                            <span
                              className={`w-[24px] h-[24px] rounded-full flex items-center justify-center z-10 text-[10px] font-bold ${
                                done ? 'text-white' : 'bg-slate-200 text-slate-500'
                              }`}
                              style={done ? { backgroundColor: settings.primaryColor } : undefined}
                            >
                              {done ? (
                                <Check className="w-3.5 h-3.5" strokeWidth={3} />
                              ) : isEn ? (
                                idx + 1
                              ) : (
                                toBengaliNumber(idx + 1)
                              )}
                            </span>
                            <span
                              className={`mt-1.5 text-[10px] leading-tight ${
                                done ? 'font-bold text-[#181B24]' : 'font-medium text-[#94A3B8]'
                              }`}
                            >
                              {isEn ? ORDER_STEP_EN[step.id] ?? step.short : step.short}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Customer Inline Order Cancel */}
                {canCancel && (
                  <div className="mt-3 pt-3 border-t border-slate-100">
                    {confirmCancelId === order.id ? (
                      <div className="flex items-center justify-between gap-2 bg-[#FFF5F7] rounded-[12px] px-3 py-2">
                        <span className="text-[12px] font-semibold text-rose-700">
                          {isEn ? 'Cancel this order?' : 'অর্ডারটি বাতিল করবেন?'}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="h-[30px] px-2.5 rounded-[8px] bg-white border border-slate-200 text-[#475569] text-[11px] font-bold"
                          >
                            {isEn ? 'No' : 'না'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onCancelOrder?.(order.id);
                              setConfirmCancelId(null);
                            }}
                            className="h-[30px] px-2.5 rounded-[8px] bg-rose-600 text-white text-[11px] font-bold"
                          >
                            {isEn ? 'Yes, cancel' : 'হ্যাঁ, বাতিল'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmCancelId(order.id)}
                        className="w-full h-[36px] rounded-[12px] border border-rose-200 text-rose-600 hover:bg-rose-50 text-[12px] font-bold transition"
                      >
                        {isEn ? 'Cancel Order' : 'অর্ডার বাতিল করুন'}
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

interface ProfileTabProps {
  settings: ShopSettings;
  ordersCount: number;
  wishlistCount: number;
  userEmail: string | null;
  userName: string | null;
  customerAvatar: string | null;
  language: AppLanguage;
  theme: AppTheme;
  serviceRating: RatingEntry | null;
  savedAddress: SavedCustomerAddress;
  onChangeLanguage: (lang: AppLanguage) => void;
  onChangeTheme: (theme: AppTheme) => void;
  onUpdateAvatar: (dataUrl: string | null) => void;
  onSaveServiceRating: (stars: number, comment?: string) => void;
  onSaveAddress: (addr: SavedCustomerAddress) => void;
  onGoOrders: () => void;
  onGoHome: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export function ProfileTab({
  settings,
  ordersCount,
  wishlistCount,
  userEmail,
  userName,
  customerAvatar,
  language,
  theme,
  serviceRating,
  savedAddress,
  onChangeLanguage,
  onChangeTheme,
  onUpdateAvatar,
  onSaveServiceRating,
  onSaveAddress,
  onGoOrders,
  onGoHome,
  onSignIn,
  onSignOut,
}: ProfileTabProps) {
  const isEn = language === 'en';
  const fmtNum = (val: number | string) => (isEn ? String(val) : toBengaliNumber(val));
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const [isEditingAddress, setIsEditingAddress] = useState(false);
  const [draftName, setDraftName] = useState(savedAddress.name);
  const [draftPhone, setDraftPhone] = useState(savedAddress.phone);
  const [draftAddress, setDraftAddress] = useState(savedAddress.address);

  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const [draftStars, setDraftStars] = useState<number>(serviceRating?.stars ?? 0);
  const [draftComment, setDraftComment] = useState<string>(serviceRating?.comment ?? '');
  const [ratingJustSaved, setRatingJustSaved] = useState(false);

  const displayName = userName ?? (savedAddress.name || (isEn ? 'Guest User' : 'অতিথি ব্যবহারকারী'));
  const avatarChar = (userName ?? savedAddress.name ?? settings.shopName).slice(0, 2);

  const telHref = `tel:${(settings.shopPhone || '01700000000').replace(/\s+/g, '')}`;
  const waHref = `https://wa.me/${toWhatsAppDigits(
    settings.whatsappNumber || settings.shopPhone
  )}?text=${encodeURIComponent(`আসসালামু আলাইকুম, ${settings.shopName}-এ সাহায্য প্রয়োজন।`)}`;

  const handleAvatarFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingAvatar(true);
    setAvatarError(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      onUpdateAvatar(compressed);
    } catch (err) {
      setAvatarError(
        err instanceof Error
          ? err.message
          : isEn
            ? 'Could not upload photo.'
            : 'ছবি আপলোড করা যায়নি।'
      );
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleOpenEdit = () => {
    setDraftName(savedAddress.name || userName || '');
    setDraftPhone(savedAddress.phone);
    setDraftAddress(savedAddress.address);
    setIsEditingAddress(true);
  };

  const handleSubmitAddress = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveAddress({
      name: draftName.trim(),
      phone: draftPhone.trim(),
      address: draftAddress.trim(),
    });
    setIsEditingAddress(false);
  };

  const handleSaveRating = (e: React.FormEvent) => {
    e.preventDefault();
    if (draftStars < 1) return;
    onSaveServiceRating(draftStars, draftComment.trim() || undefined);
    setRatingJustSaved(true);
    window.setTimeout(() => setRatingJustSaved(false), 2000);
  };

  const headerInk = getContrastText(settings.primaryColor);
  const isLightHeader = headerInk === '#181B24';

  return (
    <div className="min-h-full bg-[#F5F7F9] pb-24">
      <div
        className="rounded-b-[28px] overflow-hidden"
        style={{ backgroundColor: settings.primaryColor, color: headerInk }}
      >
        {settings.showColorRibbon !== false && <BrandColorRibbon compact />}
        <div className="px-4 pt-6 pb-6">
        <div className="flex items-center gap-3.5">
          <div className="relative shrink-0">
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleAvatarFileChange(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              aria-label={isEn ? 'Upload profile photo' : 'প্রোফাইল ছবি আপলোড করুন'}
              className={`w-16 h-16 rounded-full bg-[#FFD447] text-[#181B24] font-bold text-[18px] overflow-hidden flex items-center justify-center ring-2 ${isLightHeader ? 'ring-[#181B24]/25' : 'ring-white/40'} hover:brightness-95 active:scale-95 transition`}
            >
              {customerAvatar ? (
                <img
                  src={customerAvatar}
                  alt={displayName}
                  className="w-full h-full object-cover"
                />
              ) : (
                avatarChar
              )}
            </button>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              disabled={isUploadingAvatar}
              aria-label={isEn ? 'Change photo' : 'ছবি বদলান'}
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-white text-[#181B24] shadow-md flex items-center justify-center hover:bg-slate-100 transition"
            >
              <Camera className="w-3.5 h-3.5" strokeWidth={2.4} />
            </button>
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="text-[20px] font-bold truncate">{displayName}</h1>
            <p
              className={`text-[13px] flex items-center gap-1 mt-0.5 truncate ${isLightHeader ? 'text-[#181B24]/80' : 'text-white/85'}`}
            >
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {userEmail ?? (savedAddress.address || `${settings.deliveryLocation}, বাংলাদেশ`)}
              </span>
            </p>
            <div className="flex items-center gap-3 mt-1">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                className={`text-[11px] font-bold hover:underline ${isLightHeader ? 'text-[#181B24] underline' : 'text-[#FFD447]'}`}
              >
                {isUploadingAvatar
                  ? isEn
                    ? 'Uploading...'
                    : 'আপলোড হচ্ছে...'
                  : customerAvatar
                    ? isEn
                      ? 'Change photo'
                      : 'ছবি বদলান'
                    : isEn
                      ? 'Upload photo'
                      : 'ছবি যোগ করুন'}
              </button>
              {customerAvatar && (
                <button
                  type="button"
                  onClick={() => onUpdateAvatar(null)}
                  className={`text-[11px] font-semibold underline ${isLightHeader ? 'text-[#181B24]/80 hover:text-[#181B24]' : 'text-white/80 hover:text-white'}`}
                >
                  {isEn ? 'Remove' : 'মুছুন'}
                </button>
              )}
            </div>
            {avatarError && (
              <p
                className={`text-[11px] mt-1 font-medium ${isLightHeader ? 'text-[#B91C1C]' : 'text-[#FFD447]'}`}
              >
                {avatarError}
              </p>
            )}
          </div>
        </div>
        </div>
      </div>

      <div className="px-4 pt-4 space-y-3">
        {userEmail ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full h-[46px] rounded-[16px] bg-white border border-slate-200 text-[#181B24] text-[14px] font-bold hover:bg-slate-50 transition"
          >
            {isEn ? 'Sign Out' : 'লগআউট করুন'}
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full h-[48px] rounded-[16px] text-white text-[14px] font-bold hover:opacity-95 transition shadow-sm"
            style={{ backgroundColor: settings.primaryColor }}
          >
            {isEn ? 'Sign in with Google' : 'Google দিয়ে লগইন করুন'}
          </button>
        )}

        {/* Clickable Customer Summary Stats */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onGoOrders}
            className="bg-white rounded-[20px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] text-left hover:bg-slate-50 transition active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <p className="text-[24px] font-bold text-[#181B24] tabular-nums leading-none">
                {fmtNum(ordersCount)}
              </p>
              <Package className="w-5 h-5" style={{ color: settings.primaryColor }} />
            </div>
            <p className="text-[12px] text-[#7A8292] mt-1.5 flex items-center justify-between">
              <span>{isEn ? 'Total Orders' : 'মোট অর্ডার'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </p>
          </button>

          <button
            type="button"
            onClick={onGoHome}
            className="bg-white rounded-[20px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] text-left hover:bg-slate-50 transition active:scale-[0.98]"
          >
            <div className="flex items-center justify-between">
              <p className="text-[24px] font-bold text-[#181B24] tabular-nums leading-none">
                {fmtNum(wishlistCount)}
              </p>
              <Heart className="w-5 h-5 text-rose-500" fill={wishlistCount > 0 ? '#F43F5E' : 'none'} />
            </div>
            <p className="text-[12px] text-[#7A8292] mt-1.5 flex items-center justify-between">
              <span>{isEn ? 'Wishlist' : 'পছন্দের মাছ'}</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </p>
          </button>
        </div>

        {/* App Settings: Language & Light/Dark Theme */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] space-y-3">
          <h2 className="text-[15px] font-bold text-[#181B24]">
            {isEn ? 'App Settings' : 'অ্যাপ সেটিংস'}
          </h2>

          {/* Language Toggle */}
          <div className="flex items-center justify-between gap-3">
            <span className="text-[13px] font-semibold text-[#181B24] flex items-center gap-2">
              <Globe className="w-4 h-4 shrink-0" style={{ color: settings.primaryColor }} />
              <span>{isEn ? 'Language' : 'ভাষা'}</span>
            </span>
            <div className="flex items-center bg-[#F1F3F6] p-1 rounded-[12px] gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onChangeLanguage('bn')}
                className={`h-[30px] px-3 rounded-[9px] text-[12px] font-bold transition ${
                  language === 'bn' ? 'text-white shadow-xs' : 'text-[#64748B]'
                }`}
                style={language === 'bn' ? { backgroundColor: settings.primaryColor } : undefined}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => onChangeLanguage('en')}
                className={`h-[30px] px-3 rounded-[9px] text-[12px] font-bold transition ${
                  language === 'en' ? 'text-white shadow-xs' : 'text-[#64748B]'
                }`}
                style={language === 'en' ? { backgroundColor: settings.primaryColor } : undefined}
              >
                English
              </button>
            </div>
          </div>

          {/* Theme Toggle */}
          <div className="flex items-center justify-between gap-3 pt-2 border-t border-slate-100">
            <span className="text-[13px] font-semibold text-[#181B24] flex items-center gap-2">
              {theme === 'dark' ? (
                <Moon className="w-4 h-4 shrink-0 text-[#FFD447]" />
              ) : (
                <Sun className="w-4 h-4 shrink-0 text-[#F59E0B]" />
              )}
              <span>{isEn ? 'Appearance' : 'থিম মোড'}</span>
            </span>
            <div className="flex items-center bg-[#F1F3F6] p-1 rounded-[12px] gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`h-[30px] px-3 rounded-[9px] text-[12px] font-bold flex items-center gap-1 transition ${
                  theme === 'light' ? 'text-white shadow-xs' : 'text-[#64748B]'
                }`}
                style={theme === 'light' ? { backgroundColor: settings.primaryColor } : undefined}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{isEn ? 'Light' : 'লাইট'}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`h-[30px] px-3 rounded-[9px] text-[12px] font-bold flex items-center gap-1 transition ${
                  theme === 'dark' ? 'text-white shadow-xs' : 'text-[#64748B]'
                }`}
                style={theme === 'dark' ? { backgroundColor: settings.primaryColor } : undefined}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{isEn ? 'Dark' : 'ডার্ক'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Service Rating Card */}
        <form
          onSubmit={handleSaveRating}
          className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[15px] font-bold text-[#181B24] flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" />
              <span>{isEn ? 'Rate Our Service' : 'সার্ভিস রেটিং ও মতামত'}</span>
            </h2>
            {serviceRating && (
              <span className="text-[11px] font-bold text-[#B45309] tabular-nums">
                {isEn
                  ? `${serviceRating.stars}/5 saved`
                  : `${toBengaliNumber(serviceRating.stars)}/৫`}
              </span>
            )}
          </div>
          <p className="text-[12px] text-[#64748B]">
            {isEn
              ? 'How was our fish quality and delivery?'
              : 'আমাদের মাছের মান ও ডেলিভারি কেমন লেগেছে জানান।'}
          </p>
          <div className="flex items-center gap-1.5 py-0.5">
            {[1, 2, 3, 4, 5].map((star) => {
              const active = draftStars >= star;
              return (
                <button
                  key={star}
                  type="button"
                  aria-label={isEn ? `${star} stars` : `${toBengaliNumber(star)} স্টার`}
                  onClick={() => setDraftStars(star)}
                  className="p-1 active:scale-90 transition"
                >
                  <Star
                    className={`w-7 h-7 ${
                      active ? 'text-[#F59E0B] fill-[#F59E0B]' : 'text-slate-300'
                    }`}
                    strokeWidth={1.8}
                  />
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={draftComment}
            onChange={(e) => setDraftComment(e.target.value)}
            placeholder={isEn ? 'Write a short review (optional)' : 'সংক্ষিপ্ত মতামত লিখুন (ঐচ্ছিক)'}
            maxLength={180}
            className="w-full h-[38px] rounded-[12px] bg-[#F5F7F9] px-3 text-[13px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
          />
          <button
            type="submit"
            disabled={draftStars < 1}
            className="w-full h-[40px] rounded-[12px] text-white text-[13px] font-bold disabled:bg-slate-300 disabled:cursor-not-allowed transition"
            style={draftStars < 1 ? undefined : { backgroundColor: settings.primaryColor }}
          >
            {ratingJustSaved
              ? isEn
                ? 'Thank you! Rating saved'
                : 'ধন্যবাদ! রেটিং সেভ হয়েছে'
              : serviceRating
                ? isEn
                  ? 'Update Rating'
                  : 'রেটিং আপডেট করুন'
                : isEn
                  ? 'Submit Rating'
                  : 'রেটিং জমা দিন'}
          </button>
        </form>

        {/* Saved Delivery Address (Auto-fills Checkout) */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)]">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <h2 className="text-[15px] font-bold text-[#181B24] flex items-center gap-1.5">
              <MapPin className="w-4 h-4" style={{ color: settings.primaryColor }} />
              <span>{isEn ? 'Saved Delivery Address' : 'সংরক্ষিত ডেলিভারি ঠিকানা'}</span>
            </h2>
            {!isEditingAddress && (
              <button
                type="button"
                onClick={handleOpenEdit}
                className="text-[12px] font-bold flex items-center gap-1 hover:opacity-80"
                style={{ color: settings.primaryColor }}
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>
                  {savedAddress.address
                    ? isEn
                      ? 'Edit'
                      : 'বদলান'
                    : isEn
                      ? 'Add'
                      : 'যোগ করুন'}
                </span>
              </button>
            )}
          </div>

          {isEditingAddress ? (
            <form onSubmit={handleSubmitAddress} className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  {isEn ? 'Your Name' : 'আপনার নাম'}
                </label>
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder={isEn ? 'e.g. Kamrul Hasan' : 'যেমন: কামরুল হাসান'}
                  className="w-full h-[40px] rounded-[12px] bg-[#F5F7F9] px-3 text-[13px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#007664]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  {isEn ? 'Phone Number' : 'মোবাইল নম্বর'}
                </label>
                <input
                  type="tel"
                  required
                  value={draftPhone}
                  onChange={(e) => setDraftPhone(e.target.value)}
                  placeholder="017XX-XXXXXX"
                  className="w-full h-[40px] rounded-[12px] bg-[#F5F7F9] px-3 text-[13px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#007664]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-[#64748B] mb-1">
                  {isEn ? 'Full Address' : 'পূর্ণ ঠিকানা'}
                </label>
                <input
                  type="text"
                  required
                  value={draftAddress}
                  onChange={(e) => setDraftAddress(e.target.value)}
                  placeholder={isEn ? 'House, road, area' : 'বাসা নং, রোড, এলাকা'}
                  className="w-full h-[40px] rounded-[12px] bg-[#F5F7F9] px-3 text-[13px] text-[#181B24] focus:outline-none focus:ring-2 focus:ring-[#007664]"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsEditingAddress(false)}
                  className="h-[38px] px-4 rounded-[12px] bg-[#F1F5F9] text-[#475569] text-[12px] font-bold"
                >
                  {isEn ? 'Cancel' : 'বাতিল'}
                </button>
                <button
                  type="submit"
                  className="flex-1 h-[38px] rounded-[12px] text-white text-[12px] font-bold"
                  style={{ backgroundColor: settings.primaryColor }}
                >
                  {isEn ? 'Save Address' : 'ঠিকানা সেভ করুন'}
                </button>
              </div>
            </form>
          ) : savedAddress.address ? (
            <div className="text-[13px] space-y-0.5 text-[#334155]">
              <p className="font-bold text-[#181B24]">{savedAddress.name}</p>
              <p className="tabular-nums text-[#64748B]">{savedAddress.phone}</p>
              <p>{savedAddress.address}</p>
              <p className="text-[11px] text-[#15803D] pt-1 font-medium">
                {isEn
                  ? 'Auto-fills automatically during checkout.'
                  : 'কার্টে অর্ডার করার সময় এই তথ্য নিজে থেকেই বসে যাবে।'}
              </p>
            </div>
          ) : (
            <p className="text-[12px] text-[#7A8292] leading-relaxed">
              {isEn
                ? 'Save your name, phone, and address once for faster checkout.'
                : 'একবার নাম, নম্বর ও ঠিকানা সেভ করে রাখলে প্রতিবার অর্ডারে আর নতুন করে লিখতে হবে না।'}
            </p>
          )}
        </div>

        {/* Direct Customer Support */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] space-y-2.5">
          <h2 className="text-[15px] font-bold text-[#181B24]">
            {isEn ? 'Help & Support' : 'সহায়তা ও যোগাযোগ'}
          </h2>
          <p className="text-[12px] text-[#64748B]">
            {isEn
              ? 'Call or message us about fish quality, weight, or delivery.'
              : 'মাছের মান, ওজন বা ডেলিভারি নিয়ে যেকোনো প্রশ্নে সরাসরি কথা বলুন।'}
          </p>
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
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
        </div>

        {/* Delivery & Shop Info Card */}
        <div className="bg-white rounded-[22px] p-4 shadow-[0_4px_14px_rgba(15,23,42,0.04)] divide-y divide-slate-100">
          <div className="py-2.5 flex items-center justify-between text-[13px] gap-2">
            <span className="font-semibold text-[#181B24] flex items-center gap-1.5">
              <Truck className="w-4 h-4 text-[#15803D]" />
              <span>{isEn ? 'Delivery Time' : 'ডেলিভারি সময়'}</span>
            </span>
            <span className="text-[#64748B] text-right">
              {isEn ? 'Morning, Noon & Evening' : 'সকাল, দুপুর ও বিকেল'}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between text-[13px]">
            <span className="font-semibold text-[#181B24]">
              {isEn ? 'Delivery Area' : 'ডেলিভারি এলাকা'}
            </span>
            <span className="text-[#64748B]">{settings.deliveryLocation}</span>
          </div>
          <div className="py-2.5 flex items-center justify-between text-[13px]">
            <span className="font-semibold text-[#181B24]">
              {isEn ? 'Payment' : 'পেমেন্ট মাধ্যম'}
            </span>
            <span className="text-[#64748B]">
              {isEn ? 'COD, bKash, Nagad' : 'ক্যাশ অন, বিকাশ, নগদ'}
            </span>
          </div>
          <div className="py-2.5 flex items-center justify-between text-[13px]">
            <span className="font-semibold text-[#181B24]">
              {isEn ? 'Helpline' : 'হেল্পলাইন'}
            </span>
            <a
              href={telHref}
              className="font-bold tabular-nums"
              style={{ color: settings.primaryColor }}
            >
              {settings.shopPhone}
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
