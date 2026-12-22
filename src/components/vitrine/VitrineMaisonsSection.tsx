import { ArrowRight, Clock, MapPin, ShieldCheck, Star } from 'lucide-react';
import { AUTH_LOOKBOOK_IMAGE, TESTIMONIALS } from '../../data/catalog';
import type { Shop } from '../../types/marketplace';
import { ResilientImage } from '../ResilientImage';

interface VitrineMaisonsSectionProps {
  shops: Shop[];
  onSelectShop: (shopId: string) => void;
  onEnterMarketplace: () => void;
}

export function VitrineMaisonsSection({
  shops,
  onSelectShop,
  onEnterMarketplace,
}: VitrineMaisonsSectionProps) {
  const visibleShops = shops.slice(0, 3);
  const flagshipShop =
    visibleShops.find((s) => s.id === 'shop-atelier-haie-vive') ?? visibleShops[0];
  const partnerShops = visibleShops.filter((s) => s.id !== flagshipShop?.id);

  const findQuote = (shopId: string) =>
    TESTIMONIALS.find((t) => t.shopId === shopId);

  return (
    <section
      id="boutiques"
      aria-labelledby="heading-maisons"
      className="scroll-mt-24 py-20 sm:py-28 bg-bg-canvas"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-border">
          <div className="max-w-xl">
            <p className="text-xs font-display font-semibold tracking-[0.06em] text-secondary mb-2">
              Maisons partenaires · Bénin
            </p>
            <h2
              id="heading-maisons"
              className="font-display text-[clamp(1.75rem,3vw,2.45rem)] font-bold leading-[1.12] text-text-high [text-wrap:balance]"
            >
              Des boutiques vérifiées, des points relais près de chez vous.
            </h2>
          </div>

          <button
            type="button"
            onClick={onEnterMarketplace}
            className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 font-display text-sm font-semibold text-secondary hover:text-text-high transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <span>Parcourir toutes les pièces</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Présentation éditoriale asymétrique : Maison phare + boutiques partenaires */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {flagshipShop && (() => {
            const quote = findQuote(flagshipShop.id);
            return (
              <article className="lg:col-span-7 rounded-[var(--radius-card)] border border-border bg-bg-surface-1 overflow-hidden grid grid-cols-1 sm:grid-cols-12 shadow-layer-sm">
                <div className="relative h-56 sm:h-auto sm:col-span-5 bg-[#2B211B] overflow-hidden">
                  <ResilientImage
                    src={AUTH_LOOKBOOK_IMAGE}
                    sizes="(max-width: 1023px) 100vw, 28vw"
                    alt={`Showroom ${flagshipShop.name}`}
                    className="absolute inset-0 w-full h-full object-cover object-[50%_20%]"
                  />
                </div>

                <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between gap-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-secondary">
                        {flagshipShop.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        )}
                        <span>{flagshipShop.city}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-text-high">
                        <Star className="w-3.5 h-3.5 fill-primary text-primary" aria-hidden="true" />
                        <span>{flagshipShop.rating.toFixed(1)}</span>
                        <span className="text-text-medium">({flagshipShop.reviewCount})</span>
                      </span>
                    </div>

                    <h3
                      translate="no"
                      className="font-display text-xl sm:text-2xl font-bold text-text-high"
                    >
                      {flagshipShop.name}
                    </h3>

                    <p className="font-body text-sm leading-relaxed text-text-medium">
                      {flagshipShop.description}
                    </p>

                    {quote && (
                      <blockquote className="pt-3 border-t border-border font-body text-xs italic leading-relaxed text-text-medium">
                        «{'\u00A0'}
                        {quote.quote}
                        {'\u00A0'}»
                        <footer className="not-italic font-display font-semibold text-text-high mt-1">
                          {quote.name} · {quote.role}
                        </footer>
                      </blockquote>
                    )}
                  </div>

                  <div className="space-y-3 pt-4 border-t border-border">
                    <div className="space-y-1 text-xs font-body text-text-medium">
                      {flagshipShop.pickupAddress && (
                        <p className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-secondary shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{flagshipShop.pickupAddress}</span>
                        </p>
                      )}
                      {flagshipShop.pickupHours && (
                        <p className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                          <span>{flagshipShop.pickupHours}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectShop(flagshipShop.id)}
                      className="inline-flex items-center gap-2 rounded-[var(--radius-button)] bg-text-high px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-bg-surface-1 hover:opacity-90 active:scale-[0.97] transition-[opacity,transform] duration-150 cursor-pointer"
                    >
                      <span>Visiter la maison</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })()}

          <div className="lg:col-span-5 flex flex-col gap-6">
            {partnerShops.map((shop) => {
              const quote = findQuote(shop.id);
              return (
                <article
                  key={shop.id}
                  className="flex-1 rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-6 flex flex-col justify-between gap-4 hover:border-primary transition-colors shadow-layer-sm"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-secondary">
                        {shop.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        )}
                        <span>{shop.city}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-text-high">
                        <Star className="w-3.5 h-3.5 fill-primary text-primary" aria-hidden="true" />
                        <span>{shop.rating.toFixed(1)}</span>
                        <span className="text-text-medium">({shop.reviewCount})</span>
                      </span>
                    </div>

                    <div>
                      <h3
                        translate="no"
                        className="font-display text-lg font-bold text-text-high"
                      >
                        {shop.name}
                      </h3>
                      <p className="font-mono-tabular text-[11px] text-text-medium mt-0.5">
                        {shop.specialty}
                      </p>
                    </div>

                    <p className="font-body text-sm leading-relaxed text-text-medium">
                      {quote ? `« ${quote.quote} »` : shop.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-3">
                    {shop.pickupAddress && (
                      <p className="flex items-center gap-1.5 text-xs font-body text-text-medium min-w-0 truncate">
                        <MapPin className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                        <span className="truncate">{shop.pickupAddress}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectShop(shop.id)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 font-display text-xs font-semibold text-secondary hover:text-text-high transition-colors shrink-0 cursor-pointer"
                    >
                      <span>Voir les pièces</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
