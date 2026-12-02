import type {
  BestSellerEntry,
  BestSellerMetric,
  BestSellerPeriod,
  OrderConfirmation,
  Product,
  ProductColor,
} from '../types/marketplace';

export const NEW_ARRIVAL_WINDOW_DAYS = 14;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export const PRODUCT_COLORS: readonly ProductColor[] = [
  'Noir',
  'Ivoire',
  'Sable',
  'Moutarde',
  'Argile',
  'Indigo',
  'Cognac',
  'Olive',
] as const;

export const COLOR_HEX_MAP: Record<ProductColor, string> = {
  Noir: '#1E1A16',
  Ivoire: '#F3EEE4',
  Sable: '#D6C5AA',
  Moutarde: '#C78A22',
  Argile: '#B4533C',
  Indigo: '#2B4467',
  Cognac: '#7E4526',
  Olive: '#5E6B47',
};

const COLOR_KEYWORDS: Array<{ color: ProductColor; pattern: RegExp }> = [
  { color: 'Noir', pattern: /\b(noir|noire|ébène)\b/i },
  { color: 'Ivoire', pattern: /\b(ivoire|écru|ecru|blanc|blanche|crème)\b/i },
  { color: 'Sable', pattern: /\b(sable|beige|raphia)\b/i },
  { color: 'Moutarde', pattern: /\b(moutarde|doré|dorée|laiton|ambre|ocre)\b/i },
  { color: 'Argile', pattern: /\b(argile|terre|terracotta|cuivre)\b/i },
  { color: 'Indigo', pattern: /\b(indigo|jean|denim|selvedge|bleu)\b/i },
  { color: 'Cognac', pattern: /\b(cognac|marron|cuir|chocolat)\b/i },
  { color: 'Olive', pattern: /\b(olive|kaki|sauge|vert)\b/i },
];

export function deriveProductColor(
  product: Pick<Product, 'color' | 'name' | 'material' | 'description'>,
): ProductColor {
  if (product.color && PRODUCT_COLORS.includes(product.color)) {
    return product.color;
  }
  const haystack = `${product.name} ${product.material} ${product.description}`;
  for (const entry of COLOR_KEYWORDS) {
    if (entry.pattern.test(haystack)) {
      return entry.color;
    }
  }
  return 'Sable';
}

export function derivePickupPointId(shopId: string): string {
  if (shopId === 'shop-chic-frip') return 'relay-chic-frip-akpakpa';
  if (shopId === 'shop-atelier-calavi') return 'relay-atelier-calavi';
  return 'relay-delano-haie-vive';
}

// Horodatage de référence relatif pour les fiches intégrées sans date explicite :
// les pièces marquées isNewArrival restent dans la fenêtre de 14 jours sans jamais
// fausser le filtrage strict de `publishedAt` sur les articles Firestore ou de test.
const DEFAULT_RECENT_PUBLISHED_ISO = new Date(
  Date.now() - 3 * MS_PER_DAY,
).toISOString();
const DEFAULT_OLDER_PUBLISHED_ISO = new Date(
  Date.now() - 45 * MS_PER_DAY,
).toISOString();

export function normalizeProduct(product: Product): Product {
  const status = product.status ?? 'published';
  const publishedAt =
    product.publishedAt ??
    (product.isNewArrival
      ? DEFAULT_RECENT_PUBLISHED_ISO
      : DEFAULT_OLDER_PUBLISHED_ISO);
  const updatedAt = product.updatedAt ?? publishedAt;

  return {
    ...product,
    color: deriveProductColor(product),
    pickupPointId: product.pickupPointId ?? derivePickupPointId(product.shopId),
    status,
    publishedAt,
    updatedAt,
    ownerUid: product.ownerUid ?? 'seed-admin',
  };
}

/**
 * Un produit est considéré comme "Nouveauté" uniquement si :
 * 1) status === 'published'
 * 2) sa date de publication `publishedAt` date de moins de 14 jours (indépendamment de `updatedAt`).
 */
export function isProductNewArrival(
  product: Product,
  referenceNowMs = Date.now(),
): boolean {
  const normalized = normalizeProduct(product);
  if (normalized.status !== 'published') {
    return false;
  }
  const publishedMs = Date.parse(normalized.publishedAt || '');
  if (!Number.isFinite(publishedMs)) {
    return false;
  }
  const ageMs = referenceNowMs - publishedMs;
  return ageMs >= -60_000 && ageMs <= NEW_ARRIVAL_WINDOW_DAYS * MS_PER_DAY;
}

