import {
  browserLocalPersistence,
  browserSessionPersistence,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { INITIAL_PRODUCTS, INITIAL_SHOPS } from '../data/catalog';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  setFirestoreNetworkEnabled,
  testConnection,
} from '../lib/firebase';
import { marketplaceRepository } from './marketplaceStorage';
import type {
  AccountStatus,
  AuditLogEntry,
  CheckoutFormValues,
  CartItem,
  DeliveryMode,
  DressingProfile,
  FulfillmentStatus,
  OrderConfirmation,
  PaymentStatus,
  PayoutRequest,
  Product,
  ProductReview,
  ProductStatus,
  Shop,
  ShopStatus,
  UserRole,
  UserSession,
} from '../types/marketplace';
import { normalizeProduct } from '../utils/catalogHelpers';
import {
  calculateCartTotals,
  mergeWishlistOnAuth,
} from '../utils/marketplaceLogic';
import { isOfflineError } from '../utils/offlineHelpers';

export const BOOTSTRAP_SUPER_ADMIN_EMAIL = 'gil412615@gmail.com';

function buildOfflineSessionFallback(
  fbUser: FirebaseUser,
  rememberMe: boolean,
): UserSession {
  const cached = marketplaceRepository.getCachedSession();
  if (cached && cached.id === fbUser.uid) {
    return { ...cached, rememberMe };
  }
  const isBootstrapSuper =
    fbUser.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
    fbUser.emailVerified === true;
  return {
    id: fbUser.uid,
    fullName: fbUser.displayName?.trim() || 'Membre Goma',
    phone: '',
    email: fbUser.email || undefined,
    city: 'Cotonou',
    address: '',
    provider: 'google',
    role: isBootstrapSuper ? 'super_admin' : 'buyer',
    status: 'active',
    rememberMe,
    createdAt: new Date().toISOString(),
  };
}

