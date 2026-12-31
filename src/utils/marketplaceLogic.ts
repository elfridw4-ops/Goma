import type {
  CartItem,
  CheckoutFormValues,
  DeliveryCheckResult,
  DeliveryMode,
  DeliveryRuleConfig,
  GeoCoordinates,
  PaymentMethod,
  Product,
  ProductCategory,
  ProductColor,
  ProductCondition,
  SellerDraft,
  Shop,
  SortOption,
} from '../types/marketplace';
import {
  derivePickupPointId,
  deriveProductColor,
  isProductNewArrival,
  normalizeProduct,
  PRODUCT_COLORS,
} from './catalogHelpers';
import { computeProductDistanceKm } from './geoDistance';

export const FREE_SHIPPING_THRESHOLD_FCFA = 25000;
export const STANDARD_SHIPPING_NOKOUE_FCFA = 1000;
export const STANDARD_SHIPPING_NATIONAL_FCFA = 2000;

export const PICKUP_POINTS = [
  'Point Relais Goma Haie Vive (Cotonou)',
  'Point Relais Chic Frip Akpakpa (Cotonou)',
  'Point Relais Atelier Calavi (Abomey-Calavi)',
] as const;

export const BENIN_CITIES = [
  'Cotonou',
  'Abomey-Calavi',
  'Sèmè-Kpodji',
  'Ouidah',
  'Porto-Novo',
  'Parakou',
  'Autre ville',
] as const;

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  mtn_money: 'MTN Money',
  moov_money: 'Moov Money',
  cod: 'À la livraison',
  card: 'Carte',
};

export function formatPriceFcfa(amount: number): string {
  const rounded = Math.max(0, Math.round(amount));
  const formatted = new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })
    .format(rounded)
    .replace(/\u202f|\u00a0/g, ' ');
  return `${formatted} F`;
}

export function resolveDeliveryRuleForShop(
  rule?: DeliveryRuleConfig | null,
): {
  baseFeeFcfa: number;
  freeThresholdFcfa: number | null;
} {
  const rawFee = rule?.deliveryFeeFcfa;
  const baseFeeFcfa =
    typeof rawFee === 'number' && Number.isFinite(rawFee) && rawFee >= 0
      ? Math.round(rawFee)
      : STANDARD_SHIPPING_NOKOUE_FCFA;

  const rawThreshold = rule?.freeShippingThresholdFcfa;
  const freeThresholdFcfa =
    rawThreshold === null || rawThreshold === 0
      ? null
      : typeof rawThreshold === 'number' &&
          Number.isFinite(rawThreshold) &&
          rawThreshold > 0
        ? Math.round(rawThreshold)
        : FREE_SHIPPING_THRESHOLD_FCFA;

  return { baseFeeFcfa, freeThresholdFcfa };
}

export function formatShopDeliverySummary(
  rule?: DeliveryRuleConfig | null,
): string {
  const { baseFeeFcfa, freeThresholdFcfa } = resolveDeliveryRuleForShop(rule);
  if (baseFeeFcfa === 0) {
    return 'Livraison offerte par la boutique (0 F) · Retrait point relais 0 F.';
  }
  if (freeThresholdFcfa !== null) {
    return `Livraison ${formatPriceFcfa(baseFeeFcfa)} (offerte dès ${formatPriceFcfa(freeThresholdFcfa)}) · Retrait boutique 0 F.`;
  }
  return `Livraison ${formatPriceFcfa(baseFeeFcfa)} · Retrait boutique 0 F.`;
}

