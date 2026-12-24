import { Home, LayoutGrid, ShoppingBag, User } from 'lucide-react';

interface MarketBottomNavProps {
  activeView: string;
  cartItemCount: number;
  wishlistCount?: number;
  onGoHome: () => void;
  onGoCatalogue: () => void;
  onGoCart: () => void;
  onGoAccount: () => void;
}

export function MarketBottomNav({
  activeView,
  cartItemCount,
  wishlistCount = 0,
  onGoHome,
  onGoCatalogue,
  onGoCart,
  onGoAccount,
}: MarketBottomNavProps) {
  const items = [
    {
      id: 'market-home',
      label: 'Accueil',
      icon: Home,
      active: activeView === 'market-home',
      onClick: onGoHome,
      badge: 0,
    },
    {
      id: 'market-catalogue',
      label: 'Catalogue',
      icon: LayoutGrid,
      active:
        activeView === 'market-catalogue' ||
        activeView === 'market-bestsellers' ||
        activeView === 'market-shop',
      onClick: onGoCatalogue,
      badge: 0,
    },
    {
      id: 'market-cart',
      label: 'Panier',
      icon: ShoppingBag,
      active: activeView === 'market-cart',
      onClick: onGoCart,
      badge: cartItemCount,
    },
    {
      id: 'market-account',
      label: 'Dressing',
      icon: User,
      active:
        activeView === 'market-account' ||
        activeView === 'market-login' ||
        activeView === 'market-vendor' ||
        activeView === 'admin',
      onClick: onGoAccount,
      badge: wishlistCount,
    },
  ];

  return (
    <nav
      aria-label="Navigation mobile marketplace"
      className="md:hidden fixed bottom-0 inset-x-0 z-[100] min-h-[3.5rem] pb-[env(safe-area-inset-bottom)] glass-surface-light border-t border-border px-2 grid grid-cols-4 items-center"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const accessibleName =
          item.id === 'market-cart' && item.badge > 0
            ? `Panier (${item.badge} ${item.badge > 1 ? 'articles' : 'article'})`
            : item.id === 'market-account' && item.badge > 0
              ? `Mon Dressing (${item.badge} ${item.badge > 1 ? 'favoris' : 'favori'})`
              : item.label;
        return (
          <button
            key={item.id}
            type="button"
            onClick={item.onClick}
            aria-label={accessibleName}
            aria-current={item.active ? 'page' : undefined}
            className={`relative flex flex-col items-center justify-center gap-0.5 py-1.5 min-h-[44px] text-[11px] font-display active:scale-[0.97] transition-[color,transform] duration-150 cursor-pointer ${
              item.active ? 'text-text-high font-bold' : 'text-text-medium'
            }`}
          >
            <span className="relative" aria-hidden="true">
              <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
              {item.badge > 0 && (
                <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-primary text-[#2B211B] font-mono-tabular text-[10px] font-bold flex items-center justify-center">
                  {item.badge}
                </span>
              )}
            </span>
            <span aria-hidden="true">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