export function getNewArrivalProducts(
  products: Product[],
  referenceNowMs = Date.now(),
): Product[] {
  return products
    .map(normalizeProduct)
    .filter((p) => isProductNewArrival(p, referenceNowMs))
    .sort((a, b) => {
      const timeA = Date.parse(a.publishedAt || '') || 0;
      const timeB = Date.parse(b.publishedAt || '') || 0;
      return timeB - timeA;
    });
}

export function resolvePeriodBounds(
  period: BestSellerPeriod,
  referenceNowMs = Date.now(),
  customRange?: { startIso?: string; endIso?: string },
): {
  currentStartMs: number;
  currentEndMs: number;
  previousStartMs: number;
  previousEndMs: number;
  label: string;
} {
  const now = new Date(referenceNowMs);
  const startOfToday = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );

  if (period === 'today') {
    return {
      currentStartMs: startOfToday,
      currentEndMs: referenceNowMs,
      previousStartMs: startOfToday - MS_PER_DAY,
      previousEndMs: startOfToday - 1,
      label: "Aujourd'hui",
    };
  }

  if (period === 'yesterday') {
    return {
      currentStartMs: startOfToday - MS_PER_DAY,
      currentEndMs: startOfToday - 1,
      previousStartMs: startOfToday - 2 * MS_PER_DAY,
      previousEndMs: startOfToday - MS_PER_DAY - 1,
      label: 'Hier',
    };
  }

  if (period === 'current_week') {
    const dayOfWeek = (now.getUTCDay() + 6) % 7; // Monday = 0
    const weekStart = startOfToday - dayOfWeek * MS_PER_DAY;
    return {
      currentStartMs: weekStart,
      currentEndMs: referenceNowMs,
      previousStartMs: weekStart - 7 * MS_PER_DAY,
      previousEndMs: weekStart - 1,
      label: 'Semaine en cours',
    };
  }

  if (period === 'current_month') {
    const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
    const prevMonthStart = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - 1,
      1,
    );
    return {
      currentStartMs: monthStart,
      currentEndMs: referenceNowMs,
      previousStartMs: prevMonthStart,
      previousEndMs: monthStart - 1,
      label: 'Mois en cours',
    };
  }

  if (period === 'previous_month') {
    const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
    const prevMonthStart = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - 1,
      1,
    );
    const prevPrevMonthStart = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth() - 2,
      1,
    );
    return {
      currentStartMs: prevMonthStart,
      currentEndMs: monthStart - 1,
      previousStartMs: prevPrevMonthStart,
      previousEndMs: prevMonthStart - 1,
      label: 'Mois précédent',
    };
  }

  if (period === 'custom' && customRange?.startIso && customRange?.endIso) {
    const startMs = Date.parse(customRange.startIso);
    const endRawMs = Date.parse(customRange.endIso);
    if (Number.isFinite(startMs) && Number.isFinite(endRawMs) && endRawMs >= startMs) {
      const endMs = endRawMs + (MS_PER_DAY - 1);
      const duration = Math.max(MS_PER_DAY, endMs - startMs);
      return {
        currentStartMs: startMs,
        currentEndMs: endMs,
        previousStartMs: startMs - duration,
        previousEndMs: startMs - 1,
        label: 'Plage personnalisée',
      };
    }
  }

  const days =
    period === '7d' ? 7 : period === '14d' ? 14 : 30;
  const currentStartMs = referenceNowMs - days * MS_PER_DAY;
  return {
    currentStartMs,
    currentEndMs: referenceNowMs,
    previousStartMs: currentStartMs - days * MS_PER_DAY,
    previousEndMs: currentStartMs - 1,
    label: `Derniers ${days} jours`,
  };
}

export function isValidCompletedOrder(order: OrderConfirmation): boolean {
  if (
    order.fulfillmentStatus === 'cancelled' ||
    order.fulfillmentStatus === 'disputed'
  ) {
    return false;
  }
  if (
    order.paymentStatus === 'failed' ||
    order.paymentStatus === 'refunded'
  ) {
    return false;
  }
  return (
    order.paymentStatus === 'paid' ||
    order.paymentStatus === 'cod_confirmed' ||
    order.paymentStatus === undefined
  );
}

