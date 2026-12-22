import assert from 'node:assert/strict';
import test from 'node:test';
import type { OrderConfirmation } from '../types/marketplace';
import { buildOrderInvoicePdfBytes } from './pdfInvoice';

test('buildOrderInvoicePdfBytes outputs valid PDF 1.4 structure with FCFA totals and QR code token', () => {
  const sampleOrder: OrderConfirmation = {
    id: 'ord-test-1',
    orderNumber: '#DLN-402918',
    customerName: 'Amina Tossou',
    phone: '+229 97 45 21 10',
    city: 'Cotonou',
    address: 'Point Relais Goma Haie Vive (Cotonou)',
    deliveryMode: 'pickup',
    paymentMethod: 'mtn_money',
    paymentStatus: 'paid',
    fulfillmentStatus: 'pending',
    qrToken: 'GOMA-QR-#DLN-402918',
    subtotalFcfa: 18500,
    shippingFcfa: 0,
    totalFcfa: 18500,
    itemCount: 2,
    estimatedDelivery: 'Retrait sous 24h en point relais',
    createdAt: '2026-11-30T10:00:00.000Z',
    items: [
      {
        productId: 'neuf-robe-lin-moutarde',
        name: 'Robe Midi Lin Moutarde',
        priceFcfa: 15000,
        imageUrl: '/src/assets/images/product_robe_noire_1795346536134.jpg',
        selectedSize: 'M',
        quantity: 1,
        isUniquePiece: false,
        shopName: 'Atelier Haie Vive',
        maxStock: 5,
      },
      {
        productId: 'frip-tee-olive',
        name: 'T-shirt Coton Vintage',
        priceFcfa: 3500,
        imageUrl: '/src/assets/images/product_jean_vintage_1795346535535.jpg',
        selectedSize: 'L',
        quantity: 1,
        isUniquePiece: true,
        shopName: 'Chic Frip Akpakpa',
        maxStock: 1,
      },
    ],
  };

  const bytes = buildOrderInvoicePdfBytes(sampleOrder);
  const text = new TextDecoder().decode(bytes);

  assert.ok(text.startsWith('%PDF-1.4\n'), 'PDF must start with %PDF-1.4 header');
  assert.ok(text.includes('xref\n'), 'PDF must include xref table');
  assert.ok(text.trimEnd().endsWith('%%EOF'), 'PDF must end with %%EOF trailer');
  assert.ok(text.includes('#DLN-402918'), 'PDF must contain order number');
  assert.ok(text.includes('GOMA-QR-#DLN-402918'), 'PDF must contain QR token');
  assert.ok(text.includes('18 500 F'), 'PDF must contain FCFA total');
  assert.ok(text.includes('Amina Tossou'), 'PDF must contain customer name');
});
