import { INITIAL_PRODUCTS, INITIAL_SHOPS } from '../data/catalog';
import { getSupabaseClient, hasSupabaseAuthConfigured } from '../lib/supabase';
import type {
  AccountStatus,
  AdminDocumentReport,
  AdminPermissionLevel,
  AdminPermissionRule,
  AdminReportFormat,
  AdminReportQuery,
  AdminReportType,
  AuditLogEntry,
  BannerItem,
  CheckoutFormValues,
  CartItem,
  ConfusionReport,
  DressingProfile,
  FulfillmentStatus,
  LoyaltyEntry,
  OrderConfirmation,
  PaymentStatus,
  PayoutRequest,
  Product,
  ProductReview,
  RefundRecord,
  RefundValidationEventRecord,
  Shop,
  ShopStatus,
  SubscriptionStatus,
  UserRole,
  UserSession,
  VendorStatsSummary,
} from '../types/marketplace';
import { normalizeProduct } from '../utils/catalogHelpers';
import type { DevTestAccountDescriptor } from '../utils/devTestAccounts';
import { mergeWishlistOnAuth } from '../utils/marketplaceLogic';
import { apiClient } from './apiClient';
import { marketplaceRepository } from './marketplaceStorage';

type UnsubscribeFn = () => void;

const authListeners = new Set<(session: UserSession | null) => void>();
const productListeners = new Set<(products: Product[]) => void>();
const shopListeners = new Set<(shops: Shop[]) => void>();
const buyerOrderListeners = new Set<() => void>();
const sellerOrderListeners = new Set<() => void>();
const payoutListeners = new Set<() => void>();

let currentSessionCache: UserSession | null = null;
let networkOnline = typeof navigator === 'undefined' ? true : navigator.onLine;

function emitAuth(session: UserSession | null): void {
  currentSessionCache = session;
  marketplaceRepository.saveCachedSession(session);
  for (const listener of authListeners) {
    listener(session);
  }
}

async function fetchPublishedProductsNow(): Promise<Product[]> {
  try {
    const data = await apiClient.request<{ products: Product[] }>('/api/products');
    const normalized = (data.products ?? []).map(normalizeProduct);
    if (normalized.length > 0) {
      marketplaceRepository.saveCachedProducts(normalized);
      return normalized;
    }
  } catch {
    // Offline or unreachable backend fallback
  }
  return (
    marketplaceRepository.getCachedProducts()?.map(normalizeProduct) ??
    INITIAL_PRODUCTS.map(normalizeProduct)
  );
}

async function fetchActiveShopsNow(): Promise<Shop[]> {
  try {
    const data = await apiClient.request<{ shops: Shop[] }>('/api/shops');
    if (Array.isArray(data.shops) && data.shops.length > 0) {
      marketplaceRepository.saveCachedShops(data.shops);
      return data.shops;
    }
  } catch {
    // Offline fallback
  }
  return marketplaceRepository.getCachedShops() ?? INITIAL_SHOPS;
}

async function notifyProductRefresh(): Promise<void> {
  const list = await fetchPublishedProductsNow();
  for (const cb of productListeners) {
    cb(list);
  }
}