export function checkDeliveryByCity(
  city: string,
  subtotalFcfa = 0,
  deliveryMode: DeliveryMode = 'delivery',
  rule?: DeliveryRuleConfig | null,
): DeliveryCheckResult {
  if (deliveryMode === 'pickup') {
    return {
      deliverable: true,
      city: city || 'Cotonou',
      delay: 'Prêt sous 24h en point relais',
      feeFcfa: 0,
      payOnDelivery: true,
      message:
        'Retrait gratuit (0 F) à Haie Vive, Akpakpa (Cotonou) ou Atelier Calavi · Prêt sous 24h.',
    };
  }

  const normalized = city.trim().toLowerCase();

  if (!normalized) {
    return {
      deliverable: false,
      city: '',
      delay: '',
      feeFcfa: 0,
      payOnDelivery: false,
      message: 'Sélectionnez une ville pour vérifier la livraison.',
    };
  }

  const { baseFeeFcfa, freeThresholdFcfa } = resolveDeliveryRuleForShop(rule);

  if (normalized === 'cotonou' || normalized === 'abomey-calavi') {
    const isFree =
      baseFeeFcfa === 0 ||
      (freeThresholdFcfa !== null && subtotalFcfa >= freeThresholdFcfa);
    const fee = isFree ? 0 : baseFeeFcfa;
    return {
      deliverable: true,
      city,
      delay: 'Livraison en 24h à 48h',
      feeFcfa: fee,
      payOnDelivery: true,
      message: isFree
        ? freeThresholdFcfa !== null && baseFeeFcfa > 0
          ? `Livraison offerte en 48h à ${city} (dès ${formatPriceFcfa(freeThresholdFcfa)}) · Paiement à la livraison disponible.`
          : `Livraison offerte en 48h à ${city} · Paiement à la livraison disponible.`
        : freeThresholdFcfa !== null
          ? `Livraison en 48h à ${city} (${formatPriceFcfa(fee)}, offerte dès ${formatPriceFcfa(freeThresholdFcfa)}) · Retrait gratuit en point relais disponible.`
          : `Livraison en 48h à ${city} (${formatPriceFcfa(fee)}) · Retrait gratuit en point relais disponible.`,
    };
  }

  if (
    normalized === 'sèmè-kpodji' ||
    normalized === 'seme-kpodji' ||
    normalized === 'ouidah' ||
    normalized === 'porto-novo'
  ) {
    const isFree =
      baseFeeFcfa === 0 ||
      (freeThresholdFcfa !== null && subtotalFcfa >= freeThresholdFcfa);
    const fee = isFree ? 0 : baseFeeFcfa;
    return {
      deliverable: true,
      city,
      delay: 'Livraison en 48h',
      feeFcfa: fee,
      payOnDelivery: true,
      message: isFree
        ? `Livraison offerte en 48h à ${city} · Paiement à la livraison disponible.`
        : freeThresholdFcfa !== null
          ? `Livraison en 48h à ${city} (${formatPriceFcfa(fee)}, offerte dès ${formatPriceFcfa(freeThresholdFcfa)}) · Paiement à la livraison disponible.`
          : `Livraison en 48h à ${city} (${formatPriceFcfa(fee)}) · Paiement à la livraison disponible.`,
    };
  }

  if (normalized === 'parakou') {
    const parakouBaseFee =
      baseFeeFcfa === 0
        ? 0
        : Math.max(STANDARD_SHIPPING_NATIONAL_FCFA, baseFeeFcfa + 1000);
    const parakouThreshold =
      freeThresholdFcfa !== null ? freeThresholdFcfa * 2 : null;
    const isFree =
      parakouBaseFee === 0 ||
      (parakouThreshold !== null && subtotalFcfa >= parakouThreshold);
    const fee = isFree ? 0 : parakouBaseFee;
    return {
      deliverable: true,
      city,
      delay: 'Expédition 72h',
      feeFcfa: fee,
      payOnDelivery: false,
      message: `Expédition vers ${city} en 72h (${formatPriceFcfa(fee)}) · Paiement MTN Money, Moov Money ou Carte.`,
    };
  }

  return {
    deliverable: false,
    city,
    delay: '',
    feeFcfa: 0,
    payOnDelivery: false,
    message:
      'Si votre ville n’est pas dans la liste desservie, choisissez le retrait gratuit en point relais à Cotonou ou Abomey-Calavi.',
  };
}

