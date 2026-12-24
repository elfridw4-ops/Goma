import {
  Flame,
  Heart,
  Search,
  Shield,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import type { ProductCondition, UserSession } from '../../types/marketplace';
import { GomaMarkIcon } from '../icons/BrandIcons';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface MarketHeaderProps {
  condition: ProductCondition;
  cartItemCount: number;
  wishlistCount: number;
  session: UserSession | null;
  activeView: string;
  showInfoBanner?: boolean;
  onChangeCondition: (condition: ProductCondition) => void;
  onGoMarketHome: () => void;
  onGoCatalogue: () => void;
  onGoBestSellers: () => void;
  onSearchClick: () => void;
  onWishlistClick: () => void;
  onGoCart: () => void;
  onGoAccount: () => void;
  onGoVendor: () => void;
  onGoAdmin: () => void;
}

export function MarketHeader({
  condition,
  cartItemCount,
  wishlistCount,
  session,
  activeView,
  showInfoBanner = true,
  onChangeCondition,
  onGoMarketHome,
  onGoCatalogue,
  onGoBestSellers,
  onSearchClick,
  onWishlistClick,
  onGoCart,
  onGoAccount,
  onGoVendor,
  onGoAdmin,
}: MarketHeaderProps) {
  const isProductView = activeView === 'market-product';
  const canVendor =
    session &&
    (session.role === 'vendor' ||
      session.role === 'admin' ||
      session.role === 'super_admin');
  const canAdmin =
    session && (session.role === 'admin' || session.role === 'super_admin');

  return (
    <div
      className={`${isProductView ? 'relative z-[100]' : 'sticky top-0 z-[100]'} pt-[env(safe-area-inset-top)] ${
        showInfoBanner ? 'bg-[#1A120D] dark:bg-bg-surface-2' : 'glass-surface-light'
      }`}
    >
      {showInfoBanner && (
        <div className="bg-[#1A120D] dark:bg-bg-surface-2 border-b border-[#D4A574]/20 py-1.5 px-3 sm:px-4 text-center">
          <p className="font-body text-[11px] sm:text-xs leading-snug text-[#F2E9DA]">
            Livraison offerte dès <span className="font-mono-tabular font-semibold text-[#D4A574]">25{'\u00A0'}000{'\u00A0'}F</span> à Cotonou &amp; Calavi · Retrait 0{'\u00A0'}F ·{' '}
            <span translate="no">MTN</span>, <span translate="no">Moov</span> ou espèces
          </p>
        </div>
      )}

      <header className="glass-surface-light border-b border-border transition-colors">
        <div className="mx-auto max-w-[1280px] px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone gauche : Marque + sélecteur Neuf | Frip */}
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <button
              type="button"
              translate="no"
              onClick={onGoMarketHome}
              className="inline-flex items-center gap-2 font-display text-lg sm:text-xl font-bold tracking-tight text-text-high whitespace-nowrap shrink-0 active:scale-[0.97] transition-transform cursor-pointer"
            >
              <GomaMarkIcon className="w-6 h-6 shrink-0" />
              <span>Goma</span>
            </button>

            <div
              role="group"
              aria-label="Filtrer par état des pièces"
              className="inline-flex items-center rounded-[var(--radius-button)] border border-border bg-bg-surface-2/90 p-0.5 shrink-0"
            >
              <button
                type="button"
                aria-pressed={condition === 'neuf'}
                onClick={() => onChangeCondition('neuf')}
                className={`px-2.5 sm:px-3 py-1 rounded-[9px] text-xs font-display font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  condition === 'neuf'
                    ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-bg-surface-1 dark:text-text-high shadow-xs'
                    : 'text-text-medium hover:text-text-high'
                }`}
              >
                Neuf
              </button>
              <button
                type="button"
                aria-pressed={condition === 'frip'}
                onClick={() => onChangeCondition('frip')}
                className={`px-2.5 sm:px-3 py-1 rounded-[9px] text-xs font-display font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  condition === 'frip'
                    ? 'bg-primary text-[#1A120D] shadow-xs'
                    : 'text-text-medium hover:text-text-high'
                }`}
              >
                Frip
              </button>
            </div>
          </div>

          {/* Zone centrale : Navigation marketplace épurée */}
          <nav
            aria-label="Navigation marketplace"
            className="hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium text-text-medium"
          >
            <button
              type="button"
              onClick={onGoMarketHome}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'market-home'
                  ? 'text-text-high font-semibold after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary'
                  : 'hover:text-text-high'
              }`}
            >
              Accueil
            </button>
            <button
              type="button"
              onClick={onGoCatalogue}
              className={`relative py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'market-catalogue'
                  ? 'text-text-high font-semibold after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary'
                  : 'hover:text-text-high'
              }`}
            >
              Catalogue
            </button>
            <button
              type="button"
              onClick={onGoBestSellers}
              className={`relative py-1 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeView === 'market-bestsellers'
                  ? 'text-text-high font-semibold after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary'
                  : 'hover:text-text-high'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Meilleures ventes</span>
            </button>
            {canVendor && (
              <button
                type="button"
                onClick={onGoVendor}
                className={`relative py-1 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeView === 'market-vendor'
                    ? 'text-text-high font-semibold after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-secondary hover:text-text-high'
                }`}
              >
                <Store className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Vendeur</span>
              </button>
            )}
            {canAdmin && (
              <button
                type="button"
                onClick={onGoAdmin}
                className={`relative py-1 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeView === 'admin'
                    ? 'text-text-high font-semibold after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:rounded-full after:bg-primary'
                    : 'text-secondary hover:text-text-high'
                }`}
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Admin</span>
              </button>
            )}
          </nav>

          {/* Zone droite : Actions acheteur */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PWAInstallButton variant="header" className="hidden xl:inline-flex mr-1" />

            <button
              type="button"
              onClick={onSearchClick}
              aria-label="Rechercher dans le catalogue"
              className="inline-flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-[var(--radius-button)] text-text-high hover:bg-bg-surface-2/80 active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <Search className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={onWishlistClick}
              aria-label={`Favoris (${wishlistCount})`}
              className="relative hidden sm:inline-flex items-center justify-center w-10 h-10 rounded-[var(--radius-button)] text-text-high hover:bg-bg-surface-2/80 active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <Heart
                className={`w-[18px] h-[18px] ${
                  wishlistCount > 0 ? 'fill-primary text-primary' : ''
                }`}
                aria-hidden="true"
              />
              {wishlistCount > 0 && (
                <span
                  aria-hidden="true"
                  data-testid="market-wishlist-count"
                  className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] font-mono-tabular text-[10px] font-bold flex items-center justify-center"
                >
                  {wishlistCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onGoAccount}
              aria-label={
                session
                  ? `Mon Dressing (${session.fullName})`
                  : 'Mon Dressing et connexion'
              }
              className="inline-flex items-center justify-center gap-1.5 w-9 h-9 sm:w-auto sm:h-10 sm:px-3 rounded-[var(--radius-button)] text-text-high hover:bg-bg-surface-2/80 active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <User className="w-4 h-4 sm:w-[18px] sm:h-[18px]" aria-hidden="true" />
              {session && (
                <span className="hidden lg:inline font-display text-xs font-semibold text-text-high max-w-[96px] truncate">
                  {session.fullName.split(' ')[0]}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onGoCart}
              aria-label={`Ouvrir le panier (${cartItemCount} articles)`}
              className="relative inline-flex items-center justify-center gap-1.5 h-9 sm:h-10 px-3 sm:px-3.5 rounded-[var(--radius-button)] bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] hover:opacity-92 active:scale-[0.97] transition-[opacity,transform] duration-150 cursor-pointer shadow-xs"
            >
              <ShoppingBag
                className="w-4 h-4 text-[#D4A574] dark:text-[#1A120D]"
                aria-hidden="true"
              />
              <span className="hidden sm:inline font-display text-xs font-semibold">
                Panier
              </span>
              <span
                aria-hidden="true"
                data-testid="market-cart-count"
                className="font-mono-tabular text-xs font-bold text-[#D4A574] dark:text-[#1A120D]"
              >
                {cartItemCount}
              </span>
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
