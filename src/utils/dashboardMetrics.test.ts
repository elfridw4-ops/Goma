import assert from 'node:assert/strict';
import test from 'node:test';
import type {
  AuditLogEntry,
  OrderConfirmation,
  PayoutRequest,
  Product,
  Shop,
  UserSession,
} from '../types/marketplace';
import {
  computeAdminDashboardMetrics,
  computeVendorProductPerformance,
  shouldShowFirstVisitIntro,
} from './dashboardMetrics';

test('shouldShowFirstVisitIntro respects autostart=1, seenFlag, and deep routes', () => {
  assert.equal(
    shouldShowFirstVisitIntro({ seenFlag: false, search: '', pathname: '/' }),
    true,
  );
  assert.equal(
    shouldShowFirstVisitIntro({ seenFlag: true, search: '', pathname: '/' }),
    false,
  );
  assert.equal(
    shouldShowFirstVisitIntro({
      seenFlag: false,
      search: '?autostart=1',
      pathname: '/',
    }),
    false,
  );
  assert.equal(
    shouldShowFirstVisitIntro({
      seenFlag: false,
      search: '',
      pathname: '/market/catalogue',
    }),
    false,
  );
  assert.equal(
    shouldShowFirstVisitIntro({
      seenFlag: false,
      search: '',
      pathname: '/admin',
    }),
    false,
  );
});

test('computeAdminDashboardMetrics aggregates real orders, shops, listings and users without fabricated values', () => {
  const refDate = new Date('2026-06-15T12:00:00Z');
  const shops: Shop[] = [
    {
      id: 's1',
      name: 'Atelier Haie Vive',
      city: 'Cotonou · Haie Vive',
      rating: 4.9,
      reviewCount: 12,
      specialty: 'Neuf',
      description: 'Maison phare',
      phone: '+22997001122',
      verified: true,
      status: 'active',
    },
    {
      id: 's2',
      name: 'Atelier Calavi',
      city: 'Abomey-Calavi',
      rating: 4.7,
      reviewCount: 6,
      specialty: 'Frip',
      description: 'Sélection Calavi',
      phone: '+22995224015',
      verified: false,
      status: 'pending_verification',
    },
  ];
  const products: Product[] = [
    {
      id: 'p1',
      reference: 'R1',
      name: 'Robe Lin',
      brand: 'Atelier Haie Vive',
      shopId: 's1',
      shopName: 'Atelier Haie Vive',
      condition: 'neuf',
      segment: 'Femme',
      priceFcfa: 20000,
      material: 'Lin',
      origin: 'Bénin',
      sizes: ['M'],
      stockCount: 5,
      isUniquePiece: false,
      isNewArrival: true,
      isBestSeller: false,
      images: ['/a.jpg'],
      description: 'Robe en lin',
      geoCity: 'Cotonou',
      paymentMethods: ['mtn_money'],
      reviews: [],
      status: 'published',
      createdAt: '2026-06-10T10:00:00Z',
    },
    {
      id: 'p2',
      reference: 'R2',
      name: 'Jean Vintage',
      brand: 'Calavi',
      shopId: 's2',
      shopName: 'Atelier Calavi',
      condition: 'frip',
      segment: 'Homme',
      priceFcfa: 3500,
      material: 'Coton',
      origin: 'Frip',
      sizes: ['L'],
      stockCount: 0,
      isUniquePiece: true,
      isNewArrival: false,
      isBestSeller: false,
      images: ['/b.jpg'],
      description: 'Jean',
      geoCity: 'Abomey-Calavi',
      paymentMethods: ['cod'],
      reviews: [],
      status: 'published',
      createdAt: '2026-06-12T10:00:00Z',
    },
  ];
  const orders: OrderConfirmation[] = [
    {
      orderNumber: 'CMD-1',
      customerName: 'Aïcha',
      phone: '+22997000001',
      city: 'Cotonou',
      address: 'Haie Vive',
      deliveryMode: 'delivery',
      paymentMethod: 'mtn_money',
      paymentStatus: 'paid',
      fulfillmentStatus: 'delivered',
      subtotalFcfa: 20000,
      shippingFcfa: 0,
      totalFcfa: 20000,
      itemCount: 1,
      estimatedDelivery: '24h',
      items: [],
      createdAt: '2026-06-11T10:00:00Z',
    },
    {
      orderNumber: 'CMD-2',
      customerName: 'Brice',
      phone: '+22997000002',
      city: 'Abomey-Calavi',
      address: 'IITA',
      deliveryMode: 'pickup',
      paymentMethod: 'cod',
      paymentStatus: 'pending',
      fulfillmentStatus: 'cancelled',
      subtotalFcfa: 99000,
      shippingFcfa: 0,
      totalFcfa: 99000,
      itemCount: 1,
      estimatedDelivery: '24h',
      items: [],
      createdAt: '2026-05-05T10:00:00Z',
    },
  ];
  const users: UserSession[] = [
    {
      id: 'u1',
      email: 'a@goma.bj',
      phone: '+22997000001',
      fullName: 'Admin',
      provider: 'email',
      role: 'super_admin',
      permissionLevel: 0,
      status: 'active',
      rememberMe: true,
      createdAt: '2026-06-01T10:00:00Z',
    },
    {
      id: 'u2',
      email: 'v@goma.bj',
      phone: '+22997000002',
      fullName: 'Vendeur',
      provider: 'email',
      role: 'vendor',
      permissionLevel: 5,
      status: 'active',
      rememberMe: false,
      createdAt: '2026-06-14T10:00:00Z',
    },
  ];
  const payouts: PayoutRequest[] = [
    {
      id: 'pay1',
      shopId: 's1',
      ownerUid: 'u2',
      amountFcfa: 15000,
      mobileMoneyNumber: '+22997000002',
      provider: 'mtn_money',
      status: 'requested',
      createdAt: '2026-06-12T10:00:00Z',
    },
  ];
  const auditLogs: AuditLogEntry[] = [];

  const metrics = computeAdminDashboardMetrics({
    orders,
    products,
    shops,
    users,
    payouts,
    auditLogs,
    referenceDate: refDate,
  });

  // Cancelled orders are excluded from GMV
  assert.equal(metrics.gmvTotalFcfa, 20000);
  assert.equal(metrics.validOrdersCount, 1);
  assert.equal(metrics.activeShopsCount, 1);
  assert.equal(metrics.pendingShopsCount, 1);
  assert.equal(metrics.outOfStockProductsCount, 1);
  assert.equal(metrics.openPayoutsCount, 1);
  assert.equal(metrics.openPayoutsFcfa, 15000);
  assert.equal(metrics.monthlyRevenueSeries.length, 6);
  const juneBucket = metrics.monthlyRevenueSeries.find((m) => m.key === '2026-06');
  assert.equal(juneBucket?.revenueFcfa, 20000);
  assert.equal(juneBucket?.orderCount, 1);
  const mayBucket = metrics.monthlyRevenueSeries.find((m) => m.key === '2026-05');
  assert.equal(mayBucket?.revenueFcfa, 0);
  assert.equal(metrics.latestListings[0]?.id, 'p2');
  assert.equal(metrics.latestUsers[0]?.id, 'u2');
  assert.equal(metrics.locationBreakdown[0]?.city, 'Cotonou');
});

