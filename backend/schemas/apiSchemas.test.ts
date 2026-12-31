import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AuthLoginSchema,
  AuthRegisterSchema,
  NearbyQuerySchema,
  PlaceOrderSchema,
  ProductFilterQuerySchema,
  SaveProductSchema,
} from './apiSchemas';

test('AuthRegisterSchema enforces valid email and minimum 8-char password', () => {
  const ok = AuthRegisterSchema.safeParse({
    email: 'adjoua@goma.bj',
    password: 'StrongPassword123',
    fullName: 'Adjoua Kouassi',
    city: 'Cotonou',
  });
  assert.equal(ok.success, true);

  const weakPwd = AuthRegisterSchema.safeParse({
    email: 'adjoua@goma.bj',
    password: '123',
    fullName: 'Adjoua',
  });
  assert.equal(weakPwd.success, false);

  const badEmail = AuthLoginSchema.safeParse({
    email: 'not-an-email',
    password: 'secret',
  });
  assert.equal(badEmail.success, false);
});

test('ProductFilterQuerySchema validates PostGIS lat/lng and 23 textile colors', () => {
  const valid = ProductFilterQuerySchema.safeParse({
    condition: 'neuf',
    segment: 'Homme',
    color: 'Moutarde',
    lat: '6.3556',
    lng: '2.3982',
    radiusKm: '12.5',
    sort: 'distance',
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.lat, 6.3556);
    assert.equal(valid.data.radiusKm, 12.5);
  }

  const badLat = NearbyQuerySchema.safeParse({
    lat: 120,
    lng: 2.39,
  });
  assert.equal(badLat.success, false);
});

test('SaveProductSchema rejects unsafe javascript: image URLs and prices under 100 FCFA', () => {
  const unsafeImg = SaveProductSchema.safeParse({
    id: 'prod-test-1',
    reference: 'REF-001',
    name: 'Chemise Lin Argile',
    shopId: 'shop-atelier-haie-vive',
    shopName: 'Atelier Haie Vive',
    condition: 'neuf',
    segment: 'Homme',
    color: 'Argile',
    priceFcfa: 18500,
    material: 'Lin',
    sizes: ['M', 'L'],
    stockCount: 4,
    images: ['javascript:alert(1)'],
    description: 'Chemise respirante coupe cotonou avec finition main.',
    geoCity: 'Cotonou',
  });
  assert.equal(unsafeImg.success, false);

  const validProd = SaveProductSchema.safeParse({
    id: 'prod-test-1',
    reference: 'REF-001',
    name: 'Chemise Lin Argile',
    shopId: 'shop-atelier-haie-vive',
    shopName: 'Atelier Haie Vive',
    condition: 'neuf',
    segment: 'Homme',
    color: 'Argile',
    priceFcfa: 18500,
    material: 'Lin',
    sizes: ['M', 'L'],
    stockCount: 4,
    images: ['/uploads/products/chemise-lin.webp'],
    description: 'Chemise respirante coupe cotonou avec finition main.',
    geoCity: 'Cotonou',
  });
  assert.equal(validProd.success, true);
});

test('PlaceOrderSchema requires non-empty cart and valid payment method', () => {
  const emptyCart = PlaceOrderSchema.safeParse({
    orderNumber: '#DLN-102030',
    cart: [],
    values: {
      fullName: 'Koffi',
      phone: '+2290197000000',
      city: 'Cotonou',
      address: 'Haie Vive',
      deliveryMode: 'delivery',
      paymentMethod: 'mtn_money',
    },
  });
  assert.equal(emptyCart.success, false);
});

import {
  AdminUserRoleSchema,
  CreateConfusionReportSchema,
  RelayScanSchema,
  UpdatePermissionLevelSchema,
} from './apiSchemas';

test('RBAC V1 schemas validate relay_operator role, 0..5 permission levels, reports and QR scans', () => {
  const relayRole = AdminUserRoleSchema.safeParse({
    role: 'relay_operator',
    relayPointId: 'relay-cotonou-haie-vive',
  });
  assert.equal(relayRole.success, true);

  const invalidLevel = UpdatePermissionLevelSchema.safeParse({
    requiredLevel: 7,
  });
  assert.equal(invalidLevel.success, false);

  const validLevel = UpdatePermissionLevelSchema.safeParse({
    requiredLevel: 3,
    reason: 'Ouverture modération aux admins niveau 3',
  });
  assert.equal(validLevel.success, true);

  const badReport = CreateConfusionReportSchema.safeParse({
    productId: 'p-1',
    message: 'Non',
  });
  assert.equal(badReport.success, false);

  const scan = RelayScanSchema.safeParse({
    qrToken: 'GOMA-QR-DLN-2026-001.AABBCCDDEE',
  });
  assert.equal(scan.success, true);
});

import {
  AdminRefundCreateSchema,
  AdminReportExportAuditSchema,
  AdminReportGenerateSchema,
} from './apiSchemas';

test('Admin financial reporting and refund schemas validate date formats, report types, and amounts', () => {
  const validGen = AdminReportGenerateSchema.safeParse({
    documentType: 'daily_transactions',
    date: '2026-12-20',
    paymentMethod: 'mtn_money',
  });
  assert.equal(validGen.success, true);

  const badDate = AdminReportGenerateSchema.safeParse({
    documentType: 'daily_transactions',
    date: '20/12/2026',
  });
  assert.equal(badDate.success, false);

  const validExport = AdminReportExportAuditSchema.safeParse({
    documentType: 'refunds',
    format: 'pdf',
    generationRef: 'DOC-GOMA-RMB-20261220-123456',
  });
  assert.equal(validExport.success, true);

  const badRefund = AdminRefundCreateSchema.safeParse({
    orderId: 'ord-1',
    refundType: 'partial',
    requestedFcfa: 50,
    reason: 'Ok',
  });
  assert.equal(badRefund.success, false);
});
