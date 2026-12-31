import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_ADMIN_PERMISSIONS,
  applyPremiumProductDiscount,
  canExecuteAdminAction,
  canManageProduct,
  canTransitionOrderFulfillment,
  computeAuditEntryHash,
  computeBruteForceLockSeconds,
  computeVendorStats,
  createSignedQrToken,
  maskPhoneNumber,
  minimizeOrderForRelay,
  minimizeOrderForVendor,
  resolvePermissionLevel,
  verifyQrTokenMatchesOrder,
} from './rbac';
import type { OrderConfirmation, Product } from '../../src/types/marketplace';

test('resolvePermissionLevel assigns level 0 to super_admin and bootstrap email', () => {
  assert.equal(resolvePermissionLevel('buyer', 0, 'client@goma.bj'), 5);
  assert.equal(resolvePermissionLevel('admin', null, 'mod@goma.bj'), 2);
  assert.equal(resolvePermissionLevel('admin', 4, 'mod@goma.bj'), 4);
  assert.equal(resolvePermissionLevel('super_admin', 3, 'boss@goma.bj'), 0);
  assert.equal(resolvePermissionLevel('buyer', 5, 'gil412615@gmail.com'), 0);
});

test('canExecuteAdminAction enforces 0..5 inheritance and strict level-0 locks', () => {
  assert.equal(
    canExecuteAdminAction({
      role: 'buyer',
      permissionLevel: 0,
      actionKey: 'VIEW_ADMIN_OVERVIEW',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    }),
    false,
  );

  // Admin niveau 2 peut VIEW_ADMIN_OVERVIEW (5) et APPROVE_VENDOR (2), mais pas MODERATE_PAYOUTS (1)
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 2,
      actionKey: 'VIEW_ADMIN_OVERVIEW',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    }),
    true,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 2,
      actionKey: 'APPROVE_VENDOR',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    }),
    true,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 2,
      actionKey: 'MODERATE_PAYOUTS',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    }),
    false,
  );

  // UPDATE_PERMISSION_MATRIX et CHANGE_USER_ROLE restent strictement réservés au niveau 0
  const relaxed = DEFAULT_ADMIN_PERMISSIONS.map((p) =>
    p.actionKey === 'UPDATE_PERMISSION_MATRIX'
      ? { ...p, requiredLevel: 5 as const }
      : p,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 1,
      actionKey: 'UPDATE_PERMISSION_MATRIX',
      permissions: relaxed,
    }),
    false,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'super_admin',
      permissionLevel: 0,
      actionKey: 'UPDATE_PERMISSION_MATRIX',
      permissions: relaxed,
    }),
    true,
  );

  // Rapports administratifs (niv <= 2) et PII rapports strictement verrouillées niv 0-1
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 2,
      actionKey: 'GENERATE_ADMIN_REPORTS',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    }),
    true,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 3,
      actionKey: 'GENERATE_ADMIN_REPORTS',
      permissions: DEFAULT_ADMIN_PERMISSIONS,
    }),
    false,
  );
  const relaxedPii = DEFAULT_ADMIN_PERMISSIONS.map((p) =>
    p.actionKey === 'VIEW_REPORT_PII'
      ? { ...p, requiredLevel: 4 as const }
      : p,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 2,
      actionKey: 'VIEW_REPORT_PII',
      permissions: relaxedPii,
    }),
    false,
  );
  assert.equal(
    canExecuteAdminAction({
      role: 'admin',
      permissionLevel: 1,
      actionKey: 'VIEW_REPORT_PII',
      permissions: relaxedPii,
    }),
    true,
  );
});

