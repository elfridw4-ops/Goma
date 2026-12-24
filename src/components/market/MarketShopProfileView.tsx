import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  ShieldCheck,
  Star,
  Store,
  Truck,
} from 'lucide-react';
import type {
  Product,
  ProductCondition,
  Shop,
} from '../../types/marketplace';
import { normalizeProduct } from '../../utils/catalogHelpers';
import { formatShopDeliverySummary } from '../../utils/marketplaceLogic';
import { ResilientImage } from '../ResilientImage';
import { ProductCard } from './ProductCard';

interface MarketShopProfileViewProps {
  shop: Shop | null;
  shopId: string;
  products: Product[];
  wishlistIds: string[];
  onBack: () => void;
  onGoCatalogue: () => void;
  onSelectProduct: (product: Product) => void;
  onToggleWishlist: (productId: string) => void;
}

export function MarketShopProfileView({
  shop,
  shopId,
  products,
  wishlistIds,
  onBack,
  onGoCatalogue,
  onSelectProduct,
  onToggleWishlist,
}: MarketShopProfileViewProps) {
  const [conditionFilter, setConditionFilter] = useState<'all' | ProductCondition>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('Tous');

  const shopProducts = useMemo(
    () =>
      products
        .map(normalizeProduct)
        .filter(
          (p) =>
            p.shopId === shopId &&
            p.status !== 'archived' &&
            p.status !== 'draft',
        ),
    [products, shopId],
  );

  const availableCategories = useMemo(() => {
    const seen = new Set<string>();
    for (const p of shopProducts) {
      if (p.segment?.trim()) seen.add(p.segment.trim());
    }
    return ['Tous', ...Array.from(seen)];
  }, [shopProducts]);

  const filteredProducts = useMemo(
    () =>
      shopProducts.filter((p) => {
        if (conditionFilter !== 'all' && p.condition !== conditionFilter) {
          return false;
        }
        if (categoryFilter !== 'Tous' && p.segment !== categoryFilter) {
          return false;
        }
        return true;
      }),
    [shopProducts, conditionFilter, categoryFilter],
  );

  const hasNeuf = shopProducts.some((p) => p.condition === 'neuf');
  const hasFrip = shopProducts.some((p) => p.condition === 'frip');

  const reviewStats = useMemo(() => {
    const allReviews = shopProducts.flatMap((p) =>
      (p.reviews ?? []).filter((r) => r.status !== 'hidden'),
    );
    if (allReviews.length > 0) {
      const sum = allReviews.reduce((acc, r) => acc + r.rating, 0);
      return {
        rating: Math.round((sum / allReviews.length) * 10) / 10,
        count: allReviews.length,
      };
    }
    return {
      rating: shop?.rating ?? 0,
      count: shop?.reviewCount ?? 0,
    };
  }, [shopProducts, shop]);

  const coverImage = shopProducts[0]?.images?.[0];

  if (!shop) {
    return (
      <div className="mx-auto max-w-[760px] px-4 sm:px-6 py-16 text-center space-y-5">
        <div className="w-14 h-14 rounded-2xl bg-bg-surface-1 border border-border flex items-center justify-center mx-auto text-secondary">
          <Store className="w-7 h-7" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary">
            Boutique introuvable
          </p>
          <h1 className="font-display text-2xl font-bold text-text-high">
            Ce profil vendeur n’est plus disponible
          </h1>
          <p className="font-body text-sm text-text-medium max-w-md mx-auto">
            La boutique recherchée a peut-être été déplacée ou suspendue sur Goma.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-[10px] border border-border bg-bg-surface-1 px-5 py-2.5 text-sm font-display font-semibold text-text-high hover:border-primary cursor-pointer"
          >
            Retour
          </button>
          <button
            type="button"
            onClick={onGoCatalogue}
            className="rounded-[10px] bg-primary px-5 py-2.5 text-sm font-display font-bold text-[#1A120D] hover:bg-accent cursor-pointer"
          >
            Explorer le catalogue
          </button>
        </div>
      </div>
    );
  }

  const initials = shop.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      data-testid="shop-profile-view"
      className="mx-auto max-w-[1180px] px-4 sm:px-6 py-4 sm:py-8 pb-24 md:pb-14 space-y-6"
    >
      {/* Navigation de retour */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 min-h-[40px] rounded-xl border border-border bg-bg-surface-1 px-3.5 py-2 text-xs sm:text-sm font-display font-semibold text-text-high hover:border-primary cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>Retour</span>
        </button>
        <span className="font-mono-tabular text-[11px] uppercase tracking-wider text-text-medium">
          Profil boutique · Goma
        </span>
      </div>

      {/* En-tête compact & soigné de la boutique */}
      <section className="overflow-hidden rounded-3xl border border-border bg-bg-surface-1 shadow-sm">
        <div className="relative h-28 sm:h-40 bg-[#1A120D] overflow-hidden">
          {coverImage && (
            <ResilientImage
              src={coverImage}
              decorative
              sizes="(max-width: 1024px) 100vw, 1180px"
              className="w-full h-full object-cover opacity-55"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1A120D] via-[#1A120D]/40 to-transparent"
          />
          {shop.verified && (
            <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-[#FBF7EF]/92 px-2.5 py-1 text-[11px] font-display font-bold text-[#1A120D]">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary shrink-0" aria-hidden="true" />
              <span>Boutique vérifiée</span>
            </span>
          )}
        </div>

        <div className="px-4 sm:px-6 pb-5 sm:pb-6">
          <div className="relative flex flex-col sm:flex-row sm:items-start gap-3 sm:gap-5">
            <div className="-mt-8 sm:-mt-10 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#1A120D] text-[#D4A574] border-4 border-bg-surface-1 shadow-md flex items-center justify-center font-display text-xl sm:text-2xl font-bold shrink-0">
              {initials || <Store className="w-7 h-7" aria-hidden="true" />}
            </div>

            <div className="min-w-0 flex-1 space-y-1 sm:pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <h1
                  translate="no"
                  className="font-display text-xl sm:text-2xl font-bold text-text-high leading-tight"
                >
                  {shop.name}
                </h1>
              </div>
              <p className="font-body text-xs sm:text-sm text-text-medium">
                {shop.specialty}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-medium pt-0.5">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-secondary dark:text-primary shrink-0" aria-hidden="true" />
                  <span>{shop.city}</span>
                </span>
                <span className="inline-flex items-center gap-1 font-mono-tabular">
                  <Package className="w-3.5 h-3.5 text-secondary dark:text-primary shrink-0" aria-hidden="true" />
                  <span>
                    {shopProducts.length} pièce{shopProducts.length > 1 ? 's' : ''} en ligne
                  </span>
                </span>
                {reviewStats.count > 0 && (
                  <span className="inline-flex items-center gap-1 font-mono-tabular text-text-high font-semibold">
                    <Star className="w-3.5 h-3.5 text-primary fill-primary shrink-0" aria-hidden="true" />
                    <span>
                      {reviewStats.rating.toFixed(1)} ({reviewStats.count} avis)
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <p className="font-body text-sm text-text-high leading-relaxed mt-4 max-w-3xl">
            {shop.description}
          </p>

          {/* Informations pratiques de retrait & livraison (minimisées APDP) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-5">
            <div className="rounded-xl border border-border bg-bg-surface-2 p-3 flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-text-high">
                  Point de retrait
                </p>
                <p className="font-body text-xs text-text-medium leading-snug">
                  {shop.pickupAddress || `${shop.city} · Point relais Goma`}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-bg-surface-2 p-3 flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-text-high">
                  Horaires de remise
                </p>
                <p className="font-body text-xs text-text-medium leading-snug">
                  {shop.pickupHours || 'Lun–Sam · 09h00 à 19h00'}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-border bg-bg-surface-2 p-3 flex items-start gap-2.5">
              <Truck className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-display text-xs font-bold text-text-high">
                  Livraison &amp; garantie
                </p>
                <p className="font-body text-xs text-text-medium leading-snug">
                  {formatShopDeliverySummary(shop)}
                </p>
              </div>
            </div>
          </div>

          {shop.verified && (
            <p className="mt-3.5 inline-flex items-center gap-1.5 text-[11px] font-body text-text-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-secondary dark:text-primary shrink-0" aria-hidden="true" />
              <span>
                Vendeur vérifié par l’équipe Goma. Coordonnées directes protégées conformément à la loi APDP Bénin.
              </span>
            </p>
          )}
        </div>
      </section>

      {/* Pièces de la boutique */}
      <section aria-labelledby="shop-products-heading" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2
              id="shop-products-heading"
              className="font-display text-lg sm:text-xl font-bold text-text-high"
            >
              Articles de la boutique ({filteredProducts.length})
            </h2>
            <p className="font-body text-xs text-text-medium">
              Sélection disponible immédiatement en retrait ou livraison.
            </p>
          </div>

          {(hasNeuf && hasFrip) && (
            <div
              role="group"
              aria-label="Filtrer par univers"
              className="inline-flex items-center rounded-xl border border-border bg-bg-surface-1 p-1 self-start sm:self-auto"
            >
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'frip', label: 'Frip' },
                  { id: 'neuf', label: 'Neuf' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={conditionFilter === opt.id}
                  onClick={() => setConditionFilter(opt.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-display font-semibold cursor-pointer transition-colors ${
                    conditionFilter === opt.id
                      ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D]'
                      : 'text-text-medium hover:text-text-high'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {availableCategories.length > 2 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {availableCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                aria-pressed={categoryFilter === cat}
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-display font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  categoryFilter === cat
                    ? 'border-primary bg-primary/18 text-text-high'
                    : 'border-border bg-bg-surface-1 text-text-medium hover:text-text-high'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        )}

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-bg-surface-1 p-8 text-center space-y-3">
            <p className="font-display text-base font-bold text-text-high">
              Aucune pièce ne correspond à ce filtre
            </p>
            <button
              type="button"
              onClick={() => {
                setConditionFilter('all');
                setCategoryFilter('Tous');
              }}
              className="rounded-lg border border-border bg-bg-surface-2 px-4 py-2 text-xs font-display font-semibold text-text-high hover:border-primary cursor-pointer"
            >
              Afficher toutes les pièces
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-5">
            {filteredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlistIds.includes(product.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectProduct}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
