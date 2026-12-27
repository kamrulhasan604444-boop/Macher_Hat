import type {
  Category,
  CutTypeOption,
  DeliveryArea,
  DeliverySlot,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  ShopSettings,
} from '../types';

const BENGALI_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBengaliNumber(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => BENGALI_DIGITS[Number(digit)] ?? digit);
}

export function formatBengaliCurrency(amount: number, useComma = true): string {
  const formatted = useComma ? amount.toLocaleString('en-IN') : String(amount);
  return `৳${toBengaliNumber(formatted)}`;
}

export function formatPrice(amount: number, useLatin = false): string {
  return useLatin ? `৳${amount}` : `৳${toBengaliNumber(amount)}`;
}

export function computeOriginalPrice(price: number, discountPercent?: number): number {
  const pct = Number(discountPercent ?? 0);
  if (!Number.isFinite(pct) || pct <= 0 || pct >= 95 || price <= 0) return price;
  return Math.round(price / (1 - pct / 100));
}

export function toWhatsAppDigits(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `88${digits}`;
  return `880${digits}`;
}

export function isLightHexColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (!Number.isFinite(r) || !Number.isFinite(g) || !Number.isFinite(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.65;
}

export function getContrastText(hex: string): string {
  return isLightHexColor(hex) ? '#181B24' : '#FFFFFF';
}

export const COLOR_RIBBON_COLORS = [
  '#0066EE',
  '#00B5A5',
  '#FFD51C',
  '#E53528',
  '#6D12C9',
  '#0066EE',
  '#00B5A5',
  '#FFD51C',
  '#E53528',
  '#6D12C9',
];

export const DEFAULT_CUT_OPTIONS: CutTypeOption[] = [
  { id: 'whole', label: 'আস্ত মাছ', labelEn: 'Whole', priceDelta: 0 },
  { id: 'cleaned', label: 'কেটে পরিষ্কার', labelEn: 'Cleaned', priceDelta: 20 },
  { id: 'pieces', label: 'টুকরা করে', labelEn: 'Pieces', priceDelta: 40 },
];

export const DEFAULT_DELIVERY_AREAS: DeliveryArea[] = [
  { id: 'sadar', name: 'হবিগঞ্জ সদর', charge: 40 },
  { id: 'shaistaganj', name: 'শায়েস্তাগঞ্জ', charge: 70 },
  { id: 'bahubal', name: 'বাহুবল', charge: 100 },
];

export const PRODUCT_IMAGE_MAP: Record<string, string> = {
  ilish: '/src/assets/images/ilish_fish_1798387723293.jpg',
  rui: '/src/assets/images/rui_fish_1798387724195.jpg',
  katla: '/src/assets/images/katla_fish_1798387724071.jpg',
  bagda: '/src/assets/images/bagda_shrimp_1798387724921.jpg',
  loitta: '/src/assets/images/loitta_shutki_1798387723859.jpg',
  koral: '/src/assets/images/koral_fish_1798387723275.jpg',
};

export const DELIVERY_SLOTS: DeliverySlot[] = [
  'সকাল (৮–১১টা)',
  'দুপুর (১২–৩টা)',
  'বিকেল (৪–৭টা)',
];

export const PAYMENT_METHODS: { id: PaymentMethod; label: string; short: string; accent: string }[] = [
  { id: 'cod', label: 'ক্যাশ অন ডেলিভারি', short: 'হাতে পেয়ে টাকা', accent: '#007664' },
  { id: 'bkash', label: 'বিকাশ', short: 'সেন্ড মানি', accent: '#D12053' },
  { id: 'nagad', label: 'নগদ', short: 'সেন্ড মানি', accent: '#ED6E1E' },
];

export const ORDER_STEPS: { id: OrderStatus; label: string; short: string }[] = [
  { id: 'pending', label: 'অর্ডার নেওয়া হয়েছে', short: 'নেওয়া হয়েছে' },
  { id: 'preparing', label: 'মাছ কাটা হচ্ছে', short: 'কাটা হচ্ছে' },
  { id: 'on_the_way', label: 'ডেলিভারির পথে', short: 'পথে আছে' },
  { id: 'delivered', label: 'ডেলিভারি সম্পন্ন', short: 'সম্পন্ন' },
];

export function getNextOrderStatus(current: OrderStatus): OrderStatus {
  if (current === 'pending') return 'preparing';
  if (current === 'preparing') return 'on_the_way';
  if (current === 'on_the_way') return 'delivered';
  if (current === 'cancelled') return 'pending';
  return 'delivered';
}

export function getOrderActionLabel(current: OrderStatus): string {
  if (current === 'pending') return 'কাটা শুরু';
  if (current === 'preparing') return 'পাঠিয়ে দিন';
  if (current === 'on_the_way') return 'সম্পন্ন';
  if (current === 'cancelled') return 'পুনরায় চালু';
  return 'সম্পন্ন';
}

export const BUILT_IN_IMAGE_PRESETS = [
  { label: 'ইলিশ', url: PRODUCT_IMAGE_MAP.ilish },
  { label: 'রুই', url: PRODUCT_IMAGE_MAP.rui },
  { label: 'কাতলা', url: PRODUCT_IMAGE_MAP.katla },
  { label: 'চিংড়ি', url: PRODUCT_IMAGE_MAP.bagda },
  { label: 'শুঁটকি', url: PRODUCT_IMAGE_MAP.loitta },
  { label: 'কোরাল', url: PRODUCT_IMAGE_MAP.koral },
];

export const INITIAL_SETTINGS: ShopSettings = {
  shopName: 'মাছের হাট',
  logoText: 'লোগো',
  deliveryLocation: 'হবিগঞ্জ',
  primaryColor: '#007664',
  showColorRibbon: true,
  cutOptions: DEFAULT_CUT_OPTIONS,
  deliveryAreas: DEFAULT_DELIVERY_AREAS,
  bannerTitleLine1: 'তাজা ইলিশ',
  bannerTitleLine2: 'এসে গেছে',
  bannerSubtitle: 'আজই অর্ডার করুন',
  deliveryNote: 'আজ অর্ডার করলে কাল ডেলিভারি',
  shopPhone: '01700-000000',
  whatsappNumber: '01700-000000',
  bkashNumber: '01700-000000',
  nagadNumber: '01800-000000',
};

export const INITIAL_CATEGORIES: Category[] = [
  {
    id: 'river',
    name: 'নদীর মাছ',
    bgColor: '#E6F2FE',
    fishColor: '#0F62C9',
    logoUrl: PRODUCT_IMAGE_MAP.rui,
    showOnHome: true,
  },
  {
    id: 'sea',
    name: 'সামুদ্রিক',
    bgColor: '#E3F3F1',
    fishColor: '#007664',
    logoUrl: PRODUCT_IMAGE_MAP.koral,
    showOnHome: true,
  },
  {
    id: 'shrimp',
    name: 'চিংড়ি',
    bgColor: '#FEECEB',
    fishColor: '#D94624',
    logoUrl: PRODUCT_IMAGE_MAP.bagda,
    showOnHome: true,
  },
  {
    id: 'dry',
    name: 'শুঁটকি',
    bgColor: '#FDF2DE',
    fishColor: '#8B4513',
    logoUrl: PRODUCT_IMAGE_MAP.loitta,
    showOnHome: true,
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'ilish',
    name: 'ইলিশ মাছ',
    description: 'পদ্মা ও মেঘনার টাটকা রুপালি ইলিশ। ডিমওয়ালা ও সুস্বাদু, বরফ ছাড়া সরাসরি সংগৃহীত।',
    categoryId: 'river',
    price: 1200,
    originalPrice: 1300,
    unit: '১ কেজি',
    sizeVariants: [
      { label: '৫০০ গ্রাম', price: 620, originalPrice: 680 },
      { label: '১ কেজি', price: 1200, originalPrice: 1300 },
      { label: '১.৫ কেজি', price: 1750, originalPrice: 1900 },
    ],
    discountPercent: 8,
    bgColor: '#E5F2FD',
    fishColor: '#0F62C9',
    imageUrl: PRODUCT_IMAGE_MAP.ilish,
    imageUrls: [PRODUCT_IMAGE_MAP.ilish],
    stock: 18,
    isBanner: true,
    isFeaturedOffer: false,
  },
  {
    id: 'rui',
    name: 'রুই মাছ',
    description: 'দেশি নদীর বড় তাজা রুই মাছ। ভুনা, ঝোল বা ভাজার জন্য দারুণ মানের।',
    categoryId: 'river',
    price: 380,
    originalPrice: 420,
    unit: '১ কেজি',
    sizeVariants: [
      { label: '৫০০ গ্রাম', price: 200, originalPrice: 220 },
      { label: '১ কেজি', price: 380, originalPrice: 420 },
      { label: '২ কেজি', price: 740, originalPrice: 820 },
    ],
    discountPercent: 10,
    bgColor: '#E6F2FE',
    fishColor: '#0F62C9',
    imageUrl: PRODUCT_IMAGE_MAP.rui,
    imageUrls: [PRODUCT_IMAGE_MAP.rui],
    stock: 32,
    isFeaturedOffer: true,
    useLatinPrice: true,
  },
  {
    id: 'katla',
    name: 'কাতলা মাছ',
    description: 'বড় সাইজের টাটকা কাতলা মাছ। পরিষ্কার করে টুকরা অবস্থায় ডেলিভারি করা হয়।',
    categoryId: 'sea',
    price: 420,
    originalPrice: 470,
    unit: '১ কেজি',
    sizeVariants: [
      { label: '৫০০ গ্রাম', price: 220, originalPrice: 245 },
      { label: '১ কেজি', price: 420, originalPrice: 470 },
      { label: '২ কেজি', price: 820, originalPrice: 920 },
    ],
    discountPercent: 10,
    bgColor: '#E3F3F1',
    fishColor: '#007664',
    imageUrl: PRODUCT_IMAGE_MAP.katla,
    imageUrls: [PRODUCT_IMAGE_MAP.katla],
    stock: 25,
    isFeaturedOffer: true,
    useLatinPrice: true,
  },
  {
    id: 'bagda',
    name: 'বাগদা চিংড়ি',
    description: 'বড় দানার টাটকা বাগদা চিংড়ি। মালাইকারি ও ভুনার জন্য একদম উপযুক্ত।',
    categoryId: 'shrimp',
    price: 850,
    originalPrice: 950,
    unit: '১ কেজি',
    sizeVariants: [
      { label: '২৫০ গ্রাম', price: 225, originalPrice: 250 },
      { label: '৫০০ গ্রাম', price: 435, originalPrice: 485 },
      { label: '১ কেজি', price: 850, originalPrice: 950 },
    ],
    discountPercent: 11,
    bgColor: '#FEECEB',
    fishColor: '#D94624',
    imageUrl: PRODUCT_IMAGE_MAP.bagda,
    imageUrls: [PRODUCT_IMAGE_MAP.bagda],
    stock: 14,
    isFeaturedOffer: true,
  },
  {
    id: 'loitta',
    name: 'লইট্টা শুঁটকি',
    description: 'কক্সবাজারের খাঁটি ও কেমিক্যালমুক্ত রোদে শুকানো লইট্টা শুঁটকি।',
    categoryId: 'dry',
    price: 620,
    originalPrice: 700,
    unit: '৫০০ গ্রাম',
    sizeVariants: [
      { label: '২৫০ গ্রাম', price: 320, originalPrice: 360 },
      { label: '৫০০ গ্রাম', price: 620, originalPrice: 700 },
      { label: '১ কেজি', price: 1200, originalPrice: 1380 },
    ],
    discountPercent: 12,
    bgColor: '#FDF2DE',
    fishColor: '#8B4513',
    imageUrl: PRODUCT_IMAGE_MAP.loitta,
    imageUrls: [PRODUCT_IMAGE_MAP.loitta],
    stock: 40,
    isFeaturedOffer: true,
  },
  {
    id: 'koral',
    name: 'কোরাল মাছ',
    description: 'কম কাঁটাযুক্ত সুস্বাদু সামুদ্রিক কোরাল মাছ। গ্রিল বা ভুনার জন্য চমৎকার।',
    categoryId: 'sea',
    price: 780,
    originalPrice: 860,
    unit: '১ কেজি',
    sizeVariants: [
      { label: '৫০০ গ্রাম', price: 400, originalPrice: 440 },
      { label: '১ কেজি', price: 780, originalPrice: 860 },
    ],
    discountPercent: 9,
    bgColor: '#E3F3F1',
    fishColor: '#007664',
    imageUrl: PRODUCT_IMAGE_MAP.koral,
    imageUrls: [PRODUCT_IMAGE_MAP.koral],
    stock: 0,
  },
];

const DAY_MS = 24 * 60 * 60 * 1000;

export const INITIAL_ORDERS: Order[] = [
  {
    id: 'ord-102',
    orderNumber: 'অর্ডার ১০২',
    summary: 'রুই ২ কেজি, ৳৭৬০',
    customerName: 'মাহমুদুল হাসান',
    phone: '01712-450112',
    address: 'নতুন বাজার, হবিগঞ্জ',
    total: 760,
    status: 'pending',
    paymentMethod: 'bkash',
    paymentTrxId: 'BKS92KD4',
    deliverySlot: 'সকাল (৮–১১টা)',
    createdAt: 'আজ, সকাল ১০:৩০',
    createdAtMs: Date.now() - 2 * 60 * 60 * 1000,
  },
  {
    id: 'ord-101',
    orderNumber: 'অর্ডার ১০১',
    summary: 'ইলিশ ১ কেজি, ৳১২০০',
    customerName: 'সাবিনা ইয়াসমিন',
    phone: '01819-330244',
    address: 'শায়েস্তাগঞ্জ রোড, হবিগঞ্জ',
    total: 1200,
    status: 'preparing',
    paymentMethod: 'cod',
    deliverySlot: 'দুপুর (১২–৩টা)',
    createdAt: 'আজ, সকাল ০৯:১৫',
    createdAtMs: Date.now() - 4 * 60 * 60 * 1000,
  },
  {
    id: 'ord-100',
    orderNumber: 'অর্ডার ১০০',
    summary: 'বাগদা চিংড়ি ২ কেজি, ৳১৭০০',
    customerName: 'রাশেদ করিম',
    phone: '01911-889201',
    address: 'জেকে রোড, হবিগঞ্জ',
    total: 1700,
    status: 'on_the_way',
    paymentMethod: 'nagad',
    paymentTrxId: 'NGD4821X',
    deliverySlot: 'বিকেল (৪–৭টা)',
    createdAt: '৫ দিন আগে',
    createdAtMs: Date.now() - 5 * DAY_MS,
  },
  {
    id: 'ord-099',
    orderNumber: 'অর্ডার ৯৯',
    summary: 'কাতলা ৩ কেজি, ৳১২৬০',
    customerName: 'নাফিসা রহমান',
    phone: '01670-124599',
    address: 'ইনাতাবাদ, হবিগঞ্জ',
    total: 1260,
    status: 'delivered',
    paymentMethod: 'cod',
    deliverySlot: 'সকাল (৮–১১টা)',
    createdAt: '১৮ দিন আগে',
    createdAtMs: Date.now() - 18 * DAY_MS,
  },
];

export const THEME_COLOR_PRESETS = [
  { label: 'ডিপ টিল', value: '#007664' },
  { label: 'ব্লু', value: '#0066EE' },
  { label: 'সিয়ান', value: '#00B5A5' },
  { label: 'ইয়োলো', value: '#FFD51C' },
  { label: 'রেড', value: '#E53528' },
  { label: 'পার্পল', value: '#6D12C9' },
];
