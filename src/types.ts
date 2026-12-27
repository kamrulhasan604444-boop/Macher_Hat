export type CustomerTab = 'home' | 'cart' | 'orders' | 'profile';
export type AdminTab = 'dashboard' | 'products' | 'orders' | 'settings';
export type ViewMode = 'showcase' | 'customer' | 'admin';

export type OrderStatus = 'pending' | 'preparing' | 'on_the_way' | 'delivered' | 'cancelled';
export type AppLanguage = 'bn' | 'en';
export type AppTheme = 'light' | 'dark';
export type CutOption = string;
export type SizeOption = '১ কেজি' | '৫০০ গ্রাম';
export type PaymentMethod = 'cod' | 'bkash' | 'nagad';
export type DeliverySlot = 'সকাল (৮–১১টা)' | 'দুপুর (১২–৩টা)' | 'বিকেল (৪–৭টা)';

export interface CutTypeOption {
  id: string;
  label: string;
  labelEn?: string;
  priceDelta: number;
}

export interface DeliveryArea {
  id: string;
  name: string;
  charge: number;
}

export interface RatingEntry {
  stars: number;
  comment?: string;
  updatedAt: string;
}

export interface SizeVariant {
  label: string;
  price: number;
  originalPrice?: number;
}

export interface Category {
  id: string;
  name: string;
  bgColor: string;
  fishColor: string;
  logoUrl?: string;
  showOnHome?: boolean;
}

export interface Product {
  id: string;
  name: string;
  description?: string;
  categoryId: string;
  price: number;
  originalPrice: number;
  unit: string;
  sizeVariants?: SizeVariant[];
  discountPercent?: number;
  bgColor: string;
  fishColor: string;
  imageUrl?: string;
  imageUrls?: string[];
  stock: number;
  isFeaturedOffer?: boolean;
  isBanner?: boolean;
  useLatinPrice?: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  size: string;
  cut: CutOption;
  unitPrice: number;
  quantity: number;
  bgColor: string;
  fishColor: string;
  imageUrl?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  summary: string;
  customerName: string;
  phone: string;
  address: string;
  total: number;
  status: OrderStatus;
  paymentMethod?: PaymentMethod;
  paymentTrxId?: string;
  deliverySlot?: DeliverySlot;
  deliveryArea?: string;
  deliveryFee?: number;
  createdAt: string;
  createdAtMs?: number;
}

export interface ShopSettings {
  shopName: string;
  logoText: string;
  logoUrl?: string;
  deliveryLocation: string;
  primaryColor: string;
  showColorRibbon?: boolean;
  cutOptions?: CutTypeOption[];
  deliveryAreas?: DeliveryArea[];
  bannerTitleLine1: string;
  bannerTitleLine2: string;
  bannerSubtitle: string;
  deliveryNote: string;
  shopPhone: string;
  whatsappNumber: string;
  bkashNumber: string;
  nagadNumber: string;
}
