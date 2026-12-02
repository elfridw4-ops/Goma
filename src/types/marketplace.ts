export type AppRoute =
  | { view: 'vitrine' }
  | { view: 'market-home' }
  | {
      view: 'market-catalogue';
      segment?: MarketSegment;
      shopId?: string;
      filter?: 'all' | 'nouveautes';
    }
  | { view: 'market-bestsellers' }
  | { view: 'market-product'; productId: string }
  | { view: 'market-cart' }
  | {
      view: 'market-login';
      redirectTo?: 'cart' | 'account' | 'vendor' | 'admin';
    }
  | { view: 'market-account' }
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
  | 'Accessoires';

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

export type UserRole = 'visitor' | 'buyer' | 'vendor' | 'admin' | 'super_admin';

export type AccountStatus = 'active' | 'suspended';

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
  status?: 'visible' | 'hidden';
  createdAt?: string;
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
  segment: Exclude<MarketSegment, 'Tous'>;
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
  paymentMethod: PaymentMethod;
  paymentStatus?: PaymentStatus;
  fulfillmentStatus?: FulfillmentStatus;
  fedapayTransactionId?: string;
  qrToken?: string;
  smsPreview?: string;
  smsSent?: boolean;
  subtotalFcfa: number;
  shippingFcfa: number;
  totalFcfa: number;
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
  note?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorRole: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  details?: string;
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
  segment: Exclude<MarketSegment, 'Tous'>;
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
