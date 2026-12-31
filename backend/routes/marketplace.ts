import crypto from 'node:crypto';
import { Router, type Response } from 'express';
import { z } from 'zod';
import type {
  AdminPermissionLevel,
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
  Shop,
  SubscriptionStatus,
} from '../../src/types/marketplace';
import {
  buildAdminDocumentReport,
  type AdminReportSourceDataset,
} from '../../src/utils/adminReports';
import { normalizeProduct } from '../../src/utils/catalogHelpers';
import { getShopCoordinates } from '../../src/utils/geoDistance';
import {
  calculateCartTotals,
  filterAndSortProducts,
  mergeWishlistOnAuth,
} from '../../src/utils/marketplaceLogic';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL, serverEnv } from '../config/env';
import {
  DEV_TEST_ACCOUNT_SEEDS,
  findDevTestAccountById,
  isDevTestAccessAllowed,
} from '../../src/utils/devTestAccounts';
import {
  getAdminPermissionsMatrix,
  hashPassword,
  invalidatePermissionMatrixCache,
  optionalAuthMiddleware,
  requireAdminAction,
  requireAuth,
  requireRole,
  signAutonomousJwt,
  verifyPassword,
  type AuthenticatedRequest,
} from '../middleware/auth';
import { createRateLimiter } from '../middleware/rateLimit';
import {
  AdminOrderUpdateSchema,
  AdminPayoutStatusSchema,
  AdminRefundCreateSchema,
  AdminRefundUpdateSchema,
  AdminReportExportAuditSchema,
  AdminReportGenerateSchema,
  AdminReviewModerationSchema,
  AdminShopStatusSchema,
  AdminUserRoleSchema,
  AdminUserStatusSchema,
  AuthLoginSchema,
  AuthRegisterSchema,
  BannerCreateSchema,
  CreateConfusionReportSchema,
  DressingSaveSchema,
  NearbyQuerySchema,
  PayoutRequestSchema,
  PlaceOrderSchema,
  ProductFilterQuerySchema,
  RelayScanSchema,
  ReplyConfusionReportSchema,
  SaveProductSchema,
  SubmitReviewSchema,
  SubscriptionCreateSchema,
  UpdateOrderFulfillmentSchema,
  UpdatePermissionLevelSchema,
  UpdateProfileSchema,
  UpdateVendorShopSettingsSchema,
  VendorApplySchema,
  WishlistSaveSchema,
} from '../schemas/apiSchemas';
import {
  buildNearbyRelayPointsQuery,
  buildProductsFilterQuery,
  getPgPool,
  hasPostgresConfigured,
  withPgTransaction,
} from '../services/db';
import { previewStore, type StoredUserRecord } from '../services/previewStore';
import {
  applyPremiumProductDiscount,
  canExecuteAdminAction,
  canManageProduct,
  canTransitionOrderFulfillment,
  computeAuditEntryHash,
  computeBruteForceLockSeconds,
  computeVendorStats,
  createSignedQrToken,
  minimizeOrderForRelay,
  minimizeOrderForVendor,
  resolvePermissionLevel,
  verifyQrTokenMatchesOrder,
} from '../services/rbac';
import { redisService } from '../services/redis';

const PRODUCTS_CACHE_KEY = 'catalog:products:published:v1';
const SHOPS_CACHE_KEY = 'catalog:shops:active:v1';

function sendZodError(res: Response, error: z.ZodError): void {
  const firstIssue = error.issues[0];
  res.status(400).json({
    error: firstIssue?.message || 'Données de requête invalides.',
    issues: error.issues.map((i) => ({
      path: i.path.join('.'),
      message: i.message,
    })),
  });
}

async function invalidateCatalogCaches(): Promise<void> {
  await Promise.all([
    redisService.del(PRODUCTS_CACHE_KEY),
    redisService.del(SHOPS_CACHE_KEY),
  ]);
}

async function recordAuditLog(params: {
  actorUid: string;
  actorRole: string;
  actorIp?: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details?: string;
}): Promise<void> {
  if (hasPostgresConfigured()) {
    try {
      const pool = getPgPool();
      const prevRes = await pool.query<{ entry_hash: string }>(
        `SELECT entry_hash FROM audit_logs ORDER BY created_at DESC LIMIT 1`,
      );
      const prevHash = prevRes.rows[0]?.entry_hash || 'GENESIS';
      const createdAt = new Date().toISOString();
      const entryHash = computeAuditEntryHash({
        prevHash,
        actorUid: params.actorUid,
        action: params.action,
        targetId: params.targetId,
        createdAt,
      });
      const id = `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await pool.query(
        `INSERT INTO audit_logs (
           id, actor_uid, actor_role, actor_ip, action, target_collection,
           target_id, details, prev_hash, entry_hash, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          id,
          params.actorUid,
          params.actorRole,
          params.actorIp || '',
          params.action,
          params.targetCollection,
          params.targetId,
          params.details || '',
          prevHash,
          entryHash,
          createdAt,
        ],
      );
    } catch {
      // Non-blocking audit resilience
    }
    return;
  }
  previewStore.appendAudit(params);
}