async function resolveUserAccount(
  fbUser: FirebaseUser,
  rememberMe = true,
): Promise<UserSession> {
  const userRef = doc(db, 'users', fbUser.uid);
  const privateRef = doc(db, 'users', fbUser.uid, 'private', 'info');
  const adminRef = doc(db, 'admins', fbUser.uid);

  const isBootstrapSuper =
    fbUser.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
    fbUser.emailVerified === true;

  let adminDocRole: 'admin' | 'super_admin' | null = null;
  try {
    const adminSnap = await getDoc(adminRef);
    if (adminSnap.exists()) {
      const data = adminSnap.data();
      if (data?.role === 'super_admin' || data?.role === 'admin') {
        adminDocRole = data.role;
      }
    }
  } catch {
    // Non-admin users may not have an admins doc
  }

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (err) {
    const offline =
      typeof navigator !== 'undefined'
        ? isOfflineError(err, navigator.onLine)
        : isOfflineError(err);
    if (offline) {
      return buildOfflineSessionFallback(fbUser, rememberMe);
    }
    handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
  }

  let privateData: { phone?: string; city?: string; address?: string } = {};
  try {
    const privSnap = await getDoc(privateRef);
    if (privSnap.exists()) {
      privateData = privSnap.data() as {
        phone?: string;
        city?: string;
        address?: string;
      };
    }
  } catch {
    // Private doc may not exist yet
  }

  // Determine active shop owned by user if any
  let ownedShopId: string | undefined;
  let hasActiveShop = false;
  try {
    const shopsQ = query(
      collection(db, 'shops'),
      where('ownerUid', '==', fbUser.uid),
      limit(1),
    );
    const shopSnaps = await getDocs(shopsQ);
    if (!shopSnaps.empty) {
      const s = shopSnaps.docs[0].data() as Shop;
      ownedShopId = shopSnaps.docs[0].id;
      hasActiveShop = s.status === 'active';
    }
  } catch {
    // Ignore if user has no shops
  }

  const nowIso = new Date().toISOString();
  const computedRole: Exclude<UserRole, 'visitor'> = isBootstrapSuper
    ? 'super_admin'
    : adminDocRole
      ? adminDocRole
      : userSnap?.exists() &&
          (userSnap.data()?.role === 'vendor' || hasActiveShop)
        ? 'vendor'
        : 'buyer';

  if (!userSnap?.exists()) {
    const newUserPayload = {
      uid: fbUser.uid,
      fullName: fbUser.displayName?.trim() || 'Membre Goma',
      role: isBootstrapSuper ? 'super_admin' : 'buyer',
      status: 'active' as AccountStatus,
      ...(ownedShopId ? { shopId: ownedShopId } : {}),
      provider: 'google' as const,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await setDoc(userRef, newUserPayload);
      await setDoc(
        privateRef,
        {
          email: fbUser.email || '',
          phone: privateData.phone || '',
          city: privateData.city || 'Cotonou',
          address: privateData.address || '',
          updatedAt: nowIso,
        },
        { merge: true },
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${fbUser.uid}`);
    }

    if (isBootstrapSuper) {
      try {
        await setDoc(
          adminRef,
          {
            uid: fbUser.uid,
            email: fbUser.email || BOOTSTRAP_SUPER_ADMIN_EMAIL,
            role: 'super_admin',
            grantedBy: 'system-bootstrap',
            createdAt: nowIso,
          },
          { merge: true },
        );
      } catch {
        // Admin doc bootstrap may be skipped if rules evaluate token directly
      }
    }

    return {
      id: fbUser.uid,
      fullName: newUserPayload.fullName,
      phone: privateData.phone || '',
      email: fbUser.email || undefined,
      city: privateData.city || 'Cotonou',
      address: privateData.address || '',
      provider: 'google',
      role: computedRole,
      status: 'active',
      shopId: ownedShopId,
      rememberMe,
      createdAt: nowIso,
    };
  }

  const existingData = userSnap.data();
  const resolvedRole: Exclude<UserRole, 'visitor'> = isBootstrapSuper
    ? 'super_admin'
    : adminDocRole ??
      (hasActiveShop
        ? 'vendor'
        : ((existingData.role as Exclude<UserRole, 'visitor'>) || 'buyer'));

  const sessionPayload: UserSession = {
    id: fbUser.uid,
    fullName:
      (existingData.fullName as string) ||
      fbUser.displayName ||
      'Membre Goma',
    phone: privateData.phone || '',
    email: fbUser.email || undefined,
    city: privateData.city || 'Cotonou',
    address: privateData.address || '',
    provider: 'google',
    role: resolvedRole,
    status: ((existingData.status as AccountStatus) || 'active'),
    shopId: (existingData.shopId as string | undefined) || ownedShopId,
    rememberMe,
    createdAt: (existingData.createdAt as string) || nowIso,
  };
  marketplaceRepository.saveCachedSession(sessionPayload);
  return sessionPayload;
}

export const firebaseMarketplaceService = {
  initConnection(): Promise<boolean> {
    return testConnection();
  },

  setNetworkEnabled(enabled: boolean): Promise<void> {
    return setFirestoreNetworkEnabled(enabled);
  },

  subscribeAuth(
    onSession: (session: UserSession | null) => void,
    onError?: (err: Error) => void,
  ): Unsubscribe {
    return onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        marketplaceRepository.saveCachedSession(null);
        onSession(null);
        return;
      }
      try {
        const session = await resolveUserAccount(fbUser, true);
        marketplaceRepository.saveCachedSession(session);
        onSession(session);
      } catch (err) {
        const offline =
          typeof navigator !== 'undefined'
            ? isOfflineError(err, navigator.onLine)
            : isOfflineError(err);
        if (offline) {
          onSession(buildOfflineSessionFallback(fbUser, true));
          return;
        }
        onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    });
  },

  async signInWithGoogle(rememberMe = true): Promise<UserSession> {
    await setPersistence(
      auth,
      rememberMe ? browserLocalPersistence : browserSessionPersistence,
    );
    const cred = await signInWithPopup(auth, googleProvider);
    const session = await resolveUserAccount(cred.user, rememberMe);
    marketplaceRepository.saveCachedSession(session);
    return session;
  },

  async signOut(): Promise<void> {
    marketplaceRepository.saveCachedSession(null);
    await signOut(auth);
  },

  async getIdToken(): Promise<string | null> {
    if (!auth.currentUser) return null;
    return auth.currentUser.getIdToken();
  },

  async writeAuditLog(entry: Omit<AuditLogEntry, 'id' | 'createdAt'>): Promise<void> {
    if (!auth.currentUser) return;
    const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const nowIso = new Date().toISOString();
    try {
      await setDoc(doc(db, 'audit_logs', id), {
        id,
        actorUid: auth.currentUser.uid,
        actorRole: entry.actorRole,
        action: entry.action,
        targetCollection: entry.targetCollection || '',
        targetId: entry.targetId || '',
        details: entry.details || '',
        createdAt: nowIso,
      });
    } catch {
      // Non-blocking audit failure should not break primary flow if permissions disallow
    }
  },

  async seedInitialCatalogIfEmpty(adminUid: string): Promise<void> {
    try {
      const existingSnap = await getDocs(query(collection(db, 'products'), limit(1)));
      if (!existingSnap.empty) return;

      const nowIso = new Date().toISOString();
      const recentPublished = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
      const olderPublished = new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString();

      for (const shop of INITIAL_SHOPS) {
        await setDoc(doc(db, 'shops', shop.id), {
          ...shop,
          ownerUid: adminUid,
          status: 'active',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      for (const rawProd of INITIAL_PRODUCTS) {
        const pubAt = rawProd.isNewArrival ? recentPublished : olderPublished;
        await setDoc(doc(db, 'products', rawProd.id), {
          ...rawProd,
          ownerUid: adminUid,
          status: 'published',
          publishedAt: pubAt,
          updatedAt: pubAt,
          createdAt: pubAt,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'products');
    }
  },

  subscribePublishedProducts(
    onData: (products: Product[]) => void,
    onError?: (err: Error) => void,
  ): Unsubscribe {
    const q = query(
      collection(db, 'products'),
      where('status', '==', 'published'),
    );
    return onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          const fallback =
            marketplaceRepository.getCachedProducts()?.map(normalizeProduct) ??
            INITIAL_PRODUCTS.map(normalizeProduct);
          onData(fallback);
          return;
        }
        const firestoreProducts = snap.docs.map((d) =>
          normalizeProduct({ ...(d.data() as Product), id: d.id }),
        );
        marketplaceRepository.saveCachedProducts(firestoreProducts);
        onData(firestoreProducts);
      },
      (err) => {
        onError?.(err);
        const fallback =
          marketplaceRepository.getCachedProducts()?.map(normalizeProduct) ??
          INITIAL_PRODUCTS.map(normalizeProduct);
        onData(fallback);
      },
    );
  },

  subscribeActiveShops(
    onData: (shops: Shop[]) => void,
    onError?: (err: Error) => void,
  ): Unsubscribe {
    const q = query(collection(db, 'shops'), where('status', '==', 'active'));
    return onSnapshot(
      q,
      (snap) => {
        if (snap.empty) {
          onData(marketplaceRepository.getCachedShops() ?? INITIAL_SHOPS);
          return;
        }
        const liveShops = snap.docs.map((d) => ({
          ...(d.data() as Shop),
          id: d.id,
        }));
        marketplaceRepository.saveCachedShops(liveShops);
        onData(liveShops);
      },
      (err) => {
        onError?.(err);
        onData(marketplaceRepository.getCachedShops() ?? INITIAL_SHOPS);
      },
    );
  },

  async syncWishlistOnLogin(
    uid: string,
    guestIds: string[],
  ): Promise<{ accountIds: string[]; syncedCount: number }> {
    const ref = doc(db, 'wishlists', uid);
    const cachedAccountIds = marketplaceRepository.getAccountWishlist(uid);
    try {
      const snap = await getDoc(ref);
      const existingIds: string[] = snap.exists()
        ? ((snap.data()?.productIds as string[]) || [])
        : cachedAccountIds;
      const { merged, syncedCount } = mergeWishlistOnAuth(existingIds, guestIds);
      marketplaceRepository.saveAccountWishlist(uid, merged);
      await setDoc(ref, {
        uid,
        productIds: merged.slice(0, 100),
        updatedAt: new Date().toISOString(),
      });
      return { accountIds: merged, syncedCount };
    } catch (err) {
      const offline =
        typeof navigator !== 'undefined'
          ? isOfflineError(err, navigator.onLine)
          : isOfflineError(err);
      if (offline) {
        const { merged, syncedCount } = mergeWishlistOnAuth(
          cachedAccountIds,
          guestIds,
        );
        marketplaceRepository.saveAccountWishlist(uid, merged);
        return { accountIds: merged, syncedCount };
      }
      handleFirestoreError(err, OperationType.WRITE, `wishlists/${uid}`);
    }
  },

  async saveWishlist(uid: string, productIds: string[]): Promise<void> {
    marketplaceRepository.saveAccountWishlist(uid, productIds);
    try {
      await setDoc(doc(db, 'wishlists', uid), {
        uid,
        productIds: productIds.slice(0, 100),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const offline =
        typeof navigator !== 'undefined'
          ? isOfflineError(err, navigator.onLine)
          : isOfflineError(err);
      if (offline) return;
      handleFirestoreError(err, OperationType.WRITE, `wishlists/${uid}`);
    }
  },

  async syncDressingOnLogin(
    uid: string,
    guestDressing: DressingProfile,
  ): Promise<DressingProfile> {
    const ref = doc(db, 'dressing', uid);
    try {
      const snap = await getDoc(ref);
      const remote = snap.exists()
        ? (snap.data() as Partial<DressingProfile>)
        : {};
      const mergeIds = (a: string[] = [], b: string[] = [], maxLen: number) =>
        Array.from(new Set([...a, ...b])).slice(0, maxLen);

      const merged: DressingProfile = {
        uid,
        preferredSizes: mergeIds(
          remote.preferredSizes,
          guestDressing.preferredSizes,
          30,
        ),
        preferredNeighborhoodId:
          remote.preferredNeighborhoodId ||
          guestDressing.preferredNeighborhoodId ||
          'haie-vive',
        recentlyViewedIds: mergeIds(
          guestDressing.recentlyViewedIds,
          remote.recentlyViewedIds,
          40,
        ),
        restockAlertProductIds: mergeIds(
          remote.restockAlertProductIds,
          guestDressing.restockAlertProductIds,
          100,
        ),
        updatedAt: new Date().toISOString(),
      };
      await setDoc(ref, merged);
      return merged;
    } catch (err) {
      const offline =
        typeof navigator !== 'undefined'
          ? isOfflineError(err, navigator.onLine)
          : isOfflineError(err);
      if (offline) {
        return { ...guestDressing, uid };
      }
      handleFirestoreError(err, OperationType.WRITE, `dressing/${uid}`);
    }
  },

  async saveDressingProfile(
    uid: string,
    profile: DressingProfile,
  ): Promise<void> {
    try {
      await setDoc(doc(db, 'dressing', uid), {
        uid,
        preferredSizes: profile.preferredSizes.slice(0, 30),
        preferredNeighborhoodId: profile.preferredNeighborhoodId || 'haie-vive',
        recentlyViewedIds: profile.recentlyViewedIds.slice(0, 40),
        restockAlertProductIds: profile.restockAlertProductIds.slice(0, 100),
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const offline =
        typeof navigator !== 'undefined'
          ? isOfflineError(err, navigator.onLine)
          : isOfflineError(err);
      if (offline) return;
      handleFirestoreError(err, OperationType.WRITE, `dressing/${uid}`);
    }
  },

  async updateUserProfile(
    uid: string,
    profile: { fullName: string; phone: string; city: string; address: string },
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'users', uid), {
        fullName: profile.fullName.trim(),
        updatedAt: nowIso,
      });
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        {
          phone: profile.phone.trim(),
          city: profile.city.trim(),
          address: profile.address.trim(),
          updatedAt: nowIso,
        },
        { merge: true },
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async placeAtomicOrder(params: {
    session: UserSession;
    cart: CartItem[];
    values: CheckoutFormValues;
    orderNumber: string;
    fedapayTransactionId?: string;
    paymentStatusOverride?: PaymentStatus;
  }): Promise<OrderConfirmation> {
    const { session, cart, values, orderNumber, fedapayTransactionId } = params;
    const deliveryMode: DeliveryMode = values.deliveryMode ?? 'delivery';
    const totals = calculateCartTotals(cart, values.city, deliveryMode);
    const nowIso = new Date().toISOString();
    const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

    const shopIds = Array.from(
      new Set(cart.map((c) => c.shopId).filter((id): id is string => Boolean(id))),
    );
    const sellerUids = Array.from(
      new Set(cart.map((c) => c.ownerUid).filter((id): id is string => Boolean(id))),
    );

    const paymentStatus: PaymentStatus =
      params.paymentStatusOverride ??
      (values.paymentMethod === 'cod' ? 'cod_confirmed' : 'pending');

    const orderPayload: OrderConfirmation = {
      id: orderId,
      orderNumber,
      buyerUid: session.id,
      sellerUids,
      shopIds,
      customerName: values.fullName.trim(),
      phone: values.phone.trim(),
      city: values.city,
      address: values.address.trim(),
      deliveryMode,
      paymentMethod: values.paymentMethod,
      paymentStatus,
      fulfillmentStatus: 'pending',
      ...(fedapayTransactionId ? { fedapayTransactionId } : {}),
      qrToken: `GOMA-QR-${orderNumber}`,
      subtotalFcfa: totals.subtotalFcfa,
      shippingFcfa: totals.shippingFcfa,
      totalFcfa: totals.totalFcfa,
      itemCount: totals.itemCount,
      estimatedDelivery:
        deliveryMode === 'pickup'
          ? 'Retrait sous 24h en point relais'
          : values.city === 'Parakou'
            ? '72h ouvrées'
            : '24 à 48h ouvrées',
      createdAt: nowIso,
      updatedAt: nowIso,
      items: cart,
    };

    try {
      await runTransaction(db, async (tx) => {
        const productDocsToDecrement: {
          ref: ReturnType<typeof doc>;
          nextStock: number;
        }[] = [];

        for (const item of cart) {
          const pRef = doc(db, 'products', item.productId);
          const pSnap = await tx.get(pRef);
          if (pSnap.exists()) {
            const pData = pSnap.data() as Product;
            if (pData.status === 'archived' || pData.status === 'draft') {
              throw new Error(`L'article « ${item.name} » n'est plus disponible.`);
            }
            if ((pData.stockCount ?? 0) < item.quantity) {
              throw new Error(
                `Stock insuffisant pour « ${item.name} » (restant : ${pData.stockCount ?? 0}).`,
              );
            }
            productDocsToDecrement.push({
              ref: pRef,
              nextStock: pData.stockCount - item.quantity,
            });
          }
        }

        for (const dec of productDocsToDecrement) {
          tx.update(dec.ref, {
            stockCount: dec.nextStock,
            updatedAt: nowIso,
          });
        }

        tx.set(doc(db, 'orders', orderId), orderPayload);
      });
    } catch (err) {
      if (err instanceof Error && err.message.includes('Stock insuffisant')) {
        throw err;
      }
      handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
    }

    await this.writeAuditLog({
      actorUid: session.id,
      actorRole: session.role,
      action: 'order_created',
      targetCollection: 'orders',
      targetId: orderId,
      details: `${orderNumber} · ${totals.totalFcfa} F (${values.paymentMethod})`,
    });

    return orderPayload;
  },

  async markOrderPaid(
    orderId: string,
    fedapayTransactionId: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        paymentStatus: 'paid',
        fedapayTransactionId,
        updatedAt: new Date().toISOString(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  },

  subscribeBuyerOrders(
    buyerUid: string,
    onData: (orders: OrderConfirmation[]) => void,
  ): Unsubscribe {
    const q = query(
      collection(db, 'orders'),
      where('buyerUid', '==', buyerUid),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({ ...(d.data() as OrderConfirmation), id: d.id })),
        );
      },
      (err) => {
        console.warn(
          'Commandes acheteur hors-ligne ou indisponibles :',
          err instanceof Error ? err.message : String(err),
        );
      },
    );
  },

  subscribeSellerOrders(
    sellerUid: string,
    onData: (orders: OrderConfirmation[]) => void,
  ): Unsubscribe {
    const q = query(
      collection(db, 'orders'),
      where('sellerUids', 'array-contains', sellerUid),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(
      q,
      (snap) => {
        onData(
          snap.docs.map((d) => ({ ...(d.data() as OrderConfirmation), id: d.id })),
        );
      },
      (err) => {
        console.warn(
          'Commandes vendeur hors-ligne ou indisponibles :',
          err instanceof Error ? err.message : String(err),
        );
      },
    );
  },

  async updateOrderFulfillment(
    orderId: string,
    nextStatus: FulfillmentStatus,
    actorRole: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        fulfillmentStatus: nextStatus,
        updatedAt: new Date().toISOString(),
      });
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'unknown',
        actorRole,
        action: `order_status_${nextStatus}`,
        targetCollection: 'orders',
        targetId: orderId,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  },

  async applyForVendorShop(params: {
    session: UserSession;
    name: string;
    city: string;
    specialty: string;
    description: string;
    phone: string;
  }): Promise<Shop> {
    const nowIso = new Date().toISOString();
    const shopId = `shop-${params.session.id.slice(0, 10).toLowerCase()}`;
    const shopPayload: Shop = {
      id: shopId,
      ownerUid: params.session.id,
      name: params.name.trim(),
      city: params.city.trim(),
      specialty: params.specialty.trim(),
      description: params.description.trim(),
      phone: params.phone.trim(),
      verified: false,
      status: 'pending_verification',
      rating: 5.0,
      reviewCount: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    try {
      await setDoc(doc(db, 'shops', shopId), shopPayload);
      await this.writeAuditLog({
        actorUid: params.session.id,
        actorRole: params.session.role,
        action: 'vendor_shop_applied',
        targetCollection: 'shops',
        targetId: shopId,
        details: params.name.trim(),
      });
      return shopPayload;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `shops/${shopId}`);
    }
  },

  async saveVendorProduct(
    product: Product,
    isUpdate = false,
  ): Promise<Product> {
    try {
      const ref = doc(db, 'products', product.id);
      if (isUpdate) {
        await updateDoc(ref, {
          name: product.name,
          condition: product.condition,
          segment: product.segment,
          ...(product.color ? { color: product.color } : {}),
          priceFcfa: product.priceFcfa,
          material: product.material,
          sizes: product.sizes,
          stockCount: product.stockCount,
          isUniquePiece: product.isUniquePiece,
          images: product.images,
          ...(product.imageBlurMap ? { imageBlurMap: product.imageBlurMap } : {}),
          description: product.description,
          geoCity: product.geoCity,
          ...(product.pickupPointId ? { pickupPointId: product.pickupPointId } : {}),
          status: product.status ?? 'published',
          updatedAt: new Date().toISOString(),
        });
      } else {
        await setDoc(ref, product);
      }
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'vendor',
        actorRole: 'vendor',
        action: isUpdate ? 'product_updated' : 'product_created',
        targetCollection: 'products',
        targetId: product.id,
        details: `${product.name} (${product.priceFcfa} F)`,
      });
      return product;
    } catch (err) {
      handleFirestoreError(
        err,
        isUpdate ? OperationType.UPDATE : OperationType.CREATE,
        `products/${product.id}`,
      );
    }
  },

  async archiveProduct(productId: string): Promise<void> {
    try {
      await updateDoc(doc(db, 'products', productId), {
        status: 'archived' as ProductStatus,
        updatedAt: new Date().toISOString(),
      });
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'vendor',
        actorRole: 'vendor',
        action: 'product_archived',
        targetCollection: 'products',
        targetId: productId,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `products/${productId}`);
    }
  },

  async submitProductReview(params: {
    productId: string;
    session: UserSession;
    rating: number;
    comment: string;
  }): Promise<ProductReview> {
    const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();
    const review: ProductReview = {
      id,
      productId: params.productId,
      buyerUid: params.session.id,
      author: params.session.fullName,
      rating: Math.min(5, Math.max(1, Math.round(params.rating))),
      comment: params.comment.trim(),
      date: "À l'instant",
      status: 'visible',
      createdAt: nowIso,
    };

    try {
      await setDoc(
        doc(db, 'products', params.productId, 'reviews', id),
        review,
      );
      return review;
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.CREATE,
        `products/${params.productId}/reviews/${id}`,
      );
    }
  },

  async fetchProductReviews(productId: string): Promise<ProductReview[]> {
    try {
      const q = query(
        collection(db, 'products', productId, 'reviews'),
        where('status', '==', 'visible'),
        orderBy('createdAt', 'desc'),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as ProductReview),
        id: d.id,
      }));
    } catch {
      return [];
    }
  },

  async requestVendorPayout(params: {
    session: UserSession;
    shopId: string;
    amountFcfa: number;
    mobileMoneyNumber: string;
    provider: 'mtn_money' | 'moov_money';
  }): Promise<PayoutRequest> {
    const id = `pay-${Date.now()}`;
    const nowIso = new Date().toISOString();
    const payout: PayoutRequest = {
      id,
      shopId: params.shopId,
      ownerUid: params.session.id,
      amountFcfa: Math.round(params.amountFcfa),
      mobileMoneyNumber: params.mobileMoneyNumber.trim(),
      provider: params.provider,
      status: 'requested',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await setDoc(doc(db, 'payouts', id), payout);
      await this.writeAuditLog({
        actorUid: params.session.id,
        actorRole: params.session.role,
        action: 'payout_requested',
        targetCollection: 'payouts',
        targetId: id,
        details: `${payout.amountFcfa} F via ${payout.provider}`,
      });
      return payout;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `payouts/${id}`);
    }
  },

  subscribeVendorPayouts(
    ownerUid: string,
    onData: (payouts: PayoutRequest[]) => void,
  ): Unsubscribe {
    const q = query(
      collection(db, 'payouts'),
      where('ownerUid', '==', ownerUid),
      orderBy('createdAt', 'desc'),
    );
    return onSnapshot(
      q,
      (snap) =>
        onData(snap.docs.map((d) => ({ ...(d.data() as PayoutRequest), id: d.id }))),
      (err) => {
        console.warn(
          'Décaissements hors-ligne ou indisponibles :',
          err instanceof Error ? err.message : String(err),
        );
      },
    );
  },

  // --- ADMIN / SUPER ADMIN OPERATIONS ---
  async fetchAdminOverviewData(): Promise<{
    users: UserSession[];
    shops: Shop[];
    products: Product[];
    orders: OrderConfirmation[];
    payouts: PayoutRequest[];
    auditLogs: AuditLogEntry[];
  }> {
    try {
      const [usersSnap, shopsSnap, productsSnap, ordersSnap, payoutsSnap, logsSnap] =
        await Promise.all([
          getDocs(collection(db, 'users')),
          getDocs(collection(db, 'shops')),
          getDocs(collection(db, 'products')),
          getDocs(query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100))),
          getDocs(query(collection(db, 'payouts'), orderBy('createdAt', 'desc'), limit(100))),
          getDocs(query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(60))),
        ]);

      return {
        users: usersSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            fullName: (data.fullName as string) || 'Utilisateur',
            phone: '',
            provider: 'google',
            role: (data.role as Exclude<UserRole, 'visitor'>) || 'buyer',
            status: (data.status as AccountStatus) || 'active',
            shopId: data.shopId as string | undefined,
            rememberMe: true,
            createdAt: (data.createdAt as string) || '',
          };
        }),
        shops: shopsSnap.docs.map((d) => ({ ...(d.data() as Shop), id: d.id })),
        products: productsSnap.docs.map((d) =>
          normalizeProduct({ ...(d.data() as Product), id: d.id }),
        ),
        orders: ordersSnap.docs.map((d) => ({
          ...(d.data() as OrderConfirmation),
          id: d.id,
        })),
        payouts: payoutsSnap.docs.map((d) => ({
          ...(d.data() as PayoutRequest),
          id: d.id,
        })),
        auditLogs: logsSnap.docs.map((d) => ({
          ...(d.data() as AuditLogEntry),
          id: d.id,
        })),
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'admin_overview');
    }
  },

  async adminUpdateShopStatus(
    shop: Shop,
    status: ShopStatus,
    actorRole: string,
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'shops', shop.id), {
        status,
        verified: status === 'active',
        updatedAt: nowIso,
      });
      if (shop.ownerUid && status === 'active') {
        await updateDoc(doc(db, 'users', shop.ownerUid), {
          role: 'vendor',
          shopId: shop.id,
          updatedAt: nowIso,
        });
      }
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'admin',
        actorRole,
        action: `shop_${status}`,
        targetCollection: 'shops',
        targetId: shop.id,
        details: shop.name,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `shops/${shop.id}`);
    }
  },

  async adminModeratePayout(
    payoutId: string,
    status: 'approved' | 'paid' | 'rejected',
    actorRole: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'payouts', payoutId), {
        status,
        updatedAt: new Date().toISOString(),
      });
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'admin',
        actorRole,
        action: `payout_${status}`,
        targetCollection: 'payouts',
        targetId: payoutId,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payouts/${payoutId}`);
    }
  },

  async adminSetUserStatus(
    uid: string,
    status: AccountStatus,
    actorRole: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'users', uid), {
        status,
        updatedAt: new Date().toISOString(),
      });
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'admin',
        actorRole,
        action: `user_${status}`,
        targetCollection: 'users',
        targetId: uid,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async superAdminSetUserRole(
    uid: string,
    role: 'buyer' | 'vendor' | 'admin' | 'super_admin',
    actorRole: string,
  ): Promise<void> {
    const nowIso = new Date().toISOString();
    try {
      await updateDoc(doc(db, 'users', uid), {
        role,
        updatedAt: nowIso,
      });
      if (role === 'admin' || role === 'super_admin') {
        await setDoc(doc(db, 'admins', uid), {
          uid,
          role,
          grantedBy: auth.currentUser?.uid || 'super_admin',
          createdAt: nowIso,
        });
      }
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'super_admin',
        actorRole,
        action: `user_role_${role}`,
        targetCollection: 'users',
        targetId: uid,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
    }
  },

  async adminUpdateOrder(
    orderId: string,
    patch: {
      paymentStatus?: PaymentStatus;
      fulfillmentStatus?: FulfillmentStatus;
    },
    actorRole: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        ...patch,
        updatedAt: new Date().toISOString(),
      });
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'admin',
        actorRole,
        action: `order_admin_updated`,
        targetCollection: 'orders',
        targetId: orderId,
        details: [patch.paymentStatus, patch.fulfillmentStatus]
          .filter(Boolean)
          .join(' · '),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    }
  },

  async adminFetchProductReviews(productId: string): Promise<ProductReview[]> {
    try {
      const q = query(
        collection(db, 'products', productId, 'reviews'),
        orderBy('createdAt', 'desc'),
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({
        ...(d.data() as ProductReview),
        id: d.id,
      }));
    } catch {
      return [];
    }
  },

  async adminModerateReview(
    productId: string,
    reviewId: string,
    status: 'visible' | 'hidden',
    actorRole: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(db, 'products', productId, 'reviews', reviewId), {
        status,
      });
      await this.writeAuditLog({
        actorUid: auth.currentUser?.uid || 'admin',
        actorRole,
        action: `review_${status}`,
        targetCollection: 'products',
        targetId: `${productId}/reviews/${reviewId}`,
      });
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `products/${productId}/reviews/${reviewId}`,
      );
    }
  },
};