test('canTransitionOrderFulfillment blocks buyer/seller/relay IDOR and pickup bypass', () => {
  // Buyer ne peut annuler que pending + unpaid
  assert.equal(
    canTransitionOrderFulfillment({
      currentStatus: 'pending',
      paymentStatus: 'pending',
      deliveryMode: 'delivery',
      nextStatus: 'cancelled',
      isBuyer: true,
      isSeller: false,
      isAdmin: false,
      isRelayOperator: false,
    }).allowed,
    true,
  );
  assert.equal(
    canTransitionOrderFulfillment({
      currentStatus: 'pending',
      paymentStatus: 'paid',
      deliveryMode: 'delivery',
      nextStatus: 'cancelled',
      isBuyer: true,
      isSeller: false,
      isAdmin: false,
      isRelayOperator: false,
    }).allowed,
    false,
  );
  // Buyer ne peut pas marquer livrée
  assert.equal(
    canTransitionOrderFulfillment({
      currentStatus: 'shipped',
      paymentStatus: 'paid',
      deliveryMode: 'delivery',
      nextStatus: 'delivered',
      isBuyer: true,
      isSeller: false,
      isAdmin: false,
      isRelayOperator: false,
    }).allowed,
    false,
  );
  // Vendeur bloqué pour "delivered" si deliveryMode === 'pickup' (QR requis)
  assert.equal(
    canTransitionOrderFulfillment({
      currentStatus: 'shipped',
      paymentStatus: 'paid',
      deliveryMode: 'pickup',
      nextStatus: 'delivered',
      isBuyer: false,
      isSeller: true,
      isAdmin: false,
      isRelayOperator: false,
    }).allowed,
    false,
  );
  // Opérateur relais autorisé uniquement sur pickup payé/cod_confirmed -> delivered
  assert.equal(
    canTransitionOrderFulfillment({
      currentStatus: 'shipped',
      paymentStatus: 'paid',
      deliveryMode: 'pickup',
      nextStatus: 'delivered',
      isBuyer: false,
      isSeller: false,
      isAdmin: false,
      isRelayOperator: true,
    }).allowed,
    true,
  );
  assert.equal(
    canTransitionOrderFulfillment({
      currentStatus: 'pending',
      paymentStatus: 'pending',
      deliveryMode: 'pickup',
      nextStatus: 'delivered',
      isBuyer: false,
      isSeller: false,
      isAdmin: false,
      isRelayOperator: true,
    }).allowed,
    false,
  );
});

test('canManageProduct enforces vendor shop ownership and active status', () => {
  assert.equal(
    canManageProduct({
      actorUid: 'vendor-1',
      actorRole: 'vendor',
      targetShop: { id: 'shop-1', ownerUid: 'vendor-2', status: 'active' },
    }).allowed,
    false,
  );
  assert.equal(
    canManageProduct({
      actorUid: 'vendor-1',
      actorRole: 'vendor',
      targetShop: {
        id: 'shop-1',
        ownerUid: 'vendor-1',
        status: 'pending_verification',
      },
    }).allowed,
    false,
  );
  assert.equal(
    canManageProduct({
      actorUid: 'vendor-1',
      actorRole: 'vendor',
      targetShop: { id: 'shop-1', ownerUid: 'vendor-1', status: 'active' },
      existingProduct: { id: 'prod-9', ownerUid: 'vendor-2', shopId: 'shop-9' },
    }).allowed,
    false,
  );
  assert.equal(
    canManageProduct({
      actorUid: 'vendor-1',
      actorRole: 'vendor',
      targetShop: { id: 'shop-1', ownerUid: 'vendor-1', status: 'active' },
      existingProduct: { id: 'prod-1', ownerUid: 'vendor-1', shopId: 'shop-1' },
    }).allowed,
    true,
  );
});

test('PII minimization masks buyer phone, hides pickup address, and strips qrToken', () => {
  const sampleOrder: OrderConfirmation = {
    id: 'ord-1',
    orderNumber: 'DLN-2026-001',
    buyerUid: 'buyer-1',
    customerName: 'Adjoua Mensah',
    phone: '+229 01 97 12 34 56',
    city: 'Cotonou',
    address: 'Haie Vive Rue 12',
    deliveryMode: 'pickup',
    pickupPointId: 'relay-haie-vive',
    paymentMethod: 'mtn_money',
    paymentStatus: 'paid',
    fulfillmentStatus: 'shipped',
    subtotalFcfa: 35000,
    shippingFcfa: 0,
    totalFcfa: 35000,
    itemCount: 1,
    estimatedDelivery: 'Retrait 24h',
    qrToken: 'GOMA-QR-DLN-2026-001.ABCDEF1234',
    items: [
      {
        productId: 'p-1',
        name: 'Veste Argile',
        priceFcfa: 35000,
        imageUrl: '/x.webp',
        selectedSize: 'M',
        quantity: 1,
        isUniquePiece: false,
        shopName: 'Delano',
        maxStock: 3,
      },
    ],
    createdAt: '2026-12-19T10:00:00Z',
  };

  assert.equal(maskPhoneNumber('+229 01 97 12 34 56'), '•••• 3456');

  const forVendor = minimizeOrderForVendor(sampleOrder);
  assert.equal(forVendor.buyerUid, undefined);
  assert.equal(forVendor.qrToken, undefined);
  assert.equal(forVendor.phone, '•••• 3456');
  assert.equal(forVendor.customerName, 'Adjoua');
  assert.match(forVendor.address, /masquée/i);

  const forRelay = minimizeOrderForRelay(sampleOrder);
  assert.equal(forRelay.customerFirstName, 'Adjoua');
  assert.equal(forRelay.phoneLast4, '•••• 3456');
  assert.equal('address' in forRelay, false);
  assert.equal('qrToken' in forRelay, false);
});

