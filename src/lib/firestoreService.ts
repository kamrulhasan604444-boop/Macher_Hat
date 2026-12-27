import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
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
  SizeVariant,
} from '../types';
import {
  DEFAULT_CUT_OPTIONS,
  DEFAULT_DELIVERY_AREAS,
  INITIAL_CATEGORIES,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
  PRODUCT_IMAGE_MAP,
} from '../data/initialData';
import { MAX_DATA_URL_LENGTH, MAX_PRODUCT_PHOTOS, isSupportedImageSrc } from './imageUpload';

function sanitizeCutOptions(raw: unknown): CutTypeOption[] {
  if (!Array.isArray(raw)) return [];
  const out: CutTypeOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 40) : '';
    const id =
      typeof obj.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(obj.id)
        ? obj.id
        : `cut-${out.length + 1}`;
    const labelEn =
      typeof obj.labelEn === 'string' && obj.labelEn.trim()
        ? obj.labelEn.trim().slice(0, 40)
        : undefined;
    const delta = Number(obj.priceDelta);
    if (!label || !Number.isFinite(delta)) continue;
    const entry: CutTypeOption = {
      id,
      label,
      priceDelta: Math.max(-500, Math.min(2000, Math.round(delta))),
    };
    if (labelEn) entry.labelEn = labelEn;
    out.push(entry);
    if (out.length >= 10) break;
  }
  return out;
}

function sanitizeDeliveryAreas(raw: unknown): DeliveryArea[] {
  if (!Array.isArray(raw)) return [];
  const out: DeliveryArea[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
    const id =
      typeof obj.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(obj.id)
        ? obj.id
        : `area-${out.length + 1}`;
    const charge = Number(obj.charge);
    if (!name || !Number.isFinite(charge)) continue;
    out.push({
      id,
      name,
      charge: Math.max(0, Math.min(5000, Math.round(charge))),
    });
    if (out.length >= 20) break;
  }
  return out;
}

function sanitizeSizeVariants(raw: unknown): SizeVariant[] {
  if (!Array.isArray(raw)) return [];
  const result: SizeVariant[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const label = typeof obj.label === 'string' ? obj.label.trim().slice(0, 40) : '';
    const price = Number(obj.price);
    const originalPrice = Number(obj.originalPrice);
    if (!label || !Number.isFinite(price) || price <= 0 || price > 1000000) continue;
    const variant: SizeVariant = { label, price };
    if (Number.isFinite(originalPrice) && originalPrice > price && originalPrice <= 1000000) {
      variant.originalPrice = originalPrice;
    }
    result.push(variant);
    if (result.length >= 10) break;
  }
  return result;
}

function sanitizeImageList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!trimmed || !isSupportedImageSrc(trimmed)) continue;
    if (trimmed.startsWith('data:')) {
      if (trimmed.length <= MAX_DATA_URL_LENGTH) out.push(trimmed);
    } else if (trimmed.length <= 400) {
      out.push(trimmed);
    }
    if (out.length >= MAX_PRODUCT_PHOTOS) break;
  }
  return out;
}

function normalizeOrderStatus(raw: unknown): OrderStatus {
  if (raw === 'preparing' || raw === 'on_the_way' || raw === 'delivered' || raw === 'cancelled') {
    return raw;
  }
  if (raw === 'confirmed') return 'preparing';
  return 'pending';
}

