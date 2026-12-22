import { Heart, MapPin } from 'lucide-react';
import type { Product } from '../../types/marketplace';
import { deriveProductColor, getColorSwatchStyle } from '../../utils/catalogHelpers';
import { formatDistanceKm } from '../../utils/geoDistance';
import { formatPriceFcfa } from '../../utils/marketplaceLogic';
import { ResilientImage } from '../ResilientImage';

interface ProductCardProps {
  product: Product;
  onSelect: (product: Product) => void;
  isWishlisted?: boolean;
  onToggleWishlist?: (productId: string) => void;
  distanceKm?: number | null;
  priority?: boolean;
  className?: string;
}

export function ProductCard({
  product,
  onSelect,
  isWishlisted = false,
  onToggleWishlist,
  distanceKm = null,
  priority = false,
  className = '',
}: ProductCardProps) {
  const isOutOfStock = product.stockCount <= 0;
  const colorName = deriveProductColor(product);
  const colorSwatchStyle = getColorSwatchStyle(colorName);
  const statusLabel = isOutOfStock
    ? 'Rupture'
    : product.isUniquePiece
      ? '1 seul'
      : 'Neuf';

  return (
    <article
      className={`group relative flex flex-col rounded-[var(--radius-card)] border border-border bg-bg-surface-1 overflow-hidden transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-primary hover:shadow-layer-sm ${className}`}
    >
      <div className="relative aspect-[4/5] w-full bg-bg-surface-2 overflow-hidden">
        <button
          type="button"
          onClick={() => onSelect(product)}
          aria-label={`Voir ${product.name} à ${formatPriceFcfa(product.priceFcfa)}`}
          className="w-full h-full block focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
        >
          <ResilientImage
            src={product.images[0]}
            lqip={product.imageBlurMap?.[product.images[0]]}
            priority={priority}
            sizes="(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw"
            alt={product.name}
            className={`w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03] ${
              isOutOfStock ? 'opacity-65 grayscale-[25%]' : ''
            }`}
          />
        </button>

        <span
          className={`pointer-events-none absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 font-mono-tabular text-[10px] font-semibold tracking-wide ${
            isOutOfStock
              ? 'bg-[#1A120D] text-[#FBF7EF]'
              : product.isUniquePiece
                ? 'bg-[#1A120D]/85 text-[#F2E9DA]'
                : 'bg-[#7A5B45]/92 text-[#FBF7EF]'
          }`}
        >
          {statusLabel}
        </span>

        {typeof distanceKm === 'number' && Number.isFinite(distanceKm) && (
          <span
            data-testid="product-card-distance"
            className="pointer-events-none absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-bg-surface-1/95 border border-border px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-text-high"
          >
            <MapPin className="w-2.5 h-2.5 text-error" aria-hidden="true" />
            <span>à {formatDistanceKm(distanceKm)}</span>
          </span>
        )}

        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={
              isWishlisted
                ? `Retirer ${product.name} des favoris`
                : `Ajouter ${product.name} aux favoris`
            }
            aria-pressed={isWishlisted}
            className={`absolute top-2 right-2 w-10 h-10 sm:w-9 sm:h-9 rounded-lg border flex items-center justify-center active:scale-[0.95] transition-[background-color,border-color,transform] duration-150 cursor-pointer ${
              isWishlisted
                ? 'glass-surface-toast border-primary text-[#D4A574]'
                : 'glass-surface-light border-border text-text-high hover:bg-bg-surface-1'
            }`}
          >
            <Heart
              className={`w-4 h-4 sm:w-3.5 sm:h-3.5 ${isWishlisted ? 'fill-[#D4A574]' : ''}`}
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelect(product)}
        className="p-3.5 flex-1 flex flex-col justify-between gap-2 w-full text-left focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
      >
        <div className="space-y-1 w-full min-w-0">
          <h3 className="font-display text-sm font-bold text-text-high truncate w-full group-hover:text-secondary dark:group-hover:text-primary transition-colors">
            {product.name}
          </h3>

          <div className="flex items-center gap-1.5 text-[11px] text-text-medium w-full min-w-0">
            <span
              aria-hidden="true"
              className="w-2.5 h-2.5 rounded-full border border-text-high/25 shrink-0"
              style={colorSwatchStyle}
            />
            <span className="font-body truncate">
              {product.segment} · {colorName}
            </span>
            <span
              translate="no"
              className="font-body truncate hidden sm:inline text-text-muted"
            >
              · {product.shopName}
            </span>
          </div>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-1.5 border-t border-border/60 w-full">
          <span className="font-mono-tabular text-[15px] font-extrabold text-text-high whitespace-nowrap">
            {formatPriceFcfa(product.priceFcfa)}
          </span>
          <span className="font-mono-tabular text-[11px] font-medium text-text-medium truncate">
            {product.sizes.length > 1
              ? `${product.sizes[0]}–${product.sizes[product.sizes.length - 1]}`
              : product.sizes[0]}
          </span>
        </div>
      </button>
    </article>
  );
}