export interface ExtendedCatalogFilterOptions {
  condition?: ProductCondition | 'all';
  segment: 'Tous' | ProductCategory;
  query: string;
  shopId?: string;
  filter?: 'all' | 'nouveautes';
  sizes?: string[];
  color?: ProductColor | 'all';
  minPriceFcfa?: number;
  maxPriceFcfa?: number;
  inStockOnly?: boolean;
  maxDistanceKm?: number;
  userCoords?: GeoCoordinates | null;
  shops?: Shop[];
  sortBy: SortOption;
  referenceNowMs?: number;
}

const FRENCH_STOP_WORDS = new Set([
  'de',
  'du',
  'des',
  'd',
  'le',
  'la',
  'les',
  'l',
  'un',
  'une',
  'et',
  'en',
  'pour',
  'au',
  'aux',
  'a',
]);

const FASHION_SYNONYMS: Record<string, string[]> = {
  chaussure: ['chaussure', 'basket', 'sneaker', 'mocassin', 'sandale', 'mule', 'derby', 'derbies', 'soulier', 'escarpin', 'talon', 'botte'],
  basket: ['basket', 'sneaker', 'chaussure'],
  sneaker: ['sneaker', 'basket', 'chaussure'],
  soulier: ['soulier', 'chaussure', 'derby', 'mocassin'],
  frip: ['frip', 'friperie', 'occasion', 'vintage', 'seconde'],
  friperie: ['frip', 'friperie', 'occasion', 'vintage', 'seconde'],
  bijou: ['bijou', 'collier', 'bracelet', 'jonc', 'bague', 'creole', 'laiton', 'perle'],
  sac: ['sac', 'cabas', 'besace', 'pochette', 'panier', 'sacoche'],
  tshirt: ['tshirt', 'tee', 'haut', 'polo'],
  tee: ['tshirt', 'tee', 'haut', 'polo'],
  jean: ['jean', 'denim', 'selvedge', 'pantalon'],
  pant: ['pantalon', 'jean', 'palazzo'],
};

function normalizeSearchText(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’\-_/.,;:()&]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stemFrenchToken(token: string): string {
  if (token.length <= 3) return token;
  if (token.endsWith('aux') && token.length > 4) return `${token.slice(0, -3)}al`;
  if (token.endsWith('ies') && token.length > 4) return `${token.slice(0, -3)}y`;
  if (token.endsWith('es') && token.length > 4) return token.slice(0, -2);
  if (token.endsWith('s') || token.endsWith('x')) return token.slice(0, -1);
  if (token.endsWith('e') && token.length > 4) return token.slice(0, -1);
  return token;
}

function matchesSearchQuery(haystackRaw: string, queryRaw: string): boolean {
  const normalizedQuery = normalizeSearchText(queryRaw);
  if (!normalizedQuery) return true;

  const haystack = normalizeSearchText(haystackRaw);
  if (haystack.includes(normalizedQuery)) return true;

  const tokens = normalizedQuery
    .split(' ')
    .filter((t) => t.length > 0 && !FRENCH_STOP_WORDS.has(t));
  if (tokens.length === 0) return true;

  const haystackTokens = haystack.split(' ').filter(Boolean);
  const haystackStems = haystackTokens.map(stemFrenchToken);

  return tokens.every((token) => {
    const stem = stemFrenchToken(token);
    if (haystack.includes(token) || haystack.includes(stem)) return true;
    if (haystackStems.some((hs) => hs.startsWith(stem) || stem.startsWith(hs) && hs.length >= 3)) {
      return true;
    }
    const aliases = FASHION_SYNONYMS[token] ?? FASHION_SYNONYMS[stem];
    if (aliases) {
      return aliases.some((alias) => {
        const aliasStem = stemFrenchToken(alias);
        return haystack.includes(alias) || haystack.includes(aliasStem);
      });
    }
    return false;
  });
}

