import { z } from 'zod';

export const PRODUCT_SEGMENTS_ZOD = [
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
] as const;

export const PRODUCT_COLORS_ZOD = [
  'Noir',
  'Blanc',
  'Ivoire',
  'Gris',
  'Beige',
  'Sable',
  'Marron',
  'Cognac',
  'Argile',
  'Bleu',
  'Indigo',
  'Vert',
  'Olive',
  'Jaune',
  'Moutarde',
  'Orange',
  'Rouge',
  'Bordeaux',
  'Rose',
  'Violet',
  'Doré',
  'Argenté',
  'Multicolore',
] as const;

export const AuthRegisterSchema = z.object({
  email: z.string().trim().email('Adresse e-mail invalide.').max(180),
  password: z
    .string()
    .min(8, 'Le mot de passe doit contenir au moins 8 caractères.')
    .max(128),
  fullName: z.string().trim().min(2, 'Nom complet requis.').max(100),
  phone: z.string().trim().max(32).optional().default(''),
  city: z.string().trim().max(64).optional().default('Cotonou'),
  rememberMe: z.boolean().optional().default(true),
});

export const AuthLoginSchema = z.object({
  email: z.string().trim().email('Adresse e-mail invalide.').max(180),
  password: z.string().min(1, 'Mot de passe requis.').max(128),
  rememberMe: z.boolean().optional().default(true),
});

export const UpdateProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Nom complet requis.').max(100),
  phone: z.string().trim().max(32).default(''),
  city: z.string().trim().min(2).max(64).default('Cotonou'),
  address: z.string().trim().max(240).default(''),
});

export const ProductFilterQuerySchema = z.object({
  condition: z.enum(['neuf', 'frip', 'all']).optional(),
  segment: z.string().trim().max(48).optional(),
  filter: z.enum(['all', 'nouveautes']).optional(),
  q: z.string().trim().max(120).optional(),
  shopId: z.string().trim().max(80).optional(),
  color: z.enum(['all', ...PRODUCT_COLORS_ZOD]).optional(),
  pmin: z.coerce.number().int().min(0).optional(),
  pmax: z.coerce.number().int().min(0).optional(),
  stock: z
    .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
    .optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  radiusKm: z.coerce.number().min(0.5).max(500).optional(),
  sort: z
    .enum(['featured', 'price-asc', 'price-desc', 'recent', 'distance'])
    .optional(),
});

export const NearbyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  radiusKm: z.coerce.number().min(0.5).max(300).default(50),
});

const SafeImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(
    (url) =>
      url.startsWith('/') ||
      url.startsWith('https://') ||
      url.startsWith('http://'),
    'URL d’image non autorisée.',
  );

export const SaveProductSchema = z.object({
  id: z.string().trim().min(2).max(90),
  reference: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2, 'Nom du produit requis.').max(140),
  brand: z.string().trim().min(1).max(100).default('Boutique Partenaire'),
  shopId: z.string().trim().min(2).max(90),
  shopName: z.string().trim().min(2).max(120),
  condition: z.enum(['neuf', 'frip']),
  segment: z.string().trim().min(2, 'Catégorie requise (min. 2 caractères).').max(48),
  color: z.enum(PRODUCT_COLORS_ZOD).optional(),
  priceFcfa: z.coerce.number().int().min(100, 'Prix minimum 100 FCFA.').max(50_000_000),
  material: z.string().trim().min(1).max(120),
  origin: z.string().trim().max(120).default('Cotonou, Bénin'),
  sizes: z.array(z.string().trim().min(1).max(24)).min(1).max(20),
  stockCount: z.coerce.number().int().min(0).max(10_000),
  isUniquePiece: z.boolean().default(false),
  isNewArrival: z.boolean().default(false),
  isBestSeller: z.boolean().default(false),
  isEarlyAccess: z.boolean().optional().default(false),
  premiumDiscountPct: z.coerce.number().int().min(0).max(80).optional().default(0),
  status: z.enum(['draft', 'published', 'archived']).default('published'),
  images: z.array(SafeImageUrlSchema).min(1).max(8),
  imageBlurMap: z.record(z.string(), z.string()).optional(),
  description: z.string().trim().min(10).max(3000),
  geoCity: z.string().trim().min(2).max(80),
  pickupPointId: z.string().trim().max(90).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  paymentMethods: z
    .array(z.enum(['mtn_money', 'moov_money', 'cod', 'card']))
    .min(1)
    .default(['mtn_money', 'moov_money', 'cod', 'card']),
  featuredNote: z.string().trim().max(240).optional(),
});

