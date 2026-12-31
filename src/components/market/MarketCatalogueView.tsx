import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Compass,
  Loader2,
  MapPin,
  Ruler,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  X,
} from 'lucide-react';
import type {
  GeoCoordinates,
  MarketSegment,
  Product,
  ProductColor,
  ProductCondition,
  Shop,
  SortOption,
} from '../../types/marketplace';
import {
  deriveProductColor,
  getColorSwatchStyle,
  PRODUCT_COLORS,
} from '../../utils/catalogHelpers';
import {
  BENIN_DISTRICTS,
  computeProductDistanceKm,
} from '../../utils/geoDistance';
import { formatPriceFcfa } from '../../utils/marketplaceLogic';
import { SegmentIcon } from '../icons/BrandIcons';
import { ProductCard } from './ProductCard';

interface MarketCatalogueViewProps {
  products: Product[];
  shops: Shop[];
  conditionFilter: ProductCondition | 'all';
  filterMode: 'all' | 'nouveautes';
  selectedSegment: string;
  searchQuery: string;
  selectedSizeFilter: string;
  useMySizes: boolean;
  preferredSizes: string[];
  selectedColorFilter: ProductColor | 'all';
  minPriceFcfa?: number;
  maxPriceFcfa?: number;
  inStockOnly: boolean;
  nearDistrictId: string;
  maxDistanceKm?: number;
  userCoords: GeoCoordinates | null;
  geoPending?: boolean;
  sortBy: SortOption;
  activeShop: Shop | null;
  wishlistIds: string[];
  autoFocusSearchTick?: number;
  onToggleWishlist: (productId: string) => void;
  onChangeConditionFilter: (c: ProductCondition | 'all') => void;
  onChangeFilterMode: (f: 'all' | 'nouveautes') => void;
  onSelectSegment: (segment: string) => void;
  onSearchChange: (q: string) => void;
  onSelectSizeFilter: (size: string) => void;
  onToggleUseMySizes: () => void;
  onGoDressingSizes: () => void;
  onSelectColorFilter: (color: ProductColor | 'all') => void;
  onChangePriceRange: (min?: number, max?: number) => void;
  onToggleInStockOnly: () => void;
  onSelectNearDistrict: (districtId: string) => void;
  onChangeMaxDistanceKm: (km?: number) => void;
  onUseGeolocation: () => void;
  onSortChange: (sort: SortOption) => void;
  onClearShop: () => void;
  onResetFilters: () => void;
  onSelectProduct: (product: Product) => void;
}