/**
 * Calcule le classement dynamique des Meilleures ventes depuis les commandes valides réelles.
 * Aucun indicateur fictif : si aucune commande valide sur la période, retourne [].
 */
export function computeBestSellers(options: {
  products: Product[];
  orders: OrderConfirmation[];
  period: BestSellerPeriod;
  metric: BestSellerMetric;
  limit?: number;
  referenceNowMs?: number;
  customRange?: { startIso?: string; endIso?: string };
}): {
  entries: BestSellerEntry[];
  periodLabel: string;
  totalUnitsSold: number;
  totalRevenueFcfa: number;
} {
  const {
    products,
    orders,
    period,
    metric,
    limit = 50,
    referenceNowMs = Date.now(),
    customRange,
  } = options;

  const bounds = resolvePeriodBounds(period, referenceNowMs, customRange);
  const productMap = new Map<string, Product>();
  for (const p of products) {
    const norm = normalizeProduct(p);
    if (norm.status === 'published') {
      productMap.set(norm.id, norm);
    }
  }

  const currentStats = new Map<string, { qty: number; rev: number }>();
  const previousStats = new Map<string, { qty: number; rev: number }>();

  for (const order of orders) {
    if (!isValidCompletedOrder(order)) continue;
    const orderMs = Date.parse(order.createdAt);
    if (!Number.isFinite(orderMs)) continue;

    const targetMap =
      orderMs >= bounds.currentStartMs && orderMs <= bounds.currentEndMs
        ? currentStats
        : orderMs >= bounds.previousStartMs && orderMs <= bounds.previousEndMs
          ? previousStats
          : null;

    if (!targetMap) continue;

    for (const item of order.items || []) {
      const existing = targetMap.get(item.productId) ?? { qty: 0, rev: 0 };
      existing.qty += item.quantity;
      existing.rev += item.priceFcfa * item.quantity;
      targetMap.set(item.productId, existing);
    }
  }

  const rawEntries: Omit<BestSellerEntry, 'rank'>[] = [];
  let totalUnitsSold = 0;
  let totalRevenueFcfa = 0;

  for (const [productId, curr] of currentStats.entries()) {
    const product = productMap.get(productId);
    if (!product) continue;

    totalUnitsSold += curr.qty;
    totalRevenueFcfa += curr.rev;

    const prev = previousStats.get(productId) ?? { qty: 0, rev: 0 };
    const currVal = metric === 'revenue' ? curr.rev : curr.qty;
    const prevVal = metric === 'revenue' ? prev.rev : prev.qty;
    const deltaPercent =
      prevVal > 0 ? Math.round(((currVal - prevVal) / prevVal) * 100) : null;

    rawEntries.push({
      product,
      quantitySold: curr.qty,
      revenueFcfa: curr.rev,
      previousQuantitySold: prev.qty,
      previousRevenueFcfa: prev.rev,
      deltaPercent,
    });
  }

  rawEntries.sort((a, b) => {
    if (metric === 'revenue') {
      return b.revenueFcfa - a.revenueFcfa || b.quantitySold - a.quantitySold;
    }
    return b.quantitySold - a.quantitySold || b.revenueFcfa - a.revenueFcfa;
  });

  const entries: BestSellerEntry[] = rawEntries
    .slice(0, Math.min(50, limit))
    .map((entry, idx) => ({
      ...entry,
      rank: idx + 1,
    }));

  return {
    entries,
    periodLabel: bounds.label,
    totalUnitsSold,
    totalRevenueFcfa,
  };
}

/**
 * Décrémente le stock localement après commande confirmée (synchronisé avec la transaction Firestore).
 */
export function applyOrderStockDecrement(
  products: Product[],
  items: { productId: string; quantity: number }[],
): Product[] {
  const qtyById = new Map<string, number>();
  for (const item of items) {
    qtyById.set(item.productId, (qtyById.get(item.productId) ?? 0) + item.quantity);
  }
  return products.map((p) => {
    const orderedQty = qtyById.get(p.id);
    if (!orderedQty) return p;
    const nextStock = Math.max(0, p.stockCount - orderedQty);
    return {
      ...p,
      stockCount: nextStock,
      featuredNote: nextStock === 0 ? 'Rupture de stock' : p.featuredNote,
    };
  });
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/src/assets/') ||
    trimmed.startsWith('/optimized/') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('/og/') ||
    /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  );
}