async function recordPaymentTransactionEvent(
  tx: Omit<PaymentTransactionRecord, 'id' | 'createdAt'> & {
    id?: string;
    createdAt?: string;
  },
): Promise<void> {
  const nowIso = new Date().toISOString();
  const record: PaymentTransactionRecord = {
    ...tx,
    id: tx.id || `ptx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: tx.createdAt || nowIso,
    updatedAt: tx.updatedAt || nowIso,
  };
  if (hasPostgresConfigured()) {
    try {
      const pool = getPgPool();
      if (record.dedupKey) {
        await pool.query(
          `INSERT INTO payment_transactions (
             id, order_id, order_number, provider, provider_tx_id,
             payment_method, expected_amount_fcfa, confirmed_amount_fcfa,
             currency, status, verification_source, dedup_key, confirmed_at, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           ON CONFLICT (dedup_key) DO UPDATE SET
             status = EXCLUDED.status,
             confirmed_amount_fcfa = COALESCE(EXCLUDED.confirmed_amount_fcfa, payment_transactions.confirmed_amount_fcfa),
             verification_source = EXCLUDED.verification_source,
             confirmed_at = COALESCE(EXCLUDED.confirmed_at, payment_transactions.confirmed_at),
             updated_at = NOW()`,
          [
            record.id,
            record.orderId,
            record.orderNumber,
            record.provider,
            record.providerTxId ?? null,
            record.paymentMethod,
            record.expectedAmountFcfa,
            record.confirmedAmountFcfa ?? null,
            record.currency,
            record.status,
            record.verificationSource,
            record.dedupKey,
            record.confirmedAt ?? null,
            record.createdAt,
            record.updatedAt,
          ],
        );
      } else {
        await pool.query(
          `INSERT INTO payment_transactions (
             id, order_id, order_number, provider, provider_tx_id,
             payment_method, expected_amount_fcfa, confirmed_amount_fcfa,
             currency, status, verification_source, dedup_key, confirmed_at, created_at, updated_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)`,
          [
            record.id,
            record.orderId,
            record.orderNumber,
            record.provider,
            record.providerTxId ?? null,
            record.paymentMethod,
            record.expectedAmountFcfa,
            record.confirmedAmountFcfa ?? null,
            record.currency,
            record.status,
            record.verificationSource,
            null,
            record.confirmedAt ?? null,
            record.createdAt,
            record.updatedAt,
          ],
        );
      }
    } catch {
      // Resilience if migration 0004 pending
    }
    return;
  }
  previewStore.upsertPaymentTransaction(record);
}

async function recordOrderStatusChangeEvent(
  event: Omit<OrderStatusEventRecord, 'id' | 'createdAt'> & {
    id?: string;
    createdAt?: string;
  },
): Promise<void> {
  const record: OrderStatusEventRecord = {
    ...event,
    id: event.id || `ose-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: event.createdAt || new Date().toISOString(),
  };
  if (hasPostgresConfigured()) {
    try {
      await getPgPool().query(
        `INSERT INTO order_status_events (
           id, order_id, order_number, shop_ids, pickup_point_id,
           previous_status, new_status, origin, actor_uid, actor_role,
           reason, payment_status_at_event, created_at
         ) VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
        [
          record.id,
          record.orderId,
          record.orderNumber,
          JSON.stringify(record.shopIds ?? []),
          record.pickupPointId ?? null,
          record.previousStatus ?? null,
          record.newStatus,
          record.origin,
          record.actorUid ?? null,
          record.actorRole ?? null,
          record.reason ?? null,
          record.paymentStatusAtEvent ?? null,
          record.createdAt,
        ],
      );
    } catch {
      // Resilience if migration 0004 pending
    }
    return;
  }
  previewStore.appendOrderStatusEvent(record);
}

async function createRefundRecordEntry(params: {
  order: Pick<
    OrderConfirmation,
    'id' | 'orderNumber' | 'totalFcfa' | 'fedapayTransactionId' | 'paymentStatus'
  >;
  refundType: 'total' | 'partial';
  requestedFcfa: number;
  reason: string;
  status: 'requested' | 'approved' | 'rejected' | 'executed';
  actorUid: string;
  actorRole: string;
  providerRefundRef?: string;
}): Promise<RefundRecord> {
  const nowIso = new Date().toISOString();
  const refundId = `rmb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const isValidated = params.status === 'approved' || params.status === 'executed' || params.status === 'rejected';
  const isExecuted = params.status === 'executed';
  const refund: RefundRecord = {
    id: refundId,
    orderId: params.order.id || params.order.orderNumber,
    orderNumber: params.order.orderNumber,
    paymentTxId: params.order.fedapayTransactionId,
    refundType: params.refundType,
    reason: params.reason,
    initialPaidFcfa: params.order.totalFcfa,
    requestedFcfa: params.requestedFcfa,
    executedFcfa: isExecuted ? params.requestedFcfa : 0,
    currency: 'FCFA',
    status: params.status,
    requestedByUid: params.actorUid,
    requestedByRole: params.actorRole,
    validatedByUid: isValidated ? params.actorUid : undefined,
    validatedAt: isValidated ? nowIso : undefined,
    executedAt: isExecuted ? nowIso : undefined,
    providerRefundRef: params.providerRefundRef,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const evt: RefundValidationEventRecord = {
    id: `rve-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    refundId,
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    action: params.status === 'executed' ? 'executed' : params.status === 'approved' ? 'approved' : params.status === 'rejected' ? 'rejected' : 'requested',
    previousStatus: null,
    newStatus: params.status,
    reason: params.reason,
    createdAt: nowIso,
  };

  if (hasPostgresConfigured()) {
    const pool = getPgPool();
    await pool
      .query(
        `INSERT INTO refund_records (
           id, order_id, order_number, payment_tx_id, refund_type, reason,
           initial_paid_fcfa, requested_fcfa, executed_fcfa, currency, status,
           requested_by_uid, requested_by_role, validated_by_uid, validated_at,
           executed_at, provider_refund_ref, created_at, updated_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)`,
        [
          refund.id,
          refund.orderId,
          refund.orderNumber,
          refund.paymentTxId ?? null,
          refund.refundType,
          refund.reason ?? null,
          refund.initialPaidFcfa,
          refund.requestedFcfa,
          refund.executedFcfa,
          refund.currency,
          refund.status,
          refund.requestedByUid ?? null,
          refund.requestedByRole ?? null,
          refund.validatedByUid ?? null,
          refund.validatedAt ?? null,
          refund.executedAt ?? null,
          refund.providerRefundRef ?? null,
          refund.createdAt,
          refund.updatedAt,
        ],
      )
      .catch(() => {});
    await pool
      .query(
        `INSERT INTO refund_validation_events (
           id, refund_id, actor_uid, actor_role, action, previous_status, new_status, reason, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          evt.id,
          evt.refundId,
          evt.actorUid ?? null,
          evt.actorRole,
          evt.action,
          evt.previousStatus ?? null,
          evt.newStatus,
          evt.reason ?? null,
          evt.createdAt,
        ],
      )
      .catch(() => {});
    return refund;
  }

  previewStore.refundRecords.unshift(refund);
  previewStore.refundValidationEvents.push(evt);
  return refund;
}

async function loadAdminReportDataset(): Promise<AdminReportSourceDataset> {
  if (hasPostgresConfigured()) {
    const pool = getPgPool();
    const [ordersR, shopsR, payoutsR, txR, eventsR, refundsR, rveR, commR] =
      await Promise.all([
        pool.query<OrderConfirmation>(
          `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                  seller_uids AS "sellerUids", shop_ids AS "shopIds",
                  customer_name AS "customerName", phone, city, address,
                  delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                  payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                  fulfillment_status AS "fulfillmentStatus",
                  fedapay_transaction_id AS "fedapayTransactionId",
                  subtotal_fcfa AS "subtotalFcfa", shipping_fcfa AS "shippingFcfa",
                  total_fcfa AS "totalFcfa", item_count AS "itemCount",
                  estimated_delivery AS "estimatedDelivery", items,
                  created_at AS "createdAt", updated_at AS "updatedAt"
           FROM orders ORDER BY created_at DESC LIMIT 2000`,
        ),
        pool.query<Shop>(
          `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8,
                  review_count AS "reviewCount", specialty, description,
                  verified, status, delivery_fee_fcfa AS "deliveryFeeFcfa",
                  free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa"
           FROM shops`,
        ),
        pool
          .query<PayoutRequest>(
            `SELECT id, shop_id AS "shopId", owner_uid AS "ownerUid",
                    amount_fcfa AS "amountFcfa", provider, status,
                    external_ref AS "externalRef", confirmed_at AS "confirmedAt",
                    note, created_at AS "createdAt", updated_at AS "updatedAt"
             FROM payout_requests ORDER BY created_at DESC LIMIT 2000`,
          )
          .catch(() =>
            pool.query<PayoutRequest>(
              `SELECT id, shop_id AS "shopId", owner_uid AS "ownerUid",
                      amount_fcfa AS "amountFcfa", provider, status,
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM payout_requests ORDER BY created_at DESC LIMIT 2000`,
            ),
          ),
        pool
          .query<PaymentTransactionRecord>(
            `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                    provider, provider_tx_id AS "providerTxId",
                    payment_method AS "paymentMethod",
                    expected_amount_fcfa AS "expectedAmountFcfa",
                    confirmed_amount_fcfa AS "confirmedAmountFcfa",
                    currency, status, verification_source AS "verificationSource",
                    dedup_key AS "dedupKey", confirmed_at AS "confirmedAt",
                    created_at AS "createdAt", updated_at AS "updatedAt"
             FROM payment_transactions ORDER BY created_at DESC LIMIT 5000`,
          )
          .catch(() => ({ rows: [] as PaymentTransactionRecord[] })),
        pool
          .query<OrderStatusEventRecord>(
            `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                    shop_ids AS "shopIds", pickup_point_id AS "pickupPointId",
                    previous_status AS "previousStatus", new_status AS "newStatus",
                    origin, actor_uid AS "actorUid", actor_role AS "actorRole",
                    reason, payment_status_at_event AS "paymentStatusAtEvent",
                    created_at AS "createdAt"
             FROM order_status_events ORDER BY created_at ASC LIMIT 5000`,
          )
          .catch(() => ({ rows: [] as OrderStatusEventRecord[] })),
        pool
          .query<RefundRecord>(
            `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                    payment_tx_id AS "paymentTxId", refund_type AS "refundType",
                    reason, initial_paid_fcfa AS "initialPaidFcfa",
                    requested_fcfa AS "requestedFcfa", executed_fcfa AS "executedFcfa",
                    currency, status, requested_by_uid AS "requestedByUid",
                    requested_by_role AS "requestedByRole",
                    validated_by_uid AS "validatedByUid", validated_at AS "validatedAt",
                    executed_at AS "executedAt", provider_refund_ref AS "providerRefundRef",
                    pdf_notice_ref AS "pdfNoticeRef",
                    created_at AS "createdAt", updated_at AS "updatedAt"
             FROM refund_records ORDER BY created_at DESC LIMIT 2000`,
          )
          .catch(() => ({ rows: [] as RefundRecord[] })),
        pool
          .query<RefundValidationEventRecord>(
            `SELECT id, refund_id AS "refundId", actor_uid AS "actorUid",
                    actor_role AS "actorRole", action,
                    previous_status AS "previousStatus", new_status AS "newStatus",
                    reason, created_at AS "createdAt"
             FROM refund_validation_events ORDER BY created_at ASC LIMIT 5000`,
          )
          .catch(() => ({ rows: [] as RefundValidationEventRecord[] })),
        pool
          .query<CommissionAllocationRecord>(
            `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                    shop_id AS "shopId", payment_tx_id AS "paymentTxId",
                    base_amount_fcfa AS "baseAmountFcfa",
                    rate_applied_label AS "rateAppliedLabel",
                    commission_initial_fcfa AS "commissionInitialFcfa",
                    adjustment_fcfa AS "adjustmentFcfa",
                    commission_net_fcfa AS "commissionNetFcfa",
                    currency, status, attributed_at AS "attributedAt",
                    collected_at AS "collectedAt", note
             FROM commission_allocations ORDER BY attributed_at DESC LIMIT 5000`,
          )
          .catch(() => ({ rows: [] as CommissionAllocationRecord[] })),
      ]);

    return {
      orders: ordersR.rows,
      shops: shopsR.rows,
      payouts: payoutsR.rows,
      paymentTransactions: txR.rows,
      orderStatusEvents: eventsR.rows,
      refundRecords: refundsR.rows,
      refundValidationEvents: rveR.rows,
      commissionAllocations: commR.rows,
    };
  }

  return {
    orders: Array.from(previewStore.orders.values()),
    shops: Array.from(previewStore.shops.values()),
    payouts: Array.from(previewStore.payouts.values()),
    paymentTransactions: [...previewStore.paymentTransactions],
    orderStatusEvents: [...previewStore.orderStatusEvents],
    refundRecords: [...previewStore.refundRecords],
    refundValidationEvents: [...previewStore.refundValidationEvents],
    commissionAllocations: [...previewStore.commissionAllocations],
  };
}

async function grantDeliveryLoyaltyPoints(params: {
  buyerUid?: string;
  orderId: string;
  orderNumber: string;
  totalFcfa: number;
}): Promise<void> {
  if (!params.buyerUid || params.totalFcfa <= 0) return;
  const pointsEarned = Math.max(5, Math.floor(params.totalFcfa / 1000));
  const entryId = `loy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const reason = `Commande livrée ${params.orderNumber}`;

  if (hasPostgresConfigured()) {
    try {
      const pool = getPgPool();
      const already = await pool.query<{ loyalty_points_earned: number }>(
        `SELECT loyalty_points_earned FROM orders WHERE id = $1 LIMIT 1`,
        [params.orderId],
      );
      if ((already.rows[0]?.loyalty_points_earned ?? 0) > 0) return;
      await pool.query(
        `UPDATE orders SET loyalty_points_earned = $2 WHERE id = $1`,
        [params.orderId, pointsEarned],
      );
      await pool.query(
        `UPDATE users SET loyalty_points = loyalty_points + $2 WHERE id = $1`,
        [params.buyerUid, pointsEarned],
      );
      await pool.query(
        `INSERT INTO loyalty_ledger (id, uid, order_id, points_delta, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [entryId, params.buyerUid, params.orderId, pointsEarned, reason],
      );
    } catch {
      // Ignore transient error
    }
    return;
  }

  const order = previewStore.orders.get(params.orderId);
  if (order && (order.loyaltyPointsEarned ?? 0) > 0) return;
  if (order) {
    previewStore.orders.set(params.orderId, {
      ...order,
      loyaltyPointsEarned: pointsEarned,
    });
  }
  const buyer = previewStore.users.get(params.buyerUid);
  if (buyer) {
    previewStore.users.set(params.buyerUid, {
      ...buyer,
      loyaltyPoints: (buyer.loyaltyPoints ?? 0) + pointsEarned,
    });
  }
  previewStore.loyaltyLedger.unshift({
    id: entryId,
    uid: params.buyerUid,
    orderId: params.orderId,
    pointsDelta: pointsEarned,
    reason,
    createdAt: new Date().toISOString(),
  });
}

async function performUserAnonymization(params: {
  targetUid: string;
  actorUid: string;
  actorRole: string;
  actorIp?: string;
}): Promise<{ ok: boolean; error?: string; status?: number }> {
  const shortHash = crypto
    .createHash('sha256')
    .update(params.targetUid)
    .digest('hex')
    .slice(0, 10);
  const anonymizedEmail = `anonymized-${shortHash}@anonymized.goma.local`;

  if (hasPostgresConfigured()) {
    const pool = getPgPool();
    const res = await pool.query<{ email: string | null; role: string }>(
      `SELECT email, role FROM users WHERE id = $1 LIMIT 1`,
      [params.targetUid],
    );
    const row = res.rows[0];
    if (!row) {
      return { ok: false, status: 404, error: 'Compte introuvable.' };
    }
    if (row.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return {
        ok: false,
        status: 403,
        error: 'Le compte Super Admin principal ne peut pas être anonymisé.',
      };
    }

    await pool.query(
      `UPDATE users
       SET email = $2,
           password_hash = NULL,
           full_name = 'Compte anonymisé',
           phone = '',
           address = '',
           status = 'anonymized',
           is_premium = FALSE,
           updated_at = NOW()
       WHERE id = $1`,
      [params.targetUid, anonymizedEmail],
    );
    await pool.query(
      `UPDATE orders
       SET customer_name = 'Client anonymisé',
           phone = '••••',
           address = 'Données effacées (APDP)'
       WHERE buyer_uid = $1`,
      [params.targetUid],
    );
    await pool.query(`DELETE FROM wishlists WHERE uid = $1`, [params.targetUid]);
    await pool.query(`DELETE FROM dressing_profiles WHERE uid = $1`, [
      params.targetUid,
    ]);
  } else {
    const target = previewStore.users.get(params.targetUid);
    if (!target) {
      return { ok: false, status: 404, error: 'Compte introuvable.' };
    }
    if (target.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL) {
      return {
        ok: false,
        status: 403,
        error: 'Le compte Super Admin principal ne peut pas être anonymisé.',
      };
    }
    previewStore.users.set(params.targetUid, {
      ...target,
      email: anonymizedEmail,
      passwordHash: undefined,
      fullName: 'Compte anonymisé',
      phone: '',
      address: '',
      status: 'anonymized',
      isPremium: false,
      updatedAt: new Date().toISOString(),
    });
    for (const [id, order] of previewStore.orders.entries()) {
      if (order.buyerUid === params.targetUid) {
        previewStore.orders.set(id, {
          ...order,
          customerName: 'Client anonymisé',
          phone: '••••',
          address: 'Données effacées (APDP)',
        });
      }
    }
    previewStore.wishlists.delete(params.targetUid);
    previewStore.dressingProfiles.delete(params.targetUid);
  }

  await recordAuditLog({
    actorUid: params.actorUid,
    actorRole: params.actorRole,
    actorIp: params.actorIp,
    action: 'gdpr_account_anonymized',
    targetCollection: 'users',
    targetId: params.targetUid,
    details: 'Anonymisation APDP / conservation légale commandes',
  });

  return { ok: true };
}

export function createMarketplaceRouter(): Router {
  const router = Router();
  const authLimiter = createRateLimiter({
    bucket: 'auth',
    maxRequests: 25,
    windowSeconds: 60,
  });
  const writeLimiter = createRateLimiter({
    bucket: 'writes',
    maxRequests: 45,
    windowSeconds: 60,
  });

  // ===========================================================================
  // AUTHENTIFICATION AUTONOME JWT, FORCE-BRUTE LOCK & SESSIONS (V1 RBAC)
  // ===========================================================================
  router.post('/auth/register', authLimiter, async (req, res) => {
    const parsed = AuthRegisterSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const { email, password, fullName, phone, city, rememberMe } = parsed.data;
    const normalizedEmail = email.toLowerCase();
    const isBootstrapSuper = normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL;
    const role = isBootstrapSuper ? 'super_admin' : 'buyer';
    const permissionLevel: AdminPermissionLevel = isBootstrapSuper ? 0 : 5;
    const passwordHash = hashPassword(password);
    const uid = `usr-${crypto.randomUUID()}`;
    const nowIso = new Date().toISOString();

    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const existing = await pool.query<{ id: string }>(
        'SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1',
        [normalizedEmail],
      );
      if (existing.rows.length > 0) {
        res.status(409).json({
          error: 'Un compte existe déjà avec cette adresse e-mail.',
        });
        return;
      }

      await pool.query(
        `INSERT INTO users (
           id, email, password_hash, full_name, phone, city,
           provider, role, permission_level, status, is_premium, loyalty_points
         ) VALUES ($1, $2, $3, $4, $5, $6, 'email', $7, $8, 'active', $9, 0)`,
        [
          uid,
          normalizedEmail,
          passwordHash,
          fullName,
          phone,
          city,
          role,
          permissionLevel,
          isBootstrapSuper,
        ],
      );
    } else {
      if (previewStore.findUserByEmail(normalizedEmail)) {
        res.status(409).json({
          error: 'Un compte existe déjà avec cette adresse e-mail.',
        });
        return;
      }
      const record: StoredUserRecord = {
        id: uid,
        email: normalizedEmail,
        passwordHash,
        fullName,
        phone,
        city,
        address: '',
        provider: 'email',
        role,
        permissionLevel,
        status: 'active',
        isPremium: isBootstrapSuper,
        loyaltyPoints: 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      previewStore.users.set(uid, record);
    }

    const { token } = await signAutonomousJwt({
      sub: uid,
      email: normalizedEmail,
      role,
      permissionLevel,
      fullName,
      isPremium: isBootstrapSuper,
      rememberMe,
    });

    await recordAuditLog({
      actorUid: uid,
      actorRole: role,
      actorIp: req.ip,
      action: 'auth_registered',
      targetCollection: 'users',
      targetId: uid,
    });

    res.status(201).json({
      token,
      user: {
        id: uid,
        fullName,
        phone,
        email: normalizedEmail,
        city,
        address: '',
        provider: 'email',
        role,
        permissionLevel,
        status: 'active',
        isPremium: isBootstrapSuper,
        loyaltyPoints: 0,
        rememberMe,
        createdAt: nowIso,
      },
    });
  });

  router.post('/auth/login', authLimiter, async (req, res) => {
    const parsed = AuthLoginSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const { email, password, rememberMe } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    const lockRemaining = await redisService.getLoginLockRemainingSeconds(
      normalizedEmail,
    );
    if (lockRemaining > 0) {
      const minutes = Math.max(1, Math.ceil(lockRemaining / 60));
      res.status(423).json({
        error: `Compte temporairement verrouillé suite à plusieurs échecs. Réessayez dans ${minutes} min.`,
        lockRemainingSeconds: lockRemaining,
      });
      return;
    }

    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const rowRes = await pool.query<{
        id: string;
        email: string;
        password_hash?: string;
        full_name: string;
        phone: string;
        city: string;
        address: string;
        provider: 'google' | 'email' | 'phone';
        role: Exclude<StoredUserRecord['role'], 'visitor'>;
        permission_level: number | null;
        status: StoredUserRecord['status'];
        shop_id?: string | null;
        is_premium: boolean | null;
        loyalty_points: number | null;
        relay_point_id: string | null;
        created_at: string;
      }>(
        `SELECT id, email, password_hash, full_name, phone, city, address, provider,
                role, permission_level, status, shop_id, is_premium, loyalty_points,
                relay_point_id, created_at
         FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [normalizedEmail],
      );
      const user = rowRes.rows[0];
      if (!user || !user.password_hash || !verifyPassword(password, user.password_hash)) {
        const failInfo = await redisService.recordLoginFailure(
          normalizedEmail,
          computeBruteForceLockSeconds,
        );
        if (failInfo.lockSeconds > 0) {
          res.status(423).json({
            error: `Trop de tentatives infructueuses. Compte verrouillé pendant ${Math.round(failInfo.lockSeconds / 60)} min.`,
            lockRemainingSeconds: failInfo.lockSeconds,
          });
          return;
        }
        res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
        return;
      }
      if (user.status === 'suspended') {
        res.status(403).json({ error: 'Ce compte est suspendu.' });
        return;
      }
      if (user.status === 'anonymized') {
        res.status(403).json({ error: 'Ce compte a été anonymisé.' });
        return;
      }

      await redisService.clearLoginFailures(normalizedEmail);

      const finalRole =
        normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL
          ? 'super_admin'
          : user.role;
      const permissionLevel = resolvePermissionLevel(
        finalRole,
        user.permission_level,
        user.email,
      );
      const isPremium = Boolean(user.is_premium);
      const ttlSeconds = rememberMe === false ? 43200 : 1209600;
      const { token, jti } = await signAutonomousJwt({
        sub: user.id,
        email: user.email,
        role: finalRole,
        permissionLevel,
        fullName: user.full_name,
        isPremium,
        relayPointId: user.relay_point_id ?? undefined,
        rememberMe,
      });

      let sessionNotice: string | undefined;
      if (finalRole === 'vendor' || finalRole === 'relay_operator') {
        const sess = await redisService.registerUserSessionJti({
          uid: user.id,
          jti,
          maxConcurrent: 2,
          ttlSeconds,
        });
        if (sess.revokedOldCount > 0) {
          sessionNotice =
            'Une session antérieure a été déconnectée (limite de 2 sessions simultanées).';
        }
      }

      res.json({
        token,
        ...(sessionNotice ? { sessionNotice } : {}),
        user: {
          id: user.id,
          fullName: user.full_name,
          phone: user.phone || '',
          email: user.email,
          city: user.city || 'Cotonou',
          address: user.address || '',
          provider: user.provider,
          role: finalRole,
          permissionLevel,
          status: user.status,
          shopId: user.shop_id ?? undefined,
          isPremium,
          loyaltyPoints: user.loyalty_points ?? 0,
          relayPointId: user.relay_point_id ?? undefined,
          rememberMe,
          createdAt: user.created_at,
        },
      });
      return;
    }

    const stored = previewStore.findUserByEmail(normalizedEmail);
    if (!stored || !stored.passwordHash || !verifyPassword(password, stored.passwordHash)) {
      const failInfo = await redisService.recordLoginFailure(
        normalizedEmail,
        computeBruteForceLockSeconds,
      );
      if (failInfo.lockSeconds > 0) {
        res.status(423).json({
          error: `Trop de tentatives infructueuses. Compte verrouillé pendant ${Math.round(failInfo.lockSeconds / 60)} min.`,
          lockRemainingSeconds: failInfo.lockSeconds,
        });
        return;
      }
      res.status(401).json({ error: 'E-mail ou mot de passe incorrect.' });
      return;
    }
    if (stored.status === 'suspended') {
      res.status(403).json({ error: 'Ce compte est suspendu.' });
      return;
    }
    if (stored.status === 'anonymized') {
      res.status(403).json({ error: 'Ce compte a été anonymisé.' });
      return;
    }

    await redisService.clearLoginFailures(normalizedEmail);

    const ttlSeconds = rememberMe === false ? 43200 : 1209600;
    const finalRole =
      normalizedEmail === BOOTSTRAP_SUPER_ADMIN_EMAIL
        ? 'super_admin'
        : stored.role;
    const permissionLevel = resolvePermissionLevel(
      finalRole,
      stored.permissionLevel,
      stored.email,
    );
    const { token, jti } = await signAutonomousJwt({
      sub: stored.id,
      email: stored.email,
      role: finalRole,
      permissionLevel,
      fullName: stored.fullName,
      isPremium: stored.isPremium,
      relayPointId: stored.relayPointId,
      rememberMe,
    });

    let sessionNotice: string | undefined;
    if (finalRole === 'vendor' || finalRole === 'relay_operator') {
      const sess = await redisService.registerUserSessionJti({
        uid: stored.id,
        jti,
        maxConcurrent: 2,
        ttlSeconds,
      });
      if (sess.revokedOldCount > 0) {
        sessionNotice =
          'Une session antérieure a été déconnectée (limite de 2 sessions simultanées).';
      }
    }

    res.json({
      token,
      ...(sessionNotice ? { sessionNotice } : {}),
      user: previewStore.toUserSession(stored, rememberMe),
    });
  });

  // Comptes de test isolés RBAC — strictement limités à l'aperçu dev/staging sans BDD
  const resolveDevTestAllowed = (req: {
    get: (name: string) => string | undefined;
    hostname?: string;
  }) => {
    const forwardedHost = (req.get('x-forwarded-host') || req.get('host') || req.hostname || '')
      .split(',')[0]
      .trim();
    return isDevTestAccessAllowed({
      nodeEnv: serverEnv.NODE_ENV,
      hasDatabase: hasPostgresConfigured(),
      requestHost: forwardedHost,
      appUrl: serverEnv.APP_URL,
    });
  };

  router.get('/auth/dev-accounts', (req, res) => {
    if (!resolveDevTestAllowed(req)) {
      res.json({ enabled: false, accounts: [] });
      return;
    }
    res.json({
      enabled: true,
      accounts: DEV_TEST_ACCOUNT_SEEDS.map((acc) => ({
        id: acc.id,
        email: acc.email,
        fullName: acc.fullName,
        role: acc.role,
        roleLabel: acc.roleLabel,
        permissionLevel: acc.permissionLevel,
        city: acc.city,
        description: acc.description,
      })),
    });
  });

  router.post('/auth/dev-login', authLimiter, async (req, res) => {
    if (!resolveDevTestAllowed(req)) {
      res.status(403).json({
        error: 'Les comptes de test dev sont désactivés en production ou avec base active.',
      });
      return;
    }

    const parsed = z
      .object({ accountId: z.string().trim().min(2).max(60) })
      .safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const descriptor = findDevTestAccountById(parsed.data.accountId);
    if (!descriptor) {
      res.status(404).json({ error: 'Compte de test introuvable.' });
      return;
    }

    let stored = previewStore.users.get(descriptor.id);
    if (!stored) {
      const nowIso = new Date().toISOString();
      stored = {
        id: descriptor.id,
        email: descriptor.email,
        fullName: descriptor.fullName,
        phone: descriptor.phone,
        city: descriptor.city,
        address: descriptor.address,
        provider: 'email',
        role: descriptor.role,
        permissionLevel: descriptor.permissionLevel,
        status: 'active',
        shopId: descriptor.shopId,
        relayPointId: descriptor.relayPointId,
        isPremium: descriptor.isPremium,
        loyaltyPoints: descriptor.role === 'buyer' ? 120 : 0,
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      previewStore.users.set(stored.id, stored);
    }

    const permissionLevel = resolvePermissionLevel(
      stored.role,
      stored.permissionLevel,
      stored.email,
    );
    const { token, jti } = await signAutonomousJwt({
      sub: stored.id,
      email: stored.email,
      role: stored.role,
      permissionLevel,
      fullName: stored.fullName,
      isPremium: stored.isPremium,
      relayPointId: stored.relayPointId,
      rememberMe: true,
    });

    if (stored.role === 'vendor' || stored.role === 'relay_operator') {
      await redisService.registerUserSessionJti({
        uid: stored.id,
        jti,
        maxConcurrent: 2,
        ttlSeconds: 1209600,
      });
    }

    await recordAuditLog({
      actorUid: stored.id,
      actorRole: stored.role,
      actorIp: req.ip,
      action: 'dev_test_login',
      targetCollection: 'users',
      targetId: stored.id,
      details: `Connexion compte test dev (${stored.role})`,
    });

    res.json({
      token,
      user: previewStore.toUserSession(stored, true),
    });
  });

  router.post('/auth/logout', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = req.actor!;
    if (actor.jti) {
      await redisService.revokeTokenJti(actor.jti);
    }
    await recordAuditLog({
      actorUid: actor.uid,
      actorRole: actor.role,
      actorIp: req.ip,
      action: 'auth_logout',
      targetCollection: 'users',
      targetId: actor.uid,
    });
    res.json({ ok: true });
  });

  const handleGetMe = async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.actor!;
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const rowRes = await pool.query<{
        id: string;
        full_name: string;
        phone: string;
        email: string | null;
        city: string;
        address: string;
        provider: 'google' | 'email' | 'phone';
        role: Exclude<StoredUserRecord['role'], 'visitor'>;
        permission_level: number | null;
        status: StoredUserRecord['status'];
        shop_id: string | null;
        is_premium: boolean | null;
        loyalty_points: number | null;
        relay_point_id: string | null;
        created_at: string;
      }>(
        `SELECT id, full_name, phone, email, city, address, provider, role,
                permission_level, status, shop_id, is_premium, loyalty_points,
                relay_point_id, created_at
         FROM users WHERE id = $1 LIMIT 1`,
        [actor.uid],
      );
      const row = rowRes.rows[0];
      if (!row) {
        res.status(404).json({ error: 'Profil utilisateur introuvable.' });
        return;
      }
      res.json({
        user: {
          id: row.id,
          fullName: row.full_name,
          phone: row.phone,
          email: row.email ?? actor.email,
          city: row.city,
          address: row.address,
          provider: row.provider,
          role: actor.role,
          permissionLevel: actor.permissionLevel,
          status: row.status,
          shopId: row.shop_id ?? undefined,
          isPremium: Boolean(row.is_premium),
          loyaltyPoints: row.loyalty_points ?? 0,
          relayPointId: row.relay_point_id ?? undefined,
          rememberMe: true,
          createdAt: row.created_at,
        },
      });
      return;
    }

    const stored = previewStore.users.get(actor.uid);
    if (!stored) {
      res.status(404).json({ error: 'Profil introuvable.' });
      return;
    }
    res.json({ user: previewStore.toUserSession(stored, true) });
  };

  router.get('/auth/me', requireAuth, handleGetMe);
  router.get('/users/me', requireAuth, handleGetMe);

  const handleUpdateProfile = async (
    req: AuthenticatedRequest,
    res: Response,
  ) => {
    const parsed = UpdateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const actor = req.actor!;
    const { fullName, phone, city, address } = parsed.data;

    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `UPDATE users SET full_name = $2, phone = $3, city = $4, address = $5, updated_at = NOW()
         WHERE id = $1`,
        [actor.uid, fullName, phone, city, address],
      );
    } else {
      const existing = previewStore.users.get(actor.uid);
      if (existing) {
        previewStore.users.set(actor.uid, {
          ...existing,
          fullName,
          phone,
          city,
          address,
          updatedAt: new Date().toISOString(),
        });
      }
    }

    res.json({ ok: true });
  };

  router.put('/auth/profile', requireAuth, handleUpdateProfile);
  router.put('/users/me', requireAuth, handleUpdateProfile);

  // Export APDP / RGPD personnel
  router.get('/users/me/export', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = req.actor!;
    let payload: Record<string, unknown> = {};

    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const [userR, dressR, wishR, ordR, revR, repR, subR, loyR] =
        await Promise.all([
          pool.query(
            `SELECT id, email, full_name AS "fullName", phone, city, address,
                    provider, role, permission_level AS "permissionLevel",
                    status, is_premium AS "isPremium", loyalty_points AS "loyaltyPoints",
                    created_at AS "createdAt"
             FROM users WHERE id = $1 LIMIT 1`,
            [actor.uid],
          ),
          pool.query(`SELECT * FROM dressing_profiles WHERE uid = $1 LIMIT 1`, [
            actor.uid,
          ]),
          pool.query(`SELECT product_ids FROM wishlists WHERE uid = $1 LIMIT 1`, [
            actor.uid,
          ]),
          pool.query(
            `SELECT id, order_number AS "orderNumber", total_fcfa AS "totalFcfa",
                    payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                    delivery_mode AS "deliveryMode", created_at AS "createdAt"
             FROM orders WHERE buyer_uid = $1 ORDER BY created_at DESC`,
            [actor.uid],
          ),
          pool.query(
            `SELECT id, product_id AS "productId", rating, comment, created_at AS "createdAt"
             FROM product_reviews WHERE buyer_uid = $1 ORDER BY created_at DESC`,
            [actor.uid],
          ),
          pool.query(
            `SELECT id, order_id AS "orderId", product_id AS "productId", message, status,
                    vendor_reply AS "vendorReply", created_at AS "createdAt"
             FROM confusion_reports WHERE buyer_uid = $1 ORDER BY created_at DESC`,
            [actor.uid],
          ),
          pool.query(`SELECT * FROM subscriptions WHERE uid = $1 LIMIT 1`, [
            actor.uid,
          ]),
          pool.query(
            `SELECT id, order_id AS "orderId", points_delta AS "pointsDelta", reason,
                    created_at AS "createdAt"
             FROM loyalty_ledger WHERE uid = $1 ORDER BY created_at DESC`,
            [actor.uid],
          ),
        ]);

      payload = {
        exportedAt: new Date().toISOString(),
        regulation: 'Loi N°2017-20 / APDP Bénin & RGPD',
        profile: userR.rows[0] ?? null,
        dressingProfile: dressR.rows[0] ?? null,
        wishlistProductIds: wishR.rows[0]?.product_ids ?? [],
        orders: ordR.rows,
        reviews: revR.rows,
        confusionReports: repR.rows,
        subscription: subR.rows[0] ?? null,
        loyaltyLedger: loyR.rows,
      };
    } else {
      const user = previewStore.users.get(actor.uid);
      payload = {
        exportedAt: new Date().toISOString(),
        regulation: 'Loi N°2017-20 / APDP Bénin & RGPD',
        profile: user ? previewStore.toUserSession(user, true) : null,
        dressingProfile: previewStore.dressingProfiles.get(actor.uid) ?? null,
        wishlistProductIds: previewStore.wishlists.get(actor.uid) ?? [],
        orders: Array.from(previewStore.orders.values()).filter(
          (o) => o.buyerUid === actor.uid,
        ),
        reviews: Array.from(previewStore.reviews.values())
          .flat()
          .filter((r) => r.buyerUid === actor.uid),
        confusionReports: previewStore.confusionReports.filter(
          (r) => r.buyerUid === actor.uid,
        ),
        subscription: previewStore.subscriptions.get(actor.uid) ?? null,
        loyaltyLedger: previewStore.loyaltyLedger.filter(
          (l) => l.uid === actor.uid,
        ),
      };
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorRole: actor.role,
      actorIp: req.ip,
      action: 'gdpr_data_exported',
      targetCollection: 'users',
      targetId: actor.uid,
    });

    res.json(payload);
  });

  // Anonymisation APDP auto-service (conservation légale des factures)
  router.post(
    '/users/me/anonymize',
    requireAuth,
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const result = await performUserAnonymization({
        targetUid: actor.uid,
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
      });
      if (!result.ok) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      if (actor.jti) {
        await redisService.revokeTokenJti(actor.jti);
      }
      res.json({
        ok: true,
        message: 'Votre compte a été anonymisé conformément aux règles APDP.',
      });
    },
  );

  // ===========================================================================
  // BANNIÈRES PUBLIQUES, CATALOGUE, EARLY-ACCESS PREMIUM & GÉOLOCALISATION
  // ===========================================================================
  router.get('/banners', async (_req, res) => {
    if (hasPostgresConfigured()) {
      try {
        const result = await getPgPool().query<BannerItem>(
          `SELECT id, title, subtitle, cta_label AS "ctaLabel",
                  target_url AS "targetUrl", active, created_at AS "createdAt"
           FROM banners WHERE active = TRUE ORDER BY created_at DESC LIMIT 12`,
        );
        res.json({ banners: result.rows });
        return;
      } catch {
        // Fallback if migration pending
      }
    }
    res.json({
      banners: previewStore.banners.filter((b) => b.active),
    });
  });

  router.get('/products', optionalAuthMiddleware, async (req: AuthenticatedRequest, res) => {
    const parsed = ProductFilterQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const q = parsed.data;
    const actor = req.actor;
    const canSeeEarlyAccess = Boolean(
      actor &&
        (actor.isPremium ||
          actor.role === 'admin' ||
          actor.role === 'super_admin' ||
          actor.role === 'vendor'),
    );

    const isUnfiltered =
      !q.condition &&
      !q.segment &&
      !q.filter &&
      !q.q &&
      !q.shopId &&
      !q.color &&
      q.pmin === undefined &&
      q.pmax === undefined &&
      q.stock === undefined &&
      q.lat === undefined &&
      q.lng === undefined &&
      !q.sort;

    if (isUnfiltered && !canSeeEarlyAccess) {
      const cached = await redisService.getJson<Product[]>(PRODUCTS_CACHE_KEY);
      if (cached) {
        res.json({ products: cached.filter((p) => !p.isEarlyAccess), cached: true });
        return;
      }
    }

    if (hasPostgresConfigured()) {
      const sql = buildProductsFilterQuery({
        condition: q.condition,
        segment: q.segment,
        filter: q.filter,
        q: q.q,
        shopId: q.shopId,
        color: q.color,
        pmin: q.pmin,
        pmax: q.pmax,
        inStockOnly: q.stock === true || q.stock === 'true' || q.stock === '1',
        lat: q.lat,
        lng: q.lng,
        radiusKm: q.radiusKm,
        sort: q.sort,
      });
      const result = await getPgPool().query(sql.text, sql.values);
      const products = result.rows
        .map((row) => normalizeProduct({ ...(row as Product), reviews: [] }))
        .filter((p) => !p.isEarlyAccess || canSeeEarlyAccess);

      if (isUnfiltered && !canSeeEarlyAccess) {
        await redisService.setJson(PRODUCTS_CACHE_KEY, products, 60);
      }
      res.json({ products, cached: false });
      return;
    }

    const allPublished = Array.from(previewStore.products.values()).filter(
      (p) =>
        (p.status ?? 'published') === 'published' &&
        (!p.isEarlyAccess ||
          canSeeEarlyAccess ||
          (actor && p.ownerUid === actor.uid)),
    );
    const shops = Array.from(previewStore.shops.values());
    const filtered = isUnfiltered
      ? allPublished
      : filterAndSortProducts(allPublished, {
          condition: q.condition ?? 'all',
          segment: q.segment ?? 'Tous',
          filter: q.filter ?? 'all',
          query: q.q ?? '',
          shopId: q.shopId,
          color: q.color ?? 'all',
          minPriceFcfa: q.pmin,
          maxPriceFcfa: q.pmax,
          inStockOnly: q.stock === true || q.stock === 'true' || q.stock === '1',
          userCoords:
            typeof q.lat === 'number' && typeof q.lng === 'number'
              ? { lat: q.lat, lng: q.lng }
              : null,
          maxDistanceKm: q.radiusKm,
          shops,
          sortBy: q.sort ?? 'featured',
        });

    if (isUnfiltered && !canSeeEarlyAccess) {
      await redisService.setJson(PRODUCTS_CACHE_KEY, filtered, 60);
    }
    res.json({ products: filtered, cached: false });
  });

  // Catalogue Ventes Privées / Early-Access (Strictement Premium ou Admin)
  router.get('/products/early-access', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = req.actor!;
    if (
      !actor.isPremium &&
      actor.role !== 'admin' &&
      actor.role !== 'super_admin'
    ) {
      res.status(403).json({
        error: 'L’accès anticipé et les ventes privées sont réservés aux membres Goma Privilège.',
      });
      return;
    }

    if (hasPostgresConfigured()) {
      const result = await getPgPool().query(
        `SELECT id, reference, name, brand, shop_id AS "shopId", shop_name AS "shopName",
                owner_uid AS "ownerUid", condition, segment, color,
                price_fcfa AS "priceFcfa", material, origin, sizes,
                stock_count AS "stockCount", is_unique_piece AS "isUniquePiece",
                is_new_arrival AS "isNewArrival", is_best_seller AS "isBestSeller",
                is_early_access AS "isEarlyAccess",
                premium_discount_pct AS "premiumDiscountPct",
                status, images, description, geo_city AS "geoCity",
                created_at AS "createdAt", updated_at AS "updatedAt"
         FROM products
         WHERE status = 'published' AND is_early_access = TRUE
         ORDER BY published_at DESC LIMIT 80`,
      );
      res.json({
        products: result.rows.map((row) =>
          normalizeProduct({ ...(row as Product), reviews: [] }),
        ),
      });
      return;
    }

    const earlyProducts = Array.from(previewStore.products.values()).filter(
      (p) => (p.status ?? 'published') === 'published' && p.isEarlyAccess,
    );
    res.json({ products: earlyProducts });
  });

  router.get('/shops', async (_req, res) => {
    const cached = await redisService.getJson<Shop[]>(SHOPS_CACHE_KEY);
    if (cached) {
      res.json({ shops: cached, cached: true });
      return;
    }

    if (hasPostgresConfigured()) {
      const result = await getPgPool().query<Shop>(
        `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8, review_count AS "reviewCount",
                specialty, description, phone, verified, status, lat, lng,
                pickup_address AS "pickupAddress", pickup_hours AS "pickupHours",
                delivery_fee_fcfa AS "deliveryFeeFcfa",
                free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa",
                created_at AS "createdAt", updated_at AS "updatedAt"
         FROM shops WHERE status = 'active' ORDER BY rating DESC, name ASC`,
      );
      await redisService.setJson(SHOPS_CACHE_KEY, result.rows, 120);
      res.json({ shops: result.rows, cached: false });
      return;
    }

    const shops = Array.from(previewStore.shops.values()).filter(
      (s) => (s.status ?? 'active') === 'active',
    );
    await redisService.setJson(SHOPS_CACHE_KEY, shops, 120);
    res.json({ shops, cached: false });
  });

  router.get('/relay-points/nearby', async (req, res) => {
    const parsed = NearbyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const { lat, lng, radiusKm } = parsed.data;

    if (hasPostgresConfigured()) {
      const q = buildNearbyRelayPointsQuery({ lat, lng, radiusKm });
      const result = await getPgPool().query(q.text, q.values);
      res.json({ relayPoints: result.rows, engine: 'postgis' });
      return;
    }

    res.json({
      relayPoints: previewStore.getNearbyRelays(lat, lng, radiusKm),
      engine: 'preview-haversine',
    });
  });

  router.get('/products/:productId/reviews', async (req, res) => {
    const productId = req.params.productId;
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query<ProductReview>(
        `SELECT id, product_id AS "productId", buyer_uid AS "buyerUid", author,
                rating, comment, date_label AS "date", status,
                verified_purchase AS "verifiedPurchase", created_at AS "createdAt"
         FROM product_reviews
         WHERE product_id = $1 AND status = 'visible'
         ORDER BY created_at DESC`,
        [productId],
      );
      res.json({ reviews: result.rows });
      return;
    }
    const list = (previewStore.reviews.get(productId) ?? []).filter(
      (r) => (r.status ?? 'visible') === 'visible',
    );
    res.json({ reviews: list });
  });

  // Avis strictement limité aux acheteurs livrés (1 avis max par produit/acheteur)
  router.post(
    '/products/:productId/reviews',
    requireAuth,
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = SubmitReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }

      const actor = req.actor!;
      const productId = req.params.productId;
      const id = `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const nowIso = new Date().toISOString();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const deliveredRes = await pool.query<{ id: string }>(
          `SELECT o.id
           FROM orders o
           JOIN order_items oi ON oi.order_id = o.id
           WHERE o.buyer_uid = $1
             AND o.fulfillment_status = 'delivered'
             AND oi.product_id = $2
           LIMIT 1`,
          [actor.uid, productId],
        );
        if (deliveredRes.rows.length === 0) {
          res.status(403).json({
            error:
              'Seuls les clients ayant reçu ou retiré cet article peuvent publier un avis vérifié.',
          });
          return;
        }
        const dupRes = await pool.query<{ id: string }>(
          `SELECT id FROM product_reviews WHERE product_id = $1 AND buyer_uid = $2 LIMIT 1`,
          [productId, actor.uid],
        );
        if (dupRes.rows.length > 0) {
          res.status(409).json({
            error: 'Vous avez déjà publié un avis vérifié pour cet article.',
          });
          return;
        }

        const review: ProductReview = {
          id,
          productId,
          buyerUid: actor.uid,
          author: actor.fullName,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          date: "À l'instant",
          status: 'visible',
          verifiedPurchase: true,
          createdAt: nowIso,
        };
        await pool.query(
          `INSERT INTO product_reviews (
             id, product_id, buyer_uid, author, rating, comment, date_label, status, verified_purchase
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, 'visible', TRUE)`,
          [id, productId, actor.uid, actor.fullName, review.rating, review.comment, review.date],
        );
        res.status(201).json({ review });
        return;
      }

      const hasDeliveredPurchase = Array.from(previewStore.orders.values()).some(
        (o) =>
          o.buyerUid === actor.uid &&
          o.fulfillmentStatus === 'delivered' &&
          (o.items ?? []).some((item) => item.productId === productId),
      );
      if (!hasDeliveredPurchase) {
        res.status(403).json({
          error:
            'Seuls les clients ayant reçu ou retiré cet article peuvent publier un avis vérifié.',
        });
        return;
      }

      const existingReviews = previewStore.reviews.get(productId) ?? [];
      if (existingReviews.some((r) => r.buyerUid === actor.uid)) {
        res.status(409).json({
          error: 'Vous avez déjà publié un avis vérifié pour cet article.',
        });
        return;
      }

      const review: ProductReview = {
        id,
        productId,
        buyerUid: actor.uid,
        author: actor.fullName,
        rating: parsed.data.rating,
        comment: parsed.data.comment,
        date: "À l'instant",
        status: 'visible',
        verifiedPurchase: true,
        createdAt: nowIso,
      };
      previewStore.reviews.set(productId, [review, ...existingReviews]);
      res.status(201).json({ review });
    },
  );

  // ===========================================================================
  // FAVORIS & MON DRESSING (Sync serveur authentifiée)
  // ===========================================================================
  router.post('/wishlist/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = z
      .object({ guestIds: z.array(z.string().trim()).max(100).default([]) })
      .safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }

    const actor = req.actor!;
    let existing: string[] = [];

    if (hasPostgresConfigured()) {
      const rowRes = await getPgPool().query<{ product_ids: string[] }>(
        'SELECT product_ids FROM wishlists WHERE uid = $1 LIMIT 1',
        [actor.uid],
      );
      existing = rowRes.rows[0]?.product_ids ?? [];
    } else {
      existing = previewStore.wishlists.get(actor.uid) ?? [];
    }

    const { merged, syncedCount } = mergeWishlistOnAuth(
      existing,
      parsed.data.guestIds,
    );
    const trimmed = merged.slice(0, 100);

    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO wishlists (uid, product_ids, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET product_ids = EXCLUDED.product_ids, updated_at = NOW()`,
        [actor.uid, JSON.stringify(trimmed)],
      );
    } else {
      previewStore.wishlists.set(actor.uid, trimmed);
    }

    res.json({ accountIds: trimmed, syncedCount });
  });

  router.put('/wishlist', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = WishlistSaveSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const actor = req.actor!;
    const trimmed = parsed.data.productIds.slice(0, 100);

    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO wishlists (uid, product_ids, updated_at)
         VALUES ($1, $2::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET product_ids = EXCLUDED.product_ids, updated_at = NOW()`,
        [actor.uid, JSON.stringify(trimmed)],
      );
    } else {
      previewStore.wishlists.set(actor.uid, trimmed);
    }

    res.json({ ok: true, productIds: trimmed });
  });

  router.put('/dressing', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = DressingSaveSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const actor = req.actor!;
    const nowIso = new Date().toISOString();
    const profile: DressingProfile = {
      uid: actor.uid,
      preferredSizes: parsed.data.preferredSizes,
      preferredNeighborhoodId:
        parsed.data.preferredNeighborhoodId || 'haie-vive',
      recentlyViewedIds: parsed.data.recentlyViewedIds,
      restockAlertProductIds: parsed.data.restockAlertProductIds,
      updatedAt: nowIso,
    };

    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO dressing_profiles (
           uid, preferred_sizes, preferred_neighborhood_id, recently_viewed_ids, restock_alert_product_ids, updated_at
         ) VALUES ($1, $2::jsonb, $3, $4::jsonb, $5::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET
           preferred_sizes = EXCLUDED.preferred_sizes,
           preferred_neighborhood_id = EXCLUDED.preferred_neighborhood_id,
           recently_viewed_ids = EXCLUDED.recently_viewed_ids,
           restock_alert_product_ids = EXCLUDED.restock_alert_product_ids,
           updated_at = NOW()`,
        [
          actor.uid,
          JSON.stringify(profile.preferredSizes),
          profile.preferredNeighborhoodId,
          JSON.stringify(profile.recentlyViewedIds),
          JSON.stringify(profile.restockAlertProductIds),
        ],
      );
    } else {
      previewStore.dressingProfiles.set(actor.uid, profile);
    }

    res.json({ dressing: profile });
  });

  router.post('/dressing/sync', requireAuth, async (req: AuthenticatedRequest, res) => {
    const parsed = DressingSaveSchema.safeParse(req.body);
    if (!parsed.success) {
      sendZodError(res, parsed.error);
      return;
    }
    const actor = req.actor!;
    let remote: Partial<DressingProfile> = {};

    if (hasPostgresConfigured()) {
      const rowRes = await getPgPool().query<{
        preferred_sizes: string[];
        preferred_neighborhood_id: string | null;
        recently_viewed_ids: string[];
        restock_alert_product_ids: string[];
      }>(
        `SELECT preferred_sizes, preferred_neighborhood_id, recently_viewed_ids, restock_alert_product_ids
         FROM dressing_profiles WHERE uid = $1 LIMIT 1`,
        [actor.uid],
      );
      if (rowRes.rows[0]) {
        remote = {
          preferredSizes: rowRes.rows[0].preferred_sizes,
          preferredNeighborhoodId:
            rowRes.rows[0].preferred_neighborhood_id ?? undefined,
          recentlyViewedIds: rowRes.rows[0].recently_viewed_ids,
          restockAlertProductIds: rowRes.rows[0].restock_alert_product_ids,
        };
      }
    } else {
      remote = previewStore.dressingProfiles.get(actor.uid) ?? {};
    }

    const mergeIds = (a: string[] = [], b: string[] = [], maxLen: number) =>
      Array.from(new Set([...a, ...b])).slice(0, maxLen);

    const merged: DressingProfile = {
      uid: actor.uid,
      preferredSizes: mergeIds(
        remote.preferredSizes,
        parsed.data.preferredSizes,
        30,
      ),
      preferredNeighborhoodId:
        remote.preferredNeighborhoodId ||
        parsed.data.preferredNeighborhoodId ||
        'haie-vive',
      recentlyViewedIds: mergeIds(
        parsed.data.recentlyViewedIds,
        remote.recentlyViewedIds,
        40,
      ),
      restockAlertProductIds: mergeIds(
        remote.restockAlertProductIds,
        parsed.data.restockAlertProductIds,
        100,
      ),
      updatedAt: new Date().toISOString(),
    };

    if (hasPostgresConfigured()) {
      await getPgPool().query(
        `INSERT INTO dressing_profiles (
           uid, preferred_sizes, preferred_neighborhood_id, recently_viewed_ids, restock_alert_product_ids, updated_at
         ) VALUES ($1, $2::jsonb, $3, $4::jsonb, $5::jsonb, NOW())
         ON CONFLICT (uid) DO UPDATE SET
           preferred_sizes = EXCLUDED.preferred_sizes,
           preferred_neighborhood_id = EXCLUDED.preferred_neighborhood_id,
           recently_viewed_ids = EXCLUDED.recently_viewed_ids,
           restock_alert_product_ids = EXCLUDED.restock_alert_product_ids,
           updated_at = NOW()`,
        [
          actor.uid,
          JSON.stringify(merged.preferredSizes),
          merged.preferredNeighborhoodId,
          JSON.stringify(merged.recentlyViewedIds),
          JSON.stringify(merged.restockAlertProductIds),
        ],
      );
    } else {
      previewStore.dressingProfiles.set(actor.uid, merged);
    }

    res.json({ dressing: merged });
  });

  // ===========================================================================
  // ABONNEMENTS PREMIUM & FIDÉLITÉ DIGITALE
  // ===========================================================================
  router.get('/subscriptions/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = req.actor!;
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query<SubscriptionStatus>(
        `SELECT uid, (status = 'active') AS "active", status,
                plan_name AS "planName", price_fcfa AS "priceFcfa",
                started_at AS "startedAt", expires_at AS "expiresAt",
                cancelled_at AS "cancelledAt"
         FROM subscriptions WHERE uid = $1 LIMIT 1`,
        [actor.uid],
      );
      res.json({
        subscription: result.rows[0] ?? null,
        isPremium: actor.isPremium,
      });
      return;
    }

    res.json({
      subscription: previewStore.subscriptions.get(actor.uid) ?? null,
      isPremium: actor.isPremium,
    });
  });

  router.post(
    '/subscriptions',
    requireAuth,
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = SubscriptionCreateSchema.safeParse(req.body ?? {});
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const nowIso = new Date().toISOString();
      const expiresAt = new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000,
      ).toISOString();
      const subscription: SubscriptionStatus = {
        uid: actor.uid,
        active: true,
        planName: parsed.data.planName,
        priceFcfa: 3500,
        status: 'active',
        startedAt: nowIso,
        expiresAt,
      };

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        await pool.query(
          `INSERT INTO subscriptions (uid, plan_name, price_fcfa, status, started_at, expires_at, cancelled_at)
           VALUES ($1, $2, 3500, 'active', NOW(), NOW() + INTERVAL '30 days', NULL)
           ON CONFLICT (uid) DO UPDATE SET
             plan_name = EXCLUDED.plan_name,
             status = 'active',
             started_at = NOW(),
             expires_at = NOW() + INTERVAL '30 days',
             cancelled_at = NULL`,
          [actor.uid, subscription.planName],
        );
        await pool.query(
          `UPDATE users SET is_premium = TRUE, updated_at = NOW() WHERE id = $1`,
          [actor.uid],
        );
      } else {
        previewStore.subscriptions.set(actor.uid, subscription);
        const user = previewStore.users.get(actor.uid);
        if (user) {
          previewStore.users.set(actor.uid, {
            ...user,
            isPremium: true,
            updatedAt: nowIso,
          });
        }
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'premium_subscribed',
        targetCollection: 'subscriptions',
        targetId: actor.uid,
        details: `${subscription.planName} via ${parsed.data.paymentMethod}`,
      });

      res.status(201).json({ subscription, isPremium: true });
    },
  );

  router.delete(
    '/subscriptions',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const nowIso = new Date().toISOString();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        await pool.query(
          `UPDATE subscriptions SET status = 'cancelled', cancelled_at = NOW() WHERE uid = $1`,
          [actor.uid],
        );
        await pool.query(
          `UPDATE users SET is_premium = FALSE, updated_at = NOW() WHERE id = $1`,
          [actor.uid],
        );
      } else {
        const existing = previewStore.subscriptions.get(actor.uid);
        if (existing) {
          previewStore.subscriptions.set(actor.uid, {
            ...existing,
            active: false,
            status: 'cancelled',
            cancelledAt: nowIso,
          });
        }
        const user = previewStore.users.get(actor.uid);
        if (user) {
          previewStore.users.set(actor.uid, {
            ...user,
            isPremium: false,
            updatedAt: nowIso,
          });
        }
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'premium_cancelled',
        targetCollection: 'subscriptions',
        targetId: actor.uid,
      });

      res.json({ ok: true, isPremium: false });
    },
  );

  router.get('/loyalty/me', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = req.actor!;
    if (hasPostgresConfigured()) {
      const pool = getPgPool();
      const [userR, ledgerR] = await Promise.all([
        pool.query<{ loyalty_points: number }>(
          `SELECT loyalty_points FROM users WHERE id = $1 LIMIT 1`,
          [actor.uid],
        ),
        pool.query<LoyaltyEntry>(
          `SELECT id, uid, order_id AS "orderId", points_delta AS "pointsDelta",
                  reason, created_at AS "createdAt"
           FROM loyalty_ledger WHERE uid = $1 ORDER BY created_at DESC LIMIT 50`,
          [actor.uid],
        ),
      ]);
      res.json({
        points: userR.rows[0]?.loyalty_points ?? actor.loyaltyPoints,
        entries: ledgerR.rows,
      });
      return;
    }

    const user = previewStore.users.get(actor.uid);
    res.json({
      points: user?.loyaltyPoints ?? actor.loyaltyPoints,
      entries: previewStore.loyaltyLedger.filter((l) => l.uid === actor.uid),
    });
  });

  // ===========================================================================
  // COMMANDES ATOMIQUES & TRANSITIONS ANTI-IDOR
  // ===========================================================================
  router.get('/orders/mine', requireAuth, async (req: AuthenticatedRequest, res) => {
    const actor = req.actor!;
    if (hasPostgresConfigured()) {
      const result = await getPgPool().query<OrderConfirmation>(
        `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                seller_uids AS "sellerUids", shop_ids AS "shopIds",
                customer_name AS "customerName", phone, city, address,
                delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                fulfillment_status AS "fulfillmentStatus",
                fedapay_transaction_id AS "fedapayTransactionId",
                qr_token AS "qrToken", qr_used_at AS "qrUsedAt",
                premium_discount_fcfa AS "premiumDiscountFcfa",
                loyalty_points_earned AS "loyaltyPointsEarned",
                subtotal_fcfa AS "subtotalFcfa", shipping_fcfa AS "shippingFcfa",
                total_fcfa AS "totalFcfa", item_count AS "itemCount",
                estimated_delivery AS "estimatedDelivery", items,
                created_at AS "createdAt", updated_at AS "updatedAt"
         FROM orders WHERE buyer_uid = $1 ORDER BY created_at DESC LIMIT 100`,
        [actor.uid],
      );
      res.json({ orders: result.rows });
      return;
    }

    const orders = Array.from(previewStore.orders.values())
      .filter((o) => o.buyerUid === actor.uid)
      .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1));
    res.json({ orders });
  });

  router.post(
    '/orders',
    requireAuth,
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = PlaceOrderSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }

      const actor = req.actor!;
      const { cart: rawCart, values, orderNumber, fedapayTransactionId } =
        parsed.data;
      const nowIso = new Date().toISOString();
      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const qrToken = createSignedQrToken(orderNumber);
      const paymentStatus =
        values.paymentMethod === 'cod' ? 'cod_confirmed' : 'pending';
      const estimatedDelivery =
        values.deliveryMode === 'pickup'
          ? 'Retrait sous 24h en point relais'
          : values.city === 'Parakou'
            ? '72h ouvrées'
            : '24 à 48h ouvrées';

      if (hasPostgresConfigured()) {
        try {
          const confirmed = await withPgTransaction(async (client) => {
            const shopIdsSet = new Set<string>();
            const sellerUidsSet = new Set<string>();
            const pricedCart = [];
            let premiumDiscountFcfa = 0;

            for (const item of rawCart) {
              const pRes = await client.query<{
                id: string;
                name: string;
                price_fcfa: number;
                stock_count: number;
                status: string;
                shop_id: string;
                owner_uid: string | null;
                is_early_access: boolean;
                premium_discount_pct: number;
              }>(
                `SELECT id, name, price_fcfa, stock_count, status, shop_id,
                        owner_uid, is_early_access, premium_discount_pct
                 FROM products WHERE id = $1 FOR UPDATE`,
                [item.productId],
              );
              const prod = pRes.rows[0];
              if (!prod || prod.status !== 'published') {
                throw new Error(
                  `L'article « ${item.name} » n'est plus disponible.`,
                );
              }
              if (
                prod.is_early_access &&
                !actor.isPremium &&
                actor.role !== 'admin' &&
                actor.role !== 'super_admin'
              ) {
                throw new Error(
                  `L'article « ${item.name} » est réservé aux membres Privilège.`,
                );
              }
              if (prod.stock_count < item.quantity) {
                throw new Error(
                  `Stock insuffisant pour « ${item.name} » (restant : ${prod.stock_count}).`,
                );
              }

              await client.query(
                `UPDATE products
                 SET stock_count = stock_count - $1, updated_at = NOW()
                 WHERE id = $2`,
                [item.quantity, item.productId],
              );

              if (prod.shop_id) shopIdsSet.add(prod.shop_id);
              if (prod.owner_uid) sellerUidsSet.add(prod.owner_uid);

              const disc = applyPremiumProductDiscount(
                prod.price_fcfa,
                actor.isPremium,
                prod.premium_discount_pct ?? 0,
              );
              premiumDiscountFcfa += disc.discountFcfa * item.quantity;
              pricedCart.push({
                ...item,
                priceFcfa: disc.finalPriceFcfa,
                shopId: prod.shop_id,
                ownerUid: prod.owner_uid ?? item.ownerUid,
              });
            }

            const shopIds = Array.from(shopIdsSet);
            const sellerUids = Array.from(sellerUidsSet);
            const shopsRes =
              shopIds.length > 0
                ? await client.query<Shop>(
                    `SELECT id, delivery_fee_fcfa AS "deliveryFeeFcfa",
                            free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa"
                     FROM shops WHERE id = ANY($1::text[])`,
                    [shopIds],
                  )
                : { rows: [] as Shop[] };
            const totals = calculateCartTotals(
              pricedCart,
              values.city,
              values.deliveryMode,
              shopsRes.rows,
            );

            await client.query(
              `INSERT INTO orders (
                id, order_number, buyer_uid, seller_uids, shop_ids,
                customer_name, phone, city, address, delivery_mode, pickup_point_id,
                payment_method, payment_status, fulfillment_status,
                fedapay_transaction_id, qr_token, premium_discount_fcfa,
                subtotal_fcfa, shipping_fcfa, total_fcfa, item_count, estimated_delivery, items
              ) VALUES (
                $1, $2, $3, $4::jsonb, $5::jsonb,
                $6, $7, $8, $9, $10, $11,
                $12, $13, 'pending',
                $14, $15, $16,
                $17, $18, $19, $20, $21, $22::jsonb
              )`,
              [
                orderId,
                orderNumber,
                actor.uid,
                JSON.stringify(sellerUids),
                JSON.stringify(shopIds),
                values.fullName,
                values.phone,
                values.city,
                values.address,
                values.deliveryMode,
                values.pickupPointId ?? null,
                values.paymentMethod,
                paymentStatus,
                fedapayTransactionId ?? null,
                qrToken,
                premiumDiscountFcfa,
                totals.subtotalFcfa,
                totals.shippingFcfa,
                totals.totalFcfa,
                totals.itemCount,
                estimatedDelivery,
                JSON.stringify(pricedCart),
              ],
            );

            for (const item of pricedCart) {
              await client.query(
                `INSERT INTO order_items (
                  order_id, product_id, shop_id, product_name,
                  selected_size, unit_price_fcfa, quantity, is_unique_piece
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
                [
                  orderId,
                  item.productId,
                  item.shopId ?? null,
                  item.name,
                  item.selectedSize,
                  item.priceFcfa,
                  item.quantity,
                  item.isUniquePiece,
                ],
              );
            }

            const payload: OrderConfirmation = {
              id: orderId,
              orderNumber,
              buyerUid: actor.uid,
              sellerUids,
              shopIds,
              customerName: values.fullName,
              phone: values.phone,
              city: values.city,
              address: values.address,
              deliveryMode: values.deliveryMode,
              pickupPointId: values.pickupPointId,
              paymentMethod: values.paymentMethod,
              paymentStatus,
              fulfillmentStatus: 'pending',
              ...(fedapayTransactionId ? { fedapayTransactionId } : {}),
              qrToken,
              premiumDiscountFcfa,
              loyaltyPointsEarned: 0,
              subtotalFcfa: totals.subtotalFcfa,
              shippingFcfa: totals.shippingFcfa,
              totalFcfa: totals.totalFcfa,
              itemCount: totals.itemCount,
              estimatedDelivery,
              createdAt: nowIso,
              updatedAt: nowIso,
              items: pricedCart,
            };
            return payload;
          });

          await recordPaymentTransactionEvent({
            orderId,
            orderNumber,
            provider: values.paymentMethod === 'cod' ? 'cod_declared' : 'fedapay',
            providerTxId: fedapayTransactionId,
            paymentMethod: values.paymentMethod,
            expectedAmountFcfa: confirmed.totalFcfa,
            confirmedAmountFcfa: null,
            currency: 'FCFA',
            status: paymentStatus,
            verificationSource: 'order_init',
            dedupKey: fedapayTransactionId
              ? `fedapay:${fedapayTransactionId}`
              : `order-init:${orderId}`,
            createdAt: nowIso,
          });
          await recordOrderStatusChangeEvent({
            orderId,
            orderNumber,
            shopIds: confirmed.shopIds ?? [],
            pickupPointId: confirmed.pickupPointId,
            previousStatus: null,
            newStatus: 'pending',
            origin: 'buyer',
            actorUid: actor.uid,
            actorRole: actor.role,
            paymentStatusAtEvent: paymentStatus,
            createdAt: nowIso,
          });
          await invalidateCatalogCaches();
          await recordAuditLog({
            actorUid: actor.uid,
            actorRole: actor.role,
            actorIp: req.ip,
            action: 'order_created',
            targetCollection: 'orders',
            targetId: orderId,
            details: `${orderNumber} · ${confirmed.totalFcfa} F`,
          });
          res.status(201).json({ order: confirmed });
          return;
        } catch (err) {
          res.status(400).json({
            error:
              err instanceof Error
                ? err.message
                : 'Impossible de finaliser la commande.',
          });
          return;
        }
      }

      // Preview-memory atomic simulation
      const pricedCart = [];
      let premiumDiscountFcfa = 0;
      const shopIdsSet = new Set<string>();
      const sellerUidsSet = new Set<string>();

      for (const item of rawCart) {
        const prod = previewStore.products.get(item.productId);
        if (!prod || prod.status !== 'published') {
          res.status(400).json({
            error: `L'article « ${item.name} » n'est plus disponible.`,
          });
          return;
        }
        if (
          prod.isEarlyAccess &&
          !actor.isPremium &&
          actor.role !== 'admin' &&
          actor.role !== 'super_admin'
        ) {
          res.status(403).json({
            error: `L'article « ${item.name} » est réservé aux membres Privilège.`,
          });
          return;
        }
        if (prod.stockCount < item.quantity) {
          res.status(400).json({
            error: `Stock insuffisant pour « ${item.name} » (restant : ${prod.stockCount}).`,
          });
          return;
        }

        const disc = applyPremiumProductDiscount(
          prod.priceFcfa,
          actor.isPremium,
          prod.premiumDiscountPct ?? 0,
        );
        premiumDiscountFcfa += disc.discountFcfa * item.quantity;
        if (prod.shopId) shopIdsSet.add(prod.shopId);
        if (prod.ownerUid) sellerUidsSet.add(prod.ownerUid);
        pricedCart.push({
          ...item,
          priceFcfa: disc.finalPriceFcfa,
          shopId: prod.shopId,
          ownerUid: prod.ownerUid ?? item.ownerUid,
        });
      }

      for (const item of pricedCart) {
        const prod = previewStore.products.get(item.productId)!;
        previewStore.products.set(item.productId, {
          ...prod,
          stockCount: prod.stockCount - item.quantity,
          updatedAt: nowIso,
        });
      }

      const involvedShops = Array.from(shopIdsSet)
        .map((id) => previewStore.shops.get(id))
        .filter((s): s is Shop => Boolean(s));
      const totals = calculateCartTotals(
        pricedCart,
        values.city,
        values.deliveryMode,
        involvedShops,
      );

      const order: OrderConfirmation = {
        id: orderId,
        orderNumber,
        buyerUid: actor.uid,
        sellerUids: Array.from(sellerUidsSet),
        shopIds: Array.from(shopIdsSet),
        customerName: values.fullName,
        phone: values.phone,
        city: values.city,
        address: values.address,
        deliveryMode: values.deliveryMode,
        pickupPointId: values.pickupPointId,
        paymentMethod: values.paymentMethod,
        paymentStatus,
        fulfillmentStatus: 'pending',
        ...(fedapayTransactionId ? { fedapayTransactionId } : {}),
        qrToken,
        premiumDiscountFcfa,
        loyaltyPointsEarned: 0,
        subtotalFcfa: totals.subtotalFcfa,
        shippingFcfa: totals.shippingFcfa,
        totalFcfa: totals.totalFcfa,
        itemCount: totals.itemCount,
        estimatedDelivery,
        createdAt: nowIso,
        updatedAt: nowIso,
        items: pricedCart,
      };
      previewStore.orders.set(orderId, order);
      await recordPaymentTransactionEvent({
        orderId,
        orderNumber,
        provider: values.paymentMethod === 'cod' ? 'cod_declared' : 'fedapay',
        providerTxId: fedapayTransactionId,
        paymentMethod: values.paymentMethod,
        expectedAmountFcfa: totals.totalFcfa,
        confirmedAmountFcfa: null,
        currency: 'FCFA',
        status: paymentStatus,
        verificationSource: 'order_init',
        dedupKey: fedapayTransactionId
          ? `fedapay:${fedapayTransactionId}`
          : `order-init:${orderId}`,
        createdAt: nowIso,
      });
      await recordOrderStatusChangeEvent({
        orderId,
        orderNumber,
        shopIds: Array.from(shopIdsSet),
        pickupPointId: values.pickupPointId,
        previousStatus: null,
        newStatus: 'pending',
        origin: 'buyer',
        actorUid: actor.uid,
        actorRole: actor.role,
        paymentStatusAtEvent: paymentStatus,
        createdAt: nowIso,
      });
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'order_created',
        targetCollection: 'orders',
        targetId: orderId,
        details: `${orderNumber} · ${totals.totalFcfa} F`,
      });
      res.status(201).json({ order });
    },
  );

  // Transition fulfillment STRICTEMENT vérifiée dans SQL ET PreviewStore
  router.patch(
    '/orders/:orderId/fulfillment',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const parsed = UpdateOrderFulfillmentSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const orderId = req.params.orderId;
      const nextStatus = parsed.data.status;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';
      const isRelayOperator = actor.role === 'relay_operator';

      const origin: OrderStatusEventRecord['origin'] = isAdmin
        ? 'admin'
        : isRelayOperator
          ? 'relay_operator'
          : 'buyer';
      let eventMeta: {
        orderNumber: string;
        shopIds: string[];
        pickupPointId?: string;
        prevStatus: OrderConfirmation['fulfillmentStatus'];
        paymentStatus: OrderConfirmation['paymentStatus'];
        effectiveOrigin: OrderStatusEventRecord['origin'];
      } | null = null;

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const check = await pool.query<{
          order_number: string;
          buyer_uid: string | null;
          seller_uids: string[];
          shop_ids: string[];
          pickup_point_id: string | null;
          fulfillment_status: OrderConfirmation['fulfillmentStatus'];
          payment_status: OrderConfirmation['paymentStatus'];
          delivery_mode: OrderConfirmation['deliveryMode'];
          total_fcfa: number;
          items: OrderConfirmation['items'];
        }>(
          `SELECT order_number, buyer_uid, seller_uids, shop_ids, pickup_point_id,
                  fulfillment_status, payment_status, delivery_mode, total_fcfa, items
           FROM orders WHERE id = $1 LIMIT 1`,
          [orderId],
        );
        const row = check.rows[0];
        if (!row) {
          res.status(404).json({ error: 'Commande introuvable.' });
          return;
        }
        const isBuyer = row.buyer_uid === actor.uid;
        const isSeller = (row.seller_uids ?? []).includes(actor.uid);

        const decision = canTransitionOrderFulfillment({
          currentStatus: row.fulfillment_status ?? 'pending',
          paymentStatus: row.payment_status ?? 'pending',
          deliveryMode: row.delivery_mode ?? 'delivery',
          nextStatus,
          isBuyer,
          isSeller,
          isAdmin,
          isRelayOperator,
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || 'Accès refusé.' });
          return;
        }

        await pool.query(
          'UPDATE orders SET fulfillment_status = $2, updated_at = NOW() WHERE id = $1',
          [orderId, nextStatus],
        );

        eventMeta = {
          orderNumber: row.order_number,
          shopIds: row.shop_ids ?? [],
          pickupPointId: row.pickup_point_id ?? undefined,
          prevStatus: row.fulfillment_status ?? 'pending',
          paymentStatus: row.payment_status ?? 'pending',
          effectiveOrigin:
            isSeller && !isAdmin && !isRelayOperator ? 'vendor' : origin,
        };

        if (
          nextStatus === 'cancelled' &&
          row.fulfillment_status !== 'cancelled' &&
          Array.isArray(row.items)
        ) {
          for (const item of row.items) {
            await pool.query(
              `UPDATE products SET stock_count = stock_count + $1, updated_at = NOW() WHERE id = $2`,
              [item.quantity, item.productId],
            );
          }
          await invalidateCatalogCaches();
        }
        if (nextStatus === 'delivered' && row.buyer_uid) {
          await grantDeliveryLoyaltyPoints({
            buyerUid: row.buyer_uid,
            orderId,
            orderNumber: row.order_number,
            totalFcfa: row.total_fcfa,
          });
        }
      } else {
        const existing = previewStore.orders.get(orderId);
        if (!existing) {
          res.status(404).json({ error: 'Commande introuvable.' });
          return;
        }
        const isBuyer = existing.buyerUid === actor.uid;
        const isSeller = (existing.sellerUids ?? []).includes(actor.uid);

        const decision = canTransitionOrderFulfillment({
          currentStatus: existing.fulfillmentStatus ?? 'pending',
          paymentStatus: existing.paymentStatus ?? 'pending',
          deliveryMode: existing.deliveryMode ?? 'delivery',
          nextStatus,
          isBuyer,
          isSeller,
          isAdmin,
          isRelayOperator,
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || 'Accès refusé.' });
          return;
        }

        previewStore.orders.set(orderId, {
          ...existing,
          fulfillmentStatus: nextStatus,
          updatedAt: new Date().toISOString(),
        });

        eventMeta = {
          orderNumber: existing.orderNumber,
          shopIds: existing.shopIds ?? [],
          pickupPointId: existing.pickupPointId,
          prevStatus: existing.fulfillmentStatus ?? 'pending',
          paymentStatus: existing.paymentStatus ?? 'pending',
          effectiveOrigin:
            isSeller && !isAdmin && !isRelayOperator ? 'vendor' : origin,
        };

        if (
          nextStatus === 'cancelled' &&
          existing.fulfillmentStatus !== 'cancelled'
        ) {
          for (const item of existing.items ?? []) {
            const p = previewStore.products.get(item.productId);
            if (p) {
              previewStore.products.set(item.productId, {
                ...p,
                stockCount: p.stockCount + item.quantity,
                updatedAt: new Date().toISOString(),
              });
            }
          }
          await invalidateCatalogCaches();
        }

        if (nextStatus === 'delivered' && existing.buyerUid) {
          await grantDeliveryLoyaltyPoints({
            buyerUid: existing.buyerUid,
            orderId,
            orderNumber: existing.orderNumber,
            totalFcfa: existing.totalFcfa,
          });
        }
      }

      if (eventMeta && eventMeta.prevStatus !== nextStatus) {
        await recordOrderStatusChangeEvent({
          orderId,
          orderNumber: eventMeta.orderNumber,
          shopIds: eventMeta.shopIds,
          pickupPointId: eventMeta.pickupPointId,
          previousStatus: eventMeta.prevStatus,
          newStatus: nextStatus,
          origin: eventMeta.effectiveOrigin,
          actorUid: actor.uid,
          actorRole: actor.role,
          reason: parsed.data.reason,
          paymentStatusAtEvent: eventMeta.paymentStatus,
        });
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `order_status_${nextStatus}`,
        targetCollection: 'orders',
        targetId: orderId,
      });

      res.json({ ok: true });
    },
  );

  // ===========================================================================
  // SIGNALEMENTS DE CONFUSION ARTICLE (Acheteur sur commande livrée -> Vendeur)
  // ===========================================================================
  router.post(
    '/orders/:orderId/reports',
    requireAuth,
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = CreateConfusionReportSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const orderId = req.params.orderId;
      const { productId, message } = parsed.data;
      const nowIso = new Date().toISOString();
      const reportId = `rep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      let order: OrderConfirmation | undefined;
      if (hasPostgresConfigured()) {
        const resOrd = await getPgPool().query<OrderConfirmation>(
          `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                  fulfillment_status AS "fulfillmentStatus", items
           FROM orders WHERE id = $1 LIMIT 1`,
          [orderId],
        );
        order = resOrd.rows[0];
      } else {
        order = previewStore.orders.get(orderId);
      }

      if (!order) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      if (order.buyerUid !== actor.uid) {
        res.status(403).json({
          error: 'Seul l’acheteur de cette commande peut signaler un article.',
        });
        return;
      }
      if (order.fulfillmentStatus !== 'delivered') {
        res.status(400).json({
          error:
            'Un signalement de confusion ne peut être déposé qu’après livraison ou retrait.',
        });
        return;
      }
      const matchedItem = (order.items ?? []).find(
        (i) => i.productId === productId,
      );
      if (!matchedItem) {
        res.status(400).json({
          error: 'Cet article ne figure pas dans la commande sélectionnée.',
        });
        return;
      }

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const dup = await pool.query<{ id: string }>(
          `SELECT id FROM confusion_reports
           WHERE order_id = $1 AND product_id = $2 AND buyer_uid = $3 LIMIT 1`,
          [orderId, productId, actor.uid],
        );
        if (dup.rows.length > 0) {
          res.status(409).json({
            error: 'Un signalement a déjà été enregistré pour cet article.',
          });
          return;
        }
        await pool.query(
          `INSERT INTO confusion_reports (
             id, order_id, order_number, product_id, product_name,
             buyer_uid, shop_id, message, status
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'open')`,
          [
            reportId,
            orderId,
            order.orderNumber,
            productId,
            matchedItem.name,
            actor.uid,
            matchedItem.shopId ?? null,
            message,
          ],
        );
      } else {
        const dup = previewStore.confusionReports.find(
          (r) =>
            r.orderId === orderId &&
            r.productId === productId &&
            r.buyerUid === actor.uid,
        );
        if (dup) {
          res.status(409).json({
            error: 'Un signalement a déjà été enregistré pour cet article.',
          });
          return;
        }
        const created: ConfusionReport = {
          id: reportId,
          orderId,
          orderNumber: order.orderNumber,
          productId,
          productName: matchedItem.name,
          buyerUid: actor.uid,
          shopId: matchedItem.shopId,
          message,
          status: 'open',
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        previewStore.confusionReports.unshift(created);
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'confusion_report_created',
        targetCollection: 'confusion_reports',
        targetId: reportId,
        details: `${order.orderNumber} / ${matchedItem.name}`,
      });

      res.status(201).json({
        report: {
          id: reportId,
          orderId,
          orderNumber: order.orderNumber,
          productId,
          productName: matchedItem.name,
          buyerUid: actor.uid,
          shopId: matchedItem.shopId,
          message,
          status: 'open',
          createdAt: nowIso,
          updatedAt: nowIso,
        },
      });
    },
  );

  router.get(
    '/orders/:orderId/reports',
    requireAuth,
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const orderId = req.params.orderId;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const ordRes = await pool.query<{ buyer_uid: string | null; seller_uids: string[] }>(
          `SELECT buyer_uid, seller_uids FROM orders WHERE id = $1 LIMIT 1`,
          [orderId],
        );
        const ord = ordRes.rows[0];
        if (!ord) {
          res.status(404).json({ error: 'Commande introuvable.' });
          return;
        }
        if (
          ord.buyer_uid !== actor.uid &&
          !(ord.seller_uids ?? []).includes(actor.uid) &&
          !isAdmin
        ) {
          res.status(403).json({ error: 'Accès refusé.' });
          return;
        }
        const repRes = await pool.query<ConfusionReport>(
          `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                  product_id AS "productId", product_name AS "productName",
                  buyer_uid AS "buyerUid", shop_id AS "shopId", message, status,
                  vendor_reply AS "vendorReply", created_at AS "createdAt",
                  updated_at AS "updatedAt"
           FROM confusion_reports WHERE order_id = $1 ORDER BY created_at DESC`,
          [orderId],
        );
        res.json({ reports: repRes.rows });
        return;
      }

      const ord = previewStore.orders.get(orderId);
      if (!ord) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }
      if (
        ord.buyerUid !== actor.uid &&
        !(ord.sellerUids ?? []).includes(actor.uid) &&
        !isAdmin
      ) {
        res.status(403).json({ error: 'Accès refusé.' });
        return;
      }
      res.json({
        reports: previewStore.confusionReports.filter(
          (r) => r.orderId === orderId,
        ),
      });
    },
  );

  // ===========================================================================
  // ESPACE VENDEUR (Anti-IDOR strict, stats réelles, minimisation, signalements)
  // ===========================================================================
  router.post(
    '/vendor/apply',
    requireAuth,
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = VendorApplySchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }

      const actor = req.actor!;
      const nowIso = new Date().toISOString();
      const shopId = `shop-${actor.uid.slice(0, 12).toLowerCase()}`;
      const coords = getShopCoordinates(shopId, [], parsed.data.city);

      const shop: Shop = {
        id: shopId,
        ownerUid: actor.uid,
        name: parsed.data.name,
        city: parsed.data.city,
        specialty: parsed.data.specialty,
        description: parsed.data.description,
        phone: parsed.data.phone,
        verified: false,
        status: 'pending_verification',
        rating: 5.0,
        reviewCount: 0,
        deliveryFeeFcfa: 1000,
        freeShippingThresholdFcfa: 25000,
        lat: coords.lat,
        lng: coords.lng,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `INSERT INTO shops (
            id, owner_uid, name, city, specialty, description, phone,
            verified, status, rating, review_count, lat, lng, location,
            delivery_fee_fcfa, free_shipping_threshold_fcfa
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            FALSE, 'pending_verification', 5.0, 0, $8, $9,
            ST_SetSRID(ST_MakePoint($9, $8), 4326)::geography,
            $10, $11
          )
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            city = EXCLUDED.city,
            specialty = EXCLUDED.specialty,
            description = EXCLUDED.description,
            phone = EXCLUDED.phone,
            updated_at = NOW()`,
          [
            shopId,
            actor.uid,
            shop.name,
            shop.city,
            shop.specialty,
            shop.description,
            shop.phone,
            coords.lat,
            coords.lng,
            shop.deliveryFeeFcfa ?? 1000,
            shop.freeShippingThresholdFcfa ?? 25000,
          ],
        );
      } else {
        previewStore.shops.set(shopId, shop);
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'vendor_shop_applied',
        targetCollection: 'shops',
        targetId: shopId,
        details: shop.name,
      });

      res.status(201).json({ shop });
    },
  );

  router.patch(
    '/vendor/shop',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = UpdateVendorShopSettingsSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }

      const actor = req.actor!;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';
      const nowIso = new Date().toISOString();
      const requestedShopId = parsed.data.shopId?.trim();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const shopRes = requestedShopId
          ? await pool.query<Shop>(
              `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8,
                      review_count AS "reviewCount", specialty, description, phone,
                      verified, status, lat, lng,
                      pickup_address AS "pickupAddress", pickup_hours AS "pickupHours",
                      delivery_fee_fcfa AS "deliveryFeeFcfa",
                      free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM shops WHERE id = $1 LIMIT 1`,
              [requestedShopId],
            )
          : await pool.query<Shop>(
              `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8,
                      review_count AS "reviewCount", specialty, description, phone,
                      verified, status, lat, lng,
                      pickup_address AS "pickupAddress", pickup_hours AS "pickupHours",
                      delivery_fee_fcfa AS "deliveryFeeFcfa",
                      free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM shops WHERE owner_uid = $1 ORDER BY created_at ASC LIMIT 1`,
              [actor.uid],
            );

        const targetShop = shopRes.rows[0];
        if (!targetShop) {
          res.status(404).json({ error: 'Boutique vendeur introuvable.' });
          return;
        }
        if (!isAdmin && targetShop.ownerUid !== actor.uid) {
          res.status(403).json({
            error: 'Accès refusé : vous ne pouvez configurer que votre propre boutique.',
          });
          return;
        }

        const nextPickupAddress =
          parsed.data.pickupAddress !== undefined
            ? parsed.data.pickupAddress
            : (targetShop.pickupAddress ?? '');
        const nextPickupHours =
          parsed.data.pickupHours !== undefined
            ? parsed.data.pickupHours
            : (targetShop.pickupHours ?? '');

        const updRes = await pool.query<Shop>(
          `UPDATE shops
           SET delivery_fee_fcfa = $1,
               free_shipping_threshold_fcfa = $2,
               pickup_address = $3,
               pickup_hours = $4,
               updated_at = NOW()
           WHERE id = $5
           RETURNING id, owner_uid AS "ownerUid", name, city, rating::float8,
                     review_count AS "reviewCount", specialty, description, phone,
                     verified, status, lat, lng,
                     pickup_address AS "pickupAddress", pickup_hours AS "pickupHours",
                     delivery_fee_fcfa AS "deliveryFeeFcfa",
                     free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa",
                     created_at AS "createdAt", updated_at AS "updatedAt"`,
          [
            parsed.data.deliveryFeeFcfa,
            parsed.data.freeShippingThresholdFcfa,
            nextPickupAddress,
            nextPickupHours,
            targetShop.id,
          ],
        );
        await invalidateCatalogCaches();
        await recordAuditLog({
          actorUid: actor.uid,
          actorRole: actor.role,
          actorIp: req.ip,
          action: 'vendor_shop_delivery_updated',
          targetCollection: 'shops',
          targetId: targetShop.id,
          details: `frais=${parsed.data.deliveryFeeFcfa}F · seuil=${parsed.data.freeShippingThresholdFcfa ?? 'aucun'}`,
        });
        res.json({ shop: updRes.rows[0] });
        return;
      }

      const allShops = Array.from(previewStore.shops.values());
      const targetShop = requestedShopId
        ? previewStore.shops.get(requestedShopId)
        : allShops.find((s) => s.ownerUid === actor.uid) ??
          (actor.shopId ? previewStore.shops.get(actor.shopId) : undefined);

      if (!targetShop) {
        res.status(404).json({ error: 'Boutique vendeur introuvable.' });
        return;
      }
      if (!isAdmin && targetShop.ownerUid !== actor.uid && actor.shopId !== targetShop.id) {
        res.status(403).json({
          error: 'Accès refusé : vous ne pouvez configurer que votre propre boutique.',
        });
        return;
      }

      const updatedShop: Shop = {
        ...targetShop,
        deliveryFeeFcfa: parsed.data.deliveryFeeFcfa,
        freeShippingThresholdFcfa: parsed.data.freeShippingThresholdFcfa,
        pickupAddress:
          parsed.data.pickupAddress !== undefined
            ? parsed.data.pickupAddress
            : targetShop.pickupAddress,
        pickupHours:
          parsed.data.pickupHours !== undefined
            ? parsed.data.pickupHours
            : targetShop.pickupHours,
        updatedAt: nowIso,
      };
      previewStore.shops.set(targetShop.id, updatedShop);
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'vendor_shop_delivery_updated',
        targetCollection: 'shops',
        targetId: targetShop.id,
        details: `frais=${parsed.data.deliveryFeeFcfa}F · seuil=${parsed.data.freeShippingThresholdFcfa ?? 'aucun'}`,
      });
      res.json({ shop: updatedShop });
    },
  );

  router.get(
    '/vendor/products',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';

      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          isAdmin
            ? `SELECT id, reference, name, brand, shop_id AS "shopId", shop_name AS "shopName",
                      owner_uid AS "ownerUid", condition, segment, color,
                      price_fcfa AS "priceFcfa", material, origin, sizes,
                      stock_count AS "stockCount", is_unique_piece AS "isUniquePiece",
                      is_new_arrival AS "isNewArrival", is_best_seller AS "isBestSeller",
                      is_early_access AS "isEarlyAccess", premium_discount_pct AS "premiumDiscountPct",
                      status, images, description, geo_city AS "geoCity",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM products ORDER BY created_at DESC LIMIT 200`
            : `SELECT p.id, p.reference, p.name, p.brand, p.shop_id AS "shopId",
                      p.shop_name AS "shopName", p.owner_uid AS "ownerUid", p.condition,
                      p.segment, p.color, p.price_fcfa AS "priceFcfa", p.material, p.origin,
                      p.sizes, p.stock_count AS "stockCount", p.is_unique_piece AS "isUniquePiece",
                      p.is_new_arrival AS "isNewArrival", p.is_best_seller AS "isBestSeller",
                      p.is_early_access AS "isEarlyAccess", p.premium_discount_pct AS "premiumDiscountPct",
                      p.status, p.images, p.description, p.geo_city AS "geoCity",
                      p.created_at AS "createdAt", p.updated_at AS "updatedAt"
               FROM products p
               LEFT JOIN shops s ON s.id = p.shop_id
               WHERE p.owner_uid = $1 OR s.owner_uid = $1
               ORDER BY p.created_at DESC LIMIT 200`,
          isAdmin ? [] : [actor.uid],
        );
        res.json({
          products: result.rows.map((p) =>
            normalizeProduct({ ...(p as Product), reviews: [] }),
          ),
        });
        return;
      }

      const actorShopIds = new Set(
        Array.from(previewStore.shops.values())
          .filter((s) => s.ownerUid === actor.uid)
          .map((s) => s.id),
      );
      const products = Array.from(previewStore.products.values()).filter(
        (p) => isAdmin || p.ownerUid === actor.uid || actorShopIds.has(p.shopId),
      );
      res.json({ products });
    },
  );

  router.get(
    '/vendor/orders',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const shouldMinimize = actor.role === 'vendor';

      if (hasPostgresConfigured()) {
        const result = await getPgPool().query<OrderConfirmation>(
          `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                  seller_uids AS "sellerUids", shop_ids AS "shopIds",
                  customer_name AS "customerName", phone, city, address,
                  delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                  payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                  fulfillment_status AS "fulfillmentStatus",
                  subtotal_fcfa AS "subtotalFcfa", shipping_fcfa AS "shippingFcfa",
                  total_fcfa AS "totalFcfa", item_count AS "itemCount",
                  estimated_delivery AS "estimatedDelivery", items,
                  created_at AS "createdAt", updated_at AS "updatedAt"
           FROM orders WHERE seller_uids ? $1 ORDER BY created_at DESC LIMIT 100`,
          [actor.uid],
        );
        res.json({
          orders: shouldMinimize
            ? result.rows.map(minimizeOrderForVendor)
            : result.rows,
        });
        return;
      }

      const orders = Array.from(previewStore.orders.values()).filter((o) =>
        o.sellerUids?.includes(actor.uid),
      );
      res.json({
        orders: shouldMinimize ? orders.map(minimizeOrderForVendor) : orders,
      });
    },
  );

  router.get(
    '/vendor/stats',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const [prodsR, ordersR, payoutsR, reportsR] = await Promise.all([
          pool.query<Product>(
            `SELECT p.id, p.status, p.stock_count AS "stockCount"
             FROM products p
             LEFT JOIN shops s ON s.id = p.shop_id
             WHERE p.owner_uid = $1 OR s.owner_uid = $1`,
            [actor.uid],
          ),
          pool.query<OrderConfirmation>(
            `SELECT id, total_fcfa AS "totalFcfa", payment_status AS "paymentStatus",
                    fulfillment_status AS "fulfillmentStatus"
             FROM orders WHERE seller_uids ? $1`,
            [actor.uid],
          ),
          pool.query(
            `SELECT id, amount_fcfa AS "amountFcfa", status
             FROM payout_requests WHERE owner_uid = $1`,
            [actor.uid],
          ),
          pool.query<{ count: string }>(
            `SELECT COUNT(*)::text AS count
             FROM confusion_reports r
             JOIN shops s ON s.id = r.shop_id
             WHERE s.owner_uid = $1 AND r.status = 'open'`,
            [actor.uid],
          ),
        ]);

        const stats = computeVendorStats({
          products: prodsR.rows,
          orders: ordersR.rows,
          payouts: payoutsR.rows,
          openReportsCount: Number(reportsR.rows[0]?.count ?? 0),
        });
        res.json({ stats });
        return;
      }

      const actorShopIds = new Set(
        Array.from(previewStore.shops.values())
          .filter((s) => s.ownerUid === actor.uid)
          .map((s) => s.id),
      );
      const products = Array.from(previewStore.products.values()).filter(
        (p) => p.ownerUid === actor.uid || actorShopIds.has(p.shopId),
      );
      const orders = Array.from(previewStore.orders.values()).filter((o) =>
        o.sellerUids?.includes(actor.uid),
      );
      const payouts = Array.from(previewStore.payouts.values()).filter(
        (p) => p.ownerUid === actor.uid,
      );
      const openReportsCount = previewStore.confusionReports.filter(
        (r) => r.status === 'open' && r.shopId && actorShopIds.has(r.shopId),
      ).length;

      res.json({
        stats: computeVendorStats({
          products,
          orders,
          payouts,
          openReportsCount,
        }),
      });
    },
  );

  router.get(
    '/vendor/reports',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';

      if (hasPostgresConfigured()) {
        const result = await getPgPool().query<ConfusionReport>(
          isAdmin
            ? `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                      product_id AS "productId", product_name AS "productName",
                      buyer_uid AS "buyerUid", shop_id AS "shopId", message, status,
                      vendor_reply AS "vendorReply", created_at AS "createdAt",
                      updated_at AS "updatedAt"
               FROM confusion_reports ORDER BY created_at DESC LIMIT 100`
            : `SELECT r.id, r.order_id AS "orderId", r.order_number AS "orderNumber",
                      r.product_id AS "productId", r.product_name AS "productName",
                      r.buyer_uid AS "buyerUid", r.shop_id AS "shopId", r.message, r.status,
                      r.vendor_reply AS "vendorReply", r.created_at AS "createdAt",
                      r.updated_at AS "updatedAt"
               FROM confusion_reports r
               JOIN shops s ON s.id = r.shop_id
               WHERE s.owner_uid = $1
               ORDER BY r.created_at DESC LIMIT 100`,
          isAdmin ? [] : [actor.uid],
        );
        res.json({ reports: result.rows });
        return;
      }

      const actorShopIds = new Set(
        Array.from(previewStore.shops.values())
          .filter((s) => s.ownerUid === actor.uid)
          .map((s) => s.id),
      );
      const reports = previewStore.confusionReports.filter(
        (r) => isAdmin || (r.shopId && actorShopIds.has(r.shopId)),
      );
      res.json({ reports });
    },
  );

  router.patch(
    '/reports/:reportId/reply',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const parsed = ReplyConfusionReportSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const reportId = req.params.reportId;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const found = await pool.query<{ id: string; shop_id: string | null; owner_uid: string | null }>(
          `SELECT r.id, r.shop_id, s.owner_uid
           FROM confusion_reports r
           LEFT JOIN shops s ON s.id = r.shop_id
           WHERE r.id = $1 LIMIT 1`,
          [reportId],
        );
        const row = found.rows[0];
        if (!row) {
          res.status(404).json({ error: 'Signalement introuvable.' });
          return;
        }
        if (!isAdmin && row.owner_uid !== actor.uid) {
          res.status(403).json({ error: 'Accès refusé à ce signalement.' });
          return;
        }
        await pool.query(
          `UPDATE confusion_reports
           SET vendor_reply = $2, status = $3, updated_at = NOW()
           WHERE id = $1`,
          [reportId, parsed.data.reply, parsed.data.status],
        );
      } else {
        const idx = previewStore.confusionReports.findIndex(
          (r) => r.id === reportId,
        );
        if (idx === -1) {
          res.status(404).json({ error: 'Signalement introuvable.' });
          return;
        }
        const rep = previewStore.confusionReports[idx];
        const shop = rep.shopId ? previewStore.shops.get(rep.shopId) : undefined;
        if (!isAdmin && shop?.ownerUid !== actor.uid) {
          res.status(403).json({ error: 'Accès refusé à ce signalement.' });
          return;
        }
        previewStore.confusionReports[idx] = {
          ...rep,
          vendorReply: parsed.data.reply,
          status: parsed.data.status,
          updatedAt: new Date().toISOString(),
        };
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `confusion_report_${parsed.data.status}`,
        targetCollection: 'confusion_reports',
        targetId: reportId,
      });
      res.json({ ok: true });
    },
  );

  router.post(
    '/vendor/products',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = SaveProductSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const p = parsed.data;
      const coords =
        typeof p.lat === 'number' && typeof p.lng === 'number'
          ? { lat: p.lat, lng: p.lng }
          : getShopCoordinates(p.shopId, [], p.geoCity);
      const nowIso = new Date().toISOString();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const [shopR, prodR] = await Promise.all([
          pool.query<Pick<Shop, 'id' | 'ownerUid' | 'status'>>(
            `SELECT id, owner_uid AS "ownerUid", status FROM shops WHERE id = $1 LIMIT 1`,
            [p.shopId],
          ),
          pool.query<Pick<Product, 'id' | 'ownerUid' | 'shopId'>>(
            `SELECT id, owner_uid AS "ownerUid", shop_id AS "shopId" FROM products WHERE id = $1 LIMIT 1`,
            [p.id],
          ),
        ]);

        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop: shopR.rows[0] ?? null,
          existingProduct: prodR.rows[0] ?? null,
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || 'Accès refusé.' });
          return;
        }

        const effectiveOwnerUid = prodR.rows[0]?.ownerUid || actor.uid;

        await pool.query(
          `INSERT INTO products (
            id, reference, name, brand, shop_id, shop_name, owner_uid, condition,
            segment, color, price_fcfa, material, origin, sizes, stock_count,
            is_unique_piece, is_new_arrival, is_best_seller, is_early_access,
            premium_discount_pct, status, images, image_blur_map, description,
            geo_city, pickup_point_id, lat, lng, location, payment_methods,
            featured_note, published_at, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8,
            $9, $10, $11, $12, $13, $14::jsonb, $15,
            $16, $17, $18, $19,
            $20, $21, $22::jsonb, $23::jsonb, $24,
            $25, $26, $27, $28, ST_SetSRID(ST_MakePoint($28, $27), 4326)::geography,
            $29::jsonb, $30, NOW(), NOW()
          )
          ON CONFLICT (id) DO UPDATE SET
            name = EXCLUDED.name,
            condition = EXCLUDED.condition,
            segment = EXCLUDED.segment,
            color = EXCLUDED.color,
            price_fcfa = EXCLUDED.price_fcfa,
            material = EXCLUDED.material,
            sizes = EXCLUDED.sizes,
            stock_count = EXCLUDED.stock_count,
            is_unique_piece = EXCLUDED.is_unique_piece,
            is_early_access = EXCLUDED.is_early_access,
            premium_discount_pct = EXCLUDED.premium_discount_pct,
            images = EXCLUDED.images,
            image_blur_map = EXCLUDED.image_blur_map,
            description = EXCLUDED.description,
            geo_city = EXCLUDED.geo_city,
            status = EXCLUDED.status,
            updated_at = NOW()`,
          [
            p.id,
            p.reference,
            p.name,
            p.brand,
            p.shopId,
            p.shopName,
            effectiveOwnerUid,
            p.condition,
            p.segment,
            p.color ?? null,
            p.priceFcfa,
            p.material,
            p.origin,
            JSON.stringify(p.sizes),
            p.stockCount,
            p.isUniquePiece,
            p.isNewArrival,
            p.isBestSeller,
            p.isEarlyAccess ?? false,
            p.premiumDiscountPct ?? 0,
            p.status,
            JSON.stringify(p.images),
            JSON.stringify(p.imageBlurMap ?? {}),
            p.description,
            p.geoCity,
            p.pickupPointId ?? null,
            coords.lat,
            coords.lng,
            JSON.stringify(p.paymentMethods),
            p.featuredNote ?? null,
          ],
        );
      } else {
        const targetShop = previewStore.shops.get(p.shopId) ?? null;
        const existingProduct = previewStore.products.get(p.id) ?? null;
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop,
          existingProduct,
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || 'Accès refusé.' });
          return;
        }

        const normalized = normalizeProduct({
          ...p,
          ownerUid: existingProduct?.ownerUid || actor.uid,
          lat: coords.lat,
          lng: coords.lng,
          reviews: existingProduct?.reviews ?? [],
          publishedAt: existingProduct?.publishedAt ?? nowIso,
          updatedAt: nowIso,
        });
        previewStore.products.set(normalized.id, normalized);
      }

      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'product_saved',
        targetCollection: 'products',
        targetId: p.id,
        details: `${p.name} (${p.priceFcfa} F)`,
      });

      res.status(201).json({ ok: true, id: p.id });
    },
  );

  router.patch(
    '/vendor/products/:productId/archive',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const productId = req.params.productId;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const prodR = await pool.query<Pick<Product, 'id' | 'ownerUid' | 'shopId'>>(
          `SELECT id, owner_uid AS "ownerUid", shop_id AS "shopId" FROM products WHERE id = $1 LIMIT 1`,
          [productId],
        );
        const existingProduct = prodR.rows[0];
        if (!existingProduct) {
          res.status(404).json({ error: 'Article introuvable.' });
          return;
        }
        const shopR = await pool.query<Pick<Shop, 'id' | 'ownerUid' | 'status'>>(
          `SELECT id, owner_uid AS "ownerUid", status FROM shops WHERE id = $1 LIMIT 1`,
          [existingProduct.shopId],
        );
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop: shopR.rows[0] ?? null,
          existingProduct,
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || 'Accès refusé.' });
          return;
        }

        await pool.query(
          `UPDATE products SET status = 'archived', updated_at = NOW() WHERE id = $1`,
          [productId],
        );
      } else {
        const existingProduct = previewStore.products.get(productId);
        if (!existingProduct) {
          res.status(404).json({ error: 'Article introuvable.' });
          return;
        }
        const targetShop = previewStore.shops.get(existingProduct.shopId) ?? null;
        const decision = canManageProduct({
          actorUid: actor.uid,
          actorRole: actor.role,
          targetShop,
          existingProduct,
        });
        if (!decision.allowed) {
          res.status(403).json({ error: decision.reason || 'Accès refusé.' });
          return;
        }
        previewStore.products.set(productId, {
          ...existingProduct,
          status: 'archived',
          updatedAt: new Date().toISOString(),
        });
      }
      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'product_archived',
        targetCollection: 'products',
        targetId: productId,
      });
      res.json({ ok: true });
    },
  );

  router.get(
    '/vendor/payouts',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          `SELECT id, shop_id AS "shopId", owner_uid AS "ownerUid",
                  amount_fcfa AS "amountFcfa", mobile_money_number AS "mobileMoneyNumber",
                  provider, status, note, created_at AS "createdAt", updated_at AS "updatedAt"
           FROM payout_requests WHERE owner_uid = $1 ORDER BY created_at DESC`,
          [actor.uid],
        );
        res.json({ payouts: result.rows });
        return;
      }
      const payouts = Array.from(previewStore.payouts.values()).filter(
        (p) => p.ownerUid === actor.uid,
      );
      res.json({ payouts });
    },
  );

  router.post(
    '/vendor/payouts',
    requireAuth,
    requireRole(['vendor', 'admin', 'super_admin']),
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = PayoutRequestSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const isAdmin =
        actor.role === 'admin' || actor.role === 'super_admin';
      const id = `pay-${Date.now()}`;
      const nowIso = new Date().toISOString();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const shopR = await pool.query<{ id: string; owner_uid: string | null; status: string }>(
          `SELECT id, owner_uid, status FROM shops WHERE id = $1 LIMIT 1`,
          [parsed.data.shopId],
        );
        const shop = shopR.rows[0];
        if (!shop) {
          res.status(404).json({ error: 'Boutique introuvable.' });
          return;
        }
        if (!isAdmin && shop.owner_uid !== actor.uid) {
          res.status(403).json({
            error: 'Accès refusé : vous ne pouvez demander un retrait que pour votre propre boutique.',
          });
          return;
        }

        if (!isAdmin) {
          const [ordersR, payoutsR] = await Promise.all([
            pool.query<OrderConfirmation>(
              `SELECT id, total_fcfa AS "totalFcfa", payment_status AS "paymentStatus",
                      fulfillment_status AS "fulfillmentStatus"
               FROM orders WHERE seller_uids ? $1`,
              [actor.uid],
            ),
            pool.query(
              `SELECT id, amount_fcfa AS "amountFcfa", status
               FROM payout_requests WHERE owner_uid = $1`,
              [actor.uid],
            ),
          ]);
          const stats = computeVendorStats({
            products: [],
            orders: ordersR.rows,
            payouts: payoutsR.rows,
            openReportsCount: 0,
          });
          if (parsed.data.amountFcfa > stats.availableBalanceFcfa) {
            res.status(400).json({
              error: `Montant supérieur au solde disponible (${stats.availableBalanceFcfa.toLocaleString('fr-FR')} F).`,
            });
            return;
          }
        }

        await pool.query(
          `INSERT INTO payout_requests (id, shop_id, owner_uid, amount_fcfa, mobile_money_number, provider, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'requested')`,
          [
            id,
            parsed.data.shopId,
            shop.owner_uid || actor.uid,
            parsed.data.amountFcfa,
            parsed.data.mobileMoneyNumber,
            parsed.data.provider,
          ],
        );
      } else {
        const shop = previewStore.shops.get(parsed.data.shopId);
        if (!shop) {
          res.status(404).json({ error: 'Boutique introuvable.' });
          return;
        }
        if (!isAdmin && shop.ownerUid !== actor.uid) {
          res.status(403).json({
            error: 'Accès refusé : vous ne pouvez demander un retrait que pour votre propre boutique.',
          });
          return;
        }
        if (!isAdmin) {
          const stats = computeVendorStats({
            products: [],
            orders: Array.from(previewStore.orders.values()).filter((o) =>
              o.sellerUids?.includes(actor.uid),
            ),
            payouts: Array.from(previewStore.payouts.values()).filter(
              (p) => p.ownerUid === actor.uid,
            ),
            openReportsCount: 0,
          });
          if (parsed.data.amountFcfa > stats.availableBalanceFcfa) {
            res.status(400).json({
              error: `Montant supérieur au solde disponible (${stats.availableBalanceFcfa.toLocaleString('fr-FR')} F).`,
            });
            return;
          }
        }

        previewStore.payouts.set(id, {
          id,
          shopId: parsed.data.shopId,
          ownerUid: shop.ownerUid || actor.uid,
          amountFcfa: parsed.data.amountFcfa,
          mobileMoneyNumber: parsed.data.mobileMoneyNumber,
          provider: parsed.data.provider,
          status: 'requested',
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      const payout = {
        id,
        shopId: parsed.data.shopId,
        ownerUid: actor.uid,
        amountFcfa: parsed.data.amountFcfa,
        mobileMoneyNumber: parsed.data.mobileMoneyNumber,
        provider: parsed.data.provider,
        status: 'requested' as const,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'payout_requested',
        targetCollection: 'payout_requests',
        targetId: id,
        details: `${payout.amountFcfa} F via ${payout.provider}`,
      });

      res.status(201).json({ payout });
    },
  );

  // ===========================================================================
  // OPÉRATEUR POINT RELAIS (Retraits & Validation QR à usage unique)
  // ===========================================================================
  router.get(
    '/relay/orders',
    requireAuth,
    requireRole(['relay_operator', 'admin', 'super_admin']),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      if (hasPostgresConfigured()) {
        const result = await getPgPool().query<OrderConfirmation>(
          `SELECT id, order_number AS "orderNumber", customer_name AS "customerName",
                  phone, delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                  payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                  qr_used_at AS "qrUsedAt", item_count AS "itemCount", items,
                  created_at AS "createdAt"
           FROM orders
           WHERE delivery_mode = 'pickup'
           ORDER BY created_at DESC LIMIT 120`,
        );
        const scoped = result.rows.filter(
          (o) =>
            actor.role !== 'relay_operator' ||
            !actor.relayPointId ||
            !o.pickupPointId ||
            o.pickupPointId === actor.relayPointId,
        );
        res.json({ orders: scoped.map(minimizeOrderForRelay) });
        return;
      }

      const orders = Array.from(previewStore.orders.values())
        .filter(
          (o) =>
            o.deliveryMode === 'pickup' &&
            (actor.role !== 'relay_operator' ||
              !actor.relayPointId ||
              !o.pickupPointId ||
              o.pickupPointId === actor.relayPointId),
        )
        .map(minimizeOrderForRelay);
      res.json({ orders });
    },
  );

  router.post(
    '/relay/scan',
    requireAuth,
    requireRole(['relay_operator', 'admin', 'super_admin']),
    writeLimiter,
    async (req: AuthenticatedRequest, res) => {
      const parsed = RelayScanSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const { orderId, orderNumber, qrToken } = parsed.data;
      const nowIso = new Date().toISOString();

      let order: OrderConfirmation | undefined;
      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const resOrd = await pool.query<OrderConfirmation>(
          orderId
            ? `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                      customer_name AS "customerName", phone, city, address,
                      delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                      payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                      qr_token AS "qrToken", qr_used_at AS "qrUsedAt",
                      total_fcfa AS "totalFcfa", item_count AS "itemCount", items,
                      created_at AS "createdAt"
               FROM orders WHERE id = $1 LIMIT 1`
            : `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                      customer_name AS "customerName", phone, city, address,
                      delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                      payment_status AS "paymentStatus", fulfillment_status AS "fulfillmentStatus",
                      qr_token AS "qrToken", qr_used_at AS "qrUsedAt",
                      total_fcfa AS "totalFcfa", item_count AS "itemCount", items,
                      created_at AS "createdAt"
               FROM orders WHERE order_number = $1 OR qr_token = $2 LIMIT 1`,
          orderId ? [orderId] : [orderNumber || '', qrToken],
        );
        order = resOrd.rows[0];
      } else {
        if (orderId) {
          order = previewStore.orders.get(orderId);
        } else {
          order = Array.from(previewStore.orders.values()).find(
            (o) =>
              (orderNumber && o.orderNumber === orderNumber) ||
              o.qrToken === qrToken,
          );
        }
      }

      if (!order) {
        res.status(404).json({ error: 'Commande introuvable pour ce code QR.' });
        return;
      }
      if (order.deliveryMode !== 'pickup') {
        res.status(400).json({
          error: 'Cette commande est prévue en livraison à domicile, pas en retrait relais.',
        });
        return;
      }
      if (
        actor.role === 'relay_operator' &&
        actor.relayPointId &&
        order.pickupPointId &&
        order.pickupPointId !== actor.relayPointId
      ) {
        res.status(403).json({
          error: 'Ce colis est rattaché à un autre point relais.',
        });
        return;
      }
      if (order.qrUsedAt || order.fulfillmentStatus === 'delivered') {
        res.status(409).json({
          error: 'Ce code QR a déjà été utilisé pour valider la remise du colis.',
        });
        return;
      }
      if (
        order.paymentStatus !== 'paid' &&
        order.paymentStatus !== 'cod_confirmed'
      ) {
        res.status(400).json({
          error: 'Le paiement de cette commande doit être validé avant remise.',
        });
        return;
      }
      if (
        !verifyQrTokenMatchesOrder(
          qrToken,
          order.qrToken || '',
          order.orderNumber,
        )
      ) {
        res.status(403).json({ error: 'Code QR invalide ou falsifié.' });
        return;
      }

      const targetOrderId = order.id || order.orderNumber;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `UPDATE orders
           SET fulfillment_status = 'delivered', qr_used_at = NOW(), updated_at = NOW()
           WHERE id = $1`,
          [targetOrderId],
        );
      } else {
        previewStore.orders.set(targetOrderId, {
          ...order,
          id: targetOrderId,
          fulfillmentStatus: 'delivered',
          qrUsedAt: nowIso,
          updatedAt: nowIso,
        });
      }

      if (order.buyerUid) {
        await grantDeliveryLoyaltyPoints({
          buyerUid: order.buyerUid,
          orderId: targetOrderId,
          orderNumber: order.orderNumber,
          totalFcfa: order.totalFcfa,
        });
      }

      await recordOrderStatusChangeEvent({
        orderId: targetOrderId,
        orderNumber: order.orderNumber,
        shopIds: order.shopIds ?? [],
        pickupPointId: order.pickupPointId,
        previousStatus: order.fulfillmentStatus ?? 'shipped',
        newStatus: 'delivered',
        origin: actor.role === 'relay_operator' ? 'relay_operator' : 'admin',
        actorUid: actor.uid,
        actorRole: actor.role,
        reason: 'Retrait validé par scan QR unique',
        paymentStatusAtEvent: order.paymentStatus,
        createdAt: nowIso,
      });

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'relay_qr_validated',
        targetCollection: 'orders',
        targetId: targetOrderId,
        details: `${order.orderNumber}`,
      });

      res.json({
        ok: true,
        order: minimizeOrderForRelay({
          ...order,
          fulfillmentStatus: 'delivered',
          qrUsedAt: nowIso,
        }),
      });
    },
  );

  // ===========================================================================
  // CONSOLE ADMIN & SUPER ADMIN (Matrice RBAC Dynamique Niveaux 0 à 5)
  // ===========================================================================
  router.get(
    '/admin/overview',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('VIEW_ADMIN_OVERVIEW'),
    async (_req, res) => {
      const permissions = await getAdminPermissionsMatrix();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const [usersR, shopsR, prodsR, ordersR, payoutsR, logsR, reportsR, bannersR] =
          await Promise.all([
            pool.query(
              `SELECT id, email, full_name AS "fullName", phone, provider, role,
                      permission_level AS "permissionLevel", status,
                      shop_id AS "shopId", is_premium AS "isPremium",
                      loyalty_points AS "loyaltyPoints", relay_point_id AS "relayPointId",
                      created_at AS "createdAt"
               FROM users ORDER BY created_at DESC LIMIT 200`,
            ),
            pool.query(
              `SELECT id, owner_uid AS "ownerUid", name, city, rating::float8, review_count AS "reviewCount",
                      specialty, description, phone, verified, status, lat, lng,
                      pickup_address AS "pickupAddress", pickup_hours AS "pickupHours",
                      delivery_fee_fcfa AS "deliveryFeeFcfa",
                      free_shipping_threshold_fcfa AS "freeShippingThresholdFcfa",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM shops ORDER BY created_at DESC`,
            ),
            pool.query(
              `SELECT id, reference, name, brand, shop_id AS "shopId", shop_name AS "shopName",
                      owner_uid AS "ownerUid", condition, segment, color,
                      price_fcfa AS "priceFcfa", material, origin, sizes,
                      stock_count AS "stockCount", is_unique_piece AS "isUniquePiece",
                      is_new_arrival AS "isNewArrival", is_best_seller AS "isBestSeller",
                      is_early_access AS "isEarlyAccess", premium_discount_pct AS "premiumDiscountPct",
                      status, images, description, geo_city AS "geoCity",
                      created_at AS "createdAt", updated_at AS "updatedAt"
               FROM products ORDER BY created_at DESC LIMIT 200`,
            ),
            pool.query(
              `SELECT id, order_number AS "orderNumber", buyer_uid AS "buyerUid",
                      customer_name AS "customerName", phone, city, address,
                      delivery_mode AS "deliveryMode", pickup_point_id AS "pickupPointId",
                      payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                      fulfillment_status AS "fulfillmentStatus", total_fcfa AS "totalFcfa",
                      item_count AS "itemCount", items, qr_used_at AS "qrUsedAt",
                      created_at AS "createdAt"
               FROM orders ORDER BY created_at DESC LIMIT 100`,
            ),
            pool.query(
              `SELECT id, shop_id AS "shopId", owner_uid AS "ownerUid",
                      amount_fcfa AS "amountFcfa", mobile_money_number AS "mobileMoneyNumber",
                      provider, status, created_at AS "createdAt"
               FROM payout_requests ORDER BY created_at DESC LIMIT 100`,
            ),
            pool.query(
              `SELECT id, actor_uid AS "actorUid", actor_role AS "actorRole",
                      actor_ip AS "actorIp", action, target_collection AS "targetCollection",
                      target_id AS "targetId", details, prev_hash AS "prevHash",
                      entry_hash AS "entryHash", created_at AS "createdAt"
               FROM audit_logs ORDER BY created_at DESC LIMIT 60`,
            ),
            pool.query(
              `SELECT id, order_id AS "orderId", order_number AS "orderNumber",
                      product_id AS "productId", product_name AS "productName",
                      buyer_uid AS "buyerUid", shop_id AS "shopId", message, status,
                      vendor_reply AS "vendorReply", created_at AS "createdAt",
                      updated_at AS "updatedAt"
               FROM confusion_reports ORDER BY created_at DESC LIMIT 100`,
            ),
            pool.query(
              `SELECT id, title, subtitle, cta_label AS "ctaLabel",
                      target_url AS "targetUrl", active, created_at AS "createdAt"
               FROM banners ORDER BY created_at DESC LIMIT 30`,
            ),
          ]);

        res.json({
          users: usersR.rows.map((u) => ({ ...u, rememberMe: true })),
          shops: shopsR.rows,
          products: prodsR.rows.map((p) =>
            normalizeProduct({ ...(p as Product), reviews: [] }),
          ),
          orders: ordersR.rows,
          payouts: payoutsR.rows,
          auditLogs: logsR.rows,
          confusionReports: reportsR.rows,
          banners: bannersR.rows,
          permissions,
        });
        return;
      }

      res.json({
        users: Array.from(previewStore.users.values()).map((u) =>
          previewStore.toUserSession(u, true),
        ),
        shops: Array.from(previewStore.shops.values()),
        products: Array.from(previewStore.products.values()),
        orders: Array.from(previewStore.orders.values()),
        payouts: Array.from(previewStore.payouts.values()),
        auditLogs: previewStore.auditLogs,
        confusionReports: previewStore.confusionReports,
        banners: previewStore.banners,
        permissions,
      });
    },
  );

  router.patch(
    '/admin/shops/:shopId/status',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('APPROVE_VENDOR'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminShopStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const shopId = req.params.shopId;
      const status = parsed.data.status;

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const shopRes = await pool.query<{ owner_uid: string | null; name: string }>(
          'SELECT owner_uid, name FROM shops WHERE id = $1 LIMIT 1',
          [shopId],
        );
        await pool.query(
          'UPDATE shops SET status = $2, verified = $3, updated_at = NOW() WHERE id = $1',
          [shopId, status, status === 'active'],
        );
        const ownerUid = shopRes.rows[0]?.owner_uid;
        if (ownerUid && status === 'active') {
          await pool.query(
            `UPDATE users SET role = 'vendor', shop_id = $2, updated_at = NOW() WHERE id = $1 AND role = 'buyer'`,
            [ownerUid, shopId],
          );
        }
      } else {
        const shop = previewStore.shops.get(shopId);
        if (shop) {
          previewStore.shops.set(shopId, {
            ...shop,
            status,
            verified: status === 'active',
            updatedAt: new Date().toISOString(),
          });
          if (shop.ownerUid && status === 'active') {
            const owner = previewStore.users.get(shop.ownerUid);
            if (owner && owner.role === 'buyer') {
              previewStore.users.set(shop.ownerUid, {
                ...owner,
                role: 'vendor',
                shopId,
              });
            }
          }
        }
      }

      await invalidateCatalogCaches();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `shop_${status}`,
        targetCollection: 'shops',
        targetId: shopId,
      });
      res.json({ ok: true });
    },
  );

  router.patch(
    '/admin/payouts/:payoutId',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('MODERATE_PAYOUTS'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminPayoutStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const payoutId = req.params.payoutId;
      const nowIso = new Date().toISOString();
      const confirmedAtValue =
        parsed.data.confirmedAt ||
        (parsed.data.status === 'paid' && parsed.data.externalRef
          ? nowIso
          : undefined);
      if (hasPostgresConfigured()) {
        await getPgPool()
          .query(
            `UPDATE payout_requests
             SET status = $2,
                 external_ref = COALESCE($3, external_ref),
                 confirmed_at = COALESCE($4::timestamptz, confirmed_at),
                 updated_at = NOW()
             WHERE id = $1`,
            [
              payoutId,
              parsed.data.status,
              parsed.data.externalRef ?? null,
              confirmedAtValue ?? null,
            ],
          )
          .catch(async () => {
            await getPgPool().query(
              'UPDATE payout_requests SET status = $2, updated_at = NOW() WHERE id = $1',
              [payoutId, parsed.data.status],
            );
          });
      } else {
        const existing = previewStore.payouts.get(payoutId);
        if (existing) {
          previewStore.payouts.set(payoutId, {
            ...existing,
            status: parsed.data.status,
            ...(parsed.data.externalRef
              ? { externalRef: parsed.data.externalRef }
              : {}),
            ...(confirmedAtValue ? { confirmedAt: confirmedAtValue } : {}),
            updatedAt: nowIso,
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `payout_${parsed.data.status}`,
        targetCollection: 'payout_requests',
        targetId: payoutId,
        details: parsed.data.externalRef ? `ref=${parsed.data.externalRef}` : undefined,
      });
      res.json({ ok: true });
    },
  );

  router.patch(
    '/admin/users/:uid/status',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('SUSPEND_USER'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminUserStatusSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const uid = req.params.uid;
      if (parsed.data.status === 'anonymized') {
        res.status(400).json({
          error: 'Utilisez POST /api/admin/users/:uid/anonymize pour anonymiser un compte.',
        });
        return;
      }

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const target = await pool.query<{ email: string | null; role: string }>(
          'SELECT email, role FROM users WHERE id = $1 LIMIT 1',
          [uid],
        );
        if (
          target.rows[0]?.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
          parsed.data.status === 'suspended'
        ) {
          res.status(403).json({
            error: 'Le Super Admin principal ne peut pas être suspendu.',
          });
          return;
        }
        await pool.query(
          'UPDATE users SET status = $2, updated_at = NOW() WHERE id = $1',
          [uid, parsed.data.status],
        );
      } else {
        const user = previewStore.users.get(uid);
        if (
          user?.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
          parsed.data.status === 'suspended'
        ) {
          res.status(403).json({
            error: 'Le Super Admin principal ne peut pas être suspendu.',
          });
          return;
        }
        if (user) {
          previewStore.users.set(uid, { ...user, status: parsed.data.status });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `user_${parsed.data.status}`,
        targetCollection: 'users',
        targetId: uid,
      });
      res.json({ ok: true });
    },
  );

  router.post(
    '/admin/users/:uid/anonymize',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('ANONYMIZE_USER'),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const result = await performUserAnonymization({
        targetUid: req.params.uid,
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
      });
      if (!result.ok) {
        res.status(result.status ?? 400).json({ error: result.error });
        return;
      }
      res.json({ ok: true });
    },
  );

  router.patch(
    '/admin/users/:uid/role',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('CHANGE_USER_ROLE'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminUserRoleSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const uid = req.params.uid;
      const nextRole = parsed.data.role;
      const nextLevel = resolvePermissionLevel(
        nextRole,
        parsed.data.permissionLevel,
      );

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const target = await pool.query<{ email: string | null }>(
          'SELECT email FROM users WHERE id = $1 LIMIT 1',
          [uid],
        );
        if (
          target.rows[0]?.email?.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
          nextRole !== 'super_admin'
        ) {
          res.status(403).json({
            error: 'Le rôle du Super Admin principal est protégé.',
          });
          return;
        }
        await pool.query(
          `UPDATE users
           SET role = $2,
               permission_level = $3,
               relay_point_id = COALESCE($4, relay_point_id),
               updated_at = NOW()
           WHERE id = $1`,
          [uid, nextRole, nextLevel, parsed.data.relayPointId ?? null],
        );
      } else {
        const user = previewStore.users.get(uid);
        if (
          user?.email.toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL &&
          nextRole !== 'super_admin'
        ) {
          res.status(403).json({
            error: 'Le rôle du Super Admin principal est protégé.',
          });
          return;
        }
        if (user) {
          previewStore.users.set(uid, {
            ...user,
            role: nextRole,
            permissionLevel: nextLevel,
            ...(parsed.data.relayPointId
              ? { relayPointId: parsed.data.relayPointId }
              : {}),
            updatedAt: new Date().toISOString(),
          });
        }
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `user_role_${nextRole}_lvl${nextLevel}`,
        targetCollection: 'users',
        targetId: uid,
      });
      res.json({ ok: true, role: nextRole, permissionLevel: nextLevel });
    },
  );

  router.patch(
    '/admin/orders/:orderId',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('RESOLVE_DISPUTES'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminOrderUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const orderId = req.params.orderId;
      const nowIso = new Date().toISOString();
      let currentOrder:
        | Pick<
            OrderConfirmation,
            | 'id'
            | 'orderNumber'
            | 'shopIds'
            | 'pickupPointId'
            | 'paymentMethod'
            | 'paymentStatus'
            | 'fulfillmentStatus'
            | 'totalFcfa'
            | 'fedapayTransactionId'
          >
        | undefined;

      if (hasPostgresConfigured()) {
        const prev = await getPgPool().query<{
          id: string;
          order_number: string;
          shop_ids: string[];
          pickup_point_id: string | null;
          payment_method: OrderConfirmation['paymentMethod'];
          payment_status: OrderConfirmation['paymentStatus'];
          fulfillment_status: OrderConfirmation['fulfillmentStatus'];
          total_fcfa: number;
          fedapay_transaction_id: string | null;
        }>(
          `SELECT id, order_number, shop_ids, pickup_point_id, payment_method,
                  payment_status, fulfillment_status, total_fcfa, fedapay_transaction_id
           FROM orders WHERE id = $1 LIMIT 1`,
          [orderId],
        );
        if (prev.rows[0]) {
          const r = prev.rows[0];
          currentOrder = {
            id: r.id,
            orderNumber: r.order_number,
            shopIds: r.shop_ids ?? [],
            pickupPointId: r.pickup_point_id ?? undefined,
            paymentMethod: r.payment_method,
            paymentStatus: r.payment_status,
            fulfillmentStatus: r.fulfillment_status,
            totalFcfa: r.total_fcfa,
            fedapayTransactionId: r.fedapay_transaction_id ?? undefined,
          };
        }
        await getPgPool().query(
          `UPDATE orders
           SET payment_status = COALESCE($2, payment_status),
               fulfillment_status = COALESCE($3, fulfillment_status),
               updated_at = NOW()
           WHERE id = $1`,
          [
            orderId,
            parsed.data.paymentStatus ?? null,
            parsed.data.fulfillmentStatus ?? null,
          ],
        );
      } else {
        const order = previewStore.orders.get(orderId);
        if (order) {
          currentOrder = order;
          previewStore.orders.set(orderId, {
            ...order,
            ...(parsed.data.paymentStatus
              ? { paymentStatus: parsed.data.paymentStatus }
              : {}),
            ...(parsed.data.fulfillmentStatus
              ? { fulfillmentStatus: parsed.data.fulfillmentStatus }
              : {}),
            updatedAt: nowIso,
          });
        }
      }

      if (currentOrder) {
        if (
          parsed.data.fulfillmentStatus &&
          parsed.data.fulfillmentStatus !== currentOrder.fulfillmentStatus
        ) {
          await recordOrderStatusChangeEvent({
            orderId,
            orderNumber: currentOrder.orderNumber,
            shopIds: currentOrder.shopIds ?? [],
            pickupPointId: currentOrder.pickupPointId,
            previousStatus: currentOrder.fulfillmentStatus,
            newStatus: parsed.data.fulfillmentStatus,
            origin: 'admin',
            actorUid: actor.uid,
            actorRole: actor.role,
            reason:
              parsed.data.reason || 'Mise à jour administrative de la commande',
            paymentStatusAtEvent:
              parsed.data.paymentStatus ?? currentOrder.paymentStatus,
            createdAt: nowIso,
          });
        }
        if (
          parsed.data.paymentStatus === 'paid' &&
          currentOrder.paymentStatus !== 'paid'
        ) {
          await recordPaymentTransactionEvent({
            orderId,
            orderNumber: currentOrder.orderNumber,
            provider:
              currentOrder.paymentMethod === 'cod' ? 'cod_declared' : 'fedapay',
            providerTxId: currentOrder.fedapayTransactionId,
            paymentMethod: currentOrder.paymentMethod,
            expectedAmountFcfa: currentOrder.totalFcfa,
            confirmedAmountFcfa: currentOrder.totalFcfa,
            currency: 'FCFA',
            status: 'paid',
            verificationSource: 'manual_admin',
            dedupKey: currentOrder.fedapayTransactionId
              ? `fedapay:${currentOrder.fedapayTransactionId}`
              : `manual-paid:${orderId}`,
            confirmedAt: nowIso,
            createdAt: nowIso,
          });
        }
        if (
          parsed.data.paymentStatus === 'refunded' &&
          currentOrder.paymentStatus !== 'refunded'
        ) {
          await createRefundRecordEntry({
            order: currentOrder,
            refundType: 'total',
            requestedFcfa: currentOrder.totalFcfa,
            reason:
              parsed.data.reason ||
              'Remboursement total enregistré depuis la supervision des commandes',
            status: 'executed',
            actorUid: actor.uid,
            actorRole: actor.role,
          });
        }
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'order_admin_updated',
        targetCollection: 'orders',
        targetId: orderId,
      });
      res.json({ ok: true });
    },
  );

  router.patch(
    '/admin/products/:productId/reviews/:reviewId',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('MODERATE_REVIEWS'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminReviewModerationSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const { productId, reviewId } = req.params;
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          'UPDATE product_reviews SET status = $3 WHERE product_id = $1 AND id = $2',
          [productId, reviewId, parsed.data.status],
        );
      } else {
        const list = previewStore.reviews.get(productId) ?? [];
        previewStore.reviews.set(
          productId,
          list.map((r) =>
            r.id === reviewId ? { ...r, status: parsed.data.status } : r,
          ),
        );
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `review_${parsed.data.status}`,
        targetCollection: 'product_reviews',
        targetId: `${productId}/${reviewId}`,
      });
      res.json({ ok: true });
    },
  );

  // Gestion bannières (niveau <= 2)
  router.post(
    '/admin/banners',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('MANAGE_BANNERS'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = BannerCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const banner: BannerItem = {
        id: `bnr-${Date.now()}`,
        title: parsed.data.title,
        subtitle: parsed.data.subtitle,
        ctaLabel: parsed.data.ctaLabel,
        targetUrl: parsed.data.targetUrl,
        active: parsed.data.active,
        createdAt: new Date().toISOString(),
      };
      if (hasPostgresConfigured()) {
        await getPgPool().query(
          `INSERT INTO banners (id, title, subtitle, cta_label, target_url, active)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            banner.id,
            banner.title,
            banner.subtitle,
            banner.ctaLabel,
            banner.targetUrl,
            banner.active,
          ],
        );
      } else {
        previewStore.banners.unshift(banner);
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'banner_created',
        targetCollection: 'banners',
        targetId: banner.id,
        details: banner.title,
      });
      res.status(201).json({ banner });
    },
  );

  router.delete(
    '/admin/banners/:bannerId',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('MANAGE_BANNERS'),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      const bannerId = req.params.bannerId;
      if (hasPostgresConfigured()) {
        await getPgPool().query(`DELETE FROM banners WHERE id = $1`, [bannerId]);
      } else {
        previewStore.banners = previewStore.banners.filter(
          (b) => b.id !== bannerId,
        );
      }
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'banner_deleted',
        targetCollection: 'banners',
        targetId: bannerId,
      });
      res.json({ ok: true });
    },
  );

  // Matrice des permissions (Lecture tous admins, écriture STRICTEMENT niveau 0)
  router.get(
    '/admin/permissions',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('VIEW_ADMIN_OVERVIEW'),
    async (_req, res) => {
      const permissions = await getAdminPermissionsMatrix();
      res.json({ permissions });
    },
  );

  router.patch(
    '/admin/permissions/:actionKey',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('UPDATE_PERMISSION_MATRIX'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = UpdatePermissionLevelSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const actionKey = req.params.actionKey;
      const newLevel = parsed.data.requiredLevel as AdminPermissionLevel;

      if (
        (actionKey === 'UPDATE_PERMISSION_MATRIX' ||
          actionKey === 'CHANGE_USER_ROLE') &&
        newLevel !== 0
      ) {
        res.status(400).json({
          error:
            'Cette permission critique reste verrouillée exclusivement au niveau 0 (Super Admin).',
        });
        return;
      }
      if (actionKey === 'VIEW_REPORT_PII' && newLevel > 1) {
        res.status(400).json({
          error:
            'L’accès aux données personnelles non masquées dans les rapports reste réservé aux niveaux 0 et 1.',
        });
        return;
      }

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const existing = await pool.query<{ required_level: number }>(
          `SELECT required_level FROM admin_action_permissions WHERE action_key = $1 LIMIT 1`,
          [actionKey],
        );
        if (!existing.rows[0]) {
          res.status(404).json({ error: 'Clé de permission inconnue.' });
          return;
        }
        const prevLevel = existing.rows[0].required_level;
        await pool.query(
          `UPDATE admin_action_permissions
           SET required_level = $2, updated_by = $3, updated_at = NOW()
           WHERE action_key = $1`,
          [actionKey, newLevel, actor.uid],
        );
        await pool.query(
          `INSERT INTO permission_matrix_changes (id, action_key, previous_level, new_level, changed_by, reason)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            `pmc-${Date.now()}`,
            actionKey,
            prevLevel,
            newLevel,
            actor.uid,
            parsed.data.reason || '',
          ],
        );
      } else {
        const idx = previewStore.adminPermissions.findIndex(
          (p) => p.actionKey === actionKey,
        );
        if (idx === -1) {
          res.status(404).json({ error: 'Clé de permission inconnue.' });
          return;
        }
        const prevLevel = previewStore.adminPermissions[idx].requiredLevel;
        previewStore.adminPermissions[idx] = {
          ...previewStore.adminPermissions[idx],
          requiredLevel: newLevel,
          updatedBy: actor.uid,
          updatedAt: new Date().toISOString(),
        };
        previewStore.permissionMatrixChanges.unshift({
          id: `pmc-${Date.now()}`,
          actionKey,
          oldLevel: prevLevel,
          newLevel,
          changedByUid: actor.uid,
          reason: parsed.data.reason || '',
          changedAt: new Date().toISOString(),
        });
      }

      await invalidatePermissionMatrixCache();
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `permission_matrix_${actionKey}_lvl${newLevel}`,
        targetCollection: 'admin_action_permissions',
        targetId: actionKey,
        details: parsed.data.reason || `Niveau requis -> ${newLevel}`,
      });

      const updated = await getAdminPermissionsMatrix();
      res.json({ ok: true, permissions: updated });
    },
  );

  // Export journal d'audit WORM (Niveau <= 1)
  router.get(
    '/admin/audit-logs/export',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('EXPORT_AUDIT_LOGS'),
    async (req: AuthenticatedRequest, res) => {
      const actor = req.actor!;
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: 'audit_logs_exported',
        targetCollection: 'audit_logs',
        targetId: 'export',
      });

      if (hasPostgresConfigured()) {
        const result = await getPgPool().query(
          `SELECT id, actor_uid AS "actorUid", actor_role AS "actorRole",
                  actor_ip AS "actorIp", action, target_collection AS "targetCollection",
                  target_id AS "targetId", details, prev_hash AS "prevHash",
                  entry_hash AS "entryHash", created_at AS "createdAt"
           FROM audit_logs ORDER BY created_at DESC LIMIT 500`,
        );
        res.json({ exportedAt: new Date().toISOString(), entries: result.rows });
        return;
      }

      res.json({
        exportedAt: new Date().toISOString(),
        entries: previewStore.auditLogs,
      });
    },
  );

  // ===========================================================================
  // RAPPORTS ADMINISTRATIFS & FINANCIERS (Socle commun + 6 documents)
  // Lecture seule sans mutation des opérations sources · PII niveaux 0-1 max
  // ===========================================================================
  router.post(
    '/admin/reports/generate',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('GENERATE_ADMIN_REPORTS'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminReportGenerateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const permissions = await getAdminPermissionsMatrix();
      const allowPersonalData =
        actor.permissionLevel <= 1 &&
        canExecuteAdminAction({
          role: actor.role,
          permissionLevel: actor.permissionLevel,
          actionKey: 'VIEW_REPORT_PII',
          permissions,
        });

      const dataset = await loadAdminReportDataset();
      const report = buildAdminDocumentReport(dataset, parsed.data, {
        uid: actor.uid,
        role: actor.role,
        permissionLevel: actor.permissionLevel,
        allowPersonalData,
      });

      // Journalisation sans copie des données personnelles ni du payload généré
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `report_generated_${parsed.data.documentType}`,
        targetCollection: 'admin_reports',
        targetId: report.header.generationRef,
        details: `${report.header.period.label} · pii=${report.header.piiMode} · rows=${report.footer.totalRows}`,
      });

      res.json({ report });
    },
  );

  router.post(
    '/admin/reports/export-audit',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('GENERATE_ADMIN_REPORTS'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminReportExportAuditSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `report_exported_${parsed.data.format}_${parsed.data.documentType}`,
        targetCollection: 'admin_reports',
        targetId: parsed.data.generationRef,
        details: parsed.data.periodLabel || parsed.data.documentType,
      });
      res.json({ ok: true });
    },
  );

  // ===========================================================================
  // REGISTRE ADMINISTRATIF DES REMBOURSEMENTS & VALIDATIONS
  // ===========================================================================
  router.get(
    '/admin/refunds',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('VIEW_ADMIN_OVERVIEW'),
    async (_req, res) => {
      const dataset = await loadAdminReportDataset();
      res.json({
        refunds: dataset.refundRecords,
        validationEvents: dataset.refundValidationEvents,
      });
    },
  );

  router.post(
    '/admin/refunds',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('RESOLVE_DISPUTES'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminRefundCreateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      let order:
        | Pick<
            OrderConfirmation,
            'id' | 'orderNumber' | 'totalFcfa' | 'fedapayTransactionId' | 'paymentStatus'
          >
        | undefined;

      if (hasPostgresConfigured()) {
        const resOrd = await getPgPool().query<{
          id: string;
          order_number: string;
          total_fcfa: number;
          fedapay_transaction_id: string | null;
          payment_status: OrderConfirmation['paymentStatus'];
        }>(
          `SELECT id, order_number, total_fcfa, fedapay_transaction_id, payment_status
           FROM orders WHERE id = $1 OR order_number = $1 LIMIT 1`,
          [parsed.data.orderId],
        );
        if (resOrd.rows[0]) {
          order = {
            id: resOrd.rows[0].id,
            orderNumber: resOrd.rows[0].order_number,
            totalFcfa: resOrd.rows[0].total_fcfa,
            fedapayTransactionId: resOrd.rows[0].fedapay_transaction_id ?? undefined,
            paymentStatus: resOrd.rows[0].payment_status,
          };
        }
      } else {
        order =
          previewStore.orders.get(parsed.data.orderId) ??
          Array.from(previewStore.orders.values()).find(
            (o) => o.orderNumber === parsed.data.orderId,
          );
      }

      if (!order) {
        res.status(404).json({ error: 'Commande introuvable.' });
        return;
      }

      const refund = await createRefundRecordEntry({
        order,
        refundType: parsed.data.refundType,
        requestedFcfa: parsed.data.requestedFcfa,
        reason: parsed.data.reason,
        status: parsed.data.status,
        actorUid: actor.uid,
        actorRole: actor.role,
        providerRefundRef: parsed.data.providerRefundRef,
      });

      if (parsed.data.status === 'executed' && parsed.data.refundType === 'total') {
        if (hasPostgresConfigured()) {
          await getPgPool().query(
            `UPDATE orders SET payment_status = 'refunded', updated_at = NOW() WHERE id = $1`,
            [order.id],
          );
        } else {
          const existing = previewStore.orders.get(order.id!);
          if (existing) {
            previewStore.orders.set(order.id!, {
              ...existing,
              paymentStatus: 'refunded',
              updatedAt: new Date().toISOString(),
            });
          }
        }
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `refund_${parsed.data.status}`,
        targetCollection: 'refund_records',
        targetId: refund.id,
        details: `${order.orderNumber} · ${refund.requestedFcfa} F (${refund.refundType})`,
      });

      res.status(201).json({ refund });
    },
  );

  router.patch(
    '/admin/refunds/:refundId',
    requireAuth,
    requireRole(['admin', 'super_admin']),
    requireAdminAction('RESOLVE_DISPUTES'),
    async (req: AuthenticatedRequest, res) => {
      const parsed = AdminRefundUpdateSchema.safeParse(req.body);
      if (!parsed.success) {
        sendZodError(res, parsed.error);
        return;
      }
      const actor = req.actor!;
      const refundId = req.params.refundId;
      const nowIso = new Date().toISOString();

      if (hasPostgresConfigured()) {
        const pool = getPgPool();
        const check = await pool.query<{
          status: string;
          requested_fcfa: number;
          order_id: string;
          refund_type: 'total' | 'partial';
        }>(
          `SELECT status, requested_fcfa, order_id, refund_type FROM refund_records WHERE id = $1 LIMIT 1`,
          [refundId],
        );
        const existing = check.rows[0];
        if (!existing) {
          res.status(404).json({ error: 'Remboursement introuvable.' });
          return;
        }
        const executedAmount =
          parsed.data.status === 'executed'
            ? (parsed.data.executedFcfa ?? existing.requested_fcfa)
            : 0;
        await pool.query(
          `UPDATE refund_records
           SET status = $2,
               executed_fcfa = CASE WHEN $2 = 'executed' THEN $3 ELSE executed_fcfa END,
               validated_by_uid = $4,
               validated_at = COALESCE(validated_at, NOW()),
               executed_at = CASE WHEN $2 = 'executed' THEN NOW() ELSE executed_at END,
               provider_refund_ref = COALESCE($5, provider_refund_ref),
               updated_at = NOW()
           WHERE id = $1`,
          [
            refundId,
            parsed.data.status,
            executedAmount,
            actor.uid,
            parsed.data.providerRefundRef ?? null,
          ],
        );
        await pool
          .query(
            `INSERT INTO refund_validation_events (
               id, refund_id, actor_uid, actor_role, action, previous_status, new_status, reason
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [
              `rve-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              refundId,
              actor.uid,
              actor.role,
              parsed.data.status,
              existing.status,
              parsed.data.status,
              parsed.data.reason ?? null,
            ],
          )
          .catch(() => {});
        if (parsed.data.status === 'executed' && existing.refund_type === 'total') {
          await pool.query(
            `UPDATE orders SET payment_status = 'refunded', updated_at = NOW() WHERE id = $1`,
            [existing.order_id],
          );
        }
      } else {
        const idx = previewStore.refundRecords.findIndex((r) => r.id === refundId);
        if (idx === -1) {
          res.status(404).json({ error: 'Remboursement introuvable.' });
          return;
        }
        const existing = previewStore.refundRecords[idx];
        const executedAmount =
          parsed.data.status === 'executed'
            ? (parsed.data.executedFcfa ?? existing.requestedFcfa)
            : existing.executedFcfa;
        previewStore.refundRecords[idx] = {
          ...existing,
          status: parsed.data.status,
          executedFcfa: executedAmount,
          validatedByUid: actor.uid,
          validatedAt: existing.validatedAt ?? nowIso,
          ...(parsed.data.status === 'executed' ? { executedAt: nowIso } : {}),
          ...(parsed.data.providerRefundRef
            ? { providerRefundRef: parsed.data.providerRefundRef }
            : {}),
          updatedAt: nowIso,
        };
        previewStore.refundValidationEvents.push({
          id: `rve-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          refundId,
          actorUid: actor.uid,
          actorRole: actor.role,
          action: parsed.data.status,
          previousStatus: existing.status,
          newStatus: parsed.data.status,
          reason: parsed.data.reason,
          createdAt: nowIso,
        });
        if (parsed.data.status === 'executed' && existing.refundType === 'total') {
          const ord = previewStore.orders.get(existing.orderId);
          if (ord) {
            previewStore.orders.set(existing.orderId, {
              ...ord,
              paymentStatus: 'refunded',
              updatedAt: nowIso,
            });
          }
        }
      }

      await recordAuditLog({
        actorUid: actor.uid,
        actorRole: actor.role,
        actorIp: req.ip,
        action: `refund_${parsed.data.status}`,
        targetCollection: 'refund_records',
        targetId: refundId,
      });

      res.json({ ok: true });
    },
  );

  return router;
}
