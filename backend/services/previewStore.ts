import { INITIAL_PRODUCTS, INITIAL_SHOPS } from '../../src/data/catalog';
import type {
  AccountStatus,
  AdminPermissionLevel,
  AdminPermissionRule,
  AuditLogEntry,
  BannerItem,
  CommissionAllocationRecord,
  ConfusionReport,
  DressingProfile,
  LoyaltyEntry,
  OrderConfirmation,
  OrderStatusEventRecord,
  PaymentTransactionRecord,
  PayoutRequest,
  Product,
  ProductReview,
  RefundRecord,
  RefundValidationEventRecord,
  RelayPoint,
  Shop,
  SubscriptionStatus,
  UserRole,
  UserSession,
} from '../../src/types/marketplace';
import { normalizeProduct } from '../../src/utils/catalogHelpers';
import {
  BENIN_RELAY_POINTS,
  getShopCoordinates,
  haversineDistanceKm,
} from '../../src/utils/geoDistance';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  computeAuditEntryHash,
  resolvePermissionLevel,
} from './rbac';
import {
  DEV_TEST_ACCOUNT_SEEDS,
  isAiStudioPreviewHost,
} from '../../src/utils/devTestAccounts';

export interface StoredUserRecord {
  id: string;
  email: string;
  passwordHash?: string;
  fullName: string;
  phone: string;
  city: string;
  address: string;
  provider: 'google' | 'email' | 'phone';
  role: Exclude<UserRole, 'visitor'>;
  permissionLevel: AdminPermissionLevel;
  status: AccountStatus;
  shopId?: string;
  isPremium: boolean;
  loyaltyPoints: number;
  relayPointId?: string;
  createdAt: string;
  updatedAt: string;
}

class InMemoryPreviewStore {
  users = new Map<string, StoredUserRecord>();
  shops = new Map<string, Shop>();
  relayPoints: RelayPoint[] = [];
  products = new Map<string, Product>();
  reviews = new Map<string, ProductReview[]>();
  wishlists = new Map<string, string[]>();
  dressingProfiles = new Map<string, DressingProfile>();
  orders = new Map<string, OrderConfirmation>();
  payouts = new Map<string, PayoutRequest>();
  paymentTransactions: PaymentTransactionRecord[] = [];
  orderStatusEvents: OrderStatusEventRecord[] = [];
  refundRecords: RefundRecord[] = [];
  refundValidationEvents: RefundValidationEventRecord[] = [];
  commissionAllocations: CommissionAllocationRecord[] = [];
  auditLogs: AuditLogEntry[] = [];
  adminPermissions: AdminPermissionRule[] = DEFAULT_ADMIN_PERMISSIONS.map((r) => ({
    ...r,
  }));
  permissionMatrixChanges: Array<{
    id: string;
    actionKey: string;
    oldLevel: AdminPermissionLevel;
    newLevel: AdminPermissionLevel;
    changedByUid: string;
    reason: string;
    changedAt: string;
  }> = [];
  confusionReports: ConfusionReport[] = [];
  subscriptions = new Map<string, SubscriptionStatus>();
  loyaltyLedger: LoyaltyEntry[] = [];
  banners: BannerItem[] = [
    {
      id: 'bnr-argile-cotonou',
      title: 'Nouveautés Boutiques Partenaires · Cotonou & Calavi',
      subtitle: 'Livraison 48h ou retrait sécurisé par QR code en point relais.',
      ctaLabel: 'Explorer le catalogue',
      targetUrl: '/market/catalogue',
      active: true,
      createdAt: new Date().toISOString(),
    },
  ];

  constructor() {
    this.seed();
  }