export async function fetchStoreCatalog(): Promise<{
  categories: Category[];
  products: Product[];
  settings: ShopSettings | null;
  hasFirestoreData: boolean;
}> {
  try {
    const [catSnap, prodSnap, settingsSnap] = await Promise.all([
      getDocs(query(collection(db, 'categories'), limit(50))),
      getDocs(query(collection(db, 'products'), limit(50))),
      getDoc(doc(db, 'settings', 'shop')),
    ]);

    const categories: Category[] = catSnap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        name: String(data.name ?? ''),
        bgColor: String(data.bgColor ?? '#E6F2FE'),
        fishColor: String(data.fishColor ?? '#0F62C9'),
        logoUrl:
          typeof data.logoUrl === 'string' && data.logoUrl.length > 0
            ? data.logoUrl
            : undefined,
        showOnHome: typeof data.showOnHome === 'boolean' ? data.showOnHome : true,
      };
    });

    const products: Product[] = prodSnap.docs.map((d) => {
      const data = d.data();
      const imageUrls = sanitizeImageList(data.imageUrls);
      const fallbackUrl =
        typeof data.imageUrl === 'string' && data.imageUrl.length > 0
          ? data.imageUrl
          : PRODUCT_IMAGE_MAP[d.id];
      const imageUrl = imageUrls[0] ?? fallbackUrl;
      const sizeVariants = sanitizeSizeVariants(data.sizeVariants);
      const description =
        typeof data.description === 'string' && data.description.trim().length > 0
          ? data.description.trim().slice(0, 600)
          : undefined;
      return {
        id: d.id,
        name: String(data.name ?? ''),
        description,
        categoryId: String(data.categoryId ?? 'river'),
        price: Number(data.price ?? 0),
        originalPrice: Number(data.originalPrice ?? data.price ?? 0),
        unit: String(data.unit ?? '১ কেজি'),
        sizeVariants: sizeVariants.length > 0 ? sizeVariants : undefined,
        discountPercent:
          typeof data.discountPercent === 'number' ? data.discountPercent : undefined,
        bgColor: String(data.bgColor ?? '#E6F2FE'),
        fishColor: String(data.fishColor ?? '#0F62C9'),
        imageUrl,
        imageUrls: imageUrls.length > 0 ? imageUrls : imageUrl ? [imageUrl] : undefined,
        stock: Number(data.stock ?? 0),
        isFeaturedOffer: Boolean(data.isFeaturedOffer),
        isBanner: Boolean(data.isBanner),
        useLatinPrice: Boolean(data.useLatinPrice),
      };
    });

    const settingsData = settingsSnap.exists() ? settingsSnap.data() : null;
    const settings: ShopSettings | null = settingsData
      ? {
          shopName: String(settingsData.shopName ?? INITIAL_SETTINGS.shopName),
          logoText: String(settingsData.logoText ?? INITIAL_SETTINGS.logoText),
          logoUrl:
            typeof settingsData.logoUrl === 'string' && settingsData.logoUrl.length > 0
              ? settingsData.logoUrl
              : undefined,
          deliveryLocation: String(
            settingsData.deliveryLocation ?? INITIAL_SETTINGS.deliveryLocation
          ),
          primaryColor: String(settingsData.primaryColor ?? INITIAL_SETTINGS.primaryColor),
          showColorRibbon:
            typeof settingsData.showColorRibbon === 'boolean'
              ? settingsData.showColorRibbon
              : true,
          cutOptions: (() => {
            const cleaned = sanitizeCutOptions(settingsData.cutOptions);
            return cleaned.length > 0 ? cleaned : DEFAULT_CUT_OPTIONS;
          })(),
          deliveryAreas: (() => {
            const cleaned = sanitizeDeliveryAreas(settingsData.deliveryAreas);
            return cleaned.length > 0 ? cleaned : DEFAULT_DELIVERY_AREAS;
          })(),
          bannerTitleLine1: String(
            settingsData.bannerTitleLine1 ?? INITIAL_SETTINGS.bannerTitleLine1
          ),
          bannerTitleLine2: String(
            settingsData.bannerTitleLine2 ?? INITIAL_SETTINGS.bannerTitleLine2
          ),
          bannerSubtitle: String(settingsData.bannerSubtitle ?? INITIAL_SETTINGS.bannerSubtitle),
          deliveryNote: String(settingsData.deliveryNote ?? INITIAL_SETTINGS.deliveryNote),
          shopPhone: String(settingsData.shopPhone ?? INITIAL_SETTINGS.shopPhone),
          whatsappNumber: String(settingsData.whatsappNumber ?? INITIAL_SETTINGS.whatsappNumber),
          bkashNumber: String(settingsData.bkashNumber ?? INITIAL_SETTINGS.bkashNumber),
          nagadNumber: String(settingsData.nagadNumber ?? INITIAL_SETTINGS.nagadNumber),
        }
      : null;

    return {
      categories,
      products,
      settings,
      hasFirestoreData: categories.length > 0 || products.length > 0 || settings !== null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'products');
  }
}