test('computeVendorProductPerformance computes sales, stock status, availabilityPct and rating', () => {
  const product: Product = {
    id: 'p1',
    reference: 'R1',
    name: 'Chemise Lin',
    brand: 'Atelier Haie Vive',
    shopId: 's1',
    shopName: 'Atelier Haie Vive',
    condition: 'neuf',
    segment: 'Homme',
    priceFcfa: 15000,
    material: 'Lin',
    origin: 'Bénin',
    sizes: ['M', 'L'],
    stockCount: 8,
    isUniquePiece: false,
    isNewArrival: true,
    isBestSeller: false,
    images: ['/a.jpg'],
    description: 'Chemise',
    geoCity: 'Cotonou',
    paymentMethods: ['mtn_money'],
    reviews: [
      { id: 'r1', author: 'Kofi', rating: 5, comment: 'Top', date: 'Hier', status: 'visible' },
      { id: 'r2', author: 'Masqué', rating: 1, comment: 'Spam', date: 'Hier', status: 'hidden' },
    ],
  };

  const orders: OrderConfirmation[] = [
    {
      orderNumber: 'CMD-1',
      customerName: 'A',
      phone: '+22997000000',
      city: 'Cotonou',
      address: 'Haie Vive',
      deliveryMode: 'delivery',
      paymentMethod: 'mtn_money',
      subtotalFcfa: 30000,
      shippingFcfa: 0,
      totalFcfa: 30000,
      itemCount: 2,
      estimatedDelivery: '24h',
      createdAt: '2026-06-12T10:00:00Z',
      items: [
        {
          productId: 'p1',
          name: 'Chemise Lin',
          selectedSize: 'M',
          quantity: 2,
          priceFcfa: 15000,
          imageUrl: '/a.jpg',
          shopName: 'Atelier Haie Vive',
          isUniquePiece: false,
          maxStock: 8,
        },
      ],
    },
  ];

  const perf = computeVendorProductPerformance(product, orders);
  assert.equal(perf.soldUnits, 2);
  assert.equal(perf.revenueFcfa, 30000);
  assert.equal(perf.stockStatus, 'ok');
  assert.equal(perf.availabilityPct, 80);
  assert.equal(perf.avgRating, 5);
  assert.equal(perf.reviewCount, 1);
});