const SEGMENTS: MarketSegment[] = [
  'Tous',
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

const QUICK_SIZES = ['XS', 'S', 'M', 'L', 'XL', '38', '40', '42', '43', 'Unique'];

const PRICE_PRESETS: Array<{ label: string; max?: number }> = [
  { label: 'Tout prix', max: undefined },
  { label: '≤ 2 500 F', max: 2500 },
  { label: '≤ 10 000 F', max: 10000 },
  { label: '≤ 25 000 F', max: 25000 },
];

export function MarketCatalogueView({
  products,
  shops,
  conditionFilter,
  filterMode,
  selectedSegment,
  searchQuery,
  selectedSizeFilter,
  useMySizes,
  preferredSizes,
  selectedColorFilter,
  minPriceFcfa,
  maxPriceFcfa,
  inStockOnly,
  nearDistrictId,
  maxDistanceKm,
  userCoords,
  geoPending = false,
  sortBy,
  activeShop,
  wishlistIds,
  autoFocusSearchTick = 0,
  onToggleWishlist,
  onChangeConditionFilter,
  onChangeFilterMode,
  onSelectSegment,
  onSearchChange,
  onSelectSizeFilter,
  onToggleUseMySizes,
  onGoDressingSizes,
  onSelectColorFilter,
  onChangePriceRange,
  onToggleInStockOnly,
  onSelectNearDistrict,
  onChangeMaxDistanceKm,
  onUseGeolocation,
  onSortChange,
  onClearShop,
  onResetFilters,
  onSelectProduct,
}: MarketCatalogueViewProps) {
  const searchInputRef = useRef<HTMLInputElement>(null);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);

  const visibleColorFilters = useMemo(() => {
    if (showAllColors) {
      return PRODUCT_COLORS;
    }
    const presentColors = new Set<ProductColor>();
    for (const p of products) {
      presentColors.add(deriveProductColor(p));
    }
    if (selectedColorFilter !== 'all') {
      presentColors.add(selectedColorFilter);
    }
    const filtered = PRODUCT_COLORS.filter((c) => presentColors.has(c));
    return filtered.length > 0 ? filtered : PRODUCT_COLORS;
  }, [products, selectedColorFilter, showAllColors]);

  const hiddenColorCount = Math.max(
    0,
    PRODUCT_COLORS.length - visibleColorFilters.length,
  );

  useEffect(() => {
    if (autoFocusSearchTick <= 0) return;
    const raf = window.requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [autoFocusSearchTick]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedSizeFilter || useMySizes) count += 1;
    if (selectedColorFilter !== 'all') count += 1;
    if (minPriceFcfa || maxPriceFcfa) count += 1;
    if (inStockOnly) count += 1;
    if (nearDistrictId || maxDistanceKm) count += 1;
    return count;
  }, [
    selectedSizeFilter,
    useMySizes,
    selectedColorFilter,
    minPriceFcfa,
    maxPriceFcfa,
    inStockOnly,
    nearDistrictId,
    maxDistanceKm,
  ]);

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 sm:py-10 space-y-6 pb-24 md:pb-14">
      {activeShop ? (
        <div className="rounded-2xl border border-border bg-bg-surface-2 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-display font-semibold text-secondary">
              <Store className="w-4 h-4" aria-hidden="true" />
              <span>Boutique vérifiée · {activeShop.city}</span>
            </div>
            <h1 translate="no" className="font-display text-2xl font-bold text-text-high">
              {activeShop.name}
            </h1>
            <p className="font-body text-sm text-text-medium">
              {activeShop.description}
            </p>
            <p className="inline-flex items-center gap-1 font-mono-tabular text-xs text-text-medium pt-1">
              <Star className="w-3.5 h-3.5 text-primary fill-primary" aria-hidden="true" />
              <span>
                {activeShop.rating.toFixed(1).replace('.', ',')} ({activeShop.reviewCount} avis)
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClearShop}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-border bg-bg-surface-1 px-4 py-2 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-secondary active:scale-[0.97] transition-[border-color,transform] duration-150 self-start sm:self-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Voir tout le catalogue</span>
          </button>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="font-mono-tabular text-xs font-semibold text-secondary mb-1">
              Marketplace <span translate="no">Goma</span> · Bénin
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
              {filterMode === 'nouveautes'
                ? 'Nouveautés (14 derniers jours)'
                : 'Catalogue filtrable'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              aria-pressed={filterMode === 'nouveautes'}
              onClick={() =>
                onChangeFilterMode(
                  filterMode === 'nouveautes' ? 'all' : 'nouveautes',
                )
              }
              className={`inline-flex items-center gap-1.5 rounded-[10px] border px-3 py-1.5 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold cursor-pointer transition-colors ${
                filterMode === 'nouveautes'
                  ? 'border-primary bg-primary/18 text-text-high'
                  : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
              <span>Nouveautés (14j)</span>
            </button>

            <div
              role="group"
              aria-label="Filtrer Neuf ou Friperie"
              className="inline-flex items-center rounded-[10px] border border-border bg-bg-surface-2 p-0.5"
            >
              {(
                [
                  { value: 'all', label: 'Tout' },
                  { value: 'neuf', label: 'Neuf' },
                  { value: 'frip', label: 'Frip' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  aria-pressed={conditionFilter === opt.value}
                  onClick={() => onChangeConditionFilter(opt.value)}
                  className={`px-3 py-1.5 min-h-[44px] sm:min-h-0 rounded-[8px] text-xs font-display font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    conditionFilter === opt.value
                      ? 'bg-text-high text-bg-surface-1'
                      : 'text-text-medium hover:text-text-high'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="space-y-4 border-b border-border pb-5">
        <div
          role="group"
          aria-label="Filtrer par catégorie"
          className="flex items-center gap-4 md:flex-wrap md:gap-x-5 md:gap-y-1.5 overflow-x-auto md:overflow-visible pb-1"
        >
          {Array.from(
            new Set([
              ...SEGMENTS,
              ...products
                .map((p) => p.segment?.trim())
                .filter((s): s is string => Boolean(s)),
              ...(selectedSegment && selectedSegment !== 'Tous' ? [selectedSegment] : []),
            ]),
          ).map((segment) => {
            const active = selectedSegment === segment;
            return (
              <button
                key={segment}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectSegment(segment)}
                className={`relative inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 pb-2 text-sm font-display whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'font-bold text-text-high'
                    : 'font-medium text-text-medium hover:text-text-high'
                }`}
              >
                <SegmentIcon
                  segment={segment}
                  className={`w-3.5 h-3.5 ${active ? 'text-primary' : 'text-text-medium'}`}
                />
                <span>{segment}</span>
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 inset-x-0 h-[2px] bg-primary"
                  />
                )}
              </button>
            );
          })}
        </div>

        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            searchInputRef.current?.blur();
          }}
          toolname="goma_search_catalog"
          tooldescription="Rechercher et trier les vêtements et accessoires (Neuf ou Friperie 1er choix) sur la marketplace Goma au Bénin."
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1 rounded-[10px] focus-within:ring-2 focus-within:ring-secondary/30">
            <Search
              className="w-4 h-4 text-text-medium absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <label htmlFor="market-search" className="sr-only">
              Rechercher un article, une matière ou une ville
            </label>
            <input
              ref={searchInputRef}
              id="market-search"
              name="q"
              type="search"
              autoComplete="off"
              toolparamdescription="Mot-clé de recherche (article, matière ou ville au Bénin)"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Robe, sneakers, sac, collier laiton, Cotonou…"
              className="w-full rounded-[10px] border border-border bg-bg-surface-1 pl-10 pr-4 py-2.5 text-base sm:text-sm text-text-high placeholder:text-text-muted focus:border-secondary"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              aria-expanded={filtersExpanded}
              onClick={() => setFiltersExpanded((prev) => !prev)}
              className="inline-flex items-center justify-center gap-1.5 rounded-[10px] border border-border bg-bg-surface-1 px-3.5 py-2.5 min-h-[44px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer shrink-0"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
              <span>Filtres{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
            </button>

            <div className="flex-1 sm:flex-none">
              <label htmlFor="market-sort" className="sr-only">
                Trier les articles
              </label>
              <select
                id="market-sort"
                name="sort"
                toolparamdescription="Ordre de tri : featured, recent, price-asc, price-desc, distance"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="w-full sm:w-auto rounded-[10px] border border-border bg-bg-surface-1 px-4 py-2.5 text-base sm:text-sm font-display text-text-high focus:border-secondary cursor-pointer"
              >
                <option value="featured">Pertinence</option>
                <option value="distance">Plus proche de moi</option>
                <option value="recent">Plus récentes</option>
                <option value="price-asc">Prix croissant</option>
                <option value="price-desc">Prix décroissant</option>
              </select>
            </div>
          </div>
        </form>

        {/* Advanced Multi-Criteria Filter Panel */}
        {filtersExpanded && (
          <div
            data-testid="catalogue-advanced-filters"
            className="rounded-2xl border border-border bg-bg-surface-2/85 p-4 space-y-4"
          >
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Tailles & Mon Dressing */}
              <div className="lg:col-span-6 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wide text-text-medium">
                    <Ruler className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                    <span>Tailles</span>
                  </span>
                  {preferredSizes.length > 0 ? (
                    <button
                      type="button"
                      aria-pressed={useMySizes}
                      onClick={onToggleUseMySizes}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-display font-semibold cursor-pointer transition-colors ${
                        useMySizes
                          ? 'border-primary bg-primary text-[#2B211B]'
                          : 'border-border bg-bg-surface-1 text-secondary hover:border-secondary'
                      }`}
                    >
                      {useMySizes && <Check className="w-3 h-3" aria-hidden="true" />}
                      <span>Mes tailles ({preferredSizes.join(', ')})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onGoDressingSizes}
                      className="text-[11px] font-display font-semibold text-secondary underline underline-offset-2 cursor-pointer"
                    >
                      Configurer mes tailles…
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par taille">
                  <button
                    type="button"
                    aria-pressed={!selectedSizeFilter && !useMySizes}
                    onClick={() => onSelectSizeFilter('')}
                    className={`rounded-lg border px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-mono-tabular font-semibold cursor-pointer ${
                      !selectedSizeFilter && !useMySizes
                        ? 'border-text-high bg-text-high text-bg-surface-1'
                        : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                    }`}
                  >
                    Toutes
                  </button>
                  {QUICK_SIZES.map((size) => {
                    const active = !useMySizes && selectedSizeFilter === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onSelectSizeFilter(active ? '' : size)
                        }
                        className={`rounded-lg border px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-mono-tabular font-semibold cursor-pointer ${
                          active
                            ? 'border-primary bg-primary/18 text-text-high'
                            : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Couleurs (palettes produit indépendantes du thème UI) */}
              <div className="lg:col-span-6 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wide text-text-medium">
                    Couleur
                  </span>
                  {(hiddenColorCount > 0 || showAllColors) && (
                    <button
                      type="button"
                      onClick={() => setShowAllColors((prev) => !prev)}
                      className="text-[11px] font-display font-semibold text-secondary underline underline-offset-2 cursor-pointer"
                    >
                      {showAllColors
                        ? 'Couleurs disponibles uniquement'
                        : `Toutes les couleurs (+${hiddenColorCount})`}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrer par couleur">
                  <button
                    type="button"
                    aria-pressed={selectedColorFilter === 'all'}
                    onClick={() => onSelectColorFilter('all')}
                    className={`rounded-lg border px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-display font-semibold cursor-pointer ${
                      selectedColorFilter === 'all'
                        ? 'border-text-high bg-text-high text-bg-surface-1'
                        : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                    }`}
                  >
                    Toutes
                  </button>
                  {visibleColorFilters.map((color) => {
                    const active = selectedColorFilter === color;
                    return (
                      <button
                        key={color}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          onSelectColorFilter(active ? 'all' : color)
                        }
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-display font-semibold cursor-pointer ${
                          active
                            ? 'border-primary bg-primary/18 text-text-high'
                            : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-3 h-3 rounded-full border border-text-high/25 shrink-0"
                          style={getColorSwatchStyle(color)}
                        />
                        <span>{color}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-3 border-t border-border">
              {/* Budget FCFA */}
              <div className="lg:col-span-6 space-y-2">
                <span className="block font-mono-tabular text-[11px] font-semibold uppercase tracking-wide text-text-medium">
                  Budget (FCFA)
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {PRICE_PRESETS.map((preset) => {
                    const active =
                      !minPriceFcfa &&
                      ((preset.max === undefined && !maxPriceFcfa) ||
                        preset.max === maxPriceFcfa);
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChangePriceRange(undefined, preset.max)}
                        className={`rounded-lg border px-2.5 py-1.5 min-h-[38px] sm:min-h-0 text-xs font-mono-tabular font-semibold cursor-pointer ${
                          active
                            ? 'border-text-high bg-text-high text-bg-surface-1'
                            : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}

                  <div className="flex items-center gap-1.5 ml-auto">
                    <label htmlFor="cat-pmin" className="sr-only">
                      Prix minimum FCFA
                    </label>
                    <input
                      id="cat-pmin"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="Min F"
                      value={minPriceFcfa ?? ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChangePriceRange(
                          e.target.value && Number.isFinite(val) && val > 0 ? val : undefined,
                          maxPriceFcfa,
                        );
                      }}
                      className="w-24 rounded-lg border border-border bg-bg-surface-1 px-2.5 py-1.5 text-base sm:text-xs font-mono-tabular text-text-high placeholder:text-text-muted"
                    />
                    <span className="text-xs text-text-muted">–</span>
                    <label htmlFor="cat-pmax" className="sr-only">
                      Prix maximum FCFA
                    </label>
                    <input
                      id="cat-pmax"
                      type="number"
                      inputMode="numeric"
                      min={0}
                      placeholder="Max F"
                      value={maxPriceFcfa ?? ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        onChangePriceRange(
                          minPriceFcfa,
                          e.target.value && Number.isFinite(val) && val > 0 ? val : undefined,
                        );
                      }}
                      className="w-24 rounded-lg border border-border bg-bg-surface-1 px-2.5 py-1.5 text-base sm:text-xs font-mono-tabular text-text-high placeholder:text-text-muted"
                    />
                  </div>
                </div>
              </div>

              {/* Proximité « Près de chez moi » & Disponibilité */}
              <div className="lg:col-span-6 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wide text-text-medium">
                    <MapPin className="w-3.5 h-3.5 text-error" aria-hidden="true" />
                    <span>Près de chez moi &amp; stock</span>
                  </span>

                  <button
                    type="button"
                    aria-pressed={inStockOnly}
                    onClick={onToggleInStockOnly}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-display font-semibold cursor-pointer ${
                      inStockOnly
                        ? 'border-primary bg-primary/18 text-text-high'
                        : 'border-border bg-bg-surface-1 text-text-medium hover:border-secondary hover:text-text-high'
                    }`}
                  >
                    {inStockOnly && <Check className="w-3 h-3" aria-hidden="true" />}
                    <span>En stock uniquement</span>
                  </button>
                </div>

                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                  <label htmlFor="cat-near-district" className="sr-only">
                    Quartier de référence au Bénin
                  </label>
                  <select
                    id="cat-near-district"
                    name="near"
                    value={nearDistrictId}
                    onChange={(e) => onSelectNearDistrict(e.target.value)}
                    className="flex-1 min-w-[160px] rounded-lg border border-border bg-bg-surface-1 px-2.5 py-2 text-base sm:text-xs font-display text-text-high cursor-pointer"
                  >
                    <option value="">Choisir un quartier…</option>
                    {nearDistrictId === 'gps' && (
                      <option value="gps">Ma position GPS actuelle</option>
                    )}
                    {BENIN_DISTRICTS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={onUseGeolocation}
                    disabled={geoPending}
                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-border bg-bg-surface-1 px-3 py-2 min-h-[40px] sm:min-h-0 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer shrink-0"
                  >
                    {geoPending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-secondary" aria-hidden="true" />
                    ) : (
                      <Compass className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                    )}
                    <span>GPS</span>
                  </button>

                  <label htmlFor="cat-max-dist" className="sr-only">
                    Rayon maximal en kilomètres
                  </label>
                  <select
                    id="cat-max-dist"
                    name="dist"
                    disabled={!userCoords}
                    value={maxDistanceKm ? String(maxDistanceKm) : ''}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      onChangeMaxDistanceKm(val > 0 ? val : undefined);
                    }}
                    className="rounded-lg border border-border bg-bg-surface-1 px-2.5 py-2 text-base sm:text-xs font-mono-tabular text-text-high disabled:opacity-50 cursor-pointer"
                  >
                    <option value="">Tout rayon</option>
                    <option value="5">≤ 5 km</option>
                    <option value="10">≤ 10 km</option>
                    <option value="25">≤ 25 km</option>
                  </select>
                </div>
              </div>
            </div>

            {activeFilterCount > 0 && (
              <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                <p className="font-mono-tabular text-text-medium">
                  {products.length} {products.length > 1 ? 'pièces trouvées' : 'pièce trouvée'}
                  {maxPriceFcfa ? ` · ≤ ${formatPriceFcfa(maxPriceFcfa)}` : ''}
                </p>
                <button
                  type="button"
                  onClick={onResetFilters}
                  className="font-display font-semibold text-secondary underline underline-offset-2 cursor-pointer"
                >
                  Tout réinitialiser
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {products.length === 0 ? (
        <div className="py-10 text-center space-y-3">
          <p className="font-display text-lg font-bold text-text-high">
            Aucune pièce ne correspond à vos critères.
          </p>
          <p className="font-body text-sm text-text-medium">
            Élargissez le rayon kilométrique, la taille, la couleur ou le budget FCFA.
          </p>
          <button
            type="button"
            onClick={onResetFilters}
            className="rounded-[10px] border border-border bg-bg-surface-1 px-4 py-2 min-h-[44px] sm:min-h-0 text-sm font-display font-semibold text-secondary hover:border-secondary active:scale-[0.97] transition-[border-color,transform] duration-150 cursor-pointer"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5 contain-grid">
          {products.map((product, idx) => {
            const distanceKm = userCoords
              ? computeProductDistanceKm(product, userCoords, shops)
              : null;
            return (
              <ProductCard
                key={product.id}
                product={product}
                distanceKm={distanceKm}
                priority={idx < 4}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectProduct}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
