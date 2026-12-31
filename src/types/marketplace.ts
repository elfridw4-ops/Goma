export type AppRoute =
  | { view: 'market-home' }
  | {
      view: 'market-catalogue';
      segment?: 'Tous' | ProductCategory;
      shopId?: string;
      filter?: 'all' | 'nouveautes';
    }
  | { view: 'market-shop'; shopId: string }
  | { view: 'market-bestsellers' }
  | { view: 'market-product'; productId: string }
  | { view: 'market-cart' }
  | {
      view: 'market-login';
      redirectTo?: 'cart' | 'account' | 'vendor' | 'admin' | 'become-seller';
    }
  | { view: 'market-account' }
  | { view: 'market-become-seller' }
  | { view: 'market-vendor' }
  | { view: 'admin' };

export type ProductCondition = 'neuf' | 'frip';

export type MarketSegment =
  | 'Tous'
  | 'Homme'
  | 'Femme'
  | 'Chaussure'
  | 'Sacs'
  | 'Bijoux'
  | 'Enfant'
  | 'Accessoires'
  | 'Maison & Déco'
  | 'Beauté & Soin'
  | 'Électronique'
  | 'Sport & Loisirs';

export type ProductCategory = Exclude<MarketSegment, 'Tous'> | (string & {});

export type ProductColor =
  | 'Noir'
  | 'Blanc'
  | 'Ivoire'
  | 'Gris'
  | 'Beige'
  | 'Sable'
  | 'Marron'
  | 'Cognac'
  | 'Argile'
  | 'Bleu'
  | 'Indigo'
  | 'Vert'
  | 'Olive'
  | 'Jaune'
  | 'Moutarde'
  | 'Orange'
  | 'Rouge'
  | 'Bordeaux'
  | 'Rose'
  | 'Violet'
  | 'Doré'
  | 'Argenté'
  | 'Multicolore';

export type SortOption =
  | 'featured'
  | 'price-asc'
  | 'price-desc'
  | 'recent'
  | 'distance';

export type PaymentMethod = 'mtn_money' | 'moov_money' | 'cod' | 'card';

export type DeliveryMode = 'delivery' | 'pickup';

export type UserRole =
  | 'visitor'
  | 'buyer'
  | 'vendor'
  | 'relay_operator'
  | 'admin'
  | 'super_admin';

export type AdminPermissionLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type AccountStatus = 'active' | 'suspended' | 'anonymized';

export type ShopStatus =
  | 'pending_verification'
  | 'active'
  | 'suspended'
  | 'rejected';

export type ProductStatus = 'draft' | 'published' | 'archived';

export type PaymentStatus =
  | 'pending'
  | 'paid'
  | 'cod_confirmed'
  | 'failed'
  | 'refunded';

export type FulfillmentStatus =
  | 'pending'
  | 'preparing'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'disputed';

export type BestSellerPeriod =
  | 'today'
  | 'yesterday'
  | '7d'
  | '14d'
  | '30d'
  | 'current_week'
  | 'current_month'
  | 'previous_month'
  | 'custom';

export type BestSellerMetric = 'quantity' | 'revenue';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface BeninNeighborhood {
  id: string;
  label: string;
  city: string;
  lat: number;
  lng: number;
}

export interface RelayPoint {
  id: string;
  shopId: string;
  name: string;
  city: string;
  neighborhood: string;
  address: string;
  hours: string;
  phone: string;
  lat: number;
  lng: number;
}

export interface DressingProfile {
  uid: string;
  preferredSizes: string[];
  preferredNeighborhoodId?: string;
  recentlyViewedIds: string[];
  restockAlertProductIds: string[];
  updatedAt?: string;
}

export interface ProductReview {
  id: string;
  productId?: string;
  buyerUid?: string;
  author: string;
  rating: number;
  comment: string;
  date: string;
  verifiedPurchase?: boolean;
  status?: 'visible' | 'hidden';
  createdAt?: string;
}

export interface DeliveryRuleConfig {
  deliveryFeeFcfa?: number | null;
  freeShippingThresholdFcfa?: number | null;
}