export function filterAndSortProducts(
  products: Product[],
  options: ExtendedCatalogFilterOptions,
): Product[] {
  const nowMs = options.referenceNowMs ?? Date.now();
  const normalizedSizes = (options.sizes ?? [])
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const shops = options.shops ?? [];

  const filtered = products
    .map((raw) => normalizeProduct(raw))
    .filter((product) => {
      if (product.status === 'archived' || product.status === 'draft') {
        return false;
      }

      if (
        options.condition &&
        options.condition !== 'all' &&
        product.condition !== options.condition
      ) {
        return false;
      }

      if (options.shopId && product.shopId !== options.shopId) {
        return false;
      }

      if (
        options.filter === 'nouveautes' &&
        !isProductNewArrival(product, nowMs)
      ) {
        return false;
      }

      const matchesSegment =
        options.segment === 'Tous' || product.segment === options.segment;
      if (!matchesSegment) {
        return false;
      }

      if (options.inStockOnly && product.stockCount <= 0) {
        return false;
      }

      if (options.color && options.color !== 'all') {
        const prodColor = product.color ?? deriveProductColor(product);
        if (prodColor !== options.color) {
          return false;
        }
      }

      if (
        typeof options.minPriceFcfa === 'number' &&
        Number.isFinite(options.minPriceFcfa) &&
        product.priceFcfa < options.minPriceFcfa
      ) {
        return false;
      }

      if (
        typeof options.maxPriceFcfa === 'number' &&
        Number.isFinite(options.maxPriceFcfa) &&
        options.maxPriceFcfa > 0 &&
        product.priceFcfa > options.maxPriceFcfa
      ) {
        return false;
      }

      if (normalizedSizes.length > 0) {
        const productSizes = product.sizes.map((s) => s.trim().toLowerCase());
        const hasMatch = normalizedSizes.some((wanted) =>
          productSizes.includes(wanted),
        );
        if (!hasMatch) {
          return false;
        }
      }

      if (
        options.userCoords &&
        typeof options.maxDistanceKm === 'number' &&
        Number.isFinite(options.maxDistanceKm) &&
        options.maxDistanceKm > 0
      ) {
        const distanceKm = computeProductDistanceKm(
          product,
          options.userCoords,
          shops,
        );
        if (distanceKm > options.maxDistanceKm) {
          return false;
        }
      }

      if (!options.query.trim()) {
        return true;
      }

      const haystack = [
        product.name,
        product.reference,
        product.segment,
        product.condition === 'frip' ? 'frip friperie occasion' : 'neuf atelier',
        product.color ?? '',
        product.material,
        product.shopName,
        product.geoCity,
        product.description,
      ].join(' ');

      return matchesSearchQuery(haystack, options.query);
    });

  if (options.sortBy === 'price-asc') {
    return [...filtered].sort((a, b) => a.priceFcfa - b.priceFcfa);
  }

  if (options.sortBy === 'price-desc') {
    return [...filtered].sort((a, b) => b.priceFcfa - a.priceFcfa);
  }

  if (options.sortBy === 'recent') {
    return [...filtered].sort((a, b) => {
      const timeA = Date.parse(a.publishedAt ?? '') || 0;
      const timeB = Date.parse(b.publishedAt ?? '') || 0;
      return timeB - timeA;
    });
  }

  if (options.sortBy === 'distance' && options.userCoords) {
    const coords = options.userCoords;
    return [...filtered].sort((a, b) => {
      const distA = computeProductDistanceKm(a, coords, shops);
      const distB = computeProductDistanceKm(b, coords, shops);
      return distA - distB || a.priceFcfa - b.priceFcfa;
    });
  }

  return filtered;
}