export async function seedInitialStoreData(): Promise<void> {
  try {
    const batch = writeBatch(db);

    for (const cat of INITIAL_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        name: cat.name,
        bgColor: cat.bgColor,
        fishColor: cat.fishColor,
        createdAt: serverTimestamp(),
      });
    }

    for (const prod of INITIAL_PRODUCTS) {
      const payload: Record<string, unknown> = {
        name: prod.name,
        categoryId: prod.categoryId,
        price: prod.price,
        originalPrice: prod.originalPrice,
        unit: prod.unit,
        bgColor: prod.bgColor,
        fishColor: prod.fishColor,
        stock: prod.stock,
        isFeaturedOffer: Boolean(prod.isFeaturedOffer),
        isBanner: Boolean(prod.isBanner),
        useLatinPrice: Boolean(prod.useLatinPrice),
        createdAt: serverTimestamp(),
      };
      if (prod.description) {
        payload.description = prod.description.slice(0, 600);
      }
      if (prod.sizeVariants && prod.sizeVariants.length > 0) {
        payload.sizeVariants = sanitizeSizeVariants(prod.sizeVariants);
      }
      if (typeof prod.discountPercent === 'number') {
        payload.discountPercent = prod.discountPercent;
      }
      if (prod.imageUrl) {
        payload.imageUrl = prod.imageUrl;
      }
      if (prod.imageUrls && prod.imageUrls.length > 0) {
        payload.imageUrls = sanitizeImageList(prod.imageUrls);
      }
      batch.set(doc(db, 'products', prod.id), payload);
    }

    batch.set(doc(db, 'settings', 'shop'), {
      ...INITIAL_SETTINGS,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export async function fetchOrdersForUser(userId: string, isAdmin: boolean): Promise<Order[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'orders'), limit(50))
      : query(collection(db, 'orders'), where('userId', '==', userId), limit(50));

    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const createdAtValue = data.createdAt;
      let createdLabel = 'এইমাত্র';
      let createdAtMs: number | undefined;
      if (createdAtValue && typeof createdAtValue.toDate === 'function') {
        try {
          const dt = createdAtValue.toDate();
          createdLabel = dt.toLocaleDateString('bn-BD');
          createdAtMs = dt.getTime();
        } catch {
          createdLabel = 'সম্প্রতি';
        }
      }
      return {
        id: d.id,
        orderNumber: String(data.orderNumber ?? ''),
        summary: String(data.summary ?? ''),
        customerName: String(data.customerName ?? ''),
        phone: String(data.phone ?? ''),
        address: String(data.address ?? ''),
        total: Number(data.total ?? 0),
        status: normalizeOrderStatus(data.status),
        paymentMethod: (data.paymentMethod as PaymentMethod) ?? 'cod',
        paymentTrxId: typeof data.paymentTrxId === 'string' ? data.paymentTrxId : undefined,
        deliverySlot: typeof data.deliverySlot === 'string' ? (data.deliverySlot as DeliverySlot) : undefined,
        deliveryArea: typeof data.deliveryArea === 'string' ? data.deliveryArea : undefined,
        deliveryFee: typeof data.deliveryFee === 'number' ? data.deliveryFee : undefined,
        createdAt: createdLabel,
        createdAtMs,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
}

export async function fetchWishlist(userId: string): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return [];
    const list = snap.data().wishlistIds;
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string').slice(0, 50) : [];
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${userId}`);
  }
}

export async function saveWishlist(userId: string, wishlistIds: string[]): Promise<void> {
  try {
    await setDoc(
      doc(db, 'users', userId),
      {
        wishlistIds: wishlistIds.slice(0, 50),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${userId}`);
  }
}

