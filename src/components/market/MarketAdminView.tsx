import { useCallback, useEffect, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  Database,
  EyeOff,
  Loader2,
  RefreshCw,
  Shield,
  ShieldAlert,
  Store,
  Users,
} from 'lucide-react';
import { firebaseMarketplaceService } from '../../services/firestoreMarketplace';
import type {
  AuditLogEntry,
  OrderConfirmation,
  PayoutRequest,
  Product,
  ProductReview,
  Shop,
  UserRole,
  UserSession,
} from '../../types/marketplace';
import { formatPriceFcfa } from '../../utils/marketplaceLogic';

interface MarketAdminViewProps {
  session: UserSession | null;
  onGoLogin: () => void;
  onGoMarketHome: () => void;
}

export function MarketAdminView({
  session,
  onGoLogin,
  onGoMarketHome,
}: MarketAdminViewProps) {
  const isAdmin =
    session && (session.role === 'admin' || session.role === 'super_admin');
  const isSuperAdmin = session?.role === 'super_admin';

  const [tab, setTab] = useState<
    | 'overview'
    | 'shops'
    | 'catalog'
    | 'orders'
    | 'payouts'
    | 'users'
    | 'audit'
  >('overview');
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [confirmActionKey, setConfirmActionKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [users, setUsers] = useState<UserSession[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderConfirmation[]>([]);
  const [payouts, setPayouts] = useState<PayoutRequest[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);

  const [selectedReviewProductId, setSelectedReviewProductId] = useState('');
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await firebaseMarketplaceService.fetchAdminOverviewData();
      setUsers(data.users);
      setShops(data.shops);
      setProducts(data.products);
      setOrders(data.orders);
      setPayouts(data.payouts);
      setAuditLogs(data.auditLogs);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible de charger les données d’administration.',
      );
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  if (!session) {
    return (
      <div className="mx-auto max-w-[780px] px-4 sm:px-6 py-12">
        <div
          data-testid="admin-rbac-guard"
          className="rounded-card border border-border bg-bg-surface-1 p-8 text-center space-y-4 shadow-sm"
        >
          <ShieldAlert className="w-10 h-10 text-error mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-text-high">
            Console Administration verrouillée
          </h1>
          <p className="font-body text-sm text-text-medium">
            Connectez-vous avec un compte administrateur autorisé pour accéder à la supervision de la plateforme.
          </p>
          <button
            type="button"
            onClick={onGoLogin}
            className="rounded-button bg-text-high px-5 py-3 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 cursor-pointer"
          >
            Se connecter
          </button>
        </div>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[780px] px-4 sm:px-6 py-12">
        <div
          data-testid="admin-rbac-guard"
          className="rounded-card border border-border bg-bg-surface-1 p-8 text-center space-y-4 shadow-sm"
        >
          <Shield className="w-10 h-10 text-error mx-auto" aria-hidden="true" />
          <h1 className="font-display text-2xl font-bold text-text-high">
            Accès refusé — Droits insuffisants
          </h1>
          <p className="font-body text-sm text-text-medium">
            Votre rôle actuel (<strong>{session.role}</strong>) ne permet pas d’accéder au panneau d’administration Goma.
          </p>
          <button
            type="button"
            onClick={onGoMarketHome}
            className="rounded-button bg-primary px-5 py-3 text-sm font-display font-bold text-[#2B211B] hover:bg-accent cursor-pointer"
          >
            Retour à la marketplace
          </button>
        </div>
      </div>
    );
  }

  const gmvTotal = orders
    .filter((o) => o.fulfillmentStatus !== 'cancelled')
    .reduce((sum, o) => sum + o.totalFcfa, 0);

  const handleLoadReviews = async (productId: string) => {
    setSelectedReviewProductId(productId);
    if (!productId) {
      setProductReviews([]);
      return;
    }
    const revs = await firebaseMarketplaceService.adminFetchProductReviews(productId);
    setProductReviews(revs);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-6 sm:py-10 space-y-6 pb-24 md:pb-14">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-5">
        <div>
          <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary mb-1">
            Console {isSuperAdmin ? 'Super Admin' : 'Admin'} · {session.email}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
            Supervision Marketplace <span translate="no">Goma</span>
          </h1>
        </div>

        <button
          type="button"
          disabled={loading}
          aria-busy={loading}
          onClick={() => void loadOverview()}
          className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 rounded-button border border-border bg-bg-surface-1 px-4 py-2 text-xs font-display font-semibold text-text-high hover:border-secondary self-start sm:self-auto cursor-pointer"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{loading ? 'Actualisation…' : 'Actualiser'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Sections administration"
        className="flex items-center gap-2 overflow-x-auto pb-1"
      >
        {(
          [
            { id: 'overview', label: 'Vue d’ensemble' },
            { id: 'shops', label: `Boutiques (${shops.length})` },
            { id: 'catalog', label: `Catalogue & Avis (${products.length})` },
            { id: 'orders', label: `Commandes (${orders.length})` },
            { id: 'payouts', label: `Retraits (${payouts.length})` },
            { id: 'users', label: `Utilisateurs (${users.length})` },
            { id: 'audit', label: `Audit (${auditLogs.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => {
              setConfirmActionKey(null);
              setTab(t.id);
            }}
            className={`min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-lg text-xs font-display font-semibold whitespace-nowrap cursor-pointer ${
              tab === t.id
                ? 'bg-text-high text-bg-surface-1'
                : 'bg-bg-surface-2 text-text-medium hover:text-text-high'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div
          role="alert"
          aria-live="polite"
          className="rounded-xl border border-error/35 bg-error/10 px-4 py-3 text-xs text-error"
        >
          {errorMsg}
        </div>
      )}

      {/* Overview */}
      {tab === 'overview' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
              <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                GMV Commandes
              </p>
              <p className="font-mono-tabular text-2xl font-extrabold text-secondary dark:text-primary mt-1">
                {formatPriceFcfa(gmvTotal)}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
              <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                Boutiques actives / en attente
              </p>
              <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
                {shops.filter((s) => s.status === 'active').length} /{' '}
                {shops.filter((s) => s.status === 'pending_verification').length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
              <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                Litiges / Retraits ouverts
              </p>
              <p className="font-mono-tabular text-2xl font-extrabold text-secondary mt-1">
                {orders.filter((o) => o.fulfillmentStatus === 'disputed').length} /{' '}
                {payouts.filter((p) => p.status === 'requested').length}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm">
              <p className="font-mono-tabular text-[11px] uppercase text-text-medium">
                Utilisateurs inscrits
              </p>
              <p className="font-mono-tabular text-2xl font-extrabold text-text-high mt-1">
                {users.length}
              </p>
            </div>
          </div>

          <div className="rounded-card border border-border bg-bg-surface-2 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-display text-sm font-bold text-text-high">
                Initialisation Firestore (Catalogue de référence)
              </p>
              <p className="font-body text-xs text-text-medium">
                Si la collection Firestore products est vide, synchronisez les 32 articles initiaux et 3 boutiques vérifiées en un clic.
              </p>
            </div>
            <button
              type="button"
              disabled={busyKey === 'seed'}
              aria-busy={busyKey === 'seed'}
              onClick={async () => {
                setBusyKey('seed');
                try {
                  await firebaseMarketplaceService.seedInitialCatalogIfEmpty(
                    session.id,
                  );
                  await loadOverview();
                } finally {
                  setBusyKey(null);
                }
              }}
              className="inline-flex items-center gap-2 min-h-[44px] sm:min-h-0 rounded-button bg-text-high px-4 py-2.5 text-xs font-display font-bold text-bg-surface-1 hover:opacity-90 shrink-0 cursor-pointer"
            >
              {busyKey === 'seed' ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Database className="w-4 h-4 text-primary" aria-hidden="true" />
              )}
              <span>
                {busyKey === 'seed'
                  ? 'Synchronisation…'
                  : 'Synchroniser le catalogue initial'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Shops */}
      {tab === 'shops' && (
        <div className="space-y-3">
          {shops.length === 0 ? (
            <p className="text-sm text-text-medium">Aucune boutique enregistrée.</p>
          ) : (
            shops.map((shop) => (
              <div
                key={shop.id}
                className="rounded-xl border border-border bg-bg-surface-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Store className="w-4 h-4 text-secondary" aria-hidden="true" />
                    <p
                      translate="no"
                      className="font-display text-sm font-bold text-text-high"
                    >
                      {shop.name}
                    </p>
                    <span className="rounded border border-primary/35 bg-primary/18 px-2 py-0.5 font-mono-tabular text-[11px] font-semibold text-secondary dark:text-primary">
                      {shop.status || 'active'}
                    </span>
                  </div>
                  <p className="font-body text-xs text-text-medium">
                    {shop.city} · {shop.specialty}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      { status: 'active', label: 'Valider', destructive: false },
                      { status: 'suspended', label: 'Suspendre', destructive: true },
                      { status: 'rejected', label: 'Rejeter', destructive: true },
                    ] as const
                  ).map((act) => {
                    const actionKey = `shop:${shop.id}:${act.status}`;
                    const isConfirming = confirmActionKey === actionKey;
                    if (act.destructive && isConfirming) {
                      return (
                        <div key={act.status} className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyKey === shop.id}
                            onClick={async () => {
                              setConfirmActionKey(null);
                              setBusyKey(shop.id);
                              try {
                                await firebaseMarketplaceService.adminUpdateShopStatus(
                                  shop,
                                  act.status,
                                  session.role,
                                );
                                await loadOverview();
                              } finally {
                                setBusyKey(null);
                              }
                            }}
                            className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-3 py-1.5 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmActionKey(null)}
                            className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={act.status}
                        type="button"
                        disabled={busyKey === shop.id || shop.status === act.status}
                        onClick={async () => {
                          if (act.destructive) {
                            setConfirmActionKey(actionKey);
                            return;
                          }
                          setBusyKey(shop.id);
                          try {
                            await firebaseMarketplaceService.adminUpdateShopStatus(
                              shop,
                              act.status,
                              session.role,
                            );
                            await loadOverview();
                          } finally {
                            setBusyKey(null);
                          }
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary disabled:opacity-45 cursor-pointer"
                      >
                        {act.destructive ? `${act.label}…` : act.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Catalog & Reviews */}
      {tab === 'catalog' && (
        <div className="space-y-6">
          <div className="rounded-card border border-border bg-bg-surface-1 p-4 space-y-3 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="font-display text-sm font-bold text-text-high">
                Modération des avis clients par article
              </p>
              <label htmlFor="admin-review-product" className="sr-only">
                Article à modérer
              </label>
              <select
                id="admin-review-product"
                name="reviewProductId"
                value={selectedReviewProductId}
                onChange={(e) => void handleLoadReviews(e.target.value)}
                className="rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-base sm:text-xs text-text-high"
              >
                <option value="">Sélectionner un article…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedReviewProductId && productReviews.length === 0 && (
              <p className="text-xs text-text-medium">
                Aucun avis Firestore enregistré pour cet article.
              </p>
            )}

            {productReviews.map((rev) => (
              <div
                key={rev.id}
                className="rounded-xl border border-border bg-bg-surface-2 p-3 flex items-center justify-between gap-3"
              >
                <div className="text-xs">
                  <p className="font-display font-bold text-text-high">
                    {rev.author} · {rev.rating}/5 ({rev.status ?? 'visible'})
                  </p>
                  <p className="font-body text-text-medium">{rev.comment}</p>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const nextStatus =
                      rev.status === 'hidden' ? 'visible' : 'hidden';
                    await firebaseMarketplaceService.adminModerateReview(
                      selectedReviewProductId,
                      rev.id,
                      nextStatus,
                      session.role,
                    );
                    await handleLoadReviews(selectedReviewProductId);
                  }}
                  className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-1 px-2.5 py-1 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                >
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{rev.status === 'hidden' ? 'Afficher' : 'Masquer'}</span>
                </button>
              </div>
            ))}
          </div>

          <div className="space-y-2">
            {products.map((p) => {
              const archiveKey = `archive:${p.id}`;
              const isConfirmingArchive = confirmActionKey === archiveKey;
              return (
                <div
                  key={p.id}
                  className="rounded-xl border border-border bg-bg-surface-1 p-3.5 flex items-center justify-between gap-3 shadow-sm"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-text-high truncate">
                      {p.name}
                    </p>
                    <p className="font-mono-tabular text-xs text-text-medium">
                      <span translate="no">{p.shopName}</span> ·{' '}
                      <span className="whitespace-nowrap">
                        {formatPriceFcfa(p.priceFcfa)}
                      </span>{' '}
                      · Stock {p.stockCount} · Statut {p.status}
                    </p>
                  </div>
                  {p.status !== 'archived' && !isConfirmingArchive && (
                    <button
                      type="button"
                      onClick={() => setConfirmActionKey(archiveKey)}
                      className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 rounded-lg border border-error/35 px-3 py-1.5 text-xs font-display font-semibold text-error hover:bg-error/10 cursor-pointer shrink-0"
                    >
                      <Archive className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Archiver…</span>
                    </button>
                  )}
                  {p.status !== 'archived' && isConfirmingArchive && (
                    <div className="inline-flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={async () => {
                          setConfirmActionKey(null);
                          await firebaseMarketplaceService.archiveProduct(p.id);
                          await loadOverview();
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-3 py-1.5 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmActionKey(null)}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Orders */}
      {tab === 'orders' && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <p className="text-sm text-text-medium">Aucune commande enregistrée.</p>
          ) : (
            orders.map((o) => {
              const refundKey = `refund:${o.id}`;
              const isConfirmingRefund = confirmActionKey === refundKey;
              return (
                <div
                  key={o.id || o.orderNumber}
                  className="rounded-xl border border-border bg-bg-surface-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
                >
                  <div className="space-y-0.5">
                    <p className="font-mono-tabular text-xs font-bold text-secondary">
                      {o.orderNumber} · {o.customerName} ({o.city})
                    </p>
                    <p className="font-body text-xs text-text-medium">
                      Paiement : {o.paymentStatus} · Expédition : {o.fulfillmentStatus} ·{' '}
                      <strong className="whitespace-nowrap text-text-high">
                        {formatPriceFcfa(o.totalFcfa)}
                      </strong>
                    </p>
                  </div>
                  {o.id && (
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={async () => {
                          await firebaseMarketplaceService.adminUpdateOrder(
                            o.id!,
                            { paymentStatus: 'paid' },
                            session.role,
                          );
                          await loadOverview();
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                      >
                        Marquer payé
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await firebaseMarketplaceService.adminUpdateOrder(
                            o.id!,
                            { fulfillmentStatus: 'delivered' },
                            session.role,
                          );
                          await loadOverview();
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                      >
                        Clôturer livrée
                      </button>
                      {!isConfirmingRefund ? (
                        <button
                          type="button"
                          onClick={() => setConfirmActionKey(refundKey)}
                          className="min-h-[44px] sm:min-h-0 rounded-lg border border-error/35 px-2.5 py-1 text-xs font-display font-semibold text-error hover:bg-error/10 cursor-pointer"
                        >
                          Rembourser…
                        </button>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmActionKey(null);
                              await firebaseMarketplaceService.adminUpdateOrder(
                                o.id!,
                                {
                                  paymentStatus: 'refunded',
                                  fulfillmentStatus: 'cancelled',
                                },
                                session.role,
                              );
                              await loadOverview();
                            }}
                            className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-2.5 py-1 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmActionKey(null)}
                            className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Payouts */}
      {tab === 'payouts' && (
        <div className="space-y-3">
          {payouts.length === 0 ? (
            <p className="text-sm text-text-medium">Aucune demande de retrait.</p>
          ) : (
            payouts.map((p) => (
              <div
                key={p.id}
                className="rounded-xl border border-border bg-bg-surface-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div>
                  <p className="font-mono-tabular text-sm font-bold text-text-high">
                    <span className="whitespace-nowrap">
                      {formatPriceFcfa(p.amountFcfa)}
                    </span>{' '}
                    · <span translate="no">{p.provider}</span> ({p.mobileMoneyNumber})
                  </p>
                  <p className="font-mono-tabular text-xs text-text-medium">
                    Boutique {p.shopId} · Statut : {p.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {(['approved', 'paid', 'rejected'] as const).map((st) => {
                    const payoutKey = `payout:${p.id}:${st}`;
                    const isReject = st === 'rejected';
                    const isConfirming = confirmActionKey === payoutKey;
                    if (isReject && isConfirming) {
                      return (
                        <div key={st} className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              setConfirmActionKey(null);
                              await firebaseMarketplaceService.adminModeratePayout(
                                p.id,
                                st,
                                session.role,
                              );
                              await loadOverview();
                            }}
                            className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-3 py-1.5 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                          >
                            Confirmer
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmActionKey(null)}
                            className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                          >
                            Annuler
                          </button>
                        </div>
                      );
                    }
                    return (
                      <button
                        key={st}
                        type="button"
                        disabled={p.status === st}
                        onClick={async () => {
                          if (isReject) {
                            setConfirmActionKey(payoutKey);
                            return;
                          }
                          await firebaseMarketplaceService.adminModeratePayout(
                            p.id,
                            st,
                            session.role,
                          );
                          await loadOverview();
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary disabled:opacity-45 cursor-pointer"
                      >
                        {st === 'approved'
                          ? 'Approuver'
                          : st === 'paid'
                            ? 'Marquer versé'
                            : 'Rejeter…'}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Users & Roles */}
      {tab === 'users' && (
        <div className="space-y-3">
          {users.map((u) => {
            const isSuspending = u.status !== 'suspended';
            const userKey = `user:${u.id}:suspend`;
            const isConfirmingSuspend = confirmActionKey === userKey;
            return (
              <div
                key={u.id}
                className="rounded-xl border border-border bg-bg-surface-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <Users className="w-4 h-4 text-secondary" aria-hidden="true" />
                  <div>
                    <p className="font-display text-sm font-bold text-text-high">
                      {u.fullName}
                    </p>
                    <p className="font-mono-tabular text-xs text-text-medium">
                      Rôle : {u.role} · Statut : {u.status}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isSuspending && isConfirmingSuspend ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          setConfirmActionKey(null);
                          await firebaseMarketplaceService.adminSetUserStatus(
                            u.id,
                            'suspended',
                            session.role,
                          );
                          await loadOverview();
                        }}
                        className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-3 py-1.5 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                      >
                        Confirmer suspension
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmActionKey(null)}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={async () => {
                        if (isSuspending) {
                          setConfirmActionKey(userKey);
                          return;
                        }
                        await firebaseMarketplaceService.adminSetUserStatus(
                          u.id,
                          'active',
                          session.role,
                        );
                        await loadOverview();
                      }}
                      className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
                    >
                      {u.status === 'suspended' ? 'Réactiver' : 'Suspendre…'}
                    </button>
                  )}

                  {isSuperAdmin && (
                    <select
                      aria-label={`Changer le rôle de ${u.fullName}`}
                      name={`role-${u.id}`}
                      value={u.role}
                      onChange={async (e) => {
                        const nextRole = e.target.value as Exclude<
                          UserRole,
                          'visitor'
                        >;
                        await firebaseMarketplaceService.superAdminSetUserRole(
                          u.id,
                          nextRole,
                          session.role,
                        );
                        await loadOverview();
                      }}
                      className="rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-base sm:text-xs font-display font-semibold text-text-high"
                    >
                      <option value="buyer">buyer</option>
                      <option value="vendor">vendor</option>
                      <option value="admin">admin</option>
                      <option value="super_admin">super_admin</option>
                    </select>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="space-y-2">
          {auditLogs.length === 0 ? (
            <p className="text-sm text-text-medium">Aucune trace enregistrée.</p>
          ) : (
            auditLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-border bg-bg-surface-1 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-3.5 h-3.5 text-secondary shrink-0" aria-hidden="true" />
                  <span className="font-mono-tabular font-bold text-text-high">
                    {log.action}
                  </span>
                  <span className="text-text-medium">
                    {log.targetCollection}/{log.targetId}
                    {log.details ? ` · ${log.details}` : ''}
                  </span>
                </div>
                <span className="font-mono-tabular text-text-medium shrink-0">
                  {log.actorRole} · {log.createdAt.slice(0, 16).replace('T', ' ')}
                </span>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