export function addToCart(
  cart: CartItem[],
  product: Product,
  selectedSize: string,
): CartItem[] {
  if (product.stockCount <= 0) {
    return cart;
  }

  const size = selectedSize || product.sizes[0] || 'Unique';
  const maxStock = product.isUniquePiece ? 1 : Math.max(1, product.stockCount);
  const existingIndex = cart.findIndex(
    (item) => item.productId === product.id && item.selectedSize === size,
  );

  if (existingIndex >= 0) {
    return cart.map((item, idx) => {
      if (idx !== existingIndex) return item;
      const nextQty = Math.min(maxStock, item.quantity + 1);
      return { ...item, quantity: nextQty };
    });
  }

  return [
    ...cart,
    {
      productId: product.id,
      name: product.name,
      priceFcfa: product.priceFcfa,
      imageUrl: product.images[0] || '',
      selectedSize: size,
      quantity: 1,
      isUniquePiece: product.isUniquePiece,
      shopId: product.shopId,
      shopName: product.shopName,
      ownerUid: product.ownerUid,
      maxStock,
    },
  ];
}

export function updateCartQuantity(
  cart: CartItem[],
  productId: string,
  selectedSize: string,
  delta: number,
): CartItem[] {
  return cart
    .map((item) => {
      if (item.productId === productId && item.selectedSize === selectedSize) {
        if (item.isUniquePiece && delta > 0) {
          return item;
        }
        const nextQty = Math.min(item.maxStock, item.quantity + delta);
        return { ...item, quantity: nextQty };
      }
      return item;
    })
    .filter((item) => item.quantity > 0);
}

export function removeFromCart(
  cart: CartItem[],
  productId: string,
  selectedSize: string,
): CartItem[] {
  return cart.filter(
    (item) => !(item.productId === productId && item.selectedSize === selectedSize),
  );
}

export function calculateCartTotals(
  cart: CartItem[],
  city = 'Cotonou',
  deliveryMode: DeliveryMode = 'delivery',
  shops?: Shop[],
): {
  itemCount: number;
  subtotalFcfa: number;
  shippingFcfa: number;
  freeShippingRemainingFcfa: number;
  appliedFreeShippingThresholdFcfa: number | null;
  totalFcfa: number;
} {
  const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotalFcfa = cart.reduce(
    (sum, item) => sum + item.priceFcfa * item.quantity,
    0,
  );

  if (itemCount === 0) {
    return {
      itemCount: 0,
      subtotalFcfa: 0,
      shippingFcfa: 0,
      freeShippingRemainingFcfa: 0,
      appliedFreeShippingThresholdFcfa: null,
      totalFcfa: 0,
    };
  }

  if (deliveryMode === 'pickup') {
    return {
      itemCount,
      subtotalFcfa,
      shippingFcfa: 0,
      freeShippingRemainingFcfa: 0,
      appliedFreeShippingThresholdFcfa: null,
      totalFcfa: subtotalFcfa,
    };
  }

  if (shops && shops.length > 0) {
    const shopGroups = new Map<string, number>();
    for (const item of cart) {
      const key = item.shopId || item.shopName || 'default';
      shopGroups.set(
        key,
        (shopGroups.get(key) ?? 0) + item.priceFcfa * item.quantity,
      );
    }

    let totalShipping = 0;
    let minRemaining: number | null = null;
    let singleThreshold: number | null = null;
    const isSingleShop = shopGroups.size === 1;

    for (const [shopKey, groupSubtotal] of shopGroups.entries()) {
      const matchedShop = shops.find(
        (s) => s.id === shopKey || s.name === shopKey,
      );
      const { baseFeeFcfa, freeThresholdFcfa } = resolveDeliveryRuleForShop(
        matchedShop,
      );
      const delivery = checkDeliveryByCity(
        city,
        groupSubtotal,
        deliveryMode,
        matchedShop,
      );
      totalShipping += delivery.deliverable ? delivery.feeFcfa : baseFeeFcfa;

      if (isSingleShop) {
        singleThreshold = freeThresholdFcfa;
      }

      if (baseFeeFcfa > 0 && freeThresholdFcfa !== null && delivery.feeFcfa > 0) {
        const remaining = Math.max(0, freeThresholdFcfa - groupSubtotal);
        if (remaining > 0 && (minRemaining === null || remaining < minRemaining)) {
          minRemaining = remaining;
        }
      }
    }

    return {
      itemCount,
      subtotalFcfa,
      shippingFcfa: totalShipping,
      freeShippingRemainingFcfa: minRemaining ?? 0,
      appliedFreeShippingThresholdFcfa: singleThreshold,
      totalFcfa: subtotalFcfa + totalShipping,
    };
  }

  const delivery = checkDeliveryByCity(city, subtotalFcfa, deliveryMode);
  const shippingFcfa = delivery.deliverable
    ? delivery.feeFcfa
    : STANDARD_SHIPPING_NOKOUE_FCFA;
  const freeShippingRemainingFcfa = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_FCFA - subtotalFcfa,
  );

  return {
    itemCount,
    subtotalFcfa,
    shippingFcfa,
    freeShippingRemainingFcfa,
    appliedFreeShippingThresholdFcfa: FREE_SHIPPING_THRESHOLD_FCFA,
    totalFcfa: subtotalFcfa + shippingFcfa,
  };
}

