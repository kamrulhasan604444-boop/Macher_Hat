import { Home, Package, ShoppingCart, User } from 'lucide-react';
import type { AppLanguage, CustomerTab } from '../types';
import { toBengaliNumber } from '../data/initialData';

interface CustomerBottomNavProps {
  activeTab: CustomerTab;
  primaryColor: string;
  cartCount: number;
  language?: AppLanguage;
  onSelectTab: (tab: CustomerTab) => void;
}

const NAV_ITEMS: { id: CustomerTab; bn: string; en: string; icon: typeof Home }[] = [
  { id: 'home', bn: 'হোম', en: 'Home', icon: Home },
  { id: 'cart', bn: 'কার্ট', en: 'Cart', icon: ShoppingCart },
  { id: 'orders', bn: 'অর্ডার', en: 'Orders', icon: Package },
  { id: 'profile', bn: 'আমি', en: 'Profile', icon: User },
];

export function CustomerBottomNav({
  activeTab,
  primaryColor,
  cartCount,
  language = 'bn',
  onSelectTab,
}: CustomerBottomNavProps) {
  const isEn = language === 'en';

  return (
    <nav
      aria-label={isEn ? 'Main Navigation' : 'প্রধান নেভিগেশন'}
      className="sticky bottom-0 left-0 right-0 z-20 bg-white border-t border-slate-100 grid grid-cols-4 h-[64px] shrink-0 shadow-[0_-4px_16px_rgba(15,23,42,0.04)]"
    >
      {NAV_ITEMS.map(({ id, bn, en, icon: Icon }) => {
        const active = activeTab === id;
        const label = isEn ? en : bn;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectTab(id)}
            className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition active:scale-95"
            style={{ color: active ? primaryColor : '#64748B' }}
          >
            <span className="relative">
              <Icon className="w-[21px] h-[21px]" strokeWidth={active ? 2.4 : 1.9} />
              {id === 'cart' && cartCount > 0 && (
                <span
                  className="absolute -top-1.5 -right-2.5 min-w-[16px] h-[16px] px-1 rounded-full text-white text-[9px] font-bold flex items-center justify-center tabular-nums"
                  style={{ backgroundColor: '#FF7A00' }}
                >
                  {isEn ? cartCount : toBengaliNumber(cartCount)}
                </span>
              )}
            </span>
            <span className={`text-[11px] leading-tight whitespace-nowrap ${active ? 'font-bold' : 'font-medium'}`}>
              {label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
