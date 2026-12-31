import type {
  AuditLogEntry,
  OrderConfirmation,
  PayoutRequest,
  Product,
  Shop,
  UserSession,
} from '../types/marketplace';

export interface IntroVisibilityInput {
  seenFlag: boolean;
  search: string;
  pathname: string;
}

/**
 * Détermine si l'intro éditoriale de première visite (« Studio Cotonou »)
 * doit s'afficher. Contournée avec `?autostart=1` pour l'accès direct et les tests,
 * ainsi que sur les routes profondes (/admin, /market/login, /market/product/...).
 */
export function shouldShowFirstVisitIntro({
  seenFlag,
  search,
  pathname,
}: IntroVisibilityInput): boolean {
  if (seenFlag) return false;
  const params = new URLSearchParams(search);
  if (params.get('autostart') === '1' || params.get('skipIntro') === '1') {
    return false;
  }
  const normalizedPath = pathname.trim() || '/';
  return (
    normalizedPath === '/' ||
    normalizedPath === '/market' ||
    normalizedPath === '/market/'
  );
}

const FRENCH_MONTHS = [
  'Jan',
  'Fév',
  'Mar',
  'Avr',
  'Mai',
  'Juin',
  'Juil',
  'Aoû',
  'Sep',
  'Oct',
  'Nov',
  'Déc',
] as const;

export interface MonthlyRevenuePoint {
  key: string;
  label: string;
  revenueFcfa: number;
  orderCount: number;
}

export interface LocationMetricRow {
  city: string;
  shopCount: number;
  orderCount: number;
  revenueFcfa: number;
}

export interface AdminDashboardMetrics {
  gmvTotalFcfa: number;
  validOrdersCount: number;
  paidOrdersCount: number;
  deliveredOrdersCount: number;
  disputedOrdersCount: number;
  activeShopsCount: number;
  pendingShopsCount: number;
  suspendedShopsCount: number;
  activeProductsCount: number;
  lowStockProductsCount: number;
  outOfStockProductsCount: number;
  totalStockUnits: number;
  openPayoutsCount: number;
  openPayoutsFcfa: number;
  usersCount: number;
  vendorsCount: number;
  adminsCount: number;
  auditLogsCount: number;
  monthlyRevenueSeries: MonthlyRevenuePoint[];
  locationBreakdown: LocationMetricRow[];
  segmentCounts: Array<{ segment: string; count: number }>;
  latestListings: Product[];
  latestUsers: UserSession[];
}

function normalizeBeninCity(raw: string | undefined): string {
  const value = (raw || '').trim();
  if (!value) return 'Cotonou';
  const lower = value.toLowerCase();
  if (lower.includes('calavi')) return 'Abomey-Calavi';
  if (lower.includes('cotonou')) return 'Cotonou';
  if (lower.includes('porto')) return 'Porto-Novo';
  if (lower.includes('ouidah')) return 'Ouidah';
  if (lower.includes('parakou')) return 'Parakou';
  return value.split('·')[0].trim() || 'Cotonou';
}

/**
 * Agrège uniquement les données réelles issues des collections Goma
 * pour alimenter la console Admin (zéro donnée fictive / simulée).
 */
