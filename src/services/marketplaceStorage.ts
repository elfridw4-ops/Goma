import type { CartItem, DressingProfile } from '../types/marketplace';

/**
 * Persistance locale légère pour le panier navigateur, les favoris hors-connexion
 * et les préférences Mon Dressing (tailles préférées, articles récents, alertes stock)
 * avant synchronisation Firestore sur compte Firebase Auth.
 */

const KEYS = {
  cart: 'goma_market_cart_v2',
  guestWishlist: 'goma_market_wishlist_v2',
  dressing: 'goma_market_dressing_v1',
  knownOutOfStock: 'goma_market_oos_v1',
} as const;

const DEFAULT_DRESSING: DressingProfile = {
  uid: 'guest',
  preferredSizes: [],
  preferredNeighborhoodId: 'haie-vive',
  recentlyViewedIds: [],
  restockAlertProductIds: [],
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode failures
  }
}

export const marketplaceRepository = {
  getCart(): CartItem[] {
    const parsed = safeReadJson<CartItem[]>(KEYS.cart, []);
    return Array.isArray(parsed) ? parsed : [];
  },

  saveCart(cart: CartItem[]): void {
    safeWriteJson(KEYS.cart, cart);
  },

  getGuestWishlist(): string[] {
    const parsed = safeReadJson<string[]>(KEYS.guestWishlist, []);
    return Array.isArray(parsed) ? parsed : [];
  },

  saveGuestWishlist(ids: string[]): void {
    safeWriteJson(KEYS.guestWishlist, ids);
  },

  clearGuestWishlist(): void {
    safeWriteJson(KEYS.guestWishlist, []);
  },

  getDressingProfile(): DressingProfile {
    const parsed = safeReadJson<Partial<DressingProfile>>(KEYS.dressing, {});
    return {
      uid: typeof parsed.uid === 'string' ? parsed.uid : DEFAULT_DRESSING.uid,
      preferredSizes: Array.isArray(parsed.preferredSizes)
        ? parsed.preferredSizes.slice(0, 30)
        : [],
      preferredNeighborhoodId:
        typeof parsed.preferredNeighborhoodId === 'string'
          ? parsed.preferredNeighborhoodId
          : DEFAULT_DRESSING.preferredNeighborhoodId,
      recentlyViewedIds: Array.isArray(parsed.recentlyViewedIds)
        ? parsed.recentlyViewedIds.slice(0, 40)
        : [],
      restockAlertProductIds: Array.isArray(parsed.restockAlertProductIds)
        ? parsed.restockAlertProductIds.slice(0, 100)
        : [],
      updatedAt:
        typeof parsed.updatedAt === 'string' ? parsed.updatedAt : undefined,
    };
  },

  saveDressingProfile(profile: DressingProfile): void {
    safeWriteJson(KEYS.dressing, {
      ...profile,
      preferredSizes: profile.preferredSizes.slice(0, 30),
      recentlyViewedIds: profile.recentlyViewedIds.slice(0, 40),
      restockAlertProductIds: profile.restockAlertProductIds.slice(0, 100),
      updatedAt: new Date().toISOString(),
    });
  },

  getKnownOutOfStockIds(): string[] {
    const parsed = safeReadJson<string[]>(KEYS.knownOutOfStock, []);
    return Array.isArray(parsed) ? parsed : [];
  },

  saveKnownOutOfStockIds(ids: string[]): void {
    safeWriteJson(KEYS.knownOutOfStock, ids.slice(0, 200));
  },
};
