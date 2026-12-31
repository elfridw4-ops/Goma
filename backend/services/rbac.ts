import crypto from 'node:crypto';
import type {
  AdminPermissionLevel,
  AdminPermissionRule,
  DeliveryMode,
  FulfillmentStatus,
  OrderConfirmation,
  PaymentStatus,
  PayoutRequest,
  Product,
  Shop,
  UserRole,
  VendorStatsSummary,
} from '../../src/types/marketplace';
import { BOOTSTRAP_SUPER_ADMIN_EMAIL, serverEnv } from '../config/env';

export type AdminActionKey =
  | 'VIEW_ADMIN_OVERVIEW'
  | 'MODERATE_REVIEWS'
  | 'MODERATE_PRODUCTS'
  | 'APPROVE_VENDOR'
  | 'RESOLVE_DISPUTES'
  | 'MANAGE_RELAY_POINTS'
  | 'MANAGE_BANNERS'
  | 'SUSPEND_USER'
  | 'MODERATE_PAYOUTS'
  | 'GENERATE_ADMIN_REPORTS'
  | 'VIEW_REPORT_PII'
  | 'EXPORT_AUDIT_LOGS'
  | 'ANONYMIZE_USER'
  | 'CHANGE_USER_ROLE'
  | 'UPDATE_PERMISSION_MATRIX';

export const DEFAULT_ADMIN_PERMISSIONS: AdminPermissionRule[] = [
  {
    actionKey: 'VIEW_ADMIN_OVERVIEW',
    label: 'Consulter la console admin',
    description:
      'Accès en lecture aux indicateurs globaux, commandes et boutiques.',
    requiredLevel: 5,
  },
  {
    actionKey: 'MODERATE_REVIEWS',
    label: 'Modérer les avis clients',
    description: 'Masquer ou réafficher des avis non conformes.',
    requiredLevel: 4,
  },
  {
    actionKey: 'MODERATE_PRODUCTS',
    label: 'Modérer les fiches produits',
    description: 'Archiver ou suspendre une fiche produit non conforme.',
    requiredLevel: 3,
  },
  {
    actionKey: 'APPROVE_VENDOR',
    label: 'Valider / Refuser les vendeurs',
    description: 'Approuver ou suspendre les demandes d’ouverture de boutique.',
    requiredLevel: 2,
  },
  {
    actionKey: 'RESOLVE_DISPUTES',
    label: 'Résoudre les litiges commandes',
    description:
      'Mettre à jour le statut ou rembourser une commande en litige.',
    requiredLevel: 2,
  },
  {
    actionKey: 'MANAGE_RELAY_POINTS',
    label: 'Gérer les points relais',
    description: 'Créer, modifier ou désactiver un point relais partenaire.',
    requiredLevel: 2,
  },
  {
    actionKey: 'MANAGE_BANNERS',
    label: 'Gérer les bannières d’accueil',
    description: 'Publier ou retirer les bannières promotionnelles publiques.',
    requiredLevel: 2,
  },
  {
    actionKey: 'SUSPEND_USER',
    label: 'Suspendre / Réactiver un compte',
    description: 'Suspension logique temporaire d’un compte utilisateur.',
    requiredLevel: 2,
  },
  {
    actionKey: 'MODERATE_PAYOUTS',
    label: 'Valider les décaissements',
    description:
      'Approuver, marquer versé ou rejeter les retraits Mobile Money.',
    requiredLevel: 1,
  },
  {
    actionKey: 'GENERATE_ADMIN_REPORTS',
    label: 'Générer les rapports administratifs & financiers',
    description:
      'Génération et export PDF/CSV en lecture seule des 6 rapports financiers et journaux.',
    requiredLevel: 2,
  },
  {
    actionKey: 'VIEW_REPORT_PII',
    label: 'Données personnelles non masquées (rapports)',
    description:
      'Accès aux identifiants et coordonnées non masqués dans les rapports (strictement niveaux 0-1).',
    requiredLevel: 1,
  },
  {
    actionKey: 'EXPORT_AUDIT_LOGS',
    label: 'Exporter le journal d’audit',
    description: 'Téléchargement du journal immuable WORM pour audit.',
    requiredLevel: 1,
  },
  {
    actionKey: 'ANONYMIZE_USER',
    label: 'Anonymiser un compte (APDP)',
    description:
      'Effacement des données personnelles avec conservation comptable légale.',
    requiredLevel: 1,
  },
  {
    actionKey: 'CHANGE_USER_ROLE',
    label: 'Attribuer les rôles et niveaux',
    description: 'Promotion ou rétrogradation des rôles et niveaux 0-5.',
    requiredLevel: 0,
  },
  {
    actionKey: 'UPDATE_PERMISSION_MATRIX',
    label: 'Modifier la matrice de permissions',
    description:
      'Réattribution du niveau requis (réservé exclusivement au niveau 0).',
    requiredLevel: 0,
  },
];

