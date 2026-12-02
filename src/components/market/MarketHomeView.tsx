import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame, MapPin } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import {
  AUTH_LOOKBOOK_IMAGE,
  MARKET_BANNERS,
  SEGMENT_VISUALS,
} from '../../data/catalog';
import type {
  MarketSegment,
  OrderConfirmation,
  Product,
  ProductCondition,
} from '../../types/marketplace';
import {
  computeBestSellers,
  getNewArrivalProducts,
  normalizeProduct,
} from '../../utils/catalogHelpers';
import { formatPriceFcfa } from '../../utils/marketplaceLogic';
import { SegmentIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';
import { ProductCard } from './ProductCard';

interface MarketHomeViewProps {
  products: Product[];
  orders: OrderConfirmation[];
  condition: ProductCondition;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onChangeCondition: (condition: ProductCondition) => void;
  onSelectSegment: (segment: MarketSegment) => void;
  onSelectProduct: (product: Product) => void;
  onGoCatalogueAll: () => void;
  onGoCatalogueByCondition: () => void;
  onGoNewArrivals: () => void;
  onGoBestSellers: () => void;
  onGoAccount: () => void;
}

const SEGMENTS: Exclude<MarketSegment, 'Tous'>[] = [
  'Homme',
  'Femme',
  'Chaussure',
  'Sacs',
  'Bijoux',
  'Enfant',
  'Accessoires',
];

export function MarketHomeView({
  products,
  orders,
  condition,
  wishlistIds,
  onToggleWishlist,
  onChangeCondition,
  onSelectSegment,
  onSelectProduct,
  onGoCatalogueAll,
  onGoCatalogueByCondition,
  onGoNewArrivals,
  onGoBestSellers,
  onGoAccount,
}: MarketHomeViewProps) {
  const [bannerIdx, setBannerIdx] = useState(condition === 'frip' ? 0 : 1);
  const [isBannerHoveredOrFocused, setIsBannerHoveredOrFocused] = useState(false);
  const [isBannerManuallyPaused, setIsBannerManuallyPaused] = useState(false);
  const [bannerAnnouncement, setBannerAnnouncement] = useState('');
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    if (
      shouldReduceMotion ||
      isBannerHoveredOrFocused ||
      isBannerManuallyPaused ||
      MARKET_BANNERS.length <= 1
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % MARKET_BANNERS.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [isBannerHoveredOrFocused, isBannerManuallyPaused, shouldReduceMotion]);

  const goPrevBanner = () => {
    const next = (bannerIdx - 1 + MARKET_BANNERS.length) % MARKET_BANNERS.length;
    setBannerIdx(next);
    setBannerAnnouncement(MARKET_BANNERS[next].title);
  };

  const goNextBanner = () => {
    const next = (bannerIdx + 1) % MARKET_BANNERS.length;
    setBannerIdx(next);
    setBannerAnnouncement(MARKET_BANNERS[next].title);
  };

  const publishedProducts = products
    .map(normalizeProduct)
    .filter((p) => p.status === 'published');
  const conditionProducts = publishedProducts.filter(
    (p) => p.condition === condition,
  );
  const displayPool =
    conditionProducts.length > 0 ? conditionProducts : publishedProducts;

  const newArrivals = getNewArrivalProducts(displayPool);
  const bestSellersResult = computeBestSellers({
    products: publishedProducts,
    orders,
    period: '30d',
    metric: 'quantity',
    limit: 8,
  });

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 sm:py-8 space-y-10 pb-24 md:pb-14">
      {/* Carrousel promotionnel */}
      <section
        aria-label="Sélection mise en avant"
        aria-roledescription="carousel"
        className="space-y-3"
        onMouseEnter={() => setIsBannerHoveredOrFocused(true)}
        onMouseLeave={() => setIsBannerHoveredOrFocused(false)}
        onFocus={() => setIsBannerHoveredOrFocused(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsBannerHoveredOrFocused(false);
          }
        }}
      >
        <p className="sr-only" aria-live="polite">
          {bannerAnnouncement}
        </p>
        <div className="relative overflow-hidden rounded-[var(--radius-card)] bg-primary text-[#2B211B] border border-border shadow-layer-sm">
          <div
            className={`flex ${
              shouldReduceMotion
                ? ''
                : 'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]'
            }`}
            style={{ transform: `translateX(-${bannerIdx * 100}%)` }}
          >
            {MARKET_BANNERS.map((banner, idx) => {
              const isActive = idx === bannerIdx;
              return (
                <div
                  key={banner.id}
                  aria-hidden={!isActive}
                  className="w-full shrink-0 grid grid-cols-1 md:grid-cols-12 md:h-[360px] lg:h-[400px] items-stretch"
                >
                  <div className="md:col-span-6 p-6 sm:p-8 lg:px-10 lg:py-10 flex flex-col justify-center space-y-3">
                    <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#2B211B]/85">
                      {banner.eyebrow}
                    </p>
                    <h1 className="font-display text-2xl sm:text-[1.75rem] lg:text-3xl font-extrabold leading-tight text-[#1A120D] [text-wrap:balance]">
                      {banner.title}
                    </h1>
                    <p className="font-body text-sm sm:text-base text-[#2B211B]/90 max-w-lg">
                      {banner.subtitle}
                    </p>
                    <div className="pt-1">
                      <button
                        type="button"
                        tabIndex={isActive ? 0 : -1}
                        onClick={() => {
                          onChangeCondition(banner.condition);
                          onGoCatalogueByCondition();
                        }}
                        className="inline-flex items-center gap-2 rounded-[var(--radius-button)] bg-[#2B211B] px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-[#FBF7EF] hover:bg-[#1A120D] active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
                      >
                        <span>{banner.ctaLabel}</span>
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className="relative h-60 sm:h-72 md:h-full md:col-span-6 bg-bg-surface-2 overflow-hidden">
                    <ResilientImage
                      src={banner.imageUrl}
                      alt={banner.title}
                      priority={idx === 0 || isActive}
                      sizes="(max-width: 767px) 100vw, 50vw"
                      className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={goPrevBanner}
            aria-label="Bannière précédente"
            className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border border-border bg-bg-surface-1 text-text-medium flex items-center justify-center hover:border-primary hover:text-text-high active:scale-[0.95] transition-[border-color,color,transform] duration-150 cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-1">
            {MARKET_BANNERS.map((banner, idx) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`Afficher la bannière ${idx + 1}`}
                aria-pressed={idx === bannerIdx}
                onClick={() => {
                  setBannerIdx(idx);
                  setBannerAnnouncement(banner.title);
                }}
                className="min-w-[44px] min-h-[44px] sm:min-w-[28px] sm:min-h-[28px] flex items-center justify-center px-1 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className={`block h-1.5 rounded-full transition-[width,background-color] duration-200 ease-out ${
                    idx === bannerIdx ? 'w-7 bg-primary' : 'w-2 bg-border'
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={goNextBanner}
            aria-label="Bannière suivante"
            className="w-11 h-11 sm:w-8 sm:h-8 rounded-full border border-border bg-bg-surface-1 text-text-medium flex items-center justify-center hover:border-primary hover:text-text-high active:scale-[0.95] transition-[border-color,color,transform] duration-150 cursor-pointer"
          >
            <ChevronRight className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
          </button>

          {!shouldReduceMotion && (
            <button
              type="button"
              onClick={() => setIsBannerManuallyPaused((p) => !p)}
              aria-pressed={isBannerManuallyPaused}
              aria-label={
                isBannerManuallyPaused
                  ? 'Reprendre le défilement des bannières'
                  : 'Mettre en pause le défilement des bannières'
              }
              className="ml-1 px-2.5 min-h-[44px] sm:min-h-[32px] rounded-full border border-border bg-bg-surface-1 text-[11px] font-mono-tabular font-semibold text-text-medium hover:border-primary hover:text-text-high active:scale-[0.97] transition-[border-color,color,transform] duration-150 cursor-pointer"
            >
              {isBannerManuallyPaused ? 'Lire' : 'Pause'}
            </button>
          )}
        </div>
      </section>

      {/* Par catégories */}
      <section aria-labelledby="heading-categories" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="heading-categories"
            className="font-display text-lg sm:text-xl font-bold text-text-high"
          >
            Par catégories
          </h2>
          <button
            type="button"
            data-testid="home-see-all-categories"
            onClick={onGoCatalogueAll}
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 px-1 font-display text-xs sm:text-sm font-semibold text-secondary hover:text-text-high cursor-pointer"
          >
            <span>Tout voir</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 contain-grid">
          {SEGMENTS.map((segment, idx) => {
            const visual = SEGMENT_VISUALS[segment];
            return (
              <button
                key={segment}
                type="button"
                onClick={() => onSelectSegment(segment)}
                className={`group relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg-surface-1 text-left hover:border-primary active:scale-[0.98] transition-[border-color,box-shadow,transform] duration-200 cursor-pointer shadow-layer-sm ${
                  idx === SEGMENTS.length - 1 ? 'col-span-2 sm:col-span-2 lg:col-span-1' : ''
                }`}
              >
                <div
                  className={`${
                    idx === SEGMENTS.length - 1
                      ? 'aspect-[2/1] lg:aspect-[4/3]'
                      : 'aspect-[4/3]'
                  } w-full bg-bg-surface-2 overflow-hidden`}
                >
                  <ResilientImage
                    src={visual.imageUrl}
                    sizes="(max-width: 639px) 50vw, 18vw"
                    alt={segment}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                </div>
                <div className="p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-text-high truncate">
                      {segment}
                    </p>
                    <p className="font-body text-[11px] text-text-medium truncate">
                      {visual.subtitle}
                    </p>
                  </div>
                  <span className="w-7 h-7 rounded-lg bg-bg-surface-2 text-secondary flex items-center justify-center shrink-0">
                    <SegmentIcon segment={segment} className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Nouveautés */}
      <section aria-labelledby="heading-nouveautes" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="heading-nouveautes"
              className="font-display text-lg sm:text-xl font-bold text-text-high"
            >
              Nouveautés
            </h2>
            <p className="font-body text-xs sm:text-sm text-text-medium">
              Pièces publiées ces 14 derniers jours · Mode{' '}
              {condition === 'frip' ? 'Friperie' : 'Neuf'}
            </p>
          </div>
          <button
            type="button"
            data-testid="home-see-all-new"
            onClick={onGoNewArrivals}
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 px-1 font-display text-xs sm:text-sm font-semibold text-secondary hover:text-text-high cursor-pointer shrink-0"
          >
            <span>Tout voir</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {newArrivals.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-6 text-center space-y-2">
            <p className="font-display text-sm font-bold text-text-high">
              Aucune nouveauté publiée ces 14 derniers jours dans cet univers.
            </p>
            <button
              type="button"
              onClick={onGoCatalogueAll}
              className="inline-flex items-center justify-center min-h-[44px] sm:min-h-0 px-3 font-display text-xs font-semibold text-secondary underline underline-offset-4 cursor-pointer"
            >
              Explorer tout le catalogue
            </button>
          </div>
        ) : (
          <div className="flex gap-3 sm:gap-5 overflow-x-auto pb-2 snap-x">
            {newArrivals.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                priority={idx < 2}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectProduct}
                className="min-w-[200px] w-[200px] sm:min-w-[255px] sm:w-[255px] snap-start shrink-0"
              />
            ))}
          </div>
        )}
      </section>

      {/* Meilleures ventes */}
      <section aria-labelledby="heading-bestsellers" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="heading-bestsellers"
              className="font-display text-lg sm:text-xl font-bold text-text-high"
            >
              Meilleures ventes
            </h2>
            <p className="font-body text-xs sm:text-sm text-text-medium">
              Classement réel sur les 30 derniers jours
            </p>
          </div>
          <button
            type="button"
            data-testid="home-see-all-bestsellers"
            onClick={onGoBestSellers}
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 px-1 font-display text-xs sm:text-sm font-semibold text-secondary hover:text-text-high cursor-pointer shrink-0"
          >
            <span>Tout voir</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {bestSellersResult.entries.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-layer-sm">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-[var(--radius-button)] bg-bg-surface-2 text-secondary flex items-center justify-center shrink-0">
                <Flame className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-text-high">
                  Aucune vente enregistrée sur les 30 derniers jours.
                </p>
                <p className="font-body text-xs text-text-medium mt-0.5">
                  Le classement est calculé uniquement à partir des commandes payées ou confirmées.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onGoBestSellers}
              className="rounded-[var(--radius-button)] border border-border bg-bg-surface-2 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-primary active:scale-[0.97] transition-[border-color,transform] duration-150 shrink-0 cursor-pointer"
            >
              Ouvrir le classement
            </button>
          </div>
        ) : (
          <div className="flex gap-3 sm:gap-5 overflow-x-auto pb-2 snap-x">
            {bestSellersResult.entries.map((entry) => (
              <div
                key={`bs-${entry.product.id}`}
                className="min-w-[200px] w-[200px] sm:min-w-[255px] sm:w-[255px] snap-start shrink-0 space-y-1.5"
              >
                <ProductCard
                  product={entry.product}
                  isWishlisted={wishlistIds.includes(entry.product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelect={onSelectProduct}
                />
                <p className="font-mono-tabular text-[11px] text-text-medium px-1 truncate">
                  #{entry.rank} · {entry.quantitySold}{' '}
                  {entry.quantitySold > 1 ? 'vendues' : 'vendue'} ·{' '}
                  {formatPriceFcfa(entry.revenueFcfa)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Aperçu du catalogue */}
      <section aria-labelledby="heading-all-items" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="heading-all-items"
            className="font-display text-lg sm:text-xl font-bold text-text-high"
          >
            Toutes les pièces ({condition === 'frip' ? 'Frip' : 'Neuf'})
          </h2>
          <button
            type="button"
            data-testid="home-see-all-condition"
            onClick={onGoCatalogueByCondition}
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 px-1 font-display text-xs sm:text-sm font-semibold text-secondary hover:text-text-high cursor-pointer"
          >
            <span>Tout voir ({displayPool.length})</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
          {displayPool.slice(0, 8).map((product) => (
            <ProductCard
              key={`all-${product.id}`}
              product={product}
              isWishlisted={wishlistIds.includes(product.id)}
              onToggleWishlist={onToggleWishlist}
              onSelect={onSelectProduct}
            />
          ))}
        </div>

        {displayPool.length > 8 && (
          <div className="pt-2 flex justify-center">
            <button
              type="button"
              onClick={onGoCatalogueByCondition}
              className="inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border border-border bg-bg-surface-1 px-5 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-text-high hover:border-primary active:scale-[0.97] transition-[border-color,transform] duration-150 cursor-pointer"
            >
              <span>Voir les {displayPool.length} pièces du catalogue</span>
              <ChevronRight className="w-4 h-4 text-secondary" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>

      {/* Mon Dressing & Retrait Express */}
      <section className="overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg-surface-1 grid grid-cols-1 md:grid-cols-12 items-stretch shadow-layer-sm">
        <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-secondary">
            <MapPin className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Mon Dressing &amp; Points Relais Bénin</span>
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-bold text-text-high">
            Vos tailles sauvegardées, alertes de retour en stock et retrait gratuit
          </h2>
          <p className="font-body text-sm text-text-medium max-w-xl">
            Enregistrez vos mensurations dans Mon Dressing, repérez les pièces près de votre quartier et commandez en 3 étapes avec Mobile Money et reçu QR.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoAccount}
              className="rounded-[var(--radius-button)] bg-primary px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-[#2B211B] hover:bg-accent active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              Ouvrir Mon Dressing
            </button>
            <button
              type="button"
              onClick={onGoCatalogueAll}
              className="rounded-[var(--radius-button)] border border-border bg-bg-surface-2 px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-text-high hover:border-primary active:scale-[0.97] transition-[border-color,transform] duration-150 cursor-pointer"
            >
              Filtrer près de chez moi
            </button>
          </div>
        </div>

        <div className="relative h-56 sm:h-64 md:h-auto md:col-span-5 md:min-h-[280px] bg-[#2B211B] overflow-hidden order-first md:order-last">
          <ResilientImage
            src={AUTH_LOOKBOOK_IMAGE}
            sizes="(max-width: 767px) 100vw, 42vw"
            alt="Atelier Goma Delano Collection"
            className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
          />
        </div>
      </section>
    </div>
  );
}
