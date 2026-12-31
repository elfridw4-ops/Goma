import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  MapPin,
  Star,
  Store,
} from 'lucide-react';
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
  Shop,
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
  shops: Shop[];
  orders: OrderConfirmation[];
  condition: ProductCondition;
  wishlistIds: string[];
  onToggleWishlist: (productId: string) => void;
  onChangeCondition: (condition: ProductCondition) => void;
  onHeroSearch: (query: string) => void;
  onSelectSegment: (segment: MarketSegment) => void;
  onSelectShop: (shopId: string) => void;
  onSelectProduct: (product: Product) => void;
  onGoCatalogueAll: () => void;
  onGoCatalogueByCondition: () => void;
  onGoCatalogueBudget: (maxFcfa: number) => void;
  onGoNewArrivals: () => void;
  onGoBestSellers: () => void;
  onGoAccount: () => void;
}

type CollectionTab = 'featured' | 'bestsellers' | 'budget';

const SEGMENTS: Exclude<MarketSegment, 'Tous'>[] = [
  'Homme',
  'Femme',
  'Chaussure',
  'Sacs',
  'Bijoux',
  'Enfant',
  'Accessoires',
  'Maison & Déco',
  'Beauté & Soin',
  'Électronique',
  'Sport & Loisirs',
];

