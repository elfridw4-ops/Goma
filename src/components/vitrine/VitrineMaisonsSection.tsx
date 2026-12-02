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
    visibleShops.find((s) => s.id === 'shop-delano-cotonou') ?? visibleShops[0];
  const partnerShops = visibleShops.filter((s) => s.id !== flagshipShop?.id);

  const findQuote = (shopId: string) =>
    TESTIMONIALS.find((t) => t.shopId === shopId);

  return (
    <section
      id="boutiques"
      aria-labelledby="heading-maisons"
      className="scroll-mt-24 py-20 sm:py-28 bg-[#FDFCFB]"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 pb-8 border-b border-[#E7E2D9]">
          <div className="max-w-xl">
            <p className="text-xs font-display font-semibold tracking-[0.06em] text-[#8A5A36] mb-2">
              Maisons partenaires · Bénin
            </p>
            <h2
              id="heading-maisons"
              className="font-display text-[clamp(1.75rem,3vw,2.45rem)] font-bold leading-[1.12] text-[#201F1C] [text-wrap:balance]"
            >
              Des boutiques vérifiées, des points relais près de chez vous.
            </h2>
          </div>

          <button
            type="button"
            onClick={onEnterMarketplace}
            className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 font-display text-sm font-semibold text-[#8A5A36] hover:text-[#2B211B] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
          >
            <span>Parcourir toutes les pièces</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Asymmetric editorial presentation: Flagship showroom + partner Maisons */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {flagshipShop && (() => {
            const quote = findQuote(flagshipShop.id);
            return (
              <article className="lg:col-span-7 rounded-2xl border border-[#E7E2D9] bg-[#F5F3EF] overflow-hidden grid grid-cols-1 sm:grid-cols-12">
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
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#8A5A36]">
                        {flagshipShop.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C08A2E]" aria-hidden="true" />
                        )}
                        <span>{flagshipShop.city}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#201F1C]">
                        <Star className="w-3.5 h-3.5 fill-[#C08A2E] text-[#C08A2E]" aria-hidden="true" />
                        <span>{flagshipShop.rating.toFixed(1)}</span>
                        <span className="text-[#78716C]">({flagshipShop.reviewCount})</span>
                      </span>
                    </div>

                    <h3
                      translate="no"
                      className="font-display text-xl sm:text-2xl font-bold text-[#201F1C]"
                    >
                      {flagshipShop.name}
                    </h3>

                    <p className="font-body text-sm leading-relaxed text-[#44403C]">
                      {flagshipShop.description}
                    </p>

                    {quote && (
                      <blockquote className="pt-3 border-t border-[#E7E2D9] font-body text-xs italic leading-relaxed text-[#57534E]">
                        «{'\u00A0'}
                        {quote.quote}
                        {'\u00A0'}»
                        <footer className="not-italic font-display font-semibold text-[#201F1C] mt-1">
                          {quote.name} · {quote.role}
                        </footer>
                      </blockquote>
                    )}
                  </div>

                  <div className="space-y-3 pt-4 border-t border-[#E7E2D9]">
                    <div className="space-y-1 text-xs font-body text-[#57534E]">
                      {flagshipShop.pickupAddress && (
                        <p className="flex items-start gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#8A5A36] shrink-0 mt-0.5" aria-hidden="true" />
                          <span>{flagshipShop.pickupAddress}</span>
                        </p>
                      )}
                      {flagshipShop.pickupHours && (
                        <p className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-[#8A5A36] shrink-0" aria-hidden="true" />
                          <span>{flagshipShop.pickupHours}</span>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectShop(flagshipShop.id)}
                      className="inline-flex items-center gap-2 rounded-[10px] bg-[#2B211B] px-4 py-2.5 min-h-[44px] sm:min-h-0 text-xs sm:text-sm font-display font-semibold text-[#FDFCFB] hover:bg-[#201F1C] active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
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
                  className="flex-1 rounded-2xl border border-[#E7E2D9] bg-white p-6 flex flex-col justify-between gap-4 hover:border-[#C08A2E] transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#8A5A36]">
                        {shop.verified && (
                          <ShieldCheck className="w-3.5 h-3.5 text-[#C08A2E]" aria-hidden="true" />
                        )}
                        <span>{shop.city}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular text-xs font-semibold text-[#201F1C]">
                        <Star className="w-3.5 h-3.5 fill-[#C08A2E] text-[#C08A2E]" aria-hidden="true" />
                        <span>{shop.rating.toFixed(1)}</span>
                        <span className="text-[#78716C]">({shop.reviewCount})</span>
                      </span>
                    </div>

                    <div>
                      <h3
                        translate="no"
                        className="font-display text-lg font-bold text-[#201F1C]"
                      >
                        {shop.name}
                      </h3>
                      <p className="font-mono-tabular text-[11px] text-[#78716C] mt-0.5">
                        {shop.specialty}
                      </p>
                    </div>

                    <p className="font-body text-sm leading-relaxed text-[#44403C]">
                      {quote ? `« ${quote.quote} »` : shop.description}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-[#E7E2D9] flex flex-wrap items-center justify-between gap-3">
                    {shop.pickupAddress && (
                      <p className="flex items-center gap-1.5 text-xs font-body text-[#57534E] min-w-0 truncate">
                        <MapPin className="w-3.5 h-3.5 text-[#8A5A36] shrink-0" aria-hidden="true" />
                        <span className="truncate">{shop.pickupAddress}</span>
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectShop(shop.id)}
                      className="inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-0 font-display text-xs font-semibold text-[#8A5A36] hover:text-[#2B211B] transition-colors shrink-0 cursor-pointer"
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