  seed(): void {
    const nowIso = new Date().toISOString();
    const superAdminId = 'usr-superadmin-goma';
    if (!this.users.has(superAdminId)) {
      this.users.set(superAdminId, {
        id: superAdminId,
        email: 'gil412615@gmail.com',
        fullName: 'Super Admin Goma',
        phone: '+229 01 97 00 11 22',
        city: 'Cotonou',
        address: 'Haie Vive, Cotonou',
        provider: 'email',
        role: 'super_admin',
        permissionLevel: 0,
        status: 'active',
        isPremium: true,
        loyaltyPoints: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      });
    }

    if (
      !process.env.DATABASE_URL?.trim() &&
      (process.env.NODE_ENV !== 'production' ||
        isAiStudioPreviewHost(process.env.APP_URL))
    ) {
      for (const devAcc of DEV_TEST_ACCOUNT_SEEDS) {
        if (!this.users.has(devAcc.id)) {
          this.users.set(devAcc.id, {
            id: devAcc.id,
            email: devAcc.email,
            fullName: devAcc.fullName,
            phone: devAcc.phone,
            city: devAcc.city,
            address: devAcc.address,
            provider: 'email',
            role: devAcc.role,
            permissionLevel: devAcc.permissionLevel,
            status: 'active',
            shopId: devAcc.shopId,
            relayPointId: devAcc.relayPointId,
            isPremium: devAcc.isPremium,
            loyaltyPoints: devAcc.role === 'buyer' ? 120 : 0,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }
      }
    }

    for (const shop of INITIAL_SHOPS) {
      if (!this.shops.has(shop.id)) {
        const coords =
          typeof shop.lat === 'number' && typeof shop.lng === 'number'
            ? { lat: shop.lat, lng: shop.lng }
            : getShopCoordinates(shop.id, INITIAL_SHOPS, shop.city);
        this.shops.set(shop.id, {
          ...shop,
          status: shop.status ?? 'active',
          lat: coords.lat,
          lng: coords.lng,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }
    }

    if (this.relayPoints.length === 0) {
      this.relayPoints = [...BENIN_RELAY_POINTS];
    }

    for (const rawProd of INITIAL_PRODUCTS) {
      if (!this.products.has(rawProd.id)) {
        const normalized = normalizeProduct(rawProd);
        const coords =
          typeof normalized.lat === 'number' && typeof normalized.lng === 'number'
            ? { lat: normalized.lat, lng: normalized.lng }
            : getShopCoordinates(normalized.shopId, INITIAL_SHOPS, normalized.geoCity);
        this.products.set(normalized.id, {
          ...normalized,
          status: normalized.status ?? 'published',
          isEarlyAccess: Boolean(normalized.isEarlyAccess),
          premiumDiscountPct: normalized.premiumDiscountPct ?? 0,
          lat: coords.lat,
          lng: coords.lng,
        });
        if (normalized.reviews.length > 0) {
          this.reviews.set(normalized.id, [...normalized.reviews]);
        }
      }
    }
  }

  toUserSession(record: StoredUserRecord, rememberMe = true): UserSession {
    return {
      id: record.id,
      fullName: record.fullName,
      phone: record.phone,
      email: record.email,
      city: record.city,
      address: record.address,
      provider: record.provider,
      role: record.role,
      permissionLevel: resolvePermissionLevel(
        record.role,
        record.permissionLevel,
        record.email,
      ),
      status: record.status,
      shopId: record.shopId,
      isPremium: Boolean(record.isPremium),
      loyaltyPoints: record.loyaltyPoints ?? 0,
      relayPointId: record.relayPointId,
      rememberMe,
      createdAt: record.createdAt,
    };
  }

  findUserByEmail(email: string): StoredUserRecord | undefined {
    const normalized = email.trim().toLowerCase();
    for (const u of this.users.values()) {
      if (u.email.toLowerCase() === normalized) return u;
    }
    return undefined;
  }

  getNearbyRelays(lat: number, lng: number, radiusKm: number) {
    return this.relayPoints
      .map((r) => ({
        ...r,
        distanceKm: haversineDistanceKm({ lat, lng }, { lat: r.lat, lng: r.lng }),
      }))
      .filter((r) => r.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }

  appendAudit(entry: Omit<AuditLogEntry, 'id' | 'createdAt' | 'prevHash' | 'entryHash'>): void {
    const createdAt = new Date().toISOString();
    const prevHash = this.auditLogs[0]?.entryHash ?? 'GENESIS';
    const entryHash = computeAuditEntryHash({
      prevHash,
      actorUid: entry.actorUid,
      action: entry.action,
      targetId: entry.targetId ?? '',
      createdAt,
    });
    this.auditLogs.unshift({
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      prevHash,
      entryHash,
      createdAt,
    });
    if (this.auditLogs.length > 500) {
      this.auditLogs.length = 500;
    }
  }

  upsertPaymentTransaction(tx: PaymentTransactionRecord): void {
    const idx = this.paymentTransactions.findIndex(
      (existing) =>
        (tx.dedupKey && existing.dedupKey === tx.dedupKey) ||
        existing.id === tx.id,
    );
    if (idx >= 0) {
      this.paymentTransactions[idx] = {
        ...this.paymentTransactions[idx],
        ...tx,
        id: this.paymentTransactions[idx].id,
      };
    } else {
      this.paymentTransactions.push(tx);
    }
  }

  appendOrderStatusEvent(event: OrderStatusEventRecord): void {
    this.orderStatusEvents.push(event);
  }
}

export const previewStore = new InMemoryPreviewStore();
