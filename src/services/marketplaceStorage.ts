import type {
  CartItem,
  DressingProfile,
  Product,
  Shop,
  UserSession,
} from '../types/marketplace';

/**
 * Persistance locale légère pour le panier navigateur, les favoris hors-connexion,
 * les préférences Mon Dressing ainsi que le snapshot hors-ligne catalogue/boutiques/session.
 */

const KEYS = {
  cart: 'goma_market_cart_v2',
  guestWishlist: 'goma_market_wishlist_v2',
  accountWishlists: 'goma_market_account_wishlists_v1',
  dressing: 'goma_market_dressing_v1',
  knownOutOfStock: 'goma_market_oos_v1',
  cachedProducts: 'goma_market_products_cache_v1',
  cachedShops: 'goma_market_shops_cache_v1',
  cachedSession: 'goma_market_session_cache_v1',
  introSeen: 'goma_market_intro_seen_v1',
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
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined') return;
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

  getAccountWishlist(uid: string): string[] {
    if (!uid) return [];
    const map = safeReadJson<Record<string, string[]>>(
      KEYS.accountWishlists,
      {},
    );
    const list = map && typeof map === 'object' ? map[uid] : undefined;
    return Array.isArray(list) ? list : [];
  },

  saveAccountWishlist(uid: string, ids: string[]): void {
    if (!uid) return;
    const map = safeReadJson<Record<string, string[]>>(
      KEYS.accountWishlists,
      {},
    );
    const nextMap = map && typeof map === 'object' ? { ...map } : {};
    nextMap[uid] = ids.slice(0, 100);
    safeWriteJson(KEYS.accountWishlists, nextMap);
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

  getCachedProducts(): Product[] | null {
    const parsed = safeReadJson<Product[] | null>(KEYS.cachedProducts, null);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  },

  saveCachedProducts(products: Product[]): void {
    if (!Array.isArray(products) || products.length === 0) return;
    // Alléger uniquement d'éventuelles maps blur volumineuses afin de préserver le quota localStorage
    const compact = products.slice(0, 250).map((p) => {
      if (!p.imageBlurMap) return p;
      const { imageBlurMap: _omitted, ...rest } = p;
      return rest;
    });
    safeWriteJson(KEYS.cachedProducts, compact);
  },

  getCachedShops(): Shop[] | null {
    const parsed = safeReadJson<Shop[] | null>(KEYS.cachedShops, null);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  },

  saveCachedShops(shops: Shop[]): void {
    if (!Array.isArray(shops) || shops.length === 0) return;
    safeWriteJson(KEYS.cachedShops, shops.slice(0, 150));
  },

  getCachedSession(): UserSession | null {
    const parsed = safeReadJson<UserSession | null>(KEYS.cachedSession, null);
    return parsed && typeof parsed === 'object' && typeof parsed.id === 'string'
      ? parsed
      : null;
  },

  saveCachedSession(session: UserSession | null): void {
    if (!session) {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(KEYS.cachedSession);
        }
      } catch {
        // Ignore storage failures
      }
      return;
    }
    safeWriteJson(KEYS.cachedSession, session);
  },

  hasSeenIntro(): boolean {
    return safeReadJson<boolean>(KEYS.introSeen, false) === true;
  },

  markIntroSeen(): void {
    safeWriteJson(KEYS.introSeen, true);
  },
};