export const PERMISSION_MATRIX_CACHE_KEY = 'rbac:admin-permissions:v1';

/**
 * Résout le niveau hiérarchique 0..5 (0 = Super Admin pouvoir maximal, 5 = plus restreint).
 */
export function resolvePermissionLevel(
  role: Exclude<UserRole, 'visitor'>,
  explicitLevel?: number | null,
  email?: string,
): AdminPermissionLevel {
  if (
    email &&
    email.trim().toLowerCase() === BOOTSTRAP_SUPER_ADMIN_EMAIL
  ) {
    return 0;
  }
  if (role === 'super_admin') return 0;
  if (role === 'admin') {
    if (
      typeof explicitLevel === 'number' &&
      Number.isInteger(explicitLevel) &&
      explicitLevel >= 0 &&
      explicitLevel <= 5
    ) {
      return explicitLevel as AdminPermissionLevel;
    }
    return 2;
  }
  return 5;
}

/**
 * Règle d'héritage hiérarchique de la matrice V1 : user_level <= required_level.
 * Niveau 0 exclusivement pour UPDATE_PERMISSION_MATRIX et CHANGE_USER_ROLE.
 */
export function canExecuteAdminAction(params: {
  role: Exclude<UserRole, 'visitor'>;
  permissionLevel: AdminPermissionLevel;
  actionKey: AdminActionKey | string;
  permissions: Pick<AdminPermissionRule, 'actionKey' | 'requiredLevel'>[];
}): boolean {
  if (params.role !== 'admin' && params.role !== 'super_admin') {
    return false;
  }
  if (
    params.actionKey === 'UPDATE_PERMISSION_MATRIX' ||
    params.actionKey === 'CHANGE_USER_ROLE'
  ) {
    return params.permissionLevel === 0;
  }
  const matched = params.permissions.find(
    (p) => p.actionKey === params.actionKey,
  );
  const fallback = DEFAULT_ADMIN_PERMISSIONS.find(
    (p) => p.actionKey === params.actionKey,
  );
  const requiredLevel = matched?.requiredLevel ?? fallback?.requiredLevel ?? 0;
  if (params.actionKey === 'VIEW_REPORT_PII') {
    return params.permissionLevel <= Math.min(1, requiredLevel);
  }
  return params.permissionLevel <= requiredLevel;
}

/**
 * Validation stricte des transitions d'état commande selon le rôle et l'ownership.
 */
export function canTransitionOrderFulfillment(params: {
  currentStatus: FulfillmentStatus;
  paymentStatus: PaymentStatus;
  deliveryMode: DeliveryMode;
  nextStatus: FulfillmentStatus;
  isBuyer: boolean;
  isSeller: boolean;
  isAdmin: boolean;
  isRelayOperator: boolean;
}): { allowed: boolean; reason?: string } {
  const {
    currentStatus,
    paymentStatus,
    deliveryMode,
    nextStatus,
    isBuyer,
    isSeller,
    isAdmin,
    isRelayOperator,
  } = params;

  if (isAdmin) {
    return { allowed: true };
  }

  if (isBuyer && !isSeller && !isRelayOperator) {
    if (nextStatus === 'cancelled') {
      if (paymentStatus !== 'pending' || currentStatus !== 'pending') {
        return {
          allowed: false,
          reason:
            'L’annulation directe par le client est uniquement autorisée avant confirmation du paiement.',
        };
      }
      return { allowed: true };
    }
    if (nextStatus === 'disputed') {
      if (currentStatus === 'shipped' || currentStatus === 'delivered') {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason:
          'Un litige ne peut être ouvert qu’après expédition ou remise de la commande.',
      };
    }
    return {
      allowed: false,
      reason: 'Action non autorisée pour le compte acheteur.',
    };
  }

  if (isSeller) {
    if (currentStatus === 'cancelled') {
      return {
        allowed: false,
        reason: 'Une commande annulée ne peut plus être modifiée par le vendeur.',
      };
    }
    if (nextStatus === 'preparing' || nextStatus === 'shipped') {
      return { allowed: true };
    }
    if (nextStatus === 'delivered') {
      if (deliveryMode === 'pickup') {
        return {
          allowed: false,
          reason:
            'Le retrait en point relais doit être validé par scan du QR code client.',
        };
      }
      return { allowed: true };
    }
    return {
      allowed: false,
      reason: 'Transition de commande réservée à l’administration.',
    };
  }

  if (isRelayOperator) {
    if (nextStatus === 'delivered' && deliveryMode === 'pickup') {
      if (paymentStatus === 'paid' || paymentStatus === 'cod_confirmed') {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: 'La commande doit être payée ou confirmée avant remise au relais.',
      };
    }
    return {
      allowed: false,
      reason: 'L’opérateur relais ne peut que valider le retrait effectif.',
    };
  }

  return { allowed: false, reason: 'Accès refusé à cette commande.' };
}

