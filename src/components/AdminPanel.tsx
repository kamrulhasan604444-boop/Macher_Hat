import { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ImagePlus,
  Menu,
  MessageCircle,
  Pencil,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AdminTab,
  Category,
  CutTypeOption,
  DeliveryArea,
  Order,
  Product,
  ShopSettings,
  SizeVariant,
} from '../types';
import {
  BUILT_IN_IMAGE_PRESETS,
  DEFAULT_CUT_OPTIONS,
  DEFAULT_DELIVERY_AREAS,
  ORDER_STEPS,
  PRODUCT_IMAGE_MAP,
  THEME_COLOR_PRESETS,
  computeOriginalPrice,
  formatBengaliCurrency,
  getNextOrderStatus,
  getOrderActionLabel,
  toBengaliNumber,
  toWhatsAppDigits,
} from '../data/initialData';
import { MAX_PRODUCT_PHOTOS, compressImageToDataUrl } from '../lib/imageUpload';
import { BrandColorRibbon } from './BrandColorRibbon';
import { FishIcon } from './FishIcon';
import { ProductImage } from './ProductImage';

type DateRangeKey = 'today' | '7d' | '14d' | '28d' | '30d' | '60d' | '90d' | 'custom';

const DAY_MS = 24 * 60 * 60 * 1000;
const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatShortDate(date: Date): string {
  return `${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

function getStartOfDayMs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function getEndOfDayMs(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999).getTime();
}

function toInputDateValue(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRangeBounds(
  range: DateRangeKey,
  customStart: string,
  customEnd: string
): { startMs: number; endMs: number } {
  const now = new Date();
  const todayStart = getStartOfDayMs(now);
  const todayEnd = getEndOfDayMs(now);

  if (range === 'today') return { startMs: todayStart, endMs: todayEnd };
  if (range === 'custom' && customStart && customEnd) {
    const start = new Date(`${customStart}T00:00:00`).getTime();
    const end = new Date(`${customEnd}T23:59:59.999`).getTime();
    if (Number.isFinite(start) && Number.isFinite(end)) {
      return start <= end ? { startMs: start, endMs: end } : { startMs: end, endMs: start };
    }
  }
  const daysMap: Record<Exclude<DateRangeKey, 'today' | 'custom'>, number> = {
    '7d': 7,
    '14d': 14,
    '28d': 28,
    '30d': 30,
    '60d': 60,
    '90d': 90,
  };
  const days = range === 'custom' ? 30 : daysMap[range];
  return {
    startMs: todayStart - (days - 1) * DAY_MS,
    endMs: todayEnd,
  };
}

interface AdminPanelProps {
  settings: ShopSettings;
  categories: Category[];
  products: Product[];
  orders: Order[];
  isSignedIn: boolean;
  isAdmin: boolean;
  userEmail: string | null;
  hasFirestoreData: boolean;
  isSeeding: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onSeedDatabase: () => void;
  onAddProduct: (product: Omit<Product, 'id'>) => void;
  onUpdateProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onAddCategory: (category: Omit<Category, 'id'>) => void;
  onUpdateCategory: (category: Category) => void;
  onDeleteCategory: (categoryId: string) => void;
  onUpdateOrderStatus: (orderId: string, status: Order['status']) => void;
  onUpdateSettings: (partial: Partial<ShopSettings>) => void;
  onSaveSettings: () => void;
  onOpenCustomerApp?: () => void;
}

const ADMIN_NAV_ITEMS: { id: AdminTab; label: string }[] = [
  { id: 'dashboard', label: 'ড্যাশবোর্ড' },
  { id: 'products', label: 'পণ্য' },
  { id: 'orders', label: 'অর্ডার' },
  { id: 'settings', label: 'সেটিংস' },
];

const PAYMENT_SHORT: Record<string, string> = {
  cod: 'ক্যাশ অন',
  bkash: 'বিকাশ',
  nagad: 'নগদ',
};

export function AdminPanel({
  settings,
  categories,
  products,
  orders,
  isSignedIn,
  isAdmin,
  userEmail,
  hasFirestoreData,
  isSeeding,
  onSignIn,
  onSignOut,
  onSeedDatabase,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
  onUpdateOrderStatus,
  onUpdateSettings,
  onSaveSettings,
  onOpenCustomerApp,
}: AdminPanelProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [showProductModal, setShowProductModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Dashboard Date Range Filter
  const [dateRange, setDateRange] = useState<DateRangeKey>('today');
  const [showDateMenu, setShowDateMenu] = useState(false);
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [customStartDate, setCustomStartDate] = useState(() =>
    toInputDateValue(new Date(Date.now() - 6 * DAY_MS))
  );
  const [customEndDate, setCustomEndDate] = useState(() => toInputDateValue(new Date()));
  const [confirmCancelOrderId, setConfirmCancelOrderId] = useState<string | null>(null);

  // Add / Edit Product Form
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const shopLogoInputRef = useRef<HTMLInputElement | null>(null);
  const categoryLogoInputRef = useRef<HTMLInputElement | null>(null);
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('550');
  const [formDiscount, setFormDiscount] = useState('0');
  const [formUnit, setFormUnit] = useState('১ কেজি');
  const [formStock, setFormStock] = useState('20');
  const [formCategoryId, setFormCategoryId] = useState(categories[0]?.id ?? 'river');
  const [formImages, setFormImages] = useState<string[]>([]);
  const [formPhotoError, setFormPhotoError] = useState<string | null>(null);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [formVariants, setFormVariants] = useState<{ label: string; price: string }[]>([
    { label: '৫০০ গ্রাম', price: '280' },
    { label: '১ কেজি', price: '550' },
  ]);
  const [formFeatured, setFormFeatured] = useState(true);

  // Add / Edit Category Form
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryLogoUrl, setNewCategoryLogoUrl] = useState('');
  const [categoryLogoError, setCategoryLogoError] = useState<string | null>(null);
  const [isUploadingCategoryLogo, setIsUploadingCategoryLogo] = useState(false);
  const [newCategoryShowOnHome, setNewCategoryShowOnHome] = useState(true);

  // Shop logo upload feedback
  const [shopLogoError, setShopLogoError] = useState<string | null>(null);
  const [isUploadingShopLogo, setIsUploadingShopLogo] = useState(false);

  const openCreateModal = () => {
    setEditingProduct(null);
    setFormName('');
    setFormDescription('');
    setFormPrice('550');
    setFormDiscount('0');
    setFormUnit('১ কেজি');
    setFormStock('20');
    setFormCategoryId(categories[0]?.id ?? 'river');
    setFormImages([]);
    setFormPhotoError(null);
    setFormVariants([
      { label: '৫০০ গ্রাম', price: '280' },
      { label: '১ কেজি', price: '550' },
    ]);
    setFormFeatured(true);
    setShowProductModal(true);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setFormName(product.name);
    setFormDescription(product.description ?? '');
    setFormPrice(String(product.price));
    setFormDiscount(String(product.discountPercent ?? 0));
    setFormUnit(product.unit);
    setFormStock(String(product.stock));
    setFormCategoryId(product.categoryId);
    const initialImages =
      product.imageUrls && product.imageUrls.length > 0
        ? product.imageUrls.slice(0, MAX_PRODUCT_PHOTOS)
        : product.imageUrl
          ? [product.imageUrl]
          : [];
    setFormImages(initialImages);
    setFormPhotoError(null);
    setFormVariants(
      product.sizeVariants && product.sizeVariants.length > 0
        ? product.sizeVariants.map((v) => ({
            label: v.label,
            price: String(v.price),
          }))
        : [
            {
              label: product.unit || '১ কেজি',
              price: String(product.price),
            },
          ]
    );
    setFormFeatured(Boolean(product.isFeaturedOffer));
    setShowProductModal(true);
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    const remainingSlots = MAX_PRODUCT_PHOTOS - formImages.length;
    if (remainingSlots <= 0) {
      setFormPhotoError('সর্বোচ্চ ৪টি ছবি আপলোড করা যাবে।');
      return;
    }

    const picked = files.slice(0, remainingSlots);
    setIsUploadingPhotos(true);
    setFormPhotoError(null);

    const added: string[] = [];
    for (const file of picked) {
      try {
        const compressed = await compressImageToDataUrl(file);
        added.push(compressed);
      } catch (err) {
        setFormPhotoError(err instanceof Error ? err.message : 'ছবি আপলোড করা যায়নি।');
      }
    }

    if (added.length > 0) {
      setFormImages((prev) => [...prev, ...added].slice(0, MAX_PRODUCT_PHOTOS));
    }
    if (files.length > remainingSlots) {
      setFormPhotoError('সর্বোচ্চ ৪টি ছবি রাখা যাবে, প্রথমগুলো যোগ হয়েছে।');
    }
    setIsUploadingPhotos(false);
  };

  const handleShopLogoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingShopLogo(true);
    setShopLogoError(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      onUpdateSettings({ logoUrl: compressed });
    } catch (err) {
      setShopLogoError(err instanceof Error ? err.message : 'লোগো আপলোড করা যায়নি।');
    } finally {
      setIsUploadingShopLogo(false);
    }
  };

  const handleCategoryLogoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setIsUploadingCategoryLogo(true);
    setCategoryLogoError(null);
    try {
      const compressed = await compressImageToDataUrl(file);
      setNewCategoryLogoUrl(compressed);
    } catch (err) {
      setCategoryLogoError(err instanceof Error ? err.message : 'লোগো আপলোড করা যায়নি।');
    } finally {
      setIsUploadingCategoryLogo(false);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setFormImages((prev) => prev.filter((_, idx) => idx !== index));
    setFormPhotoError(null);
  };

  const handleAddVariantRow = () => {
    setFormVariants((prev) => (prev.length >= 10 ? prev : [...prev, { label: '', price: '' }]));
  };

  const handleUpdateVariantRow = (
    index: number,
    field: 'label' | 'price',
    value: string
  ) => {
    setFormVariants((prev) =>
      prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row))
    );
  };

  const handleRemoveVariantRow = (index: number) => {
    setFormVariants((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Date range options & filtered report metrics
  const dateRangeOptions = useMemo(() => {
    const now = new Date();
    const labelSpan = (days: number) => {
      const start = new Date(now.getTime() - (days - 1) * DAY_MS);
      return `${formatShortDate(start)}-${formatShortDate(now)}`;
    };
    return [
      { key: 'today' as DateRangeKey, label: 'আজ', shortLabel: 'আজ', sub: 'Today' },
      { key: '7d' as DateRangeKey, label: `গত ৭ দিন: ${labelSpan(7)}`, shortLabel: 'গত ৭ দিন' },
      { key: '14d' as DateRangeKey, label: `গত ১৪ দিন: ${labelSpan(14)}`, shortLabel: 'গত ১৪ দিন' },
      { key: '28d' as DateRangeKey, label: `গত ২৮ দিন: ${labelSpan(28)}`, shortLabel: 'গত ২৮ দিন' },
      { key: '30d' as DateRangeKey, label: `গত ৩০ দিন: ${labelSpan(30)}`, shortLabel: 'গত ৩০ দিন' },
      { key: '60d' as DateRangeKey, label: `গত ৬০ দিন: ${labelSpan(60)}`, shortLabel: 'গত ৬০ দিন' },
      { key: '90d' as DateRangeKey, label: `গত ৯০ দিন: ${labelSpan(90)}`, shortLabel: 'গত ৯০ দিন' },
    ];
  }, []);

  const filteredOrders = useMemo(() => {
    const { startMs, endMs } = getRangeBounds(dateRange, customStartDate, customEndDate);
    return orders.filter((o) => {
      const ts = o.createdAtMs ?? Date.now();
      return ts >= startMs && ts <= endMs;
    });
  }, [orders, dateRange, customStartDate, customEndDate]);

  const activeRangeLabel = useMemo(() => {
    if (dateRange === 'custom' && customStartDate && customEndDate) {
      const s = formatShortDate(new Date(`${customStartDate}T00:00:00`));
      const e = formatShortDate(new Date(`${customEndDate}T00:00:00`));
      return `${s}-${e}`;
    }
    return dateRangeOptions.find((o) => o.key === dateRange)?.shortLabel ?? 'আজ';
  }, [dateRange, customStartDate, customEndDate, dateRangeOptions]);

  const salesCardTitle =
    dateRange === 'today'
      ? 'আজকের বিক্রি'
      : dateRange === 'custom'
        ? 'নির্বাচিত বিক্রি'
        : `${activeRangeLabel} বিক্রি`;

  const rangeOrdersCount = filteredOrders.filter((o) => o.status !== 'cancelled').length;
  const rangeSalesTotal = filteredOrders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.total, 0);
  const displayProductCount = products.length;
  const recentOrders = filteredOrders.slice(0, 3);

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;

    const rawDiscount = Number(formDiscount);
    const discountPercent =
      Number.isFinite(rawDiscount) && rawDiscount > 0
        ? Math.min(95, Math.round(rawDiscount))
        : undefined;

    const cleanedVariants: SizeVariant[] = formVariants
      .map((row) => {
        const label = row.label.trim().slice(0, 40);
        const price = Number(row.price);
        if (!label || !price || price <= 0) return null;
        const orig = computeOriginalPrice(price, discountPercent);
        return {
          label,
          price,
          ...(orig > price ? { originalPrice: orig } : {}),
        };
      })
      .filter((item): item is SizeVariant => item !== null)
      .slice(0, 10);

    const priceNum = Number(formPrice) || cleanedVariants[0]?.price || 0;
    const stockNum = Math.max(0, Number(formStock) || 0);
    if (!priceNum || priceNum <= 0) return;

    const originalNum = computeOriginalPrice(priceNum, discountPercent);
    const cleanImages = formImages.slice(0, MAX_PRODUCT_PHOTOS);
    const primaryImage = cleanImages[0];
    const cleanDescription = formDescription.trim().slice(0, 600) || undefined;
    const cat = categories.find((c) => c.id === formCategoryId) ?? categories[0];

    if (editingProduct) {
      onUpdateProduct({
        ...editingProduct,
        name: formName.trim(),
        description: cleanDescription,
        categoryId: cat?.id ?? editingProduct.categoryId,
        price: priceNum,
        originalPrice: originalNum,
        unit: formUnit.trim() || '১ কেজি',
        sizeVariants: cleanedVariants.length > 0 ? cleanedVariants : undefined,
        discountPercent,
        bgColor: cat?.bgColor ?? editingProduct.bgColor,
        fishColor: cat?.fishColor ?? editingProduct.fishColor,
        imageUrl: primaryImage,
        imageUrls: cleanImages,
        stock: stockNum,
        isFeaturedOffer: formFeatured,
      });
    } else {
      onAddProduct({
        name: formName.trim(),
        description: cleanDescription,
        categoryId: cat?.id ?? 'river',
        price: priceNum,
        originalPrice: originalNum,
        unit: formUnit.trim() || '১ কেজি',
        sizeVariants: cleanedVariants.length > 0 ? cleanedVariants : undefined,
        discountPercent,
        bgColor: cat?.bgColor ?? '#E6F2FE',
        fishColor: cat?.fishColor ?? '#0F62C9',
        imageUrl: primaryImage,
        imageUrls: cleanImages,
        stock: stockNum,
        isFeaturedOffer: formFeatured,
      });
    }

    setShowProductModal(false);
    setEditingProduct(null);
  };

  const handleSaveCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    const cleanLogo = newCategoryLogoUrl.trim() || undefined;

    if (editingCategory) {
      onUpdateCategory({
        ...editingCategory,
        name: newCategoryName.trim(),
        logoUrl: cleanLogo,
        showOnHome: newCategoryShowOnHome,
      });
    } else {
      const palette = [
        { bgColor: '#E6F2FE', fishColor: '#0F62C9' },
        { bgColor: '#E3F3F1', fishColor: '#007664' },
        { bgColor: '#FEECEB', fishColor: '#D94624' },
        { bgColor: '#FDF2DE', fishColor: '#8B4513' },
      ];
      const pick = palette[categories.length % palette.length];
      onAddCategory({
        name: newCategoryName.trim(),
        bgColor: pick.bgColor,
        fishColor: pick.fishColor,
        logoUrl: cleanLogo,
        showOnHome: newCategoryShowOnHome,
      });
    }

    setEditingCategory(null);
    setNewCategoryName('');
    setNewCategoryLogoUrl('');
    setNewCategoryShowOnHome(true);
  };

  const startEditCategory = (cat: Category) => {
    setEditingCategory(cat);
    setNewCategoryName(cat.name);
    setNewCategoryLogoUrl(cat.logoUrl ?? '');
    setNewCategoryShowOnHome(cat.showOnHome !== false);
  };

  const activeCutOptions: CutTypeOption[] =
    settings.cutOptions && settings.cutOptions.length > 0
      ? settings.cutOptions
      : DEFAULT_CUT_OPTIONS;

  const activeDeliveryAreas: DeliveryArea[] =
    settings.deliveryAreas && settings.deliveryAreas.length > 0
      ? settings.deliveryAreas
      : DEFAULT_DELIVERY_AREAS;

  const handleUpdateCutOption = (
    idx: number,
    patch: Partial<Pick<CutTypeOption, 'label' | 'priceDelta'>>
  ) => {
    const next = activeCutOptions.map((c, i) => (i === idx ? { ...c, ...patch } : c));
    onUpdateSettings({ cutOptions: next });
  };

  const handleAddCutOption = () => {
    if (activeCutOptions.length >= 10) return;
    onUpdateSettings({
      cutOptions: [
        ...activeCutOptions,
        { id: `cut-${Date.now()}`, label: '', priceDelta: 0 },
      ],
    });
  };

  const handleRemoveCutOption = (idx: number) => {
    if (activeCutOptions.length <= 1) return;
    onUpdateSettings({ cutOptions: activeCutOptions.filter((_, i) => i !== idx) });
  };

  const handleUpdateDeliveryArea = (
    idx: number,
    patch: Partial<Pick<DeliveryArea, 'name' | 'charge'>>
  ) => {
    const next = activeDeliveryAreas.map((a, i) => (i === idx ? { ...a, ...patch } : a));
    onUpdateSettings({ deliveryAreas: next });
  };

  const handleAddDeliveryArea = () => {
    if (activeDeliveryAreas.length >= 20) return;
    onUpdateSettings({
      deliveryAreas: [
        ...activeDeliveryAreas,
        { id: `area-${Date.now()}`, name: '', charge: 50 },
      ],
    });
  };

  const handleRemoveDeliveryArea = (idx: number) => {
    if (activeDeliveryAreas.length <= 1) return;
    onUpdateSettings({ deliveryAreas: activeDeliveryAreas.filter((_, i) => i !== idx) });
  };

  return (
    <div className="relative flex flex-col min-h-full bg-[#18142C] text-white">
      {settings.showColorRibbon !== false && <BrandColorRibbon compact />}
      {/* Admin Header with Top-Right Date Filter Dropdown */}
      <header className="relative px-4 pt-4 pb-4 flex items-center gap-2.5 shrink-0 z-20">
        <button
          type="button"
          onClick={() => {
            setShowMenu((prev) => !prev);
            setShowDateMenu(false);
          }}
          aria-label="অ্যাডমিন মেনু"
          className="w-10 h-10 rounded-full bg-[#26213F] hover:bg-[#312B4F] flex items-center justify-center text-white shrink-0 transition"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="w-10 h-10 rounded-full bg-[#FFD447] text-[#18142C] font-bold text-[11px] overflow-hidden flex items-center justify-center shrink-0">
          {settings.logoUrl ? (
            <ProductImage
              src={settings.logoUrl}
              alt={settings.shopName}
              fishColor="#18142C"
              className="w-full h-full object-cover"
              fallbackClassName="w-6 h-4"
            />
          ) : (
            settings.logoText.slice(0, 4)
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium text-[#C8C3DE] leading-tight">অ্যাডমিন প্যানেল</p>
          <h1 className="text-[18px] font-bold text-white leading-tight truncate">
            {settings.shopName}
          </h1>
        </div>

        {/* Date Range Dropdown Button (Top Right) */}
        {activeTab === 'dashboard' && (
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => {
                setShowDateMenu((prev) => !prev);
                setShowCustomPicker(false);
                setShowMenu(false);
              }}
              aria-label="তারিখ বাছুন"
              className="h-[34px] px-2.5 rounded-[10px] bg-[#26213F] hover:bg-[#322C52] border border-white/15 text-[11px] font-bold text-white flex items-center gap-1 whitespace-nowrap transition"
            >
              <span className="max-w-[82px] truncate">{activeRangeLabel}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-[#FFD447] shrink-0 transition-transform ${
                  showDateMenu ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showDateMenu && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => {
                    setShowDateMenu(false);
                    setShowCustomPicker(false);
                  }}
                />
                <div className="absolute right-0 mt-2 w-[250px] rounded-[18px] bg-white text-[#181B24] shadow-[0_18px_45px_rgba(0,0,0,0.45)] border border-slate-200 overflow-hidden z-30 animate-fade-fast">
                  {!showCustomPicker ? (
                    <div className="py-1.5">
                      {dateRangeOptions.map((opt) => {
                        const selected = dateRange === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => {
                              setDateRange(opt.key);
                              setShowDateMenu(false);
                            }}
                            className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-[13px] font-semibold hover:bg-slate-100 transition"
                          >
                            <span className="truncate">{opt.label}</span>
                            <span
                              className={`w-[18px] h-[18px] rounded-full border-2 flex items-center justify-center shrink-0 ${
                                selected ? 'border-[#1877F2]' : 'border-slate-400'
                              }`}
                            >
                              {selected && (
                                <span className="w-2.5 h-2.5 rounded-full bg-[#1877F2]" />
                              )}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => setShowCustomPicker(true)}
                        className="w-full px-4 py-2.5 flex items-center justify-between gap-2 text-left text-[13px] font-semibold hover:bg-slate-100 border-t border-slate-100 transition"
                      >
                        <span className="truncate">
                          {dateRange === 'custom' ? `কাস্টম: ${activeRangeLabel}` : 'কাস্টম (Custom)'}
                        </span>
                        <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" />
                      </button>
                    </div>
                  ) : (
                    <div className="p-3.5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[13px] font-bold text-[#181B24]">তারিখ বাছুন</p>
                        <button
                          type="button"
                          onClick={() => setShowCustomPicker(false)}
                          className="text-[11px] font-bold text-[#1877F2]"
                        >
                          পেছনে
                        </button>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          শুরুর তারিখ
                        </label>
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="w-full h-[36px] rounded-[10px] border border-slate-300 px-2.5 text-[12px] text-[#181B24]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          শেষের তারিখ
                        </label>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="w-full h-[36px] rounded-[10px] border border-slate-300 px-2.5 text-[12px] text-[#181B24]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDateRange('custom');
                          setShowCustomPicker(false);
                          setShowDateMenu(false);
                        }}
                        className="w-full h-[36px] rounded-[10px] bg-[#1877F2] hover:bg-[#1465D1] text-white text-[12px] font-bold transition"
                      >
                        রিপোর্ট দেখুন
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </header>

      {/* Quick Dropdown Menu */}
      {showMenu && (
        <div className="mx-4 mb-3 bg-[#26213F] rounded-[18px] p-3 space-y-1.5 shadow-xl animate-fade-fast">
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              setShowCategoryModal(true);
            }}
            className="w-full text-left px-3 py-2 rounded-[12px] hover:bg-[#312B4F] text-[14px] font-medium"
          >
            ক্যাটাগরি পরিচালনা
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMenu(false);
              openCreateModal();
            }}
            className="w-full text-left px-3 py-2 rounded-[12px] hover:bg-[#312B4F] text-[14px] font-medium"
          >
            + নতুন পণ্য যোগ করুন
          </button>
          {isSignedIn ? (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onSignOut();
              }}
              className="w-full text-left px-3 py-2 rounded-[12px] hover:bg-[#312B4F] text-[14px] font-medium text-[#BDD4FF]"
            >
              লগআউট ({userEmail?.split('@')[0]})
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onSignIn();
              }}
              className="w-full text-left px-3 py-2 rounded-[12px] hover:bg-[#312B4F] text-[14px] font-bold text-[#A9E5B3]"
            >
              অ্যাডমিন Google লগইন
            </button>
          )}
          {onOpenCustomerApp && (
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onOpenCustomerApp();
              }}
              className="w-full text-left px-3 py-2 rounded-[12px] hover:bg-[#312B4F] text-[14px] font-bold text-[#FFD447]"
            >
              গ্রাহক অ্যাপে ফিরে যান
            </button>
          )}
        </div>
      )}

      {/* Main Content */}
      <main className="px-4 flex-1 pb-24">
        {activeTab === 'dashboard' && (
          <>
            {/* 3 Colorful KPI Tiles (Live Filtered by Date Range) */}
            <section className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="rounded-[20px] bg-[#FFD447] p-3.5 text-left text-[#18142C] hover:brightness-95 transition active:scale-[0.98]"
              >
                <p className="text-[26px] font-bold leading-none tabular-nums">
                  {toBengaliNumber(rangeOrdersCount)}
                </p>
                <p className="text-[12px] font-semibold mt-2 leading-tight">অর্ডার ({activeRangeLabel})</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('products')}
                className="rounded-[20px] bg-[#BDD4FF] p-3.5 text-left text-[#18142C] hover:brightness-95 transition active:scale-[0.98]"
              >
                <p className="text-[26px] font-bold leading-none tabular-nums">
                  {toBengaliNumber(displayProductCount)}
                </p>
                <p className="text-[12px] font-semibold mt-2 leading-tight">পণ্য</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="rounded-[20px] bg-[#A9E5B3] p-3.5 text-left text-[#18142C] hover:brightness-95 transition active:scale-[0.98]"
              >
                <p className="text-[20px] sm:text-[22px] font-bold leading-none tabular-nums tracking-tight">
                  {formatBengaliCurrency(rangeSalesTotal)}
                </p>
                <p className="text-[11px] font-semibold mt-2 leading-tight">{salesCardTitle}</p>
              </button>
            </section>

            {/* 2x2 Action Grid */}
            <section className="grid grid-cols-2 gap-3 mt-4">
              <button
                type="button"
                onClick={() => setActiveTab('products')}
                className="rounded-[20px] bg-[#26213F] hover:bg-[#312B4F] p-4 text-left transition active:scale-[0.98]"
              >
                <p className="text-[17px] font-bold text-white leading-tight">পণ্য</p>
                <p className="text-[12px] text-[#B6B0D1] mt-1">যোগ, এডিট, স্টক</p>
              </button>

              <button
                type="button"
                onClick={() => setShowCategoryModal(true)}
                className="rounded-[20px] bg-[#26213F] hover:bg-[#312B4F] p-4 text-left transition active:scale-[0.98]"
              >
                <p className="text-[17px] font-bold text-white leading-tight">ক্যাটাগরি</p>
                <p className="text-[12px] text-[#B6B0D1] mt-1">যোগ ও মুছুন</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('orders')}
                className="rounded-[20px] bg-[#26213F] hover:bg-[#312B4F] p-4 text-left transition active:scale-[0.98]"
              >
                <p className="text-[17px] font-bold text-white leading-tight">অর্ডার</p>
                <p className="text-[12px] text-[#B6B0D1] mt-1">কল ও অবস্থা বদলান</p>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('settings')}
                className="rounded-[20px] bg-[#26213F] hover:bg-[#312B4F] p-4 text-left transition active:scale-[0.98]"
              >
                <p className="text-[17px] font-bold text-white leading-tight">দোকান সেটিংস</p>
                <p className="text-[12px] text-[#B6B0D1] mt-1">বিকাশ, কল ও রং</p>
              </button>
            </section>

            {/* Full-Width Yellow Add Product Button */}
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 w-full h-[52px] rounded-full bg-[#FFD447] hover:bg-[#F5C730] text-[#18142C] text-[16px] font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] shadow-[0_6px_18px_rgba(255,212,71,0.2)]"
            >
              <Plus className="w-5 h-5" strokeWidth={2.5} />
              <span>নতুন পণ্য যোগ করুন</span>
            </button>

            {/* Recent Orders (Filtered by Selected Date Range) */}
            <section className="mt-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-[18px] font-bold text-white">
                  অর্ডার ({activeRangeLabel})
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('orders')}
                  className="text-[13px] font-bold text-[#FFD447] hover:opacity-85 transition"
                >
                  সব দেখুন
                </button>
              </div>

              {recentOrders.length === 0 ? (
                <div className="rounded-[20px] bg-[#26213F] px-4 py-6 text-center">
                  <p className="text-[13px] font-semibold text-[#C8C3DE]">
                    এই তারিখে কোনো অর্ডার পাওয়া যায়নি
                  </p>
                  <p className="text-[11px] text-[#8F89AF] mt-1">
                    অন্য তারিখ বাছতে ওপরে ডান পাশের তারিখ বাটনে চাপ দিন।
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentOrders.map((order) => (
                    <div
                      key={order.id}
                      className="rounded-[20px] bg-[#26213F] px-4 py-3.5 flex items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-bold text-white truncate">
                          {order.orderNumber}
                        </p>
                        <p className="text-[12px] text-[#B6B0D1] mt-0.5 truncate tabular-nums">
                          {order.summary}
                        </p>
                        <p className="text-[10px] text-[#8F89AF] mt-0.5 truncate">
                          {order.createdAt}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={`tel:${order.phone.replace(/\s+/g, '')}`}
                          aria-label={`${order.customerName}-কে কল করুন`}
                          className="w-9 h-9 rounded-full bg-[#18142C] hover:bg-[#312B4F] text-[#BDD4FF] flex items-center justify-center transition"
                        >
                          <Phone className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateOrderStatus(order.id, getNextOrderStatus(order.status))
                          }
                          className={`px-3.5 py-2 rounded-full text-[12px] font-bold whitespace-nowrap transition active:scale-95 ${
                            order.status === 'cancelled'
                              ? 'bg-rose-500/25 text-rose-200 hover:bg-rose-500/35'
                              : order.status === 'delivered'
                                ? 'bg-[#BDD4FF] text-[#18142C]'
                                : 'bg-[#A9E5B3] hover:bg-[#95D8A1] text-[#18142C]'
                          }`}
                        >
                          {getOrderActionLabel(order.status)}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {activeTab === 'products' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[18px] font-bold text-white">
                সব পণ্য ({toBengaliNumber(products.length)})
              </h2>
              <button
                type="button"
                onClick={openCreateModal}
                className="px-3.5 py-2 rounded-full bg-[#FFD447] text-[#18142C] text-[12px] font-bold"
              >
                + যোগ করুন
              </button>
            </div>
            {products.map((product) => {
              const outOfStock = product.stock <= 0;
              return (
                <div
                  key={product.id}
                  className="rounded-[18px] bg-[#26213F] p-3 flex items-center gap-3"
                >
                  <div
                    className="w-12 h-12 rounded-[14px] overflow-hidden flex items-center justify-center shrink-0"
                    style={{ backgroundColor: product.bgColor }}
                  >
                    <ProductImage
                      src={product.imageUrls?.[0] ?? product.imageUrl ?? PRODUCT_IMAGE_MAP[product.id]}
                      alt={product.name}
                      fishColor={product.fishColor}
                      className={`w-full h-full object-cover ${outOfStock ? 'opacity-45 grayscale' : ''}`}
                      fallbackClassName="w-9 h-6"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-bold text-white truncate">{product.name}</p>
                    <p className="text-[12px] text-[#B6B0D1] tabular-nums">
                      {formatBengaliCurrency(product.price, false)} ·{' '}
                      {outOfStock ? 'স্টক শেষ' : `স্টক ${toBengaliNumber(product.stock)} কেজি`}
                      {product.sizeVariants && product.sizeVariants.length > 1
                        ? ` · ${toBengaliNumber(product.sizeVariants.length)}টি সাইজ`
                        : ''}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateProduct({ ...product, stock: outOfStock ? 15 : 0 })
                      }
                      className={`mt-1.5 text-[10px] font-bold px-2.5 py-0.5 rounded-full transition ${
                        outOfStock
                          ? 'bg-[#A9E5B3] text-[#18142C]'
                          : 'bg-[#18142C] text-[#FFD447] hover:bg-[#312B4F]'
                      }`}
                    >
                      {outOfStock ? 'স্টকে আনুন' : 'স্টক শেষ করুন'}
                    </button>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(product)}
                      aria-label="পণ্য এডিট করুন"
                      className="p-2 rounded-full text-[#BDD4FF] hover:bg-white/10"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProduct(product.id)}
                      aria-label="পণ্য মুছুন"
                      className="p-2 rounded-full text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'orders' && (
          <div className="space-y-3">
            <h2 className="text-[18px] font-bold text-white">
              সব অর্ডার ({toBengaliNumber(orders.length)})
            </h2>
            {orders.map((order) => {
              const isCancelled = order.status === 'cancelled';
              const isActiveOrder =
                order.status === 'pending' ||
                order.status === 'preparing' ||
                order.status === 'on_the_way';
              const stepInfo = ORDER_STEPS.find((s) => s.id === order.status);
              const statusText = isCancelled ? 'বাতিলকৃত' : (stepInfo?.short ?? 'নেওয়া হয়েছে');
              return (
                <div key={order.id} className="rounded-[20px] bg-[#26213F] p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-[15px] font-bold text-white">{order.orderNumber}</p>
                        {isCancelled && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold">
                            বাতিলকৃত
                          </span>
                        )}
                      </div>
                      <p className="text-[12px] text-[#B6B0D1]">{order.summary}</p>
                      <p className="text-[11px] text-[#8F89AF] mt-1">
                        {order.customerName} · {order.address}
                      </p>
                      <p className="text-[11px] text-[#C8C3DE] mt-1">
                        {statusText}
                        {order.paymentMethod ? ` · ${PAYMENT_SHORT[order.paymentMethod]}` : ''}
                        {order.paymentTrxId ? ` (${order.paymentTrxId})` : ''}
                        {order.deliverySlot ? ` · ${order.deliverySlot}` : ''}
                        {order.deliveryArea ? ` · ${order.deliveryArea}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmCancelOrderId(null);
                        onUpdateOrderStatus(
                          order.id,
                          order.status === 'delivered'
                            ? 'pending'
                            : getNextOrderStatus(order.status)
                        );
                      }}
                      className={`px-3.5 py-1.5 rounded-full text-[12px] font-bold whitespace-nowrap shrink-0 ${
                        order.status === 'pending'
                          ? 'bg-[#FFD447] text-[#18142C]'
                          : order.status === 'preparing'
                            ? 'bg-[#A9E5B3] text-[#18142C]'
                            : order.status === 'on_the_way'
                              ? 'bg-[#BDD4FF] text-[#18142C]'
                              : isCancelled
                                ? 'bg-rose-500/25 text-rose-200 hover:bg-rose-500/35'
                                : 'bg-white/15 text-white'
                      }`}
                    >
                      {order.status === 'delivered' ? 'রিসেট' : getOrderActionLabel(order.status)}
                    </button>
                  </div>

                  {/* Direct Call, WhatsApp & Cancel Controls */}
                  {confirmCancelOrderId === order.id ? (
                    <div className="flex items-center justify-between gap-2 rounded-[14px] bg-rose-500/15 border border-rose-500/30 px-3 py-2">
                      <span className="text-[12px] font-semibold text-rose-200">
                        অর্ডারটি বাতিল করবেন?
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOrderId(null)}
                          className="h-[30px] px-3 rounded-full bg-[#18142C] text-white text-[11px] font-bold"
                        >
                          না
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateOrderStatus(order.id, 'cancelled');
                            setConfirmCancelOrderId(null);
                          }}
                          className="h-[30px] px-3 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold"
                        >
                          হ্যাঁ, বাতিল
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex gap-2 pt-1">
                      <a
                        href={`tel:${order.phone.replace(/\s+/g, '')}`}
                        className="flex-1 h-[36px] rounded-full bg-[#18142C] hover:bg-[#312B4F] text-[#BDD4FF] text-[12px] font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>কল</span>
                      </a>
                      <a
                        href={`https://wa.me/${toWhatsAppDigits(order.phone)}?text=${encodeURIComponent(
                          `${settings.shopName}: আপনার ${order.orderNumber} এখন "${isCancelled ? 'বাতিলকৃত' : (stepInfo?.label ?? '')}" অবস্থায় আছে।`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 h-[36px] rounded-full bg-[#18382B] hover:bg-[#204C3B] text-[#A9E5B3] text-[12px] font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>WhatsApp</span>
                      </a>
                      {isActiveOrder && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelOrderId(order.id)}
                          className="h-[36px] px-3.5 rounded-full bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 text-[12px] font-bold shrink-0 transition"
                        >
                          বাতিল
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="space-y-4">
            <h2 className="text-[18px] font-bold text-white">দোকান সেটিংস</h2>

            <div className="rounded-[20px] bg-[#26213F] p-4 space-y-3">
              <div>
                <label className="block text-[12px] text-[#B6B0D1] mb-1">দোকানের নাম</label>
                <input
                  type="text"
                  value={settings.shopName}
                  onChange={(e) => onUpdateSettings({ shopName: e.target.value })}
                  className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] text-[#B6B0D1] mb-1">লোগো লেখা</label>
                  <input
                    type="text"
                    value={settings.logoText}
                    onChange={(e) => onUpdateSettings({ logoText: e.target.value })}
                    className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#B6B0D1] mb-1">এলাকা</label>
                  <input
                    type="text"
                    value={settings.deliveryLocation}
                    onChange={(e) => onUpdateSettings({ deliveryLocation: e.target.value })}
                    className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-[#D6D1EC] mb-1.5">
                  দোকানের লোগো ছবি (ঐচ্ছিক)
                </label>
                <input
                  ref={shopLogoInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleShopLogoSelect(e)}
                  className="hidden"
                />
                <div className="flex items-center gap-3 rounded-[14px] bg-[#18142C] p-2.5">
                  <div className="w-12 h-12 rounded-full bg-[#FFD447] text-[#18142C] overflow-hidden flex items-center justify-center shrink-0">
                    {settings.logoUrl ? (
                      <ProductImage
                        src={settings.logoUrl}
                        alt={settings.shopName}
                        fishColor="#18142C"
                        className="w-full h-full object-cover"
                        fallbackClassName="w-7 h-5"
                      />
                    ) : (
                      <FishIcon color="#18142C" className="w-7 h-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingShopLogo}
                      onClick={() => shopLogoInputRef.current?.click()}
                      className="flex-1 h-[38px] rounded-[10px] bg-[#2C2647] hover:bg-[#3A325B] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition"
                    >
                      <ImagePlus className="w-4 h-4 text-[#FFD447]" />
                      <span>
                        {isUploadingShopLogo ? 'আপলোড হচ্ছে...' : 'ছবি আপলোড করুন'}
                      </span>
                    </button>
                    {settings.logoUrl && (
                      <button
                        type="button"
                        onClick={() => onUpdateSettings({ logoUrl: undefined })}
                        aria-label="লোগো মুছুন"
                        className="w-[38px] h-[38px] rounded-[10px] bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
                {shopLogoError && (
                  <p className="text-[11px] font-semibold text-rose-300 mt-1">{shopLogoError}</p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] text-[#B6B0D1] mb-1">ফোন নম্বর</label>
                  <input
                    type="tel"
                    value={settings.shopPhone}
                    onChange={(e) => onUpdateSettings({ shopPhone: e.target.value })}
                    className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#B6B0D1] mb-1">WhatsApp নম্বর</label>
                  <input
                    type="tel"
                    value={settings.whatsappNumber}
                    onChange={(e) => onUpdateSettings({ whatsappNumber: e.target.value })}
                    className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[12px] text-[#B6B0D1] mb-1">বিকাশ নম্বর</label>
                  <input
                    type="tel"
                    value={settings.bkashNumber}
                    onChange={(e) => onUpdateSettings({ bkashNumber: e.target.value })}
                    className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] text-[#B6B0D1] mb-1">নগদ নম্বর</label>
                  <input
                    type="tel"
                    value={settings.nagadNumber}
                    onChange={(e) => onUpdateSettings({ nagadNumber: e.target.value })}
                    className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3 text-[13px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                  />
                </div>
              </div>

              {/* Compact Multi-Color Theme Strip Picker */}
              <div className="rounded-[16px] bg-[#18142C] p-3 space-y-2.5 border border-white/10">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[12px] font-bold text-white">
                    অ্যাপের রং ও টপ স্ট্রিপ
                  </label>
                  <label className="flex items-center gap-1.5 text-[11px] text-[#C8C3DE] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.showColorRibbon !== false}
                      onChange={(e) => onUpdateSettings({ showColorRibbon: e.target.checked })}
                      className="accent-[#FFD447] w-3.5 h-3.5"
                    />
                    <span>রঙিন রিবন</span>
                  </label>
                </div>

                {/* Mini Decorative Scalloped Preview Strip */}
                <div className="rounded-[10px] overflow-hidden bg-[#F5F7F9] pb-1.5">
                  <BrandColorRibbon />
                </div>

                {/* Small Sleek Color Swatches Across Full Width */}
                <div className="grid grid-cols-6 gap-1.5">
                  {THEME_COLOR_PRESETS.map((preset) => {
                    const active = settings.primaryColor === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => onUpdateSettings({ primaryColor: preset.value })}
                        title={preset.label}
                        className={`flex flex-col items-center gap-1 py-1.5 px-1 rounded-[10px] transition ${
                          active
                            ? 'bg-white/15 ring-2 ring-[#FFD447] scale-[1.03]'
                            : 'bg-[#26213F] hover:bg-[#312B4F]'
                        }`}
                      >
                        <span
                          className="w-5 h-5 rounded-full border border-white/30 shadow-xs"
                          style={{ backgroundColor: preset.value }}
                        />
                        <span className="text-[9px] font-bold text-[#E6E2F5] truncate w-full text-center">
                          {preset.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cut Types & Rate Adjustment (Admin Controlled) */}
              <div className="rounded-[16px] bg-[#18142C] p-3 space-y-2 border border-white/10">
                <div>
                  <p className="text-[12px] font-bold text-[#FFD447]">
                    মাছ কাটার ধরন ও রেট (+/- ৳)
                  </p>
                  <p className="text-[10px] text-[#A8A1C7]">
                    আস্ত, কেটে পরিষ্কার বা টুকরা অনুযায়ী দাম বাড়াতে (+20) বা কমাতে (-10) পারবেন
                  </p>
                </div>

                <div className="grid grid-cols-[1.5fr_0.9fr_32px] gap-1.5 text-[10px] font-semibold text-[#B6B0D1] px-0.5">
                  <span>কাটার ধরন</span>
                  <span>রেট (+/- ৳)</span>
                  <span />
                </div>

                <div className="space-y-1.5">
                  {activeCutOptions.map((cut, idx) => (
                    <div
                      key={cut.id}
                      className="grid grid-cols-[1.5fr_0.9fr_32px] gap-1.5 items-center"
                    >
                      <input
                        type="text"
                        value={cut.label}
                        onChange={(e) => handleUpdateCutOption(idx, { label: e.target.value })}
                        placeholder="যেমন: টুকরা করে"
                        className="h-[36px] rounded-[10px] bg-[#26213F] px-2.5 text-[12px] text-white placeholder:text-[#756E94] focus:outline-none focus:ring-2 focus:ring-[#FFD447] min-w-0"
                      />
                      <input
                        type="number"
                        value={cut.priceDelta}
                        onChange={(e) =>
                          handleUpdateCutOption(idx, {
                            priceDelta: Math.max(-500, Math.min(2000, Number(e.target.value) || 0)),
                          })
                        }
                        placeholder="0"
                        className="h-[36px] rounded-[10px] bg-[#26213F] px-2.5 text-[12px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447] min-w-0 tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={activeCutOptions.length <= 1}
                        onClick={() => handleRemoveCutOption(idx)}
                        aria-label="কাটার ধরন মুছুন"
                        className="w-[32px] h-[32px] rounded-full hover:bg-rose-500/20 text-rose-300 disabled:opacity-30 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {activeCutOptions.length < 10 && (
                  <button
                    type="button"
                    onClick={handleAddCutOption}
                    className="w-full h-[32px] rounded-[10px] bg-[#2C2647] hover:bg-[#373059] text-[#A9E5B3] text-[11px] font-bold flex items-center justify-center gap-1 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>নতুন কাটার ধরন যোগ করুন</span>
                  </button>
                )}
              </div>

              {/* Area-Based Delivery Charges (Admin Controlled) */}
              <div className="rounded-[16px] bg-[#18142C] p-3 space-y-2 border border-white/10">
                <div>
                  <p className="text-[12px] font-bold text-[#BDD4FF]">
                    এলাকা ভিত্তিক ডেলিভারি চার্জ (৳)
                  </p>
                  <p className="text-[10px] text-[#A8A1C7]">
                    গ্রাহক অর্ডারের সময় এলাকা বাছলে এই চার্জটি বিলে নিজে থেকেই যুক্ত হবে
                  </p>
                </div>

                <div className="grid grid-cols-[1.5fr_0.9fr_32px] gap-1.5 text-[10px] font-semibold text-[#B6B0D1] px-0.5">
                  <span>এলাকার নাম</span>
                  <span>চার্জ (৳)</span>
                  <span />
                </div>

                <div className="space-y-1.5">
                  {activeDeliveryAreas.map((area, idx) => (
                    <div
                      key={area.id}
                      className="grid grid-cols-[1.5fr_0.9fr_32px] gap-1.5 items-center"
                    >
                      <input
                        type="text"
                        value={area.name}
                        onChange={(e) => handleUpdateDeliveryArea(idx, { name: e.target.value })}
                        placeholder="যেমন: হবিগঞ্জ সদর"
                        className="h-[36px] rounded-[10px] bg-[#26213F] px-2.5 text-[12px] text-white placeholder:text-[#756E94] focus:outline-none focus:ring-2 focus:ring-[#FFD447] min-w-0"
                      />
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        value={area.charge}
                        onChange={(e) =>
                          handleUpdateDeliveryArea(idx, {
                            charge: Math.max(0, Math.min(5000, Number(e.target.value) || 0)),
                          })
                        }
                        placeholder="40"
                        className="h-[36px] rounded-[10px] bg-[#26213F] px-2.5 text-[12px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447] min-w-0 tabular-nums"
                      />
                      <button
                        type="button"
                        disabled={activeDeliveryAreas.length <= 1}
                        onClick={() => handleRemoveDeliveryArea(idx)}
                        aria-label="এলাকা মুছুন"
                        className="w-[32px] h-[32px] rounded-full hover:bg-rose-500/20 text-rose-300 disabled:opacity-30 flex items-center justify-center shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {activeDeliveryAreas.length < 20 && (
                  <button
                    type="button"
                    onClick={handleAddDeliveryArea}
                    className="w-full h-[32px] rounded-[10px] bg-[#2C2647] hover:bg-[#373059] text-[#A9E5B3] text-[11px] font-bold flex items-center justify-center gap-1 transition"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>নতুন এলাকা যোগ করুন</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={isAdmin ? onSaveSettings : onSignIn}
                className="w-full h-[44px] rounded-full bg-[#FFD447] hover:bg-[#F5C730] text-[#18142C] text-[14px] font-bold transition"
              >
                {isAdmin ? 'সেটিংস ডাটাবেজে সংরক্ষণ করুন' : 'সেভ করতে অ্যাডমিন লগইন করুন'}
              </button>
            </div>

            <div className="rounded-[20px] bg-[#26213F] p-4 space-y-2.5">
              <p className="text-[14px] font-bold text-white">Firebase ডাটাবেজ সংযোগ</p>
              <p className="text-[12px] text-[#B6B0D1] leading-relaxed">
                {isAdmin
                  ? hasFirestoreData
                    ? 'আপনার সব পণ্য, ক্যাটাগরি, অর্ডার ও পেমেন্ট নম্বর সরাসরি Firebase-এ সংরক্ষিত হচ্ছে।'
                    : 'এক ক্লিকেই ডেমো মাছ ও ক্যাটাগরিগুলো আপনার Firebase ডাটাবেজে চালু করুন।'
                  : isSignedIn
                    ? 'আপনার ইমেইল অ্যাডমিন হিসেবে নিবন্ধিত নয়।'
                    : 'ডাটাবেজ পরিচালনা করতে Google দিয়ে অ্যাডমিন লগইন করুন।'}
              </p>
              {isAdmin && !hasFirestoreData && (
                <button
                  type="button"
                  disabled={isSeeding}
                  onClick={onSeedDatabase}
                  className="w-full h-[44px] rounded-full bg-[#A9E5B3] text-[#18142C] text-[13px] font-bold hover:bg-[#95D8A1] disabled:opacity-60 transition"
                >
                  {isSeeding ? 'চালু হচ্ছে...' : 'ডেমো ডেটা ডাটাবেজে চালু করুন'}
                </button>
              )}
              {isSignedIn ? (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full h-[40px] rounded-full bg-[#18142C] text-[#BDD4FF] text-[13px] font-bold hover:bg-[#312B4F] transition"
                >
                  লগআউট ({userEmail})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onSignIn}
                  className="w-full h-[44px] rounded-full bg-[#BDD4FF] text-[#18142C] text-[13px] font-bold hover:brightness-95 transition"
                >
                  Google দিয়ে অ্যাডমিন লগইন
                </button>
              )}
            </div>
          </div>
        )}
      </main>

      {/* Floating Pill Bottom Nav */}
      <nav
        aria-label="অ্যাডমিন নেভিগেশন"
        className="sticky bottom-3 mx-3 mb-3 rounded-full bg-[#26213F] p-1.5 flex items-center justify-between gap-1 shadow-[0_12px_30px_rgba(0,0,0,0.45)] shrink-0"
      >
        {ADMIN_NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex-1 h-[44px] rounded-full text-[13px] font-bold whitespace-nowrap transition ${
                active ? 'bg-[#FFD447] text-[#18142C]' : 'text-[#C8C3DE] hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Product Modal */}
      {showProductModal && (
        <div className="absolute inset-0 z-30 bg-black/70 backdrop-blur-xs flex items-end justify-center p-2.5">
          <form
            onSubmit={handleSaveProduct}
            className="w-full rounded-[26px] bg-[#26213F] p-4 sm:p-5 space-y-3 shadow-2xl animate-sheet-up max-h-[92%] overflow-y-auto no-scrollbar"
          >
            <div className="flex items-center justify-between pb-1 border-b border-white/10">
              <h3 className="text-[17px] font-bold text-white">
                {editingProduct ? 'পণ্য এডিট করুন' : 'নতুন পণ্য যোগ করুন'}
              </h3>
              <button
                type="button"
                onClick={() => setShowProductModal(false)}
                aria-label="বন্ধ করুন"
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 1. Fish Name */}
            <div>
              <label
                htmlFor="prod-name"
                className="block text-[12px] font-semibold text-[#D6D1EC] mb-1"
              >
                মাছের নাম *
              </label>
              <input
                id="prod-name"
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="যেমন: বোয়াল মাছ"
                className="w-full h-[42px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
              />
            </div>

            {/* 2. Description directly below Fish Name */}
            <div>
              <label
                htmlFor="prod-desc"
                className="block text-[12px] font-semibold text-[#D6D1EC] mb-1"
              >
                মাছের বিবরণ (Description)
              </label>
              <textarea
                id="prod-desc"
                rows={2}
                maxLength={600}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="যেমন: নদীর তাজা বড় মাছ, পরিষ্কার করে টুকরা অবস্থায় ডেলিভারি করা হয়..."
                className="w-full rounded-[12px] bg-[#18142C] px-3.5 py-2.5 text-[13px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447] resize-none leading-relaxed"
              />
            </div>

            {/* 3. Main Price & Single Discount % Option */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="prod-price"
                  className="block text-[12px] font-semibold text-[#FFD447] mb-1"
                >
                  বর্তমান দাম (৳) *
                </label>
                <input
                  id="prod-price"
                  type="number"
                  required
                  min={1}
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  placeholder="যেমন: 550"
                  className="w-full h-[42px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                />
              </div>
              <div>
                <label
                  htmlFor="prod-discount"
                  className="block text-[12px] font-semibold text-[#A9E5B3] mb-1"
                >
                  ডিসকাউন্ট (%) — ঐচ্ছিক
                </label>
                <input
                  id="prod-discount"
                  type="number"
                  min={0}
                  max={95}
                  value={formDiscount}
                  onChange={(e) => setFormDiscount(e.target.value)}
                  placeholder="যেমন: 10"
                  className="w-full h-[42px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                />
              </div>
            </div>

            {/* 4. Quantity/Weight & Category with clear Bengali labels */}
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="prod-unit"
                  className="block text-[12px] font-semibold text-[#D6D1EC] mb-1"
                >
                  পরিমাণ / ওজন *
                </label>
                <input
                  id="prod-unit"
                  type="text"
                  value={formUnit}
                  onChange={(e) => setFormUnit(e.target.value)}
                  placeholder="যেমন: ১ কেজি"
                  className="w-full h-[42px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                />
              </div>
              <div>
                <label
                  htmlFor="prod-category"
                  className="block text-[12px] font-semibold text-[#D6D1EC] mb-1"
                >
                  ক্যাটাগরি
                </label>
                <select
                  id="prod-category"
                  value={formCategoryId}
                  onChange={(e) => setFormCategoryId(e.target.value)}
                  className="w-full h-[42px] rounded-[12px] bg-[#18142C] px-3 text-[14px] text-white focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 5. Multiple Size-Based Prices */}
            <div className="rounded-[16px] bg-[#1D1833] p-3 space-y-2 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold text-[#FFD447]">
                    একাধিক সাইজে আলাদা দাম
                  </p>
                  <p className="text-[10px] text-[#A8A1C7]">
                    প্রতিটি সাইজ ও তার আলাদা দাম লিখুন (যেমন: ৫০০ গ্রাম, ১ কেজি, ২ কেজি)
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-[1.4fr_1fr_34px] gap-2 text-[11px] font-semibold text-[#B6B0D1] px-0.5">
                <span>সাইজ / ওজন</span>
                <span>দাম (৳)</span>
                <span />
              </div>

              <div className="space-y-1.5">
                {formVariants.map((variant, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-[1.4fr_1fr_34px] gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={variant.label}
                      onChange={(e) => handleUpdateVariantRow(idx, 'label', e.target.value)}
                      placeholder="যেমন: ৫০০ গ্রাম"
                      aria-label="সাইজ বা ওজন"
                      className="h-[38px] rounded-[10px] bg-[#18142C] px-3 text-[13px] text-white placeholder:text-[#756E94] focus:outline-none focus:ring-2 focus:ring-[#FFD447] min-w-0"
                    />
                    <input
                      type="number"
                      min={1}
                      value={variant.price}
                      onChange={(e) => handleUpdateVariantRow(idx, 'price', e.target.value)}
                      placeholder="২৮০"
                      aria-label="সাইজের দাম"
                      className="h-[38px] rounded-[10px] bg-[#18142C] px-3 text-[13px] text-white placeholder:text-[#756E94] focus:outline-none focus:ring-2 focus:ring-[#FFD447] min-w-0"
                    />
                    <button
                      type="button"
                      onClick={() => handleRemoveVariantRow(idx)}
                      aria-label="এই সাইজটি মুছুন"
                      className="w-[34px] h-[34px] rounded-full hover:bg-rose-500/20 text-rose-300 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              {formVariants.length < 10 && (
                <button
                  type="button"
                  onClick={handleAddVariantRow}
                  className="w-full h-[34px] rounded-[10px] bg-[#2C2647] hover:bg-[#373059] text-[#A9E5B3] text-[12px] font-bold flex items-center justify-center gap-1 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>আরও সাইজ যোগ করুন</span>
                </button>
              )}
            </div>

            {/* 6. Stock & Featured Checkbox */}
            <div className="grid grid-cols-2 gap-2.5 items-end">
              <div>
                <label
                  htmlFor="prod-stock"
                  className="block text-[12px] font-semibold text-[#D6D1EC] mb-1"
                >
                  মোট স্টক (কেজি) — ০ হলে শেষ
                </label>
                <input
                  id="prod-stock"
                  type="number"
                  min={0}
                  value={formStock}
                  onChange={(e) => setFormStock(e.target.value)}
                  placeholder="যেমন: 20"
                  className="w-full h-[42px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
                />
              </div>
              <label className="flex items-center gap-2 text-[12px] font-medium text-[#D6D1EC] h-[42px] px-3 rounded-[12px] bg-[#18142C] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formFeatured}
                  onChange={(e) => setFormFeatured(e.target.checked)}
                  className="accent-[#FFD447] w-4 h-4 shrink-0"
                />
                <span className="truncate">আজকের অফারে দেখান</span>
              </label>
            </div>

            {/* 7. Direct 4-Photo Upload (No Link Input) */}
            <div className="rounded-[16px] bg-[#1D1833] p-3 space-y-2 border border-white/10">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-[12px] font-bold text-white">
                    মাছের ছবি আপলোড করুন (সর্বোচ্চ ৪টি)
                  </p>
                  <p className="text-[10px] text-[#A8A1C7]">
                    ফোন বা কম্পিউটার থেকে সরাসরি ছবি দিন — প্রথম ছবিটি হোম পেজে দেখাবে
                  </p>
                </div>
                <span className="text-[11px] font-bold text-[#FFD447] shrink-0 tabular-nums">
                  {toBengaliNumber(formImages.length)}/৪
                </span>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={(e) => void handlePhotoSelect(e)}
                className="hidden"
              />

              <div className="grid grid-cols-4 gap-2">
                {[0, 1, 2, 3].map((slotIdx) => {
                  const photo = formImages[slotIdx];
                  if (photo) {
                    return (
                      <div
                        key={slotIdx}
                        className="relative aspect-square rounded-[12px] overflow-hidden bg-[#18142C] border border-white/15"
                      >
                        <img
                          src={photo}
                          alt={`মাছের ছবি ${slotIdx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {slotIdx === 0 && (
                          <span className="absolute bottom-0 inset-x-0 bg-black/70 text-[#FFD447] text-[9px] font-bold text-center py-0.5">
                            মূল ছবি
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRemovePhoto(slotIdx)}
                          aria-label={`ছবি ${slotIdx + 1} সরান`}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/75 hover:bg-rose-600 text-white flex items-center justify-center transition"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  }

                  return (
                    <button
                      key={slotIdx}
                      type="button"
                      disabled={isUploadingPhotos}
                      onClick={() => fileInputRef.current?.click()}
                      className="aspect-square rounded-[12px] bg-[#18142C] hover:bg-[#2E274B] border border-dashed border-[#6D6594] hover:border-[#FFD447] flex flex-col items-center justify-center gap-1 text-[#B6B0D1] hover:text-[#FFD447] disabled:opacity-50 transition"
                    >
                      <ImagePlus className="w-4 h-4" />
                      <span className="text-[10px] font-semibold">
                        ছবি {toBengaliNumber(slotIdx + 1)}
                      </span>
                    </button>
                  );
                })}
              </div>

              {isUploadingPhotos && (
                <p className="text-[11px] font-semibold text-[#A9E5B3]">
                  ছবি তৈরি হচ্ছে, একটু অপেক্ষা করুন...
                </p>
              )}
              {formPhotoError && (
                <p className="text-[11px] font-semibold text-rose-300">{formPhotoError}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isUploadingPhotos}
              className="w-full h-[46px] rounded-full bg-[#FFD447] text-[#18142C] text-[15px] font-bold hover:bg-[#F5C730] disabled:opacity-60 transition mt-1"
            >
              {editingProduct ? 'আপডেট সংরক্ষণ করুন' : 'পণ্য সংরক্ষণ করুন'}
            </button>
          </form>
        </div>
      )}

      {/* Manage Categories Modal (Add, Edit with Logo, Show/Hide on Home, Delete) */}
      {showCategoryModal && (
        <div className="absolute inset-0 z-30 bg-black/65 backdrop-blur-xs flex items-end justify-center p-3">
          <div className="w-full rounded-[26px] bg-[#26213F] p-5 space-y-3 shadow-2xl animate-sheet-up max-h-[90%] overflow-y-auto no-scrollbar">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-bold text-white">
                {editingCategory ? 'ক্যাটাগরি এডিট করুন' : 'ক্যাটাগরি লোগোসহ পরিচালনা'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCategoryModal(false);
                  setEditingCategory(null);
                  setNewCategoryName('');
                  setNewCategoryLogoUrl('');
                  setNewCategoryShowOnHome(true);
                }}
                className="p-1.5 rounded-full hover:bg-white/10 text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-2.5">
              <input
                type="text"
                required
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="ক্যাটাগরির নাম (যেমন: নদীর মাছ)"
                className="w-full h-[40px] rounded-[12px] bg-[#18142C] px-3.5 text-[14px] text-white placeholder:text-[#8F89AF] focus:outline-none focus:ring-2 focus:ring-[#FFD447]"
              />

              <div>
                <p className="text-[11px] text-[#B6B0D1] mb-1.5">লোগো বাছুন:</p>
                <div className="grid grid-cols-6 gap-1.5">
                  {BUILT_IN_IMAGE_PRESETS.map((preset) => {
                    const selected = newCategoryLogoUrl === preset.url;
                    return (
                      <button
                        key={preset.url}
                        type="button"
                        onClick={() => setNewCategoryLogoUrl(preset.url)}
                        title={preset.label}
                        className={`aspect-square rounded-[10px] overflow-hidden border-2 transition ${
                          selected ? 'border-[#FFD447] scale-95' : 'border-transparent opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <input
                ref={categoryLogoInputRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handleCategoryLogoSelect(e)}
                className="hidden"
              />
              <div className="flex items-center gap-2.5 rounded-[12px] bg-[#18142C] p-2">
                <div className="w-10 h-10 rounded-[10px] bg-[#2C2647] overflow-hidden flex items-center justify-center shrink-0">
                  {newCategoryLogoUrl ? (
                    <ProductImage
                      src={newCategoryLogoUrl}
                      alt="ক্যাটাগরি লোগো"
                      fishColor="#FFD447"
                      className="w-full h-full object-cover"
                      fallbackClassName="w-6 h-4"
                    />
                  ) : (
                    <FishIcon color="#FFD447" className="w-6 h-4" />
                  )}
                </div>
                <button
                  type="button"
                  disabled={isUploadingCategoryLogo}
                  onClick={() => categoryLogoInputRef.current?.click()}
                  className="flex-1 h-[36px] rounded-[10px] bg-[#2C2647] hover:bg-[#3A325B] text-white text-[12px] font-bold flex items-center justify-center gap-1.5 disabled:opacity-50 transition"
                >
                  <ImagePlus className="w-4 h-4 text-[#FFD447]" />
                  <span>
                    {isUploadingCategoryLogo ? 'আপলোড হচ্ছে...' : 'নিজের ছবি আপলোড করুন'}
                  </span>
                </button>
                {newCategoryLogoUrl && (
                  <button
                    type="button"
                    onClick={() => setNewCategoryLogoUrl('')}
                    aria-label="লোগো সরান"
                    className="w-[34px] h-[34px] rounded-[10px] bg-rose-500/15 hover:bg-rose-500/30 text-rose-300 flex items-center justify-center shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              {categoryLogoError && (
                <p className="text-[11px] font-semibold text-rose-300">{categoryLogoError}</p>
              )}

              <label className="flex items-center gap-2 text-[12px] text-[#C8C3DE] cursor-pointer">
                <input
                  type="checkbox"
                  checked={newCategoryShowOnHome}
                  onChange={(e) => setNewCategoryShowOnHome(e.target.checked)}
                  className="accent-[#FFD447] w-4 h-4"
                />
                <span>হোম পেজে দেখান</span>
              </label>

              <div className="flex gap-2">
                {editingCategory && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCategory(null);
                      setNewCategoryName('');
                      setNewCategoryLogoUrl('');
                      setNewCategoryShowOnHome(true);
                    }}
                    className="h-[40px] px-4 rounded-[12px] bg-[#18142C] text-white text-[13px] font-bold"
                  >
                    বাতিল
                  </button>
                )}
                <button
                  type="submit"
                  className="flex-1 h-[40px] rounded-[12px] bg-[#FFD447] text-[#18142C] text-[13px] font-bold"
                >
                  {editingCategory ? 'আপডেট করুন' : '+ ক্যাটাগরি যোগ করুন'}
                </button>
              </div>
            </form>

            <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex items-center justify-between rounded-[14px] bg-[#18142C] px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-[10px] overflow-hidden flex items-center justify-center shrink-0"
                      style={{ backgroundColor: cat.bgColor }}
                    >
                      {cat.logoUrl ? (
                        <ProductImage
                          src={cat.logoUrl}
                          alt={cat.name}
                          fishColor={cat.fishColor}
                          className="w-full h-full object-cover"
                          fallbackClassName="w-6 h-4"
                        />
                      ) : (
                        <FishIcon color={cat.fishColor} className="w-6 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[13px] font-semibold text-white truncate">
                        {cat.name}
                      </span>
                      <span className="block text-[10px] text-[#9B94BC]">
                        {cat.showOnHome !== false ? 'হোমে চালু আছে' : 'লুকানো আছে'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditCategory(cat)}
                      aria-label={`${cat.name} এডিট করুন`}
                      className="p-1.5 text-[#BDD4FF] hover:bg-white/10 rounded-full"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {categories.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteCategory(cat.id)}
                        className="p-1.5 text-rose-300 hover:bg-rose-500/20 rounded-full"
                        aria-label={`${cat.name} মুছুন`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