export function validateLoginForm(values: {
  phone: string;
  password: string;
  fullName?: string;
  isRegister?: boolean;
}): Partial<Record<'fullName' | 'phone' | 'password', string>> {
  const errors: Partial<Record<'fullName' | 'phone' | 'password', string>> = {};

  if (values.isRegister && (!values.fullName || values.fullName.trim().length < 2)) {
    errors.fullName = 'Veuillez saisir votre nom complet.';
  }

  const cleanPhone = values.phone.replace(/[\s+.-]/g, '');
  if (cleanPhone.length < 8) {
    errors.phone = 'Numéro de téléphone invalide (minimum 8 chiffres).';
  }

  if (values.password.trim().length < 6) {
    errors.password = 'Le mot de passe doit contenir au moins 6 caractères.';
  }

  return errors;
}

export function validateCheckoutForm(
  values: CheckoutFormValues,
): Partial<Record<keyof CheckoutFormValues, string>> {
  const errors: Partial<Record<keyof CheckoutFormValues, string>> = {};

  if (values.fullName.trim().length < 2) {
    errors.fullName = 'Veuillez saisir votre nom complet.';
  }

  const cleanPhone = values.phone.replace(/[\s+.-]/g, '');
  if (cleanPhone.length < 8) {
    errors.phone = 'Numéro de téléphone Bénin invalide.';
  }

  const delivery = checkDeliveryByCity(values.city, 0, values.deliveryMode);
  if (!delivery.deliverable) {
    errors.city =
      'Sélectionnez une ville desservie (Cotonou, Calavi, Porto-Novo…) ou optez pour le retrait en point relais.';
  }

  if (values.deliveryMode === 'delivery' && values.address.trim().length < 4) {
    errors.address = 'Indiquez votre quartier et repère de livraison.';
  }

  if (values.deliveryMode === 'pickup' && values.address.trim().length < 2) {
    errors.address = 'Sélectionnez le point relais souhaité.';
  }

  return errors;
}

export function validateSellerDraft(
  draft: SellerDraft,
): Partial<Record<keyof SellerDraft, string>> {
  const errors: Partial<Record<keyof SellerDraft, string>> = {};

  if (draft.name.trim().length < 3) {
    errors.name = 'Le nom de l’article doit contenir au moins 3 caractères.';
  }

  const parsedPrice = Number(draft.priceFcfa);
  if (!Number.isFinite(parsedPrice) || parsedPrice < 100) {
    errors.priceFcfa = 'Indiquez un prix valide (minimum 100 F).';
  }

  const parsedStock = Number(draft.stockCount);
  if (!Number.isInteger(parsedStock) || parsedStock < 0 || parsedStock > 10000) {
    errors.stockCount = 'Indiquez un stock entier valide (>= 0).';
  }

  if (draft.material.trim().length < 3) {
    errors.material = 'Précisez la matière (ex. Coton, Denim, Cuir).';
  }

  if (!draft.segment || draft.segment.trim().length < 2) {
    errors.segment = 'Choisissez ou saisissez une catégorie (min. 2 caractères).';
  }

  const parsedSizes = draft.sizesInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (parsedSizes.length === 0) {
    errors.sizesInput = 'Indiquez au moins une taille (ex. M ou S, M, L).';
  }

  if (draft.geoCity.trim().length < 2) {
    errors.geoCity = 'Indiquez votre ville au Bénin.';
  }

  if (draft.description.trim().length < 15) {
    errors.description =
      'Ajoutez une description détaillée d’au moins 15 caractères (coupe, état, finitions).';
  }

  if (!Array.isArray(draft.images) || draft.images.filter(Boolean).length === 0) {
    errors.images =
      'Ajoutez au moins une photo réelle de votre article (PNG, JPG ou WebP).';
  }

  return errors;
}