/**
 * Contrôle anti-IDOR sur création / mise à jour / archivage produit vendeur.
 */
export function canManageProduct(params: {
  actorUid: string;
  actorRole: Exclude<UserRole, 'visitor'>;
  targetShop?: Pick<Shop, 'id' | 'ownerUid' | 'status'> | null;
  existingProduct?: Pick<Product, 'id' | 'ownerUid' | 'shopId'> | null;
}): { allowed: boolean; reason?: string } {
  if (params.actorRole === 'admin' || params.actorRole === 'super_admin') {
    return { allowed: true };
  }
  if (params.actorRole !== 'vendor') {
    return {
      allowed: false,
      reason: 'Seul un vendeur validé peut gérer des articles.',
    };
  }
  if (params.existingProduct) {
    const ownsProduct =
      params.existingProduct.ownerUid === params.actorUid ||
      (params.targetShop &&
        params.existingProduct.shopId === params.targetShop.id &&
        params.targetShop.ownerUid === params.actorUid);
    if (!ownsProduct) {
      return {
        allowed: false,
        reason:
          'Accès refusé : vous ne pouvez pas modifier un article appartenant à une autre boutique.',
      };
    }
  }
  if (!params.targetShop) {
    return {
      allowed: false,
      reason: 'Boutique introuvable pour cet article.',
    };
  }
  if (params.targetShop.ownerUid !== params.actorUid) {
    return {
      allowed: false,
      reason:
        'Accès refusé : cette boutique appartient à un autre partenaire.',
    };
  }
  if (params.targetShop.status !== 'active') {
    return {
      allowed: false,
      reason:
        'Votre boutique doit être validée et active pour publier ou modifier des articles.',
    };
  }
  return { allowed: true };
}

/**
 * Masque un numéro de téléphone en ne conservant que les 4 derniers chiffres (minimisation PII).
 */
export function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\s+/g, '');
  if (digits.length <= 4) return '••••';
  return `•••• ${digits.slice(-4)}`;
}

/**
 * Minimisation des données client pour le vendeur (Feature Contract 10).
 */
export function minimizeOrderForVendor(
  order: OrderConfirmation,
): OrderConfirmation {
  const isPickup = order.deliveryMode === 'pickup';
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Client';
  return {
    ...order,
    buyerUid: undefined,
    fedapayTransactionId: undefined,
    qrToken: undefined,
    customerName: isPickup ? firstName : order.customerName,
    phone: maskPhoneNumber(order.phone),
    address: isPickup ? 'Retrait Point Relais (adresse masquée)' : order.address,
  };
}

/**
 * Minimisation des données pour l'opérateur de point relais (Feature Contract 19).
 */
export function minimizeOrderForRelay(order: OrderConfirmation) {
  const firstName = order.customerName.trim().split(/\s+/)[0] || 'Client';
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    pickupPointId: order.pickupPointId,
    customerFirstName: firstName,
    phoneLast4: maskPhoneNumber(order.phone),
    paymentStatus: order.paymentStatus,
    fulfillmentStatus: order.fulfillmentStatus,
    itemCount: order.itemCount,
    qrUsedAt: order.qrUsedAt,
    items: (order.items ?? []).map((item) => ({
      productId: item.productId,
      name: item.name,
      selectedSize: item.selectedSize,
      quantity: item.quantity,
    })),
    createdAt: order.createdAt,
  };
}

/**
 * Génère et vérifie une signature HMAC-SHA256 compacte pour le QR code de retrait.
 */
