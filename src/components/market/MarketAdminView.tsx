import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Database,
  EyeOff,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  Loader2,
  MapPin,
  Package,
  Receipt,
  RefreshCw,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { AdminReportsPanel } from './AdminReportsPanel';
import { marketplaceService } from '../../services/marketplaceService';
import type {
  AdminPermissionLevel,
  AdminPermissionRule,
  AuditLogEntry,
  OrderConfirmation,
  PayoutRequest,
  Product,
  ProductReview,
  Shop,
  UserRole,
  UserSession,
} from '../../types/marketplace';
import { computeAdminDashboardMetrics } from '../../utils/dashboardMetrics';
import { formatPriceFcfa } from '../../utils/marketplaceLogic';
import { ResilientImage } from '../ResilientImage';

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
    | 'permissions'
    | 'reports'
    | 'audit'
  >('overview');
  const [payoutExternalRef, setPayoutExternalRef] = useState<Record<string, string>>({});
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
  const [permissions, setPermissions] = useState<AdminPermissionRule[]>([]);

  const [selectedReviewProductId, setSelectedReviewProductId] = useState('');
  const [productReviews, setProductReviews] = useState<ProductReview[]>([]);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await marketplaceService.fetchAdminOverviewData();
      setUsers(data.users);
      setShops(data.shops);
      setProducts(data.products);
      setOrders(data.orders);
      setPayouts(data.payouts);
      setAuditLogs(data.auditLogs);
      if (data.permissions) {
        setPermissions(data.permissions);
      }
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
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={onGoLogin}
              className="rounded-xl bg-text-high px-5 py-3 text-sm font-display font-bold text-bg-surface-1 hover:opacity-90 cursor-pointer"
            >
              Se connecter
            </button>
            <button
              type="button"
              onClick={onGoMarketHome}
              className="rounded-xl border border-border bg-bg-surface-2 px-5 py-3 text-sm font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
            >
              Retour à la boutique
            </button>
          </div>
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

  const metrics = computeAdminDashboardMetrics({
    orders,
    products,
    shops,
    users,
    payouts,
    auditLogs,
  });
  const maxSegmentCount = Math.max(
    1,
    ...metrics.segmentCounts.map((s) => s.count),
  );
  const maxMonthlyRevenue = Math.max(
    1,
    ...metrics.monthlyRevenueSeries.map((m) => m.revenueFcfa),
  );

  const adminSidebarGroups = [
    {
      title: 'Pilotage',
      items: [
        { id: 'overview', label: 'Vue d’ensemble', count: undefined, icon: LayoutDashboard },
        { id: 'shops', label: 'Boutiques', count: shops.length, icon: Store },
        { id: 'catalog', label: 'Catalogue & Avis', count: products.length, icon: Package },
      ],
    },
    {
      title: 'Opérations',
      items: [
        { id: 'orders', label: 'Commandes', count: orders.length, icon: Receipt },
        { id: 'payouts', label: 'Retraits', count: payouts.length, icon: Wallet },
      ],
    },
    {
      title: 'Gouvernance',
      items: [
        { id: 'users', label: 'Utilisateurs', count: users.length, icon: Users },
        { id: 'permissions', label: 'Matrice RBAC', count: permissions.length, icon: ShieldCheck },
        { id: 'reports', label: 'Rapports financiers', count: 6, icon: FileSpreadsheet },
        { id: 'audit', label: 'Audit', count: auditLogs.length, icon: FileText },
      ],
    },
  ] as const;

  const handleLoadReviews = async (productId: string) => {
    setSelectedReviewProductId(productId);
    if (!productId) {
      setProductReviews([]);
      return;
    }
    const revs = await marketplaceService.adminFetchProductReviews(productId);
    setProductReviews(revs);
  };

  return (
    <div className="min-h-screen bg-bg-canvas lg:flex">
      {/* Rail latéral exécutif plein hauteur (Admin_2.jpg dans la palette Warm Obsidian / Moutarde de Goma) */}
      <aside
        aria-label="Navigation administration"
        className="hidden lg:flex lg:flex-col lg:w-64 xl:w-[272px] lg:min-h-screen lg:sticky lg:top-0 lg:self-start shrink-0 bg-[#1A120D] text-[#FBF7EF] border-r border-[#3B2B22] justify-between"
      >
        <div className="p-4 space-y-6 overflow-y-auto">
          <div className="px-2 pt-1 pb-4 border-b border-[#F2E9DA]/12 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-[#C08A2E] text-[#1A120D] font-display text-sm font-black flex items-center justify-center shrink-0">
                G
              </span>
              <div className="min-w-0">
                <p className="font-display text-sm font-bold tracking-tight text-[#FBF7EF] truncate">
                  <span translate="no">Goma</span> Admin
                </p>
                <p className="text-[11px] text-[#D4A574] truncate">
                  {isSuperAdmin
                    ? 'Super Admin · Niv. 0'
                    : `Admin · Niv. ${session.permissionLevel ?? 2}`}
                </p>
              </div>
            </div>
          </div>

          <nav role="tablist" aria-label="Sections administration bureau" className="space-y-5">
            {adminSidebarGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <p className="px-3 text-[11px] font-display font-semibold text-[#F2E9DA]/45 mb-1.5">
                  {group.title}
                </p>
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => {
                        setConfirmActionKey(null);
                        setTab(item.id);
                      }}
                      className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-[13px] font-display font-semibold transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#C08A2E] text-[#1A120D] shadow-sm'
                          : 'text-[#F2E9DA]/80 hover:bg-[#2B211B] hover:text-[#FBF7EF]'
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-[#1A120D]' : 'text-[#D4A574]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {typeof item.count === 'number' && (
                        <span
                          className={`font-mono-tabular text-[11px] px-1.5 py-0.5 rounded-md shrink-0 ${
                            isActive
                              ? 'bg-[#1A120D]/18 text-[#1A120D] font-bold'
                              : 'bg-[#2B211B] text-[#D4A574]'
                          }`}
                        >
                          {item.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        <div className="p-4 border-t border-[#F2E9DA]/12 space-y-3">
          <div className="px-2 min-w-0">
            <p className="font-display text-xs font-bold text-[#FBF7EF] truncate">
              {session.fullName}
            </p>
            <p className="text-[11px] text-[#F2E9DA]/65 truncate">
              {session.email}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoMarketHome}
            className="w-full inline-flex items-center gap-2 px-3 py-2 rounded-xl border border-[#F2E9DA]/15 bg-[#2B211B]/70 text-xs font-display font-semibold text-[#F2E9DA] hover:border-[#D4A574]/60 hover:text-[#FBF7EF] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#D4A574]" aria-hidden="true" />
            <span>Retour à la boutique</span>
          </button>
        </div>
      </aside>

      {/* Colonne principale */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Barre supérieure fine bord à bord */}
        <header className="sticky top-0 z-20 h-16 bg-bg-surface-1 border-b border-border px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onGoMarketHome}
              aria-label="Retour à la boutique"
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-border bg-bg-surface-2 text-text-high hover:border-secondary shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-bold text-text-high truncate">
                Supervision <span translate="no">Goma</span>
              </h1>
              <p className="hidden sm:block text-xs text-text-medium truncate">
                {isSuperAdmin ? 'Super Admin · Niveau 0' : `Admin · Niveau ${session.permissionLevel ?? 2}`} · {session.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loading}
            aria-busy={loading}
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-2 min-h-[38px] rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2 text-xs font-display font-semibold text-text-high hover:border-secondary shrink-0 cursor-pointer"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{loading ? 'Actualisation…' : 'Actualiser'}</span>
          </button>
        </header>

        <div className="flex-1 min-w-0 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-16 space-y-6 max-w-[1440px] w-full">
          {/* Onglets mobiles / tablettes */}
          <div
            role="tablist"
            aria-label="Sections administration"
            className="flex lg:hidden items-center gap-2 overflow-x-auto pb-1"
          >
            {(
              [
                { id: 'overview', label: 'Vue d’ensemble' },
                { id: 'shops', label: `Boutiques (${shops.length})` },
                { id: 'catalog', label: `Catalogue & Avis (${products.length})` },
                { id: 'orders', label: `Commandes (${orders.length})` },
                { id: 'payouts', label: `Retraits (${payouts.length})` },
                { id: 'users', label: `Utilisateurs (${users.length})` },
                { id: 'permissions', label: `Matrice RBAC (${permissions.length})` },
                { id: 'reports', label: 'Rapports (6)' },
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
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-display font-semibold whitespace-nowrap cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D]'
                    : 'bg-bg-surface-1 border border-border text-text-medium hover:text-text-high'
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

          {/* Overview — Admin_2.jpg Reference Layout (Strict Real Data) */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* 8 Compact Icon+Metric KPI Tiles in 4x2 Grid (Admin_2.jpg) */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#1A120D] text-[#FBF7EF] border border-[#3B2B22] p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#2B211B] text-[#D4A574] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F2E9DA]/75 truncate">
                      GMV Commandes
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-[#FBF7EF] whitespace-nowrap">
                      {formatPriceFcfa(metrics.gmvTotalFcfa)}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-[#D4A574] truncate">
                      {metrics.validOrdersCount} cmd validée{metrics.validOrdersCount > 1 ? 's' : ''}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-secondary dark:text-primary flex items-center justify-center shrink-0">
                    <Receipt className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Payées / Livrées
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-text-high">
                      {metrics.paidOrdersCount} / {metrics.deliveredOrdersCount}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium truncate">
                      {orders.length} total cmd
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-secondary dark:text-primary flex items-center justify-center shrink-0">
                    <Store className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Boutiques actives
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-text-high">
                      {metrics.activeShopsCount}
                      <span className="ml-1 text-[11px] font-normal text-text-medium">
                        ({metrics.pendingShopsCount} att.)
                      </span>
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium truncate">
                      {metrics.suspendedShopsCount} suspendue(s)
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-secondary dark:text-primary flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Catalogue actif
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-text-high">
                      {metrics.activeProductsCount}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium truncate">
                      {metrics.totalStockUnits} unités stock
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-secondary dark:text-primary flex items-center justify-center shrink-0">
                    <Users className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Utilisateurs
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-text-high">
                      {metrics.usersCount}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium truncate">
                      {metrics.vendorsCount} vend. · {metrics.adminsCount} adm.
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-secondary dark:text-primary flex items-center justify-center shrink-0">
                    <Wallet className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Retraits ouverts
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-secondary dark:text-primary">
                      {metrics.openPayoutsCount}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium whitespace-nowrap truncate">
                      {formatPriceFcfa(metrics.openPayoutsFcfa)}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-warning flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Alertes stock
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-text-high">
                      {metrics.lowStockProductsCount} / {metrics.outOfStockProductsCount}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium truncate">
                      Faible / Rupture
                    </p>
                  </div>
                </div>

                <div className="rounded-xl border border-border bg-bg-surface-1 p-4 shadow-sm flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-bg-surface-2 border border-border/80 text-secondary dark:text-primary flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono-tabular text-[10px] uppercase text-text-medium truncate">
                      Audit &amp; Litiges
                    </p>
                    <p className="font-mono-tabular text-lg sm:text-xl font-extrabold text-text-high">
                      {metrics.auditLogsCount}
                    </p>
                    <p className="font-mono-tabular text-[10px] text-text-medium truncate">
                      {metrics.disputedOrdersCount} litige(s)
                    </p>
                  </div>
                </div>
              </div>

              {/* Real-data Analytics Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Monthly Real Revenue Bar Chart (6 months from actual orders) */}
                <div className="lg:col-span-7 rounded-card border border-border bg-bg-surface-1 p-5 space-y-4 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-sm font-bold text-text-high">
                        Volume mensuel des commandes (6 mois)
                      </h2>
                      <p className="font-body text-xs text-text-medium">
                        Données réelles agrégées sur les commandes non annulées.
                      </p>
                    </div>
                    <span className="font-mono-tabular text-xs font-bold text-secondary dark:text-primary whitespace-nowrap">
                      {formatPriceFcfa(metrics.gmvTotalFcfa)}
                    </span>
                  </div>

                  <div className="pt-2 relative">
                    {metrics.gmvTotalFcfa === 0 && (
                      <div className="pointer-events-none absolute inset-x-0 top-6 flex flex-col items-center justify-center text-center gap-1 px-4">
                        <p className="font-display text-xs font-semibold text-text-high">
                          En attente des premières commandes validées
                        </p>
                        <p className="font-body text-[11px] text-text-medium">
                          Les courbes mensuelles s’affichent dès le premier paiement confirmé.
                        </p>
                      </div>
                    )}
                    <div className="grid grid-cols-6 gap-2.5 items-end h-44 border-b border-border pb-2">
                      {metrics.monthlyRevenueSeries.map((pt, idx) => {
                        const heightPct =
                          pt.revenueFcfa > 0
                            ? Math.max(14, Math.round((pt.revenueFcfa / maxMonthlyRevenue) * 82))
                            : 6;
                        const isPeakMonth =
                          pt.revenueFcfa > 0 && pt.revenueFcfa === maxMonthlyRevenue;
                        const isLatestMonth = idx === metrics.monthlyRevenueSeries.length - 1;
                        return (
                          <div
                            key={pt.key}
                            className="h-full flex flex-col justify-end items-center gap-1.5 group relative"
                            title={`${pt.label} : ${formatPriceFcfa(pt.revenueFcfa)} (${pt.orderCount} cmd)`}
                          >
                            {isPeakMonth ? (
                              <div className="rounded-lg border border-border bg-bg-surface-1 px-2 py-1 shadow-sm text-center whitespace-nowrap">
                                <span className="block font-mono-tabular text-[10px] font-bold text-secondary dark:text-primary">
                                  {formatPriceFcfa(pt.revenueFcfa)}
                                </span>
                              </div>
                            ) : (
                              <span className="font-mono-tabular text-[10px] text-text-medium opacity-80">
                                {pt.orderCount > 0 ? `${pt.orderCount} cmd` : '—'}
                              </span>
                            )}
                            <div
                              className={`w-full max-w-[42px] rounded-t-xl transition-all ${
                                isPeakMonth
                                  ? 'bg-primary ring-1 ring-secondary/30'
                                  : pt.revenueFcfa > 0
                                    ? 'bg-secondary/80 hover:bg-secondary'
                                    : isLatestMonth
                                      ? 'bg-primary/12 border border-dashed border-primary/40'
                                      : 'bg-bg-surface-2 border border-border/60'
                              }`}
                              style={{ height: `${heightPct}%` }}
                            />
                          </div>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-6 gap-2.5 pt-2 text-center">
                      {metrics.monthlyRevenueSeries.map((pt) => {
                        const isPeakMonth =
                          pt.revenueFcfa > 0 && pt.revenueFcfa === maxMonthlyRevenue;
                        return (
                          <span
                            key={`${pt.key}-lbl`}
                            className={`font-mono-tabular text-[11px] font-semibold ${
                              isPeakMonth
                                ? 'text-secondary dark:text-primary font-bold'
                                : 'text-text-medium'
                            }`}
                          >
                            {pt.label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Real Benin Locations + Univers Breakdown */}
                <div className="lg:col-span-5 rounded-card border border-border bg-bg-surface-1 p-5 space-y-5 shadow-sm">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-display text-sm font-bold text-text-high">
                        Villes actives au Bénin
                      </h2>
                      <MapPin className="w-4 h-4 text-secondary dark:text-primary" aria-hidden="true" />
                    </div>
                    {metrics.locationBreakdown.length === 0 ? (
                      <p className="text-xs text-text-medium">
                        Aucune localisation active enregistrée.
                      </p>
                    ) : (
                      <div className="divide-y divide-border text-xs">
                        {metrics.locationBreakdown.slice(0, 4).map((loc) => (
                          <div
                            key={loc.city}
                            className="py-2 flex items-center justify-between gap-2"
                          >
                            <div>
                              <p className="font-display font-bold text-text-high">
                                {loc.city}
                              </p>
                              <p className="font-mono-tabular text-[11px] text-text-medium">
                                {loc.shopCount} boutique(s) · {loc.orderCount} cmd
                              </p>
                            </div>
                            <span className="font-mono-tabular font-bold text-secondary dark:text-primary whitespace-nowrap">
                              {formatPriceFcfa(loc.revenueFcfa)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-border space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display text-xs font-bold uppercase tracking-wider text-text-medium">
                        Catalogue par univers
                      </h3>
                      <span className="font-mono-tabular text-[11px] text-text-medium">
                        {metrics.activeProductsCount} pièces
                      </span>
                    </div>
                    <div className="space-y-2">
                      {metrics.segmentCounts.slice(0, 5).map(({ segment, count }) => {
                        const pct = Math.round((count / maxSegmentCount) * 100);
                        return (
                          <div key={segment} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-body text-text-high">{segment}</span>
                              <span className="font-mono-tabular font-semibold text-text-medium">
                                {count}
                              </span>
                            </div>
                            <div className="h-1.5 w-full rounded-full bg-bg-surface-2 overflow-hidden">
                              <div
                                className="h-full bg-primary"
                                style={{ width: `${count > 0 ? Math.max(6, pct) : 0}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Latest Listings & Latest Users (Real Data Only) */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-card border border-border bg-bg-surface-1 p-5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-text-high">
                      Dernières pièces publiées
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('catalog')}
                      className="font-display text-xs font-semibold text-secondary dark:text-primary hover:underline cursor-pointer"
                    >
                      Tout voir →
                    </button>
                  </div>
                  {metrics.latestListings.length === 0 ? (
                    <p className="text-xs text-text-medium">Aucune pièce publiée.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {metrics.latestListings.map((p) => {
                        const stockStatus =
                          p.stockCount <= 0
                            ? { label: 'Rupture', cls: 'text-error' }
                            : p.stockCount <= 2
                              ? { label: 'Faible', cls: 'text-warning' }
                              : { label: 'Actif', cls: 'text-success' };
                        return (
                          <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-10 h-10 rounded-lg overflow-hidden bg-bg-surface-2 border border-border shrink-0">
                                <ResilientImage
                                  src={p.images[0]}
                                  sizes="40px"
                                  alt={p.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="font-display text-xs font-bold text-text-high truncate">
                                  {p.name}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-text-medium truncate">
                                  <span translate="no">{p.shopName}</span> · Stock {p.stockCount}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono-tabular text-xs font-bold text-text-high whitespace-nowrap">
                                {formatPriceFcfa(p.priceFcfa)}
                              </p>
                              <p className={`font-mono-tabular text-[10px] font-semibold ${stockStatus.cls}`}>
                                {stockStatus.label}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="rounded-card border border-border bg-bg-surface-1 p-5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-display text-sm font-bold text-text-high">
                      Derniers comptes inscrits
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('users')}
                      className="font-display text-xs font-semibold text-secondary dark:text-primary hover:underline cursor-pointer"
                    >
                      Gérer →
                    </button>
                  </div>
                  {metrics.latestUsers.length === 0 ? (
                    <p className="text-xs text-text-medium">Aucun compte enregistré.</p>
                  ) : (
                    <div className="divide-y divide-border">
                      {metrics.latestUsers.map((u) => {
                        const initials = u.fullName
                          .split(' ')
                          .map((part) => part[0] ?? '')
                          .join('')
                          .slice(0, 2)
                          .toUpperCase();
                        return (
                          <div key={u.id} className="py-2.5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-full bg-[#1A120D] text-[#D4A574] font-display text-xs font-bold flex items-center justify-center shrink-0">
                                {initials || 'G'}
                              </div>
                              <div className="min-w-0">
                                <p className="font-display text-xs font-bold text-text-high truncate">
                                  {u.fullName}
                                </p>
                                <p className="font-mono-tabular text-[11px] text-text-medium truncate">
                                  {u.email}
                                </p>
                              </div>
                            </div>
                            <div className="text-right shrink-0">
                              <p className="font-mono-tabular text-[11px] font-bold text-text-high">
                                {u.role}
                              </p>
                              <p className="font-mono-tabular text-[10px] text-text-medium">
                                Niv. {u.permissionLevel ?? 5} · {u.status}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-card border border-border bg-bg-surface-2 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-display text-sm font-bold text-text-high">
                    Initialisation Firestore (Catalogue de référence)
                  </p>
                  <p className="font-body text-xs text-text-medium">
                    Si la collection Firestore products est vide, synchronisez les 38 articles variés et 4 boutiques vérifiées en un clic.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busyKey === 'seed'}
                  aria-busy={busyKey === 'seed'}
                  onClick={async () => {
                    setBusyKey('seed');
                    try {
                      await marketplaceService.seedInitialCatalogIfEmpty(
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
                                await marketplaceService.adminUpdateShopStatus(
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
                            await marketplaceService.adminUpdateShopStatus(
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
                    await marketplaceService.adminModerateReview(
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
                          await marketplaceService.archiveProduct(p.id);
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
                          await marketplaceService.adminUpdateOrder(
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
                          await marketplaceService.adminUpdateOrder(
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
                              await marketplaceService.adminUpdateOrder(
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
                    {p.externalRef ? ` · Réf. externe : ${p.externalRef}` : ''}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {p.status !== 'paid' && p.status !== 'rejected' && (
                    <input
                      type="text"
                      placeholder="Réf. virement externe (optionnel)"
                      value={payoutExternalRef[p.id] ?? ''}
                      onChange={(e) =>
                        setPayoutExternalRef((prev) => ({
                          ...prev,
                          [p.id]: e.target.value,
                        }))
                      }
                      className="min-h-[36px] rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1 text-base sm:text-xs font-mono-tabular text-text-high"
                    />
                  )}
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
                              await marketplaceService.adminModeratePayout(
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
                          await marketplaceService.adminModeratePayout(
                            p.id,
                            st,
                            session.role,
                            st === 'paid' && payoutExternalRef[p.id]?.trim()
                              ? { externalRef: payoutExternalRef[p.id].trim() }
                              : undefined,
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
                      Rôle : {u.role} (Niv. {u.permissionLevel ?? 5}) · Statut : {u.status}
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
                          await marketplaceService.adminSetUserStatus(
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
                      disabled={u.status === 'anonymized'}
                      onClick={async () => {
                        if (isSuspending) {
                          setConfirmActionKey(userKey);
                          return;
                        }
                        await marketplaceService.adminSetUserStatus(
                          u.id,
                          'active',
                          session.role,
                        );
                        await loadOverview();
                      }}
                      className="min-h-[44px] sm:min-h-0 rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-secondary disabled:opacity-45 cursor-pointer"
                    >
                      {u.status === 'suspended' ? 'Réactiver' : 'Suspendre…'}
                    </button>
                  )}

                  {u.status !== 'anonymized' &&
                    (confirmActionKey === `anon:${u.id}` ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={async () => {
                            setConfirmActionKey(null);
                            try {
                              await marketplaceService.adminAnonymizeUser(u.id);
                              await loadOverview();
                            } catch (err) {
                              setErrorMsg(
                                err instanceof Error
                                  ? err.message
                                  : 'Anonymisation impossible.',
                              );
                            }
                          }}
                          className="min-h-[44px] sm:min-h-0 rounded-lg bg-error px-3 py-1.5 text-xs font-display font-bold text-[#FBF7EF] cursor-pointer"
                        >
                          Confirmer APDP
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmActionKey(null)}
                          className="min-h-[44px] sm:min-h-0 rounded-lg border border-border px-2.5 py-1.5 text-xs text-text-medium cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmActionKey(`anon:${u.id}`)}
                        className="min-h-[44px] sm:min-h-0 rounded-lg border border-error/35 px-3 py-1.5 text-xs font-display font-semibold text-error hover:bg-error/10 cursor-pointer"
                      >
                        Anonymiser…
                      </button>
                    ))}

                  {isSuperAdmin && (
                    <>
                      <select
                        aria-label={`Changer le rôle de ${u.fullName}`}
                        name={`role-${u.id}`}
                        value={u.role}
                        onChange={async (e) => {
                          const nextRole = e.target.value as Exclude<
                            UserRole,
                            'visitor'
                          >;
                          await marketplaceService.superAdminSetUserRole(
                            u.id,
                            nextRole,
                            session.role,
                            u.permissionLevel,
                          );
                          await loadOverview();
                        }}
                        className="rounded-lg border border-border bg-bg-surface-2 px-2.5 py-1.5 text-base sm:text-xs font-display font-semibold text-text-high"
                      >
                        <option value="buyer">buyer</option>
                        <option value="vendor">vendor</option>
                        <option value="relay_operator">relay_operator</option>
                        <option value="admin">admin</option>
                        <option value="super_admin">super_admin</option>
                      </select>

                      {u.role === 'admin' && (
                        <select
                          aria-label={`Niveau admin de ${u.fullName}`}
                          value={u.permissionLevel ?? 2}
                          onChange={async (e) => {
                            const nextLevel = Number(
                              e.target.value,
                            ) as AdminPermissionLevel;
                            await marketplaceService.superAdminSetUserRole(
                              u.id,
                              u.role,
                              session.role,
                              nextLevel,
                            );
                            await loadOverview();
                          }}
                          className="rounded-lg border border-border bg-bg-surface-2 px-2 py-1.5 text-base sm:text-xs font-mono-tabular text-text-high"
                        >
                          {[1, 2, 3, 4, 5].map((lvl) => (
                            <option key={lvl} value={lvl}>
                              Niv. {lvl}
                            </option>
                          ))}
                        </select>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Dynamic RBAC Matrix (0-5) */}
      {tab === 'permissions' && (
        <div className="space-y-3">
          <p className="font-body text-xs text-text-medium">
            Règle d’héritage : un administrateur exécute l’action si son niveau (0 = pouvoir maximal, 5 = lecture) est inférieur ou égal au seuil requis. Seul le Niveau 0 peut modifier cette matrice.
          </p>
          {permissions.map((rule) => {
            const lockedLevel0 =
              rule.actionKey === 'UPDATE_PERMISSION_MATRIX' ||
              rule.actionKey === 'CHANGE_USER_ROLE';
            return (
              <div
                key={rule.actionKey}
                className="rounded-xl border border-border bg-bg-surface-1 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
              >
                <div className="space-y-0.5">
                  <p className="font-display text-sm font-bold text-text-high">
                    {rule.label}{' '}
                    <span className="font-mono-tabular text-[11px] font-normal text-secondary">
                      ({rule.actionKey})
                    </span>
                  </p>
                  <p className="font-body text-xs text-text-medium">
                    {rule.description}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isSuperAdmin && !lockedLevel0 ? (
                    <select
                      aria-label={`Niveau requis pour ${rule.label}`}
                      value={rule.requiredLevel}
                      onChange={async (e) => {
                        const nextLvl = Number(
                          e.target.value,
                        ) as AdminPermissionLevel;
                        try {
                          const nextRules =
                            await marketplaceService.adminUpdatePermissionLevel(
                              rule.actionKey,
                              nextLvl,
                            );
                          setPermissions(nextRules);
                          await loadOverview();
                        } catch (err) {
                          setErrorMsg(
                            err instanceof Error
                              ? err.message
                              : 'Modification refusée.',
                          );
                        }
                      }}
                      className="rounded-lg border border-border bg-bg-surface-2 px-3 py-1.5 text-base sm:text-xs font-mono-tabular font-bold text-text-high"
                    >
                      {[0, 1, 2, 3, 4, 5].map((lvl) => (
                        <option key={lvl} value={lvl}>
                          Niveau {lvl} max
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="rounded-lg border border-primary/35 bg-primary/15 px-3 py-1.5 font-mono-tabular text-xs font-bold text-secondary dark:text-primary">
                      Niveau {rule.requiredLevel} max
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Rapports Administratifs & Financiers (6 documents + Socle commun) */}
      {tab === 'reports' && (
        <AdminReportsPanel
          session={session}
          shops={shops}
          onAfterAuditAction={loadOverview}
        />
      )}

      {/* Audit Logs */}
      {tab === 'audit' && (
        <div className="space-y-3">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={async () => {
                try {
                  const data = await marketplaceService.adminExportAuditLogs();
                  const blob = new Blob([JSON.stringify(data, null, 2)], {
                    type: 'application/json',
                  });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `goma-audit-worm-${new Date().toISOString().slice(0, 10)}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  await loadOverview();
                } catch (err) {
                  setErrorMsg(
                    err instanceof Error
                      ? err.message
                      : 'Export du journal refusé.',
                  );
                }
              }}
              className="rounded-lg border border-border bg-bg-surface-1 px-3.5 py-2 text-xs font-display font-semibold text-text-high hover:border-secondary cursor-pointer"
            >
              Exporter le journal (JSON)
            </button>
          </div>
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
      </div>
    </div>
  );
}