export const CartItemSchema = z.object({
  productId: z.string().trim().min(1).max(90),
  name: z.string().trim().min(1).max(140),
  priceFcfa: z.coerce.number().int().min(100),
  imageUrl: z.string().trim().max(2048).default(''),
  selectedSize: z.string().trim().min(1).max(24),
  quantity: z.coerce.number().int().min(1).max(50),
  isUniquePiece: z.boolean().default(false),
  shopId: z.string().trim().max(90).optional(),
  shopName: z.string().trim().min(1).max(120),
  ownerUid: z.string().trim().max(90).optional(),
  maxStock: z.coerce.number().int().min(0).default(1),
});

export const PlaceOrderSchema = z.object({
  orderNumber: z.string().trim().min(3).max(40),
  cart: z.array(CartItemSchema).min(1, 'Panier vide.').max(40),
  values: z.object({
    fullName: z.string().trim().min(2, 'Nom requis.').max(120),
    phone: z.string().trim().min(6, 'Téléphone béninois requis.').max(32),
    city: z.string().trim().min(2).max(64),
    address: z.string().trim().min(3, 'Adresse ou quartier requis.').max(260),
    deliveryMode: z.enum(['delivery', 'pickup']).default('delivery'),
    pickupPointId: z.string().trim().max(90).optional(),
    paymentMethod: z.enum(['mtn_money', 'moov_money', 'cod', 'card']),
  }),
  fedapayTransactionId: z.string().trim().max(120).optional(),
});

export const UpdateOrderFulfillmentSchema = z.object({
  status: z.enum([
    'pending',
    'preparing',
    'shipped',
    'delivered',
    'cancelled',
    'disputed',
  ]),
  reason: z.string().trim().max(400).optional(),
});

export const SubmitReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(3, 'Votre avis est trop court.').max(1200),
});

export const WishlistSaveSchema = z.object({
  productIds: z.array(z.string().trim().min(1).max(90)).max(100),
});

export const DressingSaveSchema = z.object({
  preferredSizes: z.array(z.string().trim().min(1).max(24)).max(30),
  preferredNeighborhoodId: z.string().trim().max(64).optional(),
  recentlyViewedIds: z.array(z.string().trim().min(1).max(90)).max(40),
  restockAlertProductIds: z.array(z.string().trim().min(1).max(90)).max(100),
});

export const VendorApplySchema = z.object({
  name: z.string().trim().min(2, 'Nom boutique requis.').max(100),
  city: z.string().trim().min(2).max(64),
  specialty: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(1200),
  phone: z.string().trim().min(6).max(32),
});

export const UpdateVendorShopSettingsSchema = z.object({
  shopId: z.string().trim().min(2).max(90).optional(),
  deliveryFeeFcfa: z.coerce
    .number()
    .int()
    .min(0, 'Les frais doivent être positifs ou nuls.')
    .max(50_000, 'Maximum 50 000 FCFA.'),
  freeShippingThresholdFcfa: z.union([
    z.null(),
    z.coerce
      .number()
      .int()
      .min(0, 'Le seuil doit être positif ou nul.')
      .max(5_000_000, 'Seuil trop élevé.'),
  ]),
  pickupAddress: z.string().trim().max(180).optional(),
  pickupHours: z.string().trim().max(140).optional(),
});

export const PayoutRequestSchema = z.object({
  shopId: z.string().trim().min(2).max(90),
  amountFcfa: z.coerce.number().int().min(1000, 'Minimum 1 000 FCFA.').max(50_000_000),
  mobileMoneyNumber: z.string().trim().min(6).max(32),
  provider: z.enum(['mtn_money', 'moov_money']),
});

export const AdminShopStatusSchema = z.object({
  status: z.enum(['pending_verification', 'active', 'suspended', 'rejected']),
});

export const AdminPayoutStatusSchema = z.object({
  status: z.enum(['approved', 'paid', 'rejected']),
  externalRef: z.string().trim().max(120).optional(),
  confirmedAt: z.string().trim().max(64).optional(),
});

export const AdminUserStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'anonymized']),
});

export const AdminUserRoleSchema = z.object({
  role: z.enum(['buyer', 'vendor', 'relay_operator', 'admin', 'super_admin']),
  permissionLevel: z.coerce.number().int().min(0).max(5).optional(),
  relayPointId: z.string().trim().max(90).optional(),
});

export const UpdatePermissionLevelSchema = z.object({
  requiredLevel: z.coerce.number().int().min(0).max(5),
  reason: z.string().trim().max(300).optional(),
});

export const CreateConfusionReportSchema = z.object({
  productId: z.string().trim().min(2).max(90),
  message: z.string().trim().min(5, 'Décrivez la confusion constatée (5 caractères min.).').max(1200),
});

export const ReplyConfusionReportSchema = z.object({
  reply: z.string().trim().min(2, 'Réponse requise.').max(1200),
  status: z.enum(['acknowledged', 'resolved']).default('resolved'),
});