export function MarketHomeView({
  products,
  shops,
  orders,
  condition,
  wishlistIds,
  onToggleWishlist,
  onChangeCondition,
  onSelectSegment,
  onSelectShop,
  onSelectProduct,
  onGoCatalogueAll,
  onGoCatalogueByCondition,
  onGoCatalogueBudget,
  onGoNewArrivals,
  onGoBestSellers,
  onGoAccount,
}: MarketHomeViewProps) {
  const [bannerIndex, setBannerIndex] = useState<number>(() =>
    condition === 'neuf' ? 1 : 0,
  );
  const [isCarouselPaused, setIsCarouselPaused] = useState<boolean>(false);
  const [activeCollectionTab, setActiveCollectionTab] =
    useState<CollectionTab>('featured');

  // Synchroniser le slide principal quand l'utilisateur bascule Neuf / Frip dans le header
  useEffect(() => {
    const matchingIdx = MARKET_BANNERS.findIndex(
      (b) => b.condition === condition,
    );
    if (matchingIdx >= 0) {
      setBannerIndex(matchingIdx);
    }
  }, [condition]);

  // Rotation automatique douce (respecte Pause & prefers-reduced-motion)
  useEffect(() => {
    if (isCarouselPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % MARKET_BANNERS.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isCarouselPaused]);

  const activeBanner =
    MARKET_BANNERS[bannerIndex % MARKET_BANNERS.length] ?? MARKET_BANNERS[0];

  const publishedProducts = products
    .map(normalizeProduct)
    .filter((p) => p.status === 'published');
  const conditionProducts = publishedProducts.filter(
    (p) => p.condition === condition,
  );
  const displayPool =
    conditionProducts.length > 0 ? conditionProducts : publishedProducts;

  const diversifyBySegment = (items: Product[]): Product[] => {
    const variedFirst = items.filter((p) =>
      ['Électronique', 'Maison & Déco', 'Beauté & Soin', 'Sport & Loisirs'].includes(
        p.segment,
      ),
    );
    const classic = items.filter(
      (p) =>
        !['Électronique', 'Maison & Déco', 'Beauté & Soin', 'Sport & Loisirs'].includes(
          p.segment,
        ),
    );
    const ordered: Product[] = [];
    const maxLen = Math.max(variedFirst.length, classic.length);
    for (let i = 0; i < maxLen; i += 1) {
      if (i < classic.length) ordered.push(classic[i]);
      if (i < variedFirst.length) ordered.push(variedFirst[i]);
    }
    return ordered;
  };

  const newArrivals = diversifyBySegment(getNewArrivalProducts(displayPool));
  const topNewIds = new Set(newArrivals.slice(0, 4).map((p) => p.id));
  const nonNewFeatured = diversifyBySegment(
    displayPool.filter((p) => !topNewIds.has(p.id)),
  );
  const featuredPool =
    nonNewFeatured.length >= 4
      ? [...nonNewFeatured, ...displayPool.filter((p) => topNewIds.has(p.id))]
      : diversifyBySegment(displayPool);
  const budgetUnder5k = publishedProducts.filter(
    (p) => p.stockCount > 0 && p.priceFcfa <= 5000,
  );
  const bestSellersResult = computeBestSellers({
    products: publishedProducts,
    orders,
    period: '30d',
    metric: 'quantity',
    limit: 8,
  });

  const activeShops = shops
    .filter((s) => s.status !== 'suspended' && s.status !== 'rejected')
    .slice(0, 4);

  const isOchreSlide = activeBanner.id === 'frip-choix';
  const isEspressoSlide = activeBanner.id === 'atelier-neuf';

  const handleBannerCta = () => {
    if (activeBanner.id === 'atelier-cotonou') {
      const haieViveShop = shops.find(
        (s) => s.id === 'shop-atelier-haie-vive',
      );
      if (haieViveShop) {
        onSelectShop(haieViveShop.id);
        return;
      }
    }
    if (activeBanner.condition !== condition) {
      onChangeCondition(activeBanner.condition);
    }
    onGoCatalogueByCondition();
  };

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-4 sm:py-7 space-y-10 sm:space-y-12 pb-12">
      {/* 1. Hero Carrousel classique (Bannière éditoriale + photo encadrée + contrôles) */}
      <section aria-label="Bannières à la une Marketplace Goma" className="space-y-4">
        <div
          className={`relative overflow-hidden rounded-[22px] sm:rounded-3xl border border-border shadow-layer-sm transition-colors duration-300 ${
            isOchreSlide
              ? 'bg-[#B98322] text-[#1A120D]'
              : isEspressoSlide
                ? 'bg-[#2B211B] text-[#FBF7EF]'
                : 'bg-[#7A4B2B] text-[#FBF7EF]'
          }`}
        >
          <div className="grid grid-cols-1 md:grid-cols-12 items-center">
            {/* Texte + CTA */}
            <div className="md:col-span-6 px-6 pt-7 pb-6 sm:p-8 lg:p-12 space-y-4">
              <p
                className={`font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] ${
                  isOchreSlide ? 'text-[#2B211B]/85' : 'text-[#D4A574]'
                }`}
              >
                {activeBanner.eyebrow}
              </p>

              <h1
                className={`font-display text-2xl sm:text-3xl lg:text-[2.4rem] font-extrabold leading-[1.1] tracking-tight [text-wrap:balance] ${
                  isOchreSlide ? 'text-[#1A120D]' : 'text-[#FBF7EF]'
                }`}
              >
                {activeBanner.title}
              </h1>

              <p
                className={`font-body text-sm sm:text-base leading-relaxed max-w-lg ${
                  isOchreSlide ? 'text-[#1A120D]/85' : 'text-[#F2E9DA]/88'
                }`}
              >
                {activeBanner.subtitle}
              </p>

              <div className="pt-1">
                <button
                  type="button"
                  data-testid="home-hero-banner-cta"
                  onClick={handleBannerCta}
                  className={`inline-flex items-center gap-2 rounded-[var(--radius-button)] px-5 py-3 min-h-[44px] text-xs sm:text-sm font-display font-bold active:scale-[0.98] transition-[opacity,background-color,transform] cursor-pointer shadow-xs ${
                    isOchreSlide
                      ? 'bg-[#241A14] text-[#FBF7EF] hover:bg-[#1A120D]'
                      : 'bg-primary text-[#1A120D] hover:bg-accent'
                  }`}
                >
                  <span>{activeBanner.ctaLabel}</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Visuel produit encadré */}
            <div className="md:col-span-6 px-3 pb-3 md:p-5 lg:p-6">
              <div className="relative overflow-hidden rounded-2xl bg-[#FDFCFB] p-2 sm:p-2.5 shadow-md">
                <div className="relative aspect-[4/3] sm:aspect-[16/11] w-full overflow-hidden rounded-xl bg-bg-surface-2">
                  <ResilientImage
                    src={activeBanner.imageUrl}
                    priority
                    sizes="(max-width: 767px) 92vw, 46vw"
                    alt={activeBanner.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Contrôles carrousel (<  dots  >  Pause) */}
        <div className="flex items-center justify-center gap-3">
          <button
            type="button"
            aria-label="Bannière précédente"
            onClick={() =>
              setBannerIndex(
                (prev) =>
                  (prev - 1 + MARKET_BANNERS.length) % MARKET_BANNERS.length,
              )
            }
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border bg-bg-surface-1 flex items-center justify-center text-text-high hover:border-primary active:scale-95 transition-[border-color,transform] shadow-layer-sm cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div
            role="tablist"
            aria-label="Choisir une bannière"
            className="flex items-center gap-2 px-1"
          >
            {MARKET_BANNERS.map((banner, idx) => {
              const isCurrent = idx === bannerIndex;
              return (
                <button
                  key={banner.id}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Afficher la bannière ${idx + 1} : ${banner.title}`}
                  onClick={() => setBannerIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                    isCurrent
                      ? 'w-6 bg-primary'
                      : 'w-1.5 bg-border hover:bg-text-low'
                  }`}
                />
              );
            })}
          </div>

          <button
            type="button"
            aria-label="Bannière suivante"
            onClick={() =>
              setBannerIndex((prev) => (prev + 1) % MARKET_BANNERS.length)
            }
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-full border border-border bg-bg-surface-1 flex items-center justify-center text-text-high hover:border-primary active:scale-95 transition-[border-color,transform] shadow-layer-sm cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-pressed={isCarouselPaused}
            onClick={() => setIsCarouselPaused((prev) => !prev)}
            className="h-9 sm:h-10 rounded-full border border-border bg-bg-surface-1 px-4 text-xs font-display font-semibold text-text-high hover:border-primary active:scale-95 transition-[border-color,transform] shadow-layer-sm cursor-pointer"
          >
            {isCarouselPaused ? 'Lecture' : 'Pause'}
          </button>
        </div>
      </section>

      {/* 2. Par catégories (7 rayons classiques) */}
      <section aria-labelledby="heading-categories" className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <h2
            id="heading-categories"
            className="font-display text-lg sm:text-2xl font-bold text-text-high"
          >
            Par catégories
          </h2>
          <button
            type="button"
            data-testid="home-see-all-categories"
            onClick={onGoCatalogueAll}
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 px-1 font-display text-xs sm:text-sm font-semibold text-text-medium hover:text-text-high cursor-pointer"
          >
            <span>Tout voir</span>
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 contain-grid">
          {SEGMENTS.map((segment, idx) => {
            const visual = SEGMENT_VISUALS[segment];
            const isTrailingTile = idx === SEGMENTS.length - 1;
            return (
              <button
                key={segment}
                type="button"
                onClick={() => onSelectSegment(segment)}
                className={`group relative overflow-hidden rounded-[var(--radius-card)] border border-border bg-bg-surface-1 text-left hover:border-primary active:scale-[0.98] transition-[border-color,box-shadow,transform] duration-200 cursor-pointer shadow-layer-sm ${
                  isTrailingTile
                    ? 'col-span-2 sm:col-span-2 lg:col-span-2'
                    : ''
                }`}
              >
                <div
                  className={`${
                    isTrailingTile
                      ? 'aspect-[2/1] sm:aspect-[2/1] lg:aspect-[2.15/1]'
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
                  <span className="w-8 h-8 rounded-lg bg-bg-surface-2 text-secondary flex items-center justify-center shrink-0">
                    <SegmentIcon segment={segment} className="w-4 h-4" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Nouveautés */}
      <section aria-labelledby="heading-new-arrivals" className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2
              id="heading-new-arrivals"
              className="font-display text-lg sm:text-2xl font-bold text-text-high"
            >
              Nouveautés
            </h2>
            <p className="font-body text-xs sm:text-sm text-text-medium mt-0.5">
              Pièces publiées ces 14 derniers jours ({condition === 'frip' ? 'Friperie' : 'Neuf'})
            </p>
          </div>
          <button
            type="button"
            data-testid="home-see-all-new"
            onClick={onGoNewArrivals}
            className="inline-flex items-center gap-0.5 min-h-[44px] sm:min-h-0 px-1 font-display text-xs sm:text-sm font-semibold text-text-medium hover:text-text-high cursor-pointer"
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
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
            {newArrivals.slice(0, 4).map((product, idx) => (
              <ProductCard
                key={`new-${product.id}`}
                product={product}
                priority={idx < 2}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. Sélection interactive (À la une | Meilleures ventes | Petits prix) */}
      <section aria-labelledby="heading-collection-tabs" className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-4">
          <div>
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-secondary dark:text-primary">
              Catalogue vérifié
            </p>
            <h2
              id="heading-collection-tabs"
              className="font-display text-xl sm:text-2xl font-bold text-text-high"
            >
              Sélection du moment
            </h2>
          </div>

          <div
            role="tablist"
            aria-label="Filtrer la sélection d'accueil"
            className="flex flex-wrap items-center gap-1.5"
          >
            {(
              [
                {
                  id: 'featured',
                  label: `À la une · ${condition === 'frip' ? 'Frip' : 'Neuf'}`,
                },
                { id: 'bestsellers', label: 'Meilleures ventes' },
                { id: 'budget', label: `Petits prix ≤ 5 000 F (${budgetUnder5k.length})` },
              ] as const
            ).map((tab) => {
              const selected = activeCollectionTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveCollectionTab(tab.id)}
                  className={`px-3.5 py-2 min-h-[40px] sm:min-h-0 rounded-[var(--radius-button)] border text-xs font-display font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    selected
                      ? 'border-[#1A120D] bg-[#1A120D] text-[#FBF7EF] dark:border-primary dark:bg-primary dark:text-[#1A120D]'
                      : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {activeCollectionTab === 'featured' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
              {featuredPool.slice(0, 8).map((product) => (
                <ProductCard
                  key={`feat-${product.id}`}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                data-testid="home-see-all-condition"
                onClick={onGoCatalogueByCondition}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border border-border bg-bg-surface-1 px-5 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-text-high hover:border-primary active:scale-[0.97] transition-[border-color,transform] cursor-pointer"
              >
                <span>
                  Voir les {displayPool.length} pièces ({condition === 'frip' ? 'Frip' : 'Neuf'})
                </span>
                <ChevronRight className="w-4 h-4 text-secondary" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {activeCollectionTab === 'bestsellers' && (
          <div className="space-y-5">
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
                  data-testid="home-see-all-bestsellers"
                  onClick={onGoBestSellers}
                  className="rounded-[var(--radius-button)] border border-border bg-bg-surface-2 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-primary shrink-0 cursor-pointer"
                >
                  Ouvrir le classement
                </button>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
                  {bestSellersResult.entries.map((entry) => (
                    <div key={`bs-${entry.product.id}`} className="space-y-1.5">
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
                <div className="flex justify-center">
                  <button
                    type="button"
                    data-testid="home-see-all-bestsellers"
                    onClick={onGoBestSellers}
                    className="inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border border-border bg-bg-surface-1 px-5 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-text-high hover:border-primary cursor-pointer"
                  >
                    <span>Voir tout le classement</span>
                    <ChevronRight className="w-4 h-4 text-secondary" aria-hidden="true" />
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {activeCollectionTab === 'budget' && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
              {budgetUnder5k.slice(0, 8).map((product) => (
                <ProductCard
                  key={`bud-${product.id}`}
                  product={product}
                  isWishlisted={wishlistIds.includes(product.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelect={onSelectProduct}
                />
              ))}
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => onGoCatalogueBudget(5000)}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-button)] border border-border bg-bg-surface-1 px-5 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-text-high hover:border-primary cursor-pointer"
              >
                <span>Toutes les pièces ≤ 5 000 F ({budgetUnder5k.length})</span>
                <ChevronRight className="w-4 h-4 text-secondary" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 5. Boutiques partenaires vérifiées */}
      {activeShops.length > 0 && (
        <section aria-labelledby="heading-partner-shops" className="space-y-4">
          <div className="flex items-end justify-between gap-4">
            <div>
              <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-secondary dark:text-primary">
                Points relais &amp; Ateliers
              </p>
              <h2
                id="heading-partner-shops"
                className="font-display text-xl sm:text-2xl font-bold text-text-high"
              >
                Boutiques vérifiées au Bénin
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {activeShops.map((shop) => {
              const count = publishedProducts.filter(
                (p) => p.shopId === shop.id,
              ).length;
              return (
                <div
                  key={shop.id}
                  className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-5 flex flex-col justify-between gap-4 shadow-layer-sm hover:border-primary transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-[#1A120D] text-[#D4A574] flex items-center justify-center font-display text-sm font-bold shrink-0">
                          {shop.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3
                            translate="no"
                            className="font-display text-base font-bold text-text-high truncate"
                          >
                            {shop.name}
                          </h3>
                          <p className="font-body text-xs text-text-medium truncate">
                            {shop.city}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-text-high shrink-0">
                        <Star className="w-3.5 h-3.5 text-primary fill-primary" aria-hidden="true" />
                        <span>{shop.rating.toFixed(1).replace('.', ',')}</span>
                      </span>
                    </div>

                    <p className="font-body text-xs text-text-medium leading-relaxed line-clamp-2">
                      {shop.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-border flex items-center justify-between gap-2">
                    <span className="font-mono-tabular text-xs text-text-medium">
                      {count} {count > 1 ? 'pièces actives' : 'pièce active'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectShop(shop.id)}
                      className="inline-flex items-center gap-1 font-display text-xs font-bold text-secondary dark:text-primary hover:underline underline-offset-4 cursor-pointer"
                    >
                      <Store className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Visiter la boutique</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 6. Mon Dressing & Retrait Express */}
      <section className="overflow-hidden rounded-3xl border border-[#D4A574]/25 bg-[#1A120D] text-[#FBF7EF] grid grid-cols-1 md:grid-cols-12 items-stretch shadow-layer-md">
        <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-mono-tabular font-semibold uppercase tracking-wider text-[#D4A574]">
            <MapPin className="w-4 h-4" aria-hidden="true" />
            <span>Mon Dressing &amp; Points Relais</span>
          </div>
          <h2 className="font-display text-2xl sm:text-[1.75rem] font-bold leading-tight text-[#FBF7EF]">
            Vos tailles sauvegardées, alertes de retour en stock et retrait gratuit
          </h2>
          <p className="font-body text-sm text-[#F2E9DA]/85 max-w-xl leading-relaxed">
            Enregistrez vos mensurations dans Mon Dressing, repérez les pièces près de votre quartier et commandez en 3 étapes avec Mobile Money et reçu QR.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoAccount}
              className="rounded-[var(--radius-button)] bg-primary px-5 py-3 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-bold text-[#1A120D] hover:bg-accent active:scale-[0.97] transition-[background-color,transform] cursor-pointer"
            >
              Ouvrir Mon Dressing
            </button>
            <button
              type="button"
              onClick={onGoCatalogueAll}
              className="rounded-[var(--radius-button)] border border-[#F2E9DA]/25 bg-[#FBF7EF]/10 px-5 py-3 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-[#FBF7EF] hover:border-[#D4A574] active:scale-[0.97] transition-[border-color,transform] cursor-pointer"
            >
              Filtrer près de chez moi
            </button>
          </div>
        </div>

        <div className="relative h-56 sm:h-64 md:h-auto md:col-span-5 md:min-h-[290px] bg-[#2B211B] overflow-hidden order-first md:order-last">
          <ResilientImage
            src={AUTH_LOOKBOOK_IMAGE}
            sizes="(max-width: 767px) 100vw, 42vw"
            alt="Boutiques partenaires de la marketplace Goma au Bénin"
            className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
          />
        </div>
      </section>
    </div>
  );
}