export interface Shop {
  id: string;
  ownerUid?: string;
  name: string;
  city: string;
  rating: number;
  reviewCount: number;
  specialty: string;
  description: string;
  phone?: string;
  verified: boolean;
  status?: ShopStatus;
  lat?: number;
  lng?: number;
  pickupAddress?: string;
  pickupHours?: string;
  deliveryFeeFcfa?: number | null;
  freeShippingThresholdFcfa?: number | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Product {
  id: string;
  reference: string;
  name: string;
  brand: string;
  shopId: string;
  shopName: string;
  ownerUid?: string;
  condition: ProductCondition;
  segment: ProductCategory;
  color?: ProductColor;
  priceFcfa: number;
  material: string;
  origin: string;
  sizes: string[];
  stockCount: number;
  isUniquePiece: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  status?: ProductStatus;
  isEarlyAccess?: boolean;
  premiumDiscountPct?: number;
  images: string[];
  imageBlurMap?: Record<string, string>;
  description: string;
  geoCity: string;
  pickupPointId?: string;
  lat?: number;
  lng?: number;
  paymentMethods: PaymentMethod[];
  reviews: ProductReview[];
  featuredNote?: string;
  publishedAt?: string;
  updatedAt?: string;
  createdAt?: string;
}

export interface CartItem {
  productId: string;
  name: string;
  priceFcfa: number;
  imageUrl: string;
  selectedSize: string;
  quantity: number;
  isUniquePiece: boolean;
  shopId?: string;
  shopName: string;
  ownerUid?: string;
  maxStock: number;
}

export interface UserSession {
  id: string;
  fullName: string;
  phone: string;
  email?: string;
  city?: string;
  address?: string;
  provider: 'google' | 'email' | 'phone';
  role: Exclude<UserRole, 'visitor'>;
  permissionLevel?: AdminPermissionLevel;
  isPremium?: boolean;
  loyaltyPoints?: number;
  relayPointId?: string;
  status: AccountStatus;
  shopId?: string;
  rememberMe: boolean;
  createdAt: string;
}

export interface CheckoutFormValues {
  fullName: string;
  phone: string;
  city: string;
  address: string;
  deliveryMode: DeliveryMode;
  paymentMethod: PaymentMethod;
  pickupPointId?: string;
}

export interface OrderConfirmation {
  id?: string;
  orderNumber: string;
  buyerUid?: string;
  sellerUids?: string[];
  shopIds?: string[];
  customerName: string;
  phone: string;
  city: string;
  address: string;
  deliveryMode?: DeliveryMode;
  pickupPointId?: string;
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  fulfillmentStatus?: FulfillmentStatus;
  fedapayTransactionId?: string;
  qrToken?: string;
  qrUsedAt?: string;
  smsPreview?: string;
  smsSent?: boolean;
  subtotalFcfa: number;
  premiumDiscountFcfa?: number;
  shippingFcfa: number;
  totalFcfa: number;
  loyaltyPointsEarned?: number;
  itemCount: number;
  estimatedDelivery: string;
  createdAt: string;
  updatedAt?: string;
  items: CartItem[];
}

export interface PayoutRequest {
  id: string;
  shopId: string;
  ownerUid: string;
  amountFcfa: number;
  mobileMoneyNumber?: string;
  provider: 'mtn_money' | 'moov_money';
  status: 'requested' | 'approved' | 'paid' | 'rejected';
  externalRef?: string;
  confirmedAt?: string;
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorRole: string;
  actorIp?: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  details?: string;
  prevHash?: string;
  entryHash?: string;
  createdAt: string;
}

export interface AdminPermissionRule {
  actionKey: string;
  label: string;
  description: string;
  requiredLevel: AdminPermissionLevel;
  updatedBy?: string;
  updatedAt?: string;
}

export interface ConfusionReport {
  id: string;
  orderId: string;
  orderNumber: string;
  productId: string;
  productName: string;
  buyerUid: string;
  shopId?: string;
  message: string;
  status: 'open' | 'acknowledged' | 'resolved';
  vendorReply?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface BannerItem {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  targetUrl: string;
  active: boolean;
  createdAt: string;
}

export interface VendorStatsSummary {
  totalProducts: number;
  publishedProducts: number;
  lowStockProducts: number;
  outOfStockProducts: number;
  totalOrders: number;
  grossRevenueFcfa: number;
  deliveredRevenueFcfa: number;
  pendingPayoutsFcfa: number;
  availableBalanceFcfa: number;
  openReportsCount: number;
}

export interface SubscriptionStatus {
  uid?: string;
  active: boolean;
  status?: 'active' | 'cancelled' | 'expired';
  planName: string;
  priceFcfa: number;
  startedAt?: string;
  expiresAt?: string;
  cancelledAt?: string;
}

export interface LoyaltyEntry {
  id: string;
  uid: string;
  orderId?: string;
  pointsDelta: number;
  reason: string;
  createdAt: string;
}

export interface DeliveryCheckResult {
  deliverable: boolean;
  city: string;
  delay: string;
  feeFcfa: number;
  payOnDelivery: boolean;
  message: string;
}

export interface SellerDraft {
  id?: string;
  name: string;
  condition: ProductCondition;
  segment: ProductCategory;
  color: ProductColor;
  priceFcfa: string;
  stockCount: string;
  material: string;
  sizesInput: string;
  geoCity: string;
  description: string;
  images: string[];
  imageBlurMap?: Record<string, string>;
  isUniquePiece: boolean;
}

export interface BestSellerEntry {
  rank: number;
  product: Product;
  quantitySold: number;
  revenueFcfa: number;
  previousQuantitySold: number;
  previousRevenueFcfa: number;
  deltaPercent: number | null;
}

export type AdminReportType =
  | 'daily_transactions'
  | 'payment_reconciliation'
  | 'commissions'
  | 'vendor_payouts'
  | 'cancellations'
  | 'refunds';

export type AdminReportFormat = 'json' | 'csv' | 'pdf';

export type ReconciliationResult =
  | 'concordant'
  | 'en_attente'
  | 'ecart_de_montant'
  | 'incoherence_de_devise'
  | 'paiement_sans_commande'
  | 'commande_sans_paiement_confirme'
  | 'confirmations_multiples_a_examiner'
  | 'donnees_insuffisantes';

export interface PaymentTransactionRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  provider: 'fedapay' | 'cod_declared';
  providerTxId?: string;
  paymentMethod: PaymentMethod;
  expectedAmountFcfa: number;
  confirmedAmountFcfa?: number | null;
  currency: string;
  status: PaymentStatus;
  verificationSource: 'webhook' | 'polling' | 'checkout_sync' | 'order_init' | 'manual_admin';
  dedupKey?: string;
  confirmedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface OrderStatusEventRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  shopIds: string[];
  pickupPointId?: string;
  previousStatus?: FulfillmentStatus | null;
  newStatus: FulfillmentStatus;
  origin: 'buyer' | 'vendor' | 'relay_operator' | 'admin' | 'system';
  actorUid?: string;
  actorRole?: string;
  reason?: string;
  paymentStatusAtEvent?: PaymentStatus;
  createdAt: string;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  paymentTxId?: string;
  refundType: 'total' | 'partial';
  reason?: string;
  initialPaidFcfa: number;
  requestedFcfa: number;
  executedFcfa: number;
  currency: string;
  status: 'requested' | 'approved' | 'rejected' | 'executed';
  requestedByUid?: string;
  requestedByRole?: string;
  validatedByUid?: string;
  validatedAt?: string;
  executedAt?: string;
  providerRefundRef?: string;
  pdfNoticeRef?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface RefundValidationEventRecord {
  id: string;
  refundId: string;
  actorUid?: string;
  actorRole: string;
  action: 'requested' | 'approved' | 'rejected' | 'executed' | 'status_updated';
  previousStatus?: string | null;
  newStatus: string;
  reason?: string;
  createdAt: string;
}

export interface CommissionAllocationRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  shopId: string;
  paymentTxId?: string;
  baseAmountFcfa: number;
  rateAppliedLabel?: string;
  commissionInitialFcfa: number;
  adjustmentFcfa: number;
  commissionNetFcfa: number;
  currency: string;
  status: 'calculated' | 'attributed' | 'collected' | 'cancelled';
  attributedAt: string;
  collectedAt?: string;
  note?: string;
}

export interface AdminReportQuery {
  documentType: AdminReportType;
  date?: string;
  startDate?: string;
  endDate?: string;
  shopId?: string;
  paymentMethod?: PaymentMethod | 'all';
}

export interface AdminReportKpi {
  label: string;
  value: string;
  helper?: string;
  tone?: 'default' | 'accent' | 'warning' | 'danger';
}

export interface AdminReportCurrencyTotal {
  currency: string;
  label: string;
  amount: number;
  formatted: string;
}

export interface AdminReportTableSection {
  id: string;
  title: string;
  description?: string;
  columns: string[];
  rows: string[][];
  emptyMessage?: string;
}

export interface AdminReportAnomaly {
  severity: 'info' | 'warning' | 'critical';
  code: string;
  reference: string;
  message: string;
}

export interface AdminDocumentReport {
  header: {
    issuer: 'Goma';
    documentType: AdminReportType;
    title: string;
    generationRef: string;
    period: {
      startDate: string;
      endDate: string;
      label: string;
    };
    generatedAt: string;
    referenceTimestamp: string;
    timezone: 'Africa/Porto-Novo';
    currency: string;
    filters: {
      shopId?: string;
      paymentMethod?: string;
      date?: string;
    };
    piiMode: 'authorized_lvl0_1' | 'restricted_masked';
    sourcesUsed: string[];
    scopeDisclaimer: string;
  };
  summary: {
    kpis: AdminReportKpi[];
    totalsByCurrency: AdminReportCurrencyTotal[];
  };
  sections: AdminReportTableSection[];
  columns: string[];
  rows: string[][];
  anomalies: AdminReportAnomaly[];
  footer: {
    internalNotice: string;
    emptyStateMessage?: string;
    totalRows: number;
  };
}