export function createProductFromDraft(
  draft: SellerDraft,
  sequenceNumber: number,
  shopName = 'Boutique Partenaire Goma',
  options?: { shopId?: string; ownerUid?: string; nowIso?: string },
): Product {
  const sizes = draft.sizesInput
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const isUnique = draft.condition === 'frip' || draft.isUniquePiece;
  const parsedStock = Math.max(0, Math.floor(Number(draft.stockCount) || 1));
  const nowIso = options?.nowIso ?? new Date().toISOString();
  const shopId = options?.shopId ?? 'shop-partenaire-goma';
  const cleanId =
    draft.id ??
    `goma-${shopId.replace(/[^a-z0-9-]/gi, '')}-${Date.now()}-${sequenceNumber}`;

  const color =
    draft.color && PRODUCT_COLORS.includes(draft.color)
      ? draft.color
      : deriveProductColor({
          name: draft.name,
          material: draft.material,
          description: draft.description,
        });

  return {
    id: cleanId,
    reference: `GM-${100 + sequenceNumber}`,
    name: draft.name.trim(),
    brand: shopName,
    shopId,
    shopName,
    ownerUid: options?.ownerUid ?? 'vendor-local',
    condition: draft.condition,
    segment: draft.segment.trim(),
    color,
    priceFcfa: Math.round(Number(draft.priceFcfa)),
    material: draft.material.trim(),
    origin: `Vendeur vérifié · ${draft.geoCity.trim()}`,
    sizes: sizes.length > 0 ? sizes : ['Unique'],
    stockCount: isUnique ? Math.min(1, parsedStock || 1) : parsedStock,
    isUniquePiece: isUnique,
    isNewArrival: true,
    isBestSeller: false,
    status: 'published',
    images: draft.images.filter(Boolean),
    ...(draft.imageBlurMap && Object.keys(draft.imageBlurMap).length > 0
      ? { imageBlurMap: draft.imageBlurMap }
      : {}),
    description: draft.description.trim(),
    geoCity: draft.geoCity.trim(),
    pickupPointId: derivePickupPointId(shopId),
    paymentMethods: ['mtn_money', 'moov_money', 'cod', 'card'],
    reviews: [],
    featuredNote: isUnique ? 'Pièce unique' : 'Nouveau',
    publishedAt: nowIso,
    updatedAt: nowIso,
    createdAt: nowIso,
  };
}

export function toggleWishlistItem(
  list: string[],
  productId: string,
): { nextList: string[]; added: boolean } {
  if (list.includes(productId)) {
    return {
      nextList: list.filter((id) => id !== productId),
      added: false,
    };
  }
  return {
    nextList: [productId, ...list],
    added: true,
  };
}

export function mergeWishlistOnAuth(
  accountWishlist: string[],
  guestWishlist: string[],
): { merged: string[]; syncedCount: number } {
  if (guestWishlist.length === 0) {
    return { merged: [...accountWishlist], syncedCount: 0 };
  }
  const existingSet = new Set(accountWishlist);
  let syncedCount = 0;
  const newlyAdded: string[] = [];

  for (const id of guestWishlist) {
    if (!existingSet.has(id)) {
      existingSet.add(id);
      newlyAdded.push(id);
      syncedCount += 1;
    }
  }

  return {
    merged: [...newlyAdded, ...accountWishlist],
    syncedCount,
  };
}