export const RelayScanSchema = z.object({
  orderId: z.string().trim().max(90).optional(),
  orderNumber: z.string().trim().max(40).optional(),
  qrToken: z.string().trim().min(4, 'Code QR requis.').max(140),
});

export const BannerCreateSchema = z.object({
  title: z.string().trim().min(3).max(140),
  subtitle: z.string().trim().max(240).optional().default(''),
  ctaLabel: z.string().trim().max(60).optional().default('Découvrir'),
  targetUrl: z.string().trim().max(300).optional().default('/market/catalogue'),
  active: z.boolean().optional().default(true),
});

export const SubscriptionCreateSchema = z.object({
  planName: z.string().trim().min(2).max(80).default('Goma Privilège'),
  paymentMethod: z.enum(['mtn_money', 'moov_money', 'card']).default('mtn_money'),
});

export const AdminOrderUpdateSchema = z.object({
  paymentStatus: z
    .enum(['pending', 'paid', 'cod_confirmed', 'failed', 'refunded'])
    .optional(),
  fulfillmentStatus: z
    .enum([
      'pending',
      'preparing',
      'shipped',
      'delivered',
      'cancelled',
      'disputed',
    ])
    .optional(),
  reason: z.string().trim().max(400).optional(),
});

export const AdminReviewModerationSchema = z.object({
  status: z.enum(['visible', 'hidden']),
});

export const FedaPayCheckoutBodySchema = z.object({
  orderId: z.string().trim().max(90).optional(),
  orderNumber: z.string().trim().min(2).max(50),
  amountFcfa: z.coerce.number().int().min(100, 'Montant minimum 100 FCFA.'),
  customerName: z.string().trim().min(1).max(120).default('Client Goma'),
  customerEmail: z.string().trim().email().optional(),
  phone: z.string().trim().max(32).optional(),
  customerPhone: z.string().trim().max(32).optional(),
  callbackUrl: z.string().trim().url().optional(),
});

export const FedaPayVerifyBodySchema = z.object({
  transactionId: z.string().trim().min(1).max(120),
});

export const OrderConfirmationEmailBodySchema = z.object({
  toEmail: z.string().trim().email().optional(),
  customerEmail: z.string().trim().email().optional(),
  orderNumber: z.string().trim().min(2).max(50),
  customerName: z.string().trim().min(1).max(120).default('Client Goma'),
  totalFcfa: z.coerce.number().min(0).default(0),
  city: z.string().trim().max(64).default('Cotonou'),
  deliveryMode: z.enum(['delivery', 'pickup']).default('delivery'),
});

export const OrderSmsBodySchema = z.object({
  phone: z.string().trim().min(6).max(32),
  orderNumber: z.string().trim().min(2).max(50),
  totalFcfa: z.coerce.number().min(0).default(0),
  qrToken: z.string().trim().max(80).optional(),
  deliveryMode: z.enum(['delivery', 'pickup']).default('delivery'),
});

export const ProductImageUploadBodySchema = z.object({
  dataUrl: z.string().min(32).max(12_000_000),
});

const IsoDateKeySchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format de date attendu : AAAA-MM-JJ.');

export const AdminReportGenerateSchema = z.object({
  documentType: z.enum([
    'daily_transactions',
    'payment_reconciliation',
    'commissions',
    'vendor_payouts',
    'cancellations',
    'refunds',
  ]),
  date: IsoDateKeySchema.optional(),
  startDate: IsoDateKeySchema.optional(),
  endDate: IsoDateKeySchema.optional(),
  shopId: z.string().trim().max(90).optional(),
  paymentMethod: z
    .enum(['all', 'mtn_money', 'moov_money', 'cod', 'card'])
    .optional()
    .default('all'),
});

export const AdminReportExportAuditSchema = z.object({
  documentType: z.enum([
    'daily_transactions',
    'payment_reconciliation',
    'commissions',
    'vendor_payouts',
    'cancellations',
    'refunds',
  ]),
  format: z.enum(['pdf', 'csv']),
  generationRef: z.string().trim().min(4).max(80),
  periodLabel: z.string().trim().max(120).optional(),
});

export const AdminRefundCreateSchema = z.object({
  orderId: z.string().trim().min(2).max(90),
  refundType: z.enum(['total', 'partial']).default('total'),
  requestedFcfa: z.coerce.number().int().min(100, 'Montant minimum 100 FCFA.'),
  reason: z.string().trim().min(3, 'Motif requis.').max(400),
  status: z
    .enum(['requested', 'approved', 'rejected', 'executed'])
    .optional()
    .default('executed'),
  providerRefundRef: z.string().trim().max(120).optional(),
});

export const AdminRefundUpdateSchema = z.object({
  status: z.enum(['approved', 'rejected', 'executed']),
  reason: z.string().trim().max(400).optional(),
  executedFcfa: z.coerce.number().int().min(0).optional(),
  providerRefundRef: z.string().trim().max(120).optional(),
});