export async function createProductDoc(product: Product): Promise<void> {
  try {
    const cleanImages = sanitizeImageList(
      product.imageUrls && product.imageUrls.length > 0
        ? product.imageUrls
        : product.imageUrl
          ? [product.imageUrl]
          : []
    );
    const cleanVariants = sanitizeSizeVariants(product.sizeVariants);
    const payload: Record<string, unknown> = {
      name: product.name.trim().slice(0, 80),
      categoryId: product.categoryId,
      price: Math.max(1, Math.min(1000000, product.price)),
      originalPrice: Math.max(1, Math.min(1000000, product.originalPrice)),
      unit: product.unit.trim().slice(0, 40),
      bgColor: product.bgColor,
      fishColor: product.fishColor,
      stock: Math.max(0, Math.min(100000, product.stock)),
      isFeaturedOffer: Boolean(product.isFeaturedOffer),
      isBanner: Boolean(product.isBanner),
      useLatinPrice: Boolean(product.useLatinPrice),
      createdAt: serverTimestamp(),
    };
    if (product.description?.trim()) {
      payload.description = product.description.trim().slice(0, 600);
    }
    if (cleanVariants.length > 0) {
      payload.sizeVariants = cleanVariants;
    }
    if (typeof product.discountPercent === 'number') {
      payload.discountPercent = Math.max(0, Math.min(95, product.discountPercent));
    }
    if (cleanImages.length > 0) {
      payload.imageUrls = cleanImages;
      payload.imageUrl = cleanImages[0];
    }
    await setDoc(doc(db, 'products', product.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `products/${product.id}`);
  }
}

export async function updateProductDoc(product: Product): Promise<void> {
  try {
    const cleanImages = sanitizeImageList(
      product.imageUrls !== undefined
        ? product.imageUrls
        : product.imageUrl
          ? [product.imageUrl]
          : []
    );
    const cleanVariants = sanitizeSizeVariants(product.sizeVariants);
    const payload: Record<string, unknown> = {
      name: product.name.trim().slice(0, 80),
      categoryId: product.categoryId,
      price: Math.max(1, Math.min(1000000, product.price)),
      originalPrice: Math.max(1, Math.min(1000000, product.originalPrice)),
      unit: product.unit.trim().slice(0, 40),
      bgColor: product.bgColor,
      fishColor: product.fishColor,
      stock: Math.max(0, Math.min(100000, product.stock)),
      isFeaturedOffer: Boolean(product.isFeaturedOffer),
      isBanner: Boolean(product.isBanner),
      useLatinPrice: Boolean(product.useLatinPrice),
      updatedAt: serverTimestamp(),
      description: product.description?.trim()
        ? product.description.trim().slice(0, 600)
        : deleteField(),
      sizeVariants: cleanVariants.length > 0 ? cleanVariants : deleteField(),
      discountPercent:
        typeof product.discountPercent === 'number'
          ? Math.max(0, Math.min(95, product.discountPercent))
          : deleteField(),
      imageUrls: cleanImages,
      imageUrl: cleanImages.length > 0 ? cleanImages[0] : deleteField(),
    };
    await updateDoc(doc(db, 'products', product.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `products/${product.id}`);
  }
}

export async function deleteProductDoc(productId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
  }
}

function sanitizeLogoUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || !isSupportedImageSrc(trimmed)) return null;
  if (trimmed.startsWith('data:')) {
    return trimmed.length <= MAX_DATA_URL_LENGTH ? trimmed : null;
  }
  return trimmed.slice(0, 400);
}

export async function createCategoryDoc(category: Category): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      name: category.name.trim().slice(0, 60),
      bgColor: category.bgColor,
      fishColor: category.fishColor,
      showOnHome: category.showOnHome ?? true,
      createdAt: serverTimestamp(),
    };
    const validLogo = sanitizeLogoUrl(category.logoUrl);
    if (validLogo) {
      payload.logoUrl = validLogo;
    }
    await setDoc(doc(db, 'categories', category.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `categories/${category.id}`);
  }
}

