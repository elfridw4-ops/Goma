import type { CartItem } from '../types/marketplace';

/**
 * Persistance locale légère uniquement pour le panier navigateur
 * et les favoris hors-connexion avant synchronisation Firestore sur compte Firebase Auth.
 */

const KEYS = {
  cart: 'goma_market_cart_v2',
  guestWishlist: 'goma_market_wishlist_v2',
} as const;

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
};