export const marketplaceService = {
  hasSupabaseOAuth(): boolean {
    return hasSupabaseAuthConfigured();
  },

  async initConnection(): Promise<boolean> {
    try {
      const health = await apiClient.request<{ ok: boolean }>('/api/health', {
        timeoutMs: 4000,
      });
      return Boolean(health.ok);
    } catch {
      return false;
    }
  },

  async setNetworkEnabled(enabled: boolean): Promise<void> {
    networkOnline = enabled;
    if (enabled) {
      void notifyProductRefresh();
      const shops = await fetchActiveShopsNow();
      for (const cb of shopListeners) cb(shops);
    }
  },

  subscribeAuth(
    onSession: (session: UserSession | null) => void,
    onError?: (err: Error) => void,
  ): UnsubscribeFn {
    authListeners.add(onSession);

    let supabaseUnsub: (() => void) | null = null;
    const sb = getSupabaseClient();

    if (sb) {
      const { data } = sb.auth.onAuthStateChange(async (event, sbSession) => {
        if (!sbSession) {
          if (!currentSessionCache || event === 'SIGNED_OUT') {
            emitAuth(null);
          }
          return;
        }
        try {
          const me = await apiClient.request<{ user: UserSession }>(
            '/api/auth/me',
            {
              headers: {
                Authorization: `Bearer ${sbSession.access_token}`,
              },
            },
          );
          emitAuth(me.user);
        } catch (err) {
          const fallbackUser: UserSession = {
            id: sbSession.user.id,
            fullName:
              String(sbSession.user.user_metadata?.full_name || '').trim() ||
              'Membre Goma',
            phone: '',
            email: sbSession.user.email,
            city: 'Cotonou',
            address: '',
            provider:
              sbSession.user.app_metadata?.provider === 'google'
                ? 'google'
                : 'email',
            role: 'buyer',
            status: 'active',
            rememberMe: true,
            createdAt: sbSession.user.created_at || new Date().toISOString(),
          };
          emitAuth(fallbackUser);
          onError?.(err instanceof Error ? err : new Error(String(err)));
        }
      });
      supabaseUnsub = () => data.subscription.unsubscribe();
    } else if (!networkOnline) {
      onSession(marketplaceRepository.getCachedSession());
    } else if (currentSessionCache) {
      onSession(currentSessionCache);
    } else {
      onSession(null);
    }

    return () => {
      authListeners.delete(onSession);
      supabaseUnsub?.();
    };
  },

  async signInWithGoogle(_rememberMe = true): Promise<UserSession> {
    const sb = getSupabaseClient();
    if (!sb) {
      throw new Error(
        'Connexion Google (Supabase Auth) non configurée sur cet aperçu. Connectez-vous ci-dessous par e-mail et mot de passe.',
      );
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/market/account`,
      },
    });
    if (error) {
      throw new Error(error.message);
    }
    // OAuth triggers a full page redirect; resolve current session if already returned
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      throw new Error('Redirection vers Google en cours…');
    }
    const me = await apiClient.request<{ user: UserSession }>('/api/auth/me', {
      headers: { Authorization: `Bearer ${data.session.access_token}` },
    });
    emitAuth(me.user);
    return me.user;
  },

  async signInWithEmailPassword(params: {
    email: string;
    password: string;
    rememberMe?: boolean;
  }): Promise<UserSession> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({
        email: params.email.trim(),
        password: params.password,
      });
      if (!error && data.session) {
        const me = await apiClient.request<{ user: UserSession }>(
          '/api/auth/me',
          {
            headers: { Authorization: `Bearer ${data.session.access_token}` },
          },
        );
        emitAuth({ ...me.user, rememberMe: params.rememberMe ?? true });
        return me.user;
      }
      if (error && !error.message.toLowerCase().includes('fetch')) {
        throw new Error('E-mail ou mot de passe incorrect.');
      }
    }

    const res = await apiClient.request<{ token: string; user: UserSession }>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({
          email: params.email.trim(),
          password: params.password,
          rememberMe: params.rememberMe ?? true,
        }),
      },
    );
    apiClient.setMemoryToken(res.token);
    emitAuth(res.user);
    return res.user;
  },

  async registerWithEmailPassword(params: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    city?: string;
    rememberMe?: boolean;
  }): Promise<UserSession> {
    const sb = getSupabaseClient();
    if (sb) {
      const { data, error } = await sb.auth.signUp({
        email: params.email.trim(),
        password: params.password,
        options: {
          data: {
            full_name: params.fullName.trim(),
            city: params.city || 'Cotonou',
          },
        },
      });
      if (error) {
        throw new Error(error.message);
      }
      if (data.session) {
        const me = await apiClient.request<{ user: UserSession }>(
          '/api/auth/me',
          {
            headers: { Authorization: `Bearer ${data.session.access_token}` },
          },
        );
        emitAuth({ ...me.user, rememberMe: params.rememberMe ?? true });
        return me.user;
      }
      throw new Error(
        'Compte créé. Vérifiez votre boîte mail pour confirmer votre adresse puis connectez-vous.',
      );
    }

    const res = await apiClient.request<{ token: string; user: UserSession }>(
      '/api/auth/register',
      {
        method: 'POST',
        body: JSON.stringify({
          email: params.email.trim(),
          password: params.password,
          fullName: params.fullName.trim(),
          phone: params.phone?.trim() || '',
          city: params.city?.trim() || 'Cotonou',
          rememberMe: params.rememberMe ?? true,
        }),
      },
    );
    apiClient.setMemoryToken(res.token);
    emitAuth(res.user);
    return res.user;
  },

  async getDevTestAccounts(): Promise<DevTestAccountDescriptor[]> {
    try {
      const res = await apiClient.request<{
        enabled?: boolean;
        accounts?: DevTestAccountDescriptor[];
      }>('/api/auth/dev-accounts', { timeoutMs: 3500 });
      if (res.enabled && Array.isArray(res.accounts)) {
        return res.accounts;
      }
      return [];
    } catch {
      return [];
    }
  },

  async signInWithDevTestAccount(accountId: string): Promise<UserSession> {
    const res = await apiClient.request<{ token: string; user: UserSession }>(
      '/api/auth/dev-login',
      {
        method: 'POST',
        body: JSON.stringify({ accountId }),
      },
    );
    apiClient.setMemoryToken(res.token);
    emitAuth(res.user);
    return res.user;
  },

  async signOut(): Promise<void> {
    if (await apiClient.getAccessToken()) {
      await apiClient
        .request('/api/auth/logout', {
          method: 'POST',
          requireAuth: true,
        })
        .catch(() => {});
    }
    apiClient.setMemoryToken(null);
    const sb = getSupabaseClient();
    if (sb) {
      await sb.auth.signOut().catch(() => {});
    }
    emitAuth(null);
  },

  async getIdToken(): Promise<string | null> {
    return apiClient.getAccessToken();
  },

  async seedInitialCatalogIfEmpty(_adminUid: string): Promise<void> {
    await notifyProductRefresh();
  },

  subscribePublishedProducts(
    onData: (products: Product[]) => void,
    _onError?: (err: Error) => void,
  ): UnsubscribeFn {
    productListeners.add(onData);
    void fetchPublishedProductsNow().then(onData);
    return () => {
      productListeners.delete(onData);
    };
  },

  subscribeActiveShops(
    onData: (shops: Shop[]) => void,
    _onError?: (err: Error) => void,
  ): UnsubscribeFn {
    shopListeners.add(onData);
    void fetchActiveShopsNow().then(onData);
    return () => {
      shopListeners.delete(onData);
    };
  },

  async syncWishlistOnLogin(
    uid: string,
    guestIds: string[],
  ): Promise<{ accountIds: string[]; syncedCount: number }> {
    const cachedAccountIds = marketplaceRepository.getAccountWishlist(uid);
    try {
      const res = await apiClient.request<{
        accountIds: string[];
        syncedCount: number;
      }>('/api/wishlist/sync', {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({ guestIds }),
      });
      marketplaceRepository.saveAccountWishlist(uid, res.accountIds);
      return res;
    } catch {
      const { merged, syncedCount } = mergeWishlistOnAuth(
        cachedAccountIds,
        guestIds,
      );
      marketplaceRepository.saveAccountWishlist(uid, merged);
      return { accountIds: merged, syncedCount };
    }
  },

  async saveWishlist(uid: string, productIds: string[]): Promise<void> {
    marketplaceRepository.saveAccountWishlist(uid, productIds);
    try {
      await apiClient.request('/api/wishlist', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({ productIds: productIds.slice(0, 100) }),
      });
    } catch {
      // Offline graceful keep
    }
  },

  async syncDressingOnLogin(
    uid: string,
    guestDressing: DressingProfile,
  ): Promise<DressingProfile> {
    try {
      const res = await apiClient.request<{ dressing: DressingProfile }>(
        '/api/dressing/sync',
        {
          method: 'POST',
          requireAuth: true,
          body: JSON.stringify({
            preferredSizes: guestDressing.preferredSizes,
            preferredNeighborhoodId: guestDressing.preferredNeighborhoodId,
            recentlyViewedIds: guestDressing.recentlyViewedIds,
            restockAlertProductIds: guestDressing.restockAlertProductIds,
          }),
        },
      );
      return res.dressing;
    } catch {
      return { ...guestDressing, uid };
    }
  },

  async saveDressingProfile(
    _uid: string,
    profile: DressingProfile,
  ): Promise<void> {
    try {
      await apiClient.request('/api/dressing', {
        method: 'PUT',
        requireAuth: true,
        body: JSON.stringify({
          preferredSizes: profile.preferredSizes.slice(0, 30),
          preferredNeighborhoodId: profile.preferredNeighborhoodId || 'haie-vive',
          recentlyViewedIds: profile.recentlyViewedIds.slice(0, 40),
          restockAlertProductIds: profile.restockAlertProductIds.slice(0, 100),
        }),
      });
    } catch {
      // Offline graceful keep
    }
  },

  async updateUserProfile(
    _uid: string,
    profile: { fullName: string; phone: string; city: string; address: string },
  ): Promise<void> {
    await apiClient.request('/api/auth/profile', {
      method: 'PUT',
      requireAuth: true,
      body: JSON.stringify(profile),
    });
  },

  async placeAtomicOrder(params: {
    session: UserSession;
    cart: CartItem[];
    values: CheckoutFormValues;
    orderNumber: string;
    fedapayTransactionId?: string;
    paymentStatusOverride?: PaymentStatus;
  }): Promise<OrderConfirmation> {
    const res = await apiClient.request<{ order: OrderConfirmation }>(
      '/api/orders',
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          orderNumber: params.orderNumber,
          cart: params.cart,
          values: params.values,
          fedapayTransactionId: params.fedapayTransactionId,
        }),
      },
    );
    await notifyProductRefresh();
    for (const trigger of buyerOrderListeners) trigger();
    for (const trigger of sellerOrderListeners) trigger();
    return res.order;
  },

  async markOrderPaid(
    orderId: string,
    fedapayTransactionId: string,
  ): Promise<void> {
    await apiClient.request(`/api/orders/${encodeURIComponent(orderId)}/mark-paid`, {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({ transactionId: fedapayTransactionId }),
    });
    for (const trigger of buyerOrderListeners) trigger();
  },

  subscribeBuyerOrders(
    _buyerUid: string,
    onData: (orders: OrderConfirmation[]) => void,
  ): UnsubscribeFn {
    const load = () => {
      void apiClient
        .request<{ orders: OrderConfirmation[] }>('/api/orders/mine', {
          requireAuth: true,
        })
        .then((res) => onData(res.orders ?? []))
        .catch(() => {});
    };
    buyerOrderListeners.add(load);
    load();
    return () => {
      buyerOrderListeners.delete(load);
    };
  },

  subscribeSellerOrders(
    _sellerUid: string,
    onData: (orders: OrderConfirmation[]) => void,
  ): UnsubscribeFn {
    const load = () => {
      void apiClient
        .request<{ orders: OrderConfirmation[] }>('/api/vendor/orders', {
          requireAuth: true,
        })
        .then((res) => onData(res.orders ?? []))
        .catch(() => {});
    };
    sellerOrderListeners.add(load);
    load();
    return () => {
      sellerOrderListeners.delete(load);
    };
  },

  async updateOrderFulfillment(
    orderId: string,
    nextStatus: FulfillmentStatus,
    _actorRole: string,
  ): Promise<void> {
    await apiClient.request(
      `/api/orders/${encodeURIComponent(orderId)}/fulfillment`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status: nextStatus }),
      },
    );
    for (const trigger of buyerOrderListeners) trigger();
    for (const trigger of sellerOrderListeners) trigger();
  },

  async applyForVendorShop(params: {
    session: UserSession;
    name: string;
    city: string;
    specialty: string;
    description: string;
    phone: string;
  }): Promise<Shop> {
    const res = await apiClient.request<{ shop: Shop }>('/api/vendor/apply', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        name: params.name,
        city: params.city,
        specialty: params.specialty,
        description: params.description,
        phone: params.phone,
      }),
    });
    return res.shop;
  },

  async updateVendorShopSettings(params: {
    shopId?: string;
    deliveryFeeFcfa: number;
    freeShippingThresholdFcfa: number | null;
    pickupAddress?: string;
    pickupHours?: string;
  }): Promise<Shop> {
    const res = await apiClient.request<{ shop: Shop }>('/api/vendor/shop', {
      method: 'PATCH',
      requireAuth: true,
      body: JSON.stringify(params),
    });
    const shops = await fetchActiveShopsNow();
    for (const cb of shopListeners) cb(shops);
    return res.shop;
  },

  async saveVendorProduct(
    product: Product,
    _isUpdate = false,
  ): Promise<Product> {
    await apiClient.request('/api/vendor/products', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(product),
    });
    await notifyProductRefresh();
    return product;
  },

  async archiveProduct(productId: string): Promise<void> {
    await apiClient.request(
      `/api/vendor/products/${encodeURIComponent(productId)}/archive`,
      {
        method: 'PATCH',
        requireAuth: true,
      },
    );
    await notifyProductRefresh();
  },

  async submitProductReview(params: {
    productId: string;
    session: UserSession;
    rating: number;
    comment: string;
  }): Promise<ProductReview> {
    const res = await apiClient.request<{ review: ProductReview }>(
      `/api/products/${encodeURIComponent(params.productId)}/reviews`,
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          rating: params.rating,
          comment: params.comment,
        }),
      },
    );
    return res.review;
  },

  async fetchProductReviews(productId: string): Promise<ProductReview[]> {
    try {
      const res = await apiClient.request<{ reviews: ProductReview[] }>(
        `/api/products/${encodeURIComponent(productId)}/reviews`,
      );
      return res.reviews ?? [];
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
    const res = await apiClient.request<{ payout: PayoutRequest }>(
      '/api/vendor/payouts',
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          shopId: params.shopId,
          amountFcfa: params.amountFcfa,
          mobileMoneyNumber: params.mobileMoneyNumber,
          provider: params.provider,
        }),
      },
    );
    for (const trigger of payoutListeners) trigger();
    return res.payout;
  },

  subscribeVendorPayouts(
    _ownerUid: string,
    onData: (payouts: PayoutRequest[]) => void,
  ): UnsubscribeFn {
    const load = () => {
      void apiClient
        .request<{ payouts: PayoutRequest[] }>('/api/vendor/payouts', {
          requireAuth: true,
        })
        .then((res) => onData(res.payouts ?? []))
        .catch(() => {});
    };
    payoutListeners.add(load);
    load();
    return () => {
      payoutListeners.delete(load);
    };
  },

  async fetchAdminOverviewData(): Promise<{
    users: UserSession[];
    shops: Shop[];
    products: Product[];
    orders: OrderConfirmation[];
    payouts: PayoutRequest[];
    auditLogs: AuditLogEntry[];
    confusionReports?: ConfusionReport[];
    banners?: BannerItem[];
    permissions?: AdminPermissionRule[];
  }> {
    return apiClient.request('/api/admin/overview', { requireAuth: true });
  },

  async adminUpdateShopStatus(
    shop: Shop,
    status: ShopStatus,
    _actorRole: string,
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/shops/${encodeURIComponent(shop.id)}/status`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status }),
      },
    );
    const shops = await fetchActiveShopsNow();
    for (const cb of shopListeners) cb(shops);
  },

  async adminModeratePayout(
    payoutId: string,
    status: 'approved' | 'paid' | 'rejected',
    _actorRole: string,
    extra?: { externalRef?: string; confirmedAt?: string },
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/payouts/${encodeURIComponent(payoutId)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({
          status,
          ...(extra?.externalRef ? { externalRef: extra.externalRef } : {}),
          ...(extra?.confirmedAt ? { confirmedAt: extra.confirmedAt } : {}),
        }),
      },
    );
  },

  async adminSetUserStatus(
    uid: string,
    status: AccountStatus,
    _actorRole: string,
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/users/${encodeURIComponent(uid)}/status`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status }),
      },
    );
  },

  async superAdminSetUserRole(
    uid: string,
    role: Exclude<UserRole, 'visitor'>,
    _actorRole: string,
    permissionLevel?: AdminPermissionLevel,
    relayPointId?: string,
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/users/${encodeURIComponent(uid)}/role`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ role, permissionLevel, relayPointId }),
      },
    );
  },

  async adminAnonymizeUser(uid: string): Promise<void> {
    await apiClient.request(
      `/api/admin/users/${encodeURIComponent(uid)}/anonymize`,
      {
        method: 'POST',
        requireAuth: true,
      },
    );
  },

  async adminFetchPermissions(): Promise<AdminPermissionRule[]> {
    const res = await apiClient.request<{ permissions: AdminPermissionRule[] }>(
      '/api/admin/permissions',
      { requireAuth: true },
    );
    return res.permissions ?? [];
  },

  async adminUpdatePermissionLevel(
    actionKey: string,
    requiredLevel: AdminPermissionLevel,
    reason?: string,
  ): Promise<AdminPermissionRule[]> {
    const res = await apiClient.request<{ permissions: AdminPermissionRule[] }>(
      `/api/admin/permissions/${encodeURIComponent(actionKey)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ requiredLevel, reason }),
      },
    );
    return res.permissions ?? [];
  },

  async adminExportAuditLogs(): Promise<{
    exportedAt: string;
    entries: AuditLogEntry[];
  }> {
    return apiClient.request('/api/admin/audit-logs/export', {
      requireAuth: true,
    });
  },

  async exportMyGdprData(): Promise<Record<string, unknown>> {
    return apiClient.request('/api/users/me/export', { requireAuth: true });
  },

  async anonymizeMyAccount(): Promise<void> {
    await apiClient.request('/api/users/me/anonymize', {
      method: 'POST',
      requireAuth: true,
    });
    apiClient.setMemoryToken(null);
    emitAuth(null);
  },

  async submitConfusionReport(params: {
    orderId: string;
    productId: string;
    message: string;
  }): Promise<ConfusionReport> {
    const res = await apiClient.request<{ report: ConfusionReport }>(
      `/api/orders/${encodeURIComponent(params.orderId)}/reports`,
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify({
          productId: params.productId,
          message: params.message,
        }),
      },
    );
    return res.report;
  },

  async fetchOrderReports(orderId: string): Promise<ConfusionReport[]> {
    const res = await apiClient.request<{ reports: ConfusionReport[] }>(
      `/api/orders/${encodeURIComponent(orderId)}/reports`,
      { requireAuth: true },
    );
    return res.reports ?? [];
  },

  async fetchVendorStats(): Promise<VendorStatsSummary> {
    const res = await apiClient.request<{ stats: VendorStatsSummary }>(
      '/api/vendor/stats',
      { requireAuth: true },
    );
    return res.stats;
  },

  async fetchVendorReports(): Promise<ConfusionReport[]> {
    const res = await apiClient.request<{ reports: ConfusionReport[] }>(
      '/api/vendor/reports',
      { requireAuth: true },
    );
    return res.reports ?? [];
  },

  async replyConfusionReport(
    reportId: string,
    reply: string,
    status: 'acknowledged' | 'resolved' = 'resolved',
  ): Promise<void> {
    await apiClient.request(
      `/api/reports/${encodeURIComponent(reportId)}/reply`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ reply, status }),
      },
    );
  },

  async fetchMySubscription(): Promise<{
    subscription: SubscriptionStatus | null;
    isPremium: boolean;
  }> {
    return apiClient.request('/api/subscriptions/me', { requireAuth: true });
  },

  async subscribePremium(
    paymentMethod: 'mtn_money' | 'moov_money' | 'card' = 'mtn_money',
  ): Promise<{ subscription: SubscriptionStatus; isPremium: boolean }> {
    const res = await apiClient.request<{
      subscription: SubscriptionStatus;
      isPremium: boolean;
    }>('/api/subscriptions', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify({
        planName: 'Goma Privilège Mensuel',
        paymentMethod,
      }),
    });
    if (currentSessionCache) {
      emitAuth({ ...currentSessionCache, isPremium: true });
    }
    return res;
  },

  async cancelPremium(): Promise<void> {
    await apiClient.request('/api/subscriptions', {
      method: 'DELETE',
      requireAuth: true,
    });
    if (currentSessionCache) {
      emitAuth({ ...currentSessionCache, isPremium: false });
    }
  },

  async fetchMyLoyalty(): Promise<{
    points: number;
    entries: LoyaltyEntry[];
  }> {
    return apiClient.request('/api/loyalty/me', { requireAuth: true });
  },

  async fetchRelayOrders(): Promise<
    Array<{
      id?: string;
      orderNumber: string;
      pickupPointId?: string;
      customerFirstName: string;
      phoneLast4: string;
      paymentStatus: PaymentStatus;
      fulfillmentStatus: FulfillmentStatus;
      itemCount: number;
      qrUsedAt?: string;
      createdAt: string;
    }>
  > {
    const res = await apiClient.request<{
      orders: Array<{
        id?: string;
        orderNumber: string;
        pickupPointId?: string;
        customerFirstName: string;
        phoneLast4: string;
        paymentStatus: PaymentStatus;
        fulfillmentStatus: FulfillmentStatus;
        itemCount: number;
        qrUsedAt?: string;
        createdAt: string;
      }>;
    }>('/api/relay/orders', { requireAuth: true });
    return res.orders ?? [];
  },

  async scanRelayOrderQr(params: {
    orderNumber?: string;
    qrToken: string;
  }): Promise<{ ok: boolean }> {
    return apiClient.request('/api/relay/scan', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(params),
    });
  },

  async adminUpdateOrder(
    orderId: string,
    patch: {
      paymentStatus?: PaymentStatus;
      fulfillmentStatus?: FulfillmentStatus;
    },
    _actorRole: string,
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/orders/${encodeURIComponent(orderId)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify(patch),
      },
    );
  },

  async adminFetchProductReviews(productId: string): Promise<ProductReview[]> {
    return this.fetchProductReviews(productId);
  },

  async adminModerateReview(
    productId: string,
    reviewId: string,
    status: 'visible' | 'hidden',
    _actorRole: string,
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/products/${encodeURIComponent(productId)}/reviews/${encodeURIComponent(reviewId)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify({ status }),
      },
    );
  },

  async adminGenerateReport(
    query: AdminReportQuery,
  ): Promise<AdminDocumentReport> {
    const res = await apiClient.request<{ report: AdminDocumentReport }>(
      '/api/admin/reports/generate',
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(query),
      },
    );
    return res.report;
  },

  async adminLogReportExport(params: {
    documentType: AdminReportType;
    format: Extract<AdminReportFormat, 'pdf' | 'csv'>;
    generationRef: string;
    periodLabel?: string;
  }): Promise<void> {
    await apiClient.request('/api/admin/reports/export-audit', {
      method: 'POST',
      requireAuth: true,
      body: JSON.stringify(params),
    });
  },

  async adminFetchRefunds(): Promise<{
    refunds: RefundRecord[];
    validationEvents: RefundValidationEventRecord[];
  }> {
    return apiClient.request('/api/admin/refunds', { requireAuth: true });
  },

  async adminCreateRefund(params: {
    orderId: string;
    refundType: 'total' | 'partial';
    requestedFcfa: number;
    reason: string;
    status?: 'requested' | 'approved' | 'rejected' | 'executed';
    providerRefundRef?: string;
  }): Promise<RefundRecord> {
    const res = await apiClient.request<{ refund: RefundRecord }>(
      '/api/admin/refunds',
      {
        method: 'POST',
        requireAuth: true,
        body: JSON.stringify(params),
      },
    );
    return res.refund;
  },

  async adminUpdateRefund(
    refundId: string,
    patch: {
      status: 'approved' | 'rejected' | 'executed';
      reason?: string;
      executedFcfa?: number;
      providerRefundRef?: string;
    },
  ): Promise<void> {
    await apiClient.request(
      `/api/admin/refunds/${encodeURIComponent(refundId)}`,
      {
        method: 'PATCH',
        requireAuth: true,
        body: JSON.stringify(patch),
      },
    );
  },
};