export interface UrlSearchState {
  etat?: ProductCondition | 'all';
  segment?: 'Tous' | ProductCategory;
  filter?: 'all' | 'nouveautes';
  q?: string;
  sort?: SortOption;
  size?: string;
  color?: ProductColor;
  pmin?: number;
  pmax?: number;
  stock?: boolean;
  near?: string;
  dist?: number;
}

const VALID_SEGMENTS: readonly string[] = [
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

const VALID_SORTS: SortOption[] = [
  'featured',
  'price-asc',
  'price-desc',
  'recent',
  'distance',
];

export function parseUrlSearchState(search: string): UrlSearchState {
  const params = new URLSearchParams(search);
  const result: UrlSearchState = {};

  const etat = params.get('etat');
  if (etat === 'neuf' || etat === 'frip' || etat === 'all') {
    result.etat = etat;
  }

  const segment = params.get('segment')?.trim();
  if (segment && VALID_SEGMENTS.includes(segment)) {
    result.segment = segment;
  }

  const filter = params.get('filter');
  if (filter === 'nouveautes' || filter === 'all') {
    result.filter = filter;
  }

  const q = params.get('q');
  if (q !== null) {
    result.q = q;
  }

  const sort = params.get('sort') as SortOption | null;
  if (sort && VALID_SORTS.includes(sort)) {
    result.sort = sort;
  }

  const size = params.get('size');
  if (size && size.trim().length > 0 && size.trim().length <= 16) {
    result.size = size.trim();
  }

  const color = params.get('color') as ProductColor | null;
  if (color && PRODUCT_COLORS.includes(color)) {
    result.color = color;
  }

  const pmin = Number(params.get('pmin'));
  if (params.has('pmin') && Number.isFinite(pmin) && pmin > 0) {
    result.pmin = Math.round(pmin);
  }

  const pmax = Number(params.get('pmax'));
  if (params.has('pmax') && Number.isFinite(pmax) && pmax > 0) {
    result.pmax = Math.round(pmax);
  }

  const stock = params.get('stock');
  if (stock === '1' || stock === 'true') {
    result.stock = true;
  }

  const near = params.get('near');
  if (near && near.trim().length > 0 && near.trim().length <= 40) {
    result.near = near.trim();
  }

  const dist = Number(params.get('dist'));
  if (params.has('dist') && Number.isFinite(dist) && dist > 0 && dist <= 500) {
    result.dist = dist;
  }

  return result;
}

export function buildUrlWithSearchState(
  pathname: string,
  state: UrlSearchState,
): string {
  const params = new URLSearchParams();

  if (state.etat && state.etat !== 'all') {
    params.set('etat', state.etat);
  }
  if (state.segment && state.segment !== 'Tous') {
    params.set('segment', state.segment);
  }
  if (state.filter && state.filter === 'nouveautes') {
    params.set('filter', state.filter);
  }
  if (state.q && state.q.trim() !== '') {
    params.set('q', state.q.trim());
  }
  if (state.size && state.size.trim() !== '') {
    params.set('size', state.size.trim());
  }
  if (state.color) {
    params.set('color', state.color);
  }
  if (typeof state.pmin === 'number' && state.pmin > 0) {
    params.set('pmin', String(Math.round(state.pmin)));
  }
  if (typeof state.pmax === 'number' && state.pmax > 0) {
    params.set('pmax', String(Math.round(state.pmax)));
  }
  if (state.stock) {
    params.set('stock', '1');
  }
  if (state.near && state.near.trim() !== '') {
    params.set('near', state.near.trim());
  }
  if (typeof state.dist === 'number' && state.dist > 0) {
    params.set('dist', String(state.dist));
  }
  if (state.sort && state.sort !== 'featured') {
    params.set('sort', state.sort);
  }

  const qs = params.toString();
  return qs ? `${pathname}?${qs}` : pathname;
}