export function createSignedQrToken(orderNumber: string): string {
  const hmac = crypto
    .createHmac('sha256', serverEnv.effectiveJwtSecret)
    .update(orderNumber)
    .digest('hex')
    .slice(0, 10)
    .toUpperCase();
  return `GOMA-QR-${orderNumber}.${hmac}`;
}

export function verifyQrTokenMatchesOrder(
  submittedToken: string,
  storedQrToken: string,
  orderNumber: string,
): boolean {
  const cleanSubmitted = submittedToken.trim();
  if (!cleanSubmitted) return false;
  if (cleanSubmitted === storedQrToken) return true;
  // Rétrocompatibilité si l'ancien token sans HMAC était encore en circulation pour cette même commande
  return cleanSubmitted === `GOMA-QR-${orderNumber}` && storedQrToken.startsWith(`GOMA-QR-${orderNumber}`);
}

/**
 * Calcule le verrouillage progressif anti-force-brute (Feature Contract 2) :
 * 3 échecs -> 15 min (900s), 5+ échecs -> 60 min (3600s).
 */
export function computeBruteForceLockSeconds(failureCount: number): number {
  if (failureCount >= 5) return 3600;
  if (failureCount >= 3) return 900;
  return 0;
}

/**
 * Calcule le solde disponible d'un vendeur pour les retraits Mobile Money.
 */
export function computeVendorStats(params: {
  products: Product[];
  orders: OrderConfirmation[];
  payouts: PayoutRequest[];
  openReportsCount: number;
}): VendorStatsSummary {
  const publishedProducts = params.products.filter(
    (p) => (p.status ?? 'published') === 'published',
  );
  const lowStockProducts = publishedProducts.filter(
    (p) => p.stockCount > 0 && p.stockCount < 5,
  ).length;
  const outOfStockProducts = publishedProducts.filter(
    (p) => p.stockCount <= 0,
  ).length;

  const validOrders = params.orders.filter(
    (o) => o.fulfillmentStatus !== 'cancelled',
  );
  const grossRevenueFcfa = validOrders.reduce(
    (sum, o) => sum + o.totalFcfa,
    0,
  );
  const deliveredRevenueFcfa = validOrders
    .filter(
      (o) =>
        o.paymentStatus === 'paid' ||
        o.fulfillmentStatus === 'delivered',
    )
    .reduce((sum, o) => sum + o.totalFcfa, 0);

  const pendingOrPaidPayoutsFcfa = params.payouts
    .filter((p) => p.status !== 'rejected')
    .reduce((sum, p) => sum + p.amountFcfa, 0);

  const pendingPayoutsFcfa = params.payouts
    .filter((p) => p.status === 'requested' || p.status === 'approved')
    .reduce((sum, p) => sum + p.amountFcfa, 0);

  const availableBalanceFcfa = Math.max(
    0,
    deliveredRevenueFcfa - pendingOrPaidPayoutsFcfa,
  );

  return {
    totalProducts: params.products.length,
    publishedProducts: publishedProducts.length,
    lowStockProducts,
    outOfStockProducts,
    totalOrders: validOrders.length,
    grossRevenueFcfa,
    deliveredRevenueFcfa,
    pendingPayoutsFcfa,
    availableBalanceFcfa,
    openReportsCount: params.openReportsCount,
  };
}

/**
 * Empreinte SHA-256 chaînée (WORM) pour chaque entrée du journal d'audit.
 */
export function computeAuditEntryHash(params: {
  prevHash: string;
  actorUid: string;
  action: string;
  targetId: string;
  createdAt: string;
}): string {
  return crypto
    .createHash('sha256')
    .update(
      `${params.prevHash}|${params.actorUid}|${params.action}|${params.targetId}|${params.createdAt}`,
    )
    .digest('hex');
}

/**
 * Calcule le prix après remise exclusive client Premium.
 */
export function applyPremiumProductDiscount(
  unitPriceFcfa: number,
  isPremium: boolean,
  discountPct = 0,
): { finalPriceFcfa: number; discountFcfa: number } {
  if (!isPremium || discountPct <= 0) {
    return { finalPriceFcfa: unitPriceFcfa, discountFcfa: 0 };
  }
  const safePct = Math.min(80, Math.max(0, discountPct));
  const discountFcfa = Math.round((unitPriceFcfa * safePct) / 100);
  return {
    finalPriceFcfa: Math.max(100, unitPriceFcfa - discountFcfa),
    discountFcfa,
  };
}
