import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Flame, Sparkles } from 'lucide-react';
import type {
  BestSellerMetric,
  BestSellerPeriod,
  OrderConfirmation,
  Product,
} from '../../types/marketplace';
import { computeBestSellers } from '../../utils/catalogHelpers';
import { formatPriceFcfa } from '../../utils/marketplaceLogic';
import { ResilientImage } from '../ResilientImage';

interface MarketBestSellersViewProps {
  products: Product[];
  orders: OrderConfirmation[];
  onSelectProduct: (product: Product) => void;
  onGoCatalogue: () => void;
}

const PERIOD_OPTIONS: { value: BestSellerPeriod; label: string }[] = [
  { value: 'today', label: "Aujourd'hui" },
  { value: 'yesterday', label: 'Hier' },
  { value: '7d', label: '7 derniers jours' },
  { value: '14d', label: '14 derniers jours' },
  { value: '30d', label: '30 derniers jours' },
  { value: 'current_week', label: 'Semaine en cours' },
  { value: 'current_month', label: 'Mois en cours' },
  { value: 'previous_month', label: 'Mois précédent' },
  { value: 'custom', label: 'Plage personnalisée' },
];

export function MarketBestSellersView({
  products,
  orders,
  onSelectProduct,
  onGoCatalogue,
}: MarketBestSellersViewProps) {
  const [period, setPeriod] = useState<BestSellerPeriod>('30d');
  const [metric, setMetric] = useState<BestSellerMetric>('quantity');
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date(Date.now() - 14 * 86400_000);
    return d.toISOString().slice(0, 10);
  });
  const [customEnd, setCustomEnd] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );

  const result = useMemo(
    () =>
      computeBestSellers({
        products,
        orders,
        period,
        metric,
        limit: 50,
        customRange:
          period === 'custom'
            ? { startIso: customStart, endIso: customEnd }
            : undefined,
      }),
    [products, orders, period, metric, customStart, customEnd],
  );

  return (
    <div className="mx-auto max-w-[1280px] px-4 sm:px-6 py-6 sm:py-10 space-y-8 pb-24 md:pb-14">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-border pb-6">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary">
            <Flame className="w-4 h-4 text-primary" aria-hidden="true" />
            <span>Classement vérifié sur commandes réelles</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
            Meilleures ventes · Top 50
          </h1>
          <p className="font-body text-sm text-text-medium">
            Période : {result.periodLabel} · Comparatif automatique par rapport à la période précédente (N-1).
          </p>
        </div>

        <div
          role="group"
          aria-label="Critère de classement"
          className="inline-flex items-center rounded-[var(--radius-button)] border border-border bg-bg-surface-2 p-0.5 self-start md:self-auto"
        >
          <button
            type="button"
            aria-pressed={metric === 'quantity'}
            onClick={() => setMetric('quantity')}
            className={`px-3 py-1.5 rounded-[9px] text-xs font-display font-semibold cursor-pointer transition-colors ${
              metric === 'quantity'
                ? 'bg-text-high text-bg-surface-1'
                : 'text-text-medium hover:text-text-high'
            }`}
          >
            Par quantité vendue
          </button>
          <button
            type="button"
            aria-pressed={metric === 'revenue'}
            onClick={() => setMetric('revenue')}
            className={`px-3 py-1.5 rounded-[9px] text-xs font-display font-semibold cursor-pointer transition-colors ${
              metric === 'revenue'
                ? 'bg-text-high text-bg-surface-1'
                : 'text-text-medium hover:text-text-high'
            }`}
          >
            Par CA (FCFA)
          </button>
        </div>
      </div>

      {/* Filtres de période & KPIs */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={period === opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`rounded-[var(--radius-button)] border px-3 py-1.5 text-xs font-display font-semibold transition-colors cursor-pointer ${
                period === opt.value
                  ? 'border-primary bg-primary text-[#2B211B]'
                  : 'border-border bg-bg-surface-1 text-text-medium hover:border-primary'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {period === 'custom' && (
          <div className="flex flex-wrap items-center gap-3 rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-3">
            <div>
              <label
                htmlFor="bs-start-date"
                className="block text-[11px] font-display font-semibold text-text-medium mb-1"
              >
                Date de début
              </label>
              <input
                id="bs-start-date"
                name="startDate"
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="rounded-[var(--radius-input)] border border-border bg-bg-surface-2 px-3 py-1.5 text-base sm:text-xs font-mono-tabular text-text-high"
              />
            </div>
            <div>
              <label
                htmlFor="bs-end-date"
                className="block text-[11px] font-display font-semibold text-text-medium mb-1"
              >
                Date de fin
              </label>
              <input
                id="bs-end-date"
                name="endDate"
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="rounded-[var(--radius-input)] border border-border bg-bg-surface-2 px-3 py-1.5 text-base sm:text-xs font-mono-tabular text-text-high"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-4 shadow-layer-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Pièces classées
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
              {result.entries.length}
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-4 shadow-layer-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Unités vendues ({result.periodLabel})
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-secondary mt-1">
              {result.totalUnitsSold}
            </p>
          </div>
          <div className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-4 shadow-layer-sm">
            <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
              Chiffre d’affaires validé
            </p>
            <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
              {formatPriceFcfa(result.totalRevenueFcfa)}
            </p>
          </div>
        </div>
      </div>

      {/* État vide ou Top 50 */}
      {result.entries.length === 0 ? (
        <div
          data-testid="bestsellers-empty-state"
          className="rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-10 text-center space-y-4 shadow-layer-sm"
        >
          <div className="w-12 h-12 rounded-[var(--radius-button)] bg-bg-surface-2 border border-border flex items-center justify-center mx-auto text-secondary">
            <Sparkles className="w-6 h-6" aria-hidden="true" />
          </div>
          <h2 className="font-display text-lg font-bold text-text-high">
            Aucune vente enregistrée sur cette période
          </h2>
          <p className="font-body text-sm text-text-medium max-w-md mx-auto">
            Aucun article n’a encore enregistré de commande payée ou confirmée sur « {result.periodLabel} ». Élargissez la plage de dates ou parcourez l’ensemble du catalogue.
          </p>
          <button
            type="button"
            onClick={onGoCatalogue}
            className="rounded-[var(--radius-button)] bg-primary px-5 py-2.5 text-xs sm:text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
          >
            Parcourir le catalogue complet
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {result.entries.map((entry) => {
            const p = entry.product;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectProduct(p)}
                className="w-full text-left rounded-[var(--radius-card)] border border-border bg-bg-surface-1 p-3.5 sm:p-4 hover:border-primary transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer shadow-layer-sm"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-[#2B211B] dark:bg-bg-surface-2 border border-border text-[#D4A574] font-mono-tabular text-sm font-bold flex items-center justify-center shrink-0">
                    #{entry.rank}
                  </span>

                  <div className="w-20 h-24 sm:w-24 sm:h-28 rounded-[var(--radius-button)] overflow-hidden bg-bg-surface-2 shrink-0">
                    <ResilientImage
                      src={p.images[0]}
                      lqip={p.imageBlurMap?.[p.images[0]]}
                      sizes="96px"
                      alt={p.name}
                      className="w-full h-full object-cover"
                    />
                  </div>

                  <div className="min-w-0">
                    <p className="font-display text-sm sm:text-base font-bold text-text-high truncate">
                      {p.name}
                    </p>
                    <p className="font-body text-xs text-text-medium truncate">
                      {p.segment} · <span translate="no">{p.shopName}</span> · Stock restant : {p.stockCount}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-5 pl-12 sm:pl-0 shrink-0">
                  <div className="text-left sm:text-right">
                    <p className="font-mono-tabular text-xs font-bold text-text-high">
                      {entry.quantitySold}{' '}
                      {entry.quantitySold > 1 ? 'unités' : 'unité'}
                    </p>
                    <p className="font-mono-tabular text-xs text-secondary font-bold">
                      {formatPriceFcfa(entry.revenueFcfa)}
                    </p>
                  </div>

                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono-tabular text-[11px] font-bold border ${
                      entry.deltaPercent === null
                        ? 'bg-bg-surface-2 border-border text-secondary'
                        : entry.deltaPercent >= 0
                          ? 'bg-success/12 border-success/30 text-success'
                          : 'bg-error/12 border-error/30 text-error'
                    }`}
                  >
                    {entry.deltaPercent === null ? (
                      <span>Nouveau</span>
                    ) : entry.deltaPercent >= 0 ? (
                      <>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                        <span>+{entry.deltaPercent}%</span>
                      </>
                    ) : (
                      <>
                        <ArrowDownRight className="w-3 h-3" aria-hidden="true" />
                        <span>{entry.deltaPercent}%</span>
                      </>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