export async function updateCategoryDoc(category: Category): Promise<void> {
  try {
    const validLogo = sanitizeLogoUrl(category.logoUrl);
    const payload: Record<string, unknown> = {
      name: category.name.trim().slice(0, 60),
      bgColor: category.bgColor,
      fishColor: category.fishColor,
      showOnHome: category.showOnHome ?? true,
      updatedAt: serverTimestamp(),
      logoUrl: validLogo ?? deleteField(),
    };
    await updateDoc(doc(db, 'categories', category.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `categories/${category.id}`);
  }
}

export async function deleteCategoryDoc(categoryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'categories', categoryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `categories/${categoryId}`);
  }
}

export async function createOrderDoc(order: Order, userId: string): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      orderNumber: order.orderNumber.slice(0, 40),
      summary: order.summary.slice(0, 240),
      customerName: order.customerName.slice(0, 80),
      phone: order.phone.slice(0, 25),
      address: order.address.slice(0, 240),
      total: Math.max(1, Math.min(10000000, order.total)),
      status: 'pending',
      paymentMethod: order.paymentMethod ?? 'cod',
      deliverySlot: (order.deliverySlot ?? 'সকাল (৮–১১টা)').slice(0, 40),
      userId,
      createdAt: serverTimestamp(),
    };
    if (order.paymentTrxId?.trim()) {
      payload.paymentTrxId = order.paymentTrxId.trim().slice(0, 40);
    }
    if (order.deliveryArea?.trim()) {
      payload.deliveryArea = order.deliveryArea.trim().slice(0, 60);
    }
    if (typeof order.deliveryFee === 'number' && Number.isFinite(order.deliveryFee)) {
      payload.deliveryFee = Math.max(0, Math.min(10000, Math.round(order.deliveryFee)));
    }
    await setDoc(doc(db, 'orders', order.id), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${order.id}`);
  }
}

export async function updateOrderStatusDoc(
  orderId: string,
  status: Order['status']
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function saveShopSettingsDoc(settings: ShopSettings): Promise<void> {
  try {
    const cleanCuts = sanitizeCutOptions(settings.cutOptions);
    const cleanAreas = sanitizeDeliveryAreas(settings.deliveryAreas);
    const payload: Record<string, unknown> = {
      shopName: settings.shopName.trim().slice(0, 60) || 'মাছের হাট',
      logoText: settings.logoText.trim().slice(0, 20) || 'লোগো',
      deliveryLocation: settings.deliveryLocation.trim().slice(0, 60) || 'হবিগঞ্জ',
      primaryColor: settings.primaryColor,
      showColorRibbon: settings.showColorRibbon !== false,
      cutOptions: cleanCuts.length > 0 ? cleanCuts : DEFAULT_CUT_OPTIONS,
      deliveryAreas: cleanAreas.length > 0 ? cleanAreas : DEFAULT_DELIVERY_AREAS,
      bannerTitleLine1: settings.bannerTitleLine1.trim().slice(0, 40) || 'তাজা ইলিশ',
      bannerTitleLine2: settings.bannerTitleLine2.trim().slice(0, 40) || 'এসে গেছে',
      bannerSubtitle: settings.bannerSubtitle.trim().slice(0, 60) || 'আজই অর্ডার করুন',
      deliveryNote: settings.deliveryNote.trim().slice(0, 120) || 'আজ অর্ডার করলে কাল ডেলিভারি',
      shopPhone: settings.shopPhone.trim().slice(0, 25) || '01700-000000',
      whatsappNumber: settings.whatsappNumber.trim().slice(0, 25) || '01700-000000',
      bkashNumber: settings.bkashNumber.trim().slice(0, 25) || '01700-000000',
      nagadNumber: settings.nagadNumber.trim().slice(0, 25) || '01800-000000',
      updatedAt: serverTimestamp(),
    };
    const validLogo = sanitizeLogoUrl(settings.logoUrl);
    if (validLogo) {
      payload.logoUrl = validLogo;
    }
    await setDoc(doc(db, 'settings', 'shop'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/shop');
  }
}