test('createSignedQrToken & verifyQrTokenMatchesOrder validate HMAC tokens', () => {
  const token = createSignedQrToken('DLN-778899');
  assert.ok(token.startsWith('GOMA-QR-DLN-778899.'));
  assert.equal(verifyQrTokenMatchesOrder(token, token, 'DLN-778899'), true);
  assert.equal(
    verifyQrTokenMatchesOrder('GOMA-QR-DLN-778899.FAKE', token, 'DLN-778899'),
    false,
  );
});

test('computeBruteForceLockSeconds escalates at 3 and 5 failures', () => {
  assert.equal(computeBruteForceLockSeconds(1), 0);
  assert.equal(computeBruteForceLockSeconds(2), 0);
  assert.equal(computeBruteForceLockSeconds(3), 900);
  assert.equal(computeBruteForceLockSeconds(4), 900);
  assert.equal(computeBruteForceLockSeconds(5), 3600);
});

test('computeVendorStats & applyPremiumProductDiscount & computeAuditEntryHash', () => {
  const products: Product[] = [
    {
      id: 'p1',
      reference: 'R1',
      name: 'Chemise',
      brand: 'Delano',
      shopId: 's1',
      shopName: 'Delano',
      condition: 'neuf',
      segment: 'Homme',
      priceFcfa: 20000,
      material: 'Coton',
      origin: 'Bénin',
      sizes: ['M'],
      stockCount: 2,
      isUniquePiece: false,
      isNewArrival: true,
      isBestSeller: false,
      status: 'published',
      images: ['/a.webp'],
      description: 'Chemise coton bio.',
      geoCity: 'Cotonou',
      paymentMethods: ['mtn_money'],
      reviews: [],
    },
  ];
  const stats = computeVendorStats({
    products,
    orders: [
      {
        id: 'o1',
        orderNumber: 'DLN-1',
        customerName: 'A',
        phone: '+22901',
        city: 'Cotonou',
        address: 'Z',
        deliveryMode: 'delivery',
        paymentMethod: 'mtn_money',
        paymentStatus: 'paid',
        fulfillmentStatus: 'delivered',
        subtotalFcfa: 45000,
        shippingFcfa: 0,
        totalFcfa: 45000,
        itemCount: 1,
        estimatedDelivery: '48h',
        items: [],
        createdAt: '2026-12-19T00:00:00Z',
      },
    ],
    payouts: [
      {
        id: 'pay-1',
        shopId: 's1',
        ownerUid: 'u1',
        amountFcfa: 15000,
        mobileMoneyNumber: '0197',
        provider: 'mtn_money',
        status: 'requested',
        createdAt: '2026-12-19T00:00:00Z',
      },
    ],
    openReportsCount: 1,
  });
  assert.equal(stats.lowStockProducts, 1);
  assert.equal(stats.availableBalanceFcfa, 30000);
  assert.equal(stats.pendingPayoutsFcfa, 15000);

  const disc = applyPremiumProductDiscount(20000, true, 15);
  assert.equal(disc.discountFcfa, 3000);
  assert.equal(disc.finalPriceFcfa, 17000);

  const h1 = computeAuditEntryHash({
    prevHash: 'GENESIS',
    actorUid: 'u1',
    action: 'TEST',
    targetId: 't1',
    createdAt: '2026-12-19T00:00:00Z',
  });
  const h2 = computeAuditEntryHash({
    prevHash: 'GENESIS',
    actorUid: 'u1',
    action: 'TAMPER',
    targetId: 't1',
    createdAt: '2026-12-19T00:00:00Z',
  });
  assert.notEqual(h1, h2);
  assert.equal(h1.length, 64);
});