export function computeAdminDashboardMetrics(params: {
  orders: OrderConfirmation[];
  products: Product[];
  shops: Shop[];
  users: UserSession[];
  payouts: PayoutRequest[];
  auditLogs: AuditLogEntry[];
  referenceDate?: Date;
}): AdminDashboardMetrics {
  const {
    orders,
    products,
    shops,
    users,
    payouts,
    auditLogs,
    referenceDate = new Date(),
  } = params;

  const nonCancelledOrders = orders.filter(
    (o) => o.fulfillmentStatus !== 'cancelled',
  );
  const gmvTotalFcfa = nonCancelledOrders.reduce(
    (sum, o) => sum + Math.max(0, o.totalFcfa || 0),
    0,
  );
  const paidOrdersCount = orders.filter((o) => o.paymentStatus === 'paid').length;
  const deliveredOrdersCount = orders.filter(
    (o) => o.fulfillmentStatus === 'delivered',
  ).length;
  const disputedOrdersCount = orders.filter(
    (o) => o.fulfillmentStatus === 'disputed',
  ).length;

  const activeShopsCount = shops.filter((s) => s.status === 'active').length;
  const pendingShopsCount = shops.filter(
    (s) => s.status === 'pending_verification',
  ).length;
  const suspendedShopsCount = shops.filter(
    (s) => s.status === 'suspended',
  ).length;

  const activeProducts = products.filter((p) => p.status !== 'archived');
  const lowStockProductsCount = activeProducts.filter(
    (p) => (p.stockCount ?? 0) > 0 && (p.stockCount ?? 0) <= 2,
  ).length;
  const outOfStockProductsCount = activeProducts.filter(
    (p) => (p.stockCount ?? 0) <= 0,
  ).length;
  const totalStockUnits = activeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.stockCount ?? 0),
    0,
  );

  const openPayouts = payouts.filter((p) => p.status === 'requested');
  const openPayoutsFcfa = openPayouts.reduce(
    (sum, p) => sum + Math.max(0, p.amountFcfa || 0),
    0,
  );

  const vendorsCount = users.filter((u) => u.role === 'vendor').length;
  const adminsCount = users.filter(
    (u) => u.role === 'admin' || u.role === 'super_admin',
  ).length;

  // Série des 6 derniers mois basée uniquement sur les commandes réelles
  const refYear = referenceDate.getUTCFullYear();
  const refMonth = referenceDate.getUTCMonth();
  const monthlyBuckets = new Map<string, MonthlyRevenuePoint>();
  for (let offset = 5; offset >= 0; offset -= 1) {
    const d = new Date(Date.UTC(refYear, refMonth - offset, 1));
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth();
    const key = `${y}-${String(m + 1).padStart(2, '0')}`;
    monthlyBuckets.set(key, {
      key,
      label: FRENCH_MONTHS[m],
      revenueFcfa: 0,
      orderCount: 0,
    });
  }

  for (const order of nonCancelledOrders) {
    const parsed = order.createdAt ? new Date(order.createdAt) : referenceDate;
    const validDate = Number.isNaN(parsed.getTime()) ? referenceDate : parsed;
    const key = `${validDate.getUTCFullYear()}-${String(validDate.getUTCMonth() + 1).padStart(2, '0')}`;
    const bucket = monthlyBuckets.get(key);
    if (bucket) {
      bucket.revenueFcfa += Math.max(0, order.totalFcfa || 0);
      bucket.orderCount += 1;
    }
  }

  // Répartition géographique réelle (boutiques + commandes)
  const locationMap = new Map<string, LocationMetricRow>();
  const ensureCity = (city: string) => {
    const normalized = normalizeBeninCity(city);
    let row = locationMap.get(normalized);
    if (!row) {
      row = {
        city: normalized,
        shopCount: 0,
        orderCount: 0,
        revenueFcfa: 0,
      };
      locationMap.set(normalized, row);
    }
    return row;
  };

  for (const shop of shops) {
    ensureCity(shop.city).shopCount += 1;
  }
  for (const order of nonCancelledOrders) {
    const row = ensureCity(order.city);
    row.orderCount += 1;
    row.revenueFcfa += Math.max(0, order.totalFcfa || 0);
  }

  const locationBreakdown = Array.from(locationMap.values()).sort(
    (a, b) =>
      b.revenueFcfa - a.revenueFcfa ||
      b.orderCount - a.orderCount ||
      b.shopCount - a.shopCount,
  );

  const segmentOrder = [
    'Femme',
    'Homme',
    'Chaussure',
    'Sacs',
    'Bijoux',
    'Enfant',
    'Accessoires',
    'Maison & Déco',
    'Beauté & Soin',
    'Électronique',
    'Sport & Loisirs',
    ...activeProducts.map((p) => p.segment),
  ];
  const uniqueSegments = Array.from(
    new Set(segmentOrder.filter((s) => Boolean(s && s.trim()))),
  );
  const segmentCounts = uniqueSegments
    .map((segment) => ({
      segment,
      count: activeProducts.filter((p) => p.segment === segment).length,
    }))
    .sort((a, b) => b.count - a.count);

  const latestListings = [...activeProducts]
    .sort((a, b) => {
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return tb - ta;
    })
    .slice(0, 5);

  const latestUsers = [...users]
    .sort((a, b) => {
      const ta = a.createdAt ? Date.parse(a.createdAt) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt) : 0;
      return tb - ta;
    })
    .slice(0, 5);

  return {
    gmvTotalFcfa,
    validOrdersCount: nonCancelledOrders.length,
    paidOrdersCount,
    deliveredOrdersCount,
    disputedOrdersCount,
    activeShopsCount,
    pendingShopsCount,
    suspendedShopsCount,
    activeProductsCount: activeProducts.length,
    lowStockProductsCount,
    outOfStockProductsCount,
    totalStockUnits,
    openPayoutsCount: openPayouts.length,
    openPayoutsFcfa,
    usersCount: users.length,
    vendorsCount,
    adminsCount,
    auditLogsCount: auditLogs.length,
    monthlyRevenueSeries: Array.from(monthlyBuckets.values()),
    locationBreakdown,
    segmentCounts,
    latestListings,
    latestUsers,
  };
}

export interface VendorProductPerformance {
  soldUnits: number;
  revenueFcfa: number;
  stockStatus: 'ok' | 'low' | 'out';
  availabilityPct: number;
  avgRating: number | null;
  reviewCount: number;
}

/**
 * Calcule la performance réelle d'un article vendeur pour la vue tabulaire.
 */
export function computeVendorProductPerformance(
  product: Product,
  sellerOrders: OrderConfirmation[],
): VendorProductPerformance {
  let soldUnits = 0;
  let revenueFcfa = 0;

  for (const order of sellerOrders) {
    if (order.fulfillmentStatus === 'cancelled') continue;
    for (const item of order.items ?? []) {
      if (item.productId === product.id) {
        const qty = Math.max(0, item.quantity || 0);
        soldUnits += qty;
        revenueFcfa += qty * Math.max(0, item.priceFcfa || 0);
      }
    }
  }

  const stock = Math.max(0, product.stockCount ?? 0);
  const stockStatus: 'ok' | 'low' | 'out' =
    stock === 0 ? 'out' : stock <= 2 && !product.isUniquePiece ? 'low' : 'ok';

  const availabilityPct =
    stock === 0
      ? 0
      : product.isUniquePiece
        ? 100
        : Math.min(100, Math.round((stock / 10) * 100));

  const visibleReviews = (product.reviews ?? []).filter(
    (r) => r.status !== 'hidden',
  );
  const avgRating =
    visibleReviews.length > 0
      ? Number(
          (
            visibleReviews.reduce((sum, r) => sum + r.rating, 0) /
            visibleReviews.length
          ).toFixed(1),
        )
      : null;

  return {
    soldUnits,
    revenueFcfa,
    stockStatus,
    availabilityPct,
    avgRating,
    reviewCount: visibleReviews.length,
  };
}
