import test from 'node:test';
import assert from 'node:assert/strict';
import type { AdminReportSourceDataset } from './adminReports';
import {
  buildAdminDocumentReport,
  generateCancellationsReport,
  generateCommissionsReport,
  generateDailyTransactionsReport,
  generatePaymentReconciliationReport,
  generateRefundsReport,
  generateVendorPayoutsReport,
  toPortoNovoDateKey,
} from './adminReports';
import {
  buildAdminReportCsv,
  buildAdminReportPdfBytes,
  sanitizeCsvCell,
} from './adminReportExport';

function buildFixtureDataset(): AdminReportSourceDataset {
  return {
    shops: [
      {
        id: 'shop-1',
        name: 'Atelier Haie Vive',
        city: 'Cotonou',
        rating: 4.9,
        reviewCount: 12,
        specialty: 'Lin & Coton',
        description: 'Atelier cotonou',
        verified: true,
        status: 'active',
        ownerUid: 'vend-1',
      },
      {
        id: 'shop-2',
        name: 'Calavi Vintage',
        city: 'Abomey-Calavi',
        rating: 4.7,
        reviewCount: 8,
        specialty: 'Friperie sélectionnée',
        description: 'Sélection vintage',
        verified: true,
        status: 'active',
        ownerUid: 'vend-2',
      },
    ],
    orders: [
      {
        id: 'ord-1',
        orderNumber: 'DLN-1001',
        buyerUid: 'buyer-1',
        shopIds: ['shop-1', 'shop-2'],
        customerName: 'Adjoua Mensah',
        phone: '+2290197112233',
        city: 'Cotonou',
        address: 'Haie Vive',
        deliveryMode: 'delivery',
        paymentMethod: 'mtn_money',
        paymentStatus: 'paid',
        fulfillmentStatus: 'delivered',
        subtotalFcfa: 35000,
        shippingFcfa: 0,
        totalFcfa: 35000,
        itemCount: 2,
        estimatedDelivery: '24h',
        createdAt: '2026-12-20T10:00:00.000Z',
        updatedAt: '2026-12-20T12:00:00.000Z',
        items: [
          {
            productId: 'p1',
            name: 'Chemise Lin',
            priceFcfa: 20000,
            imageUrl: '/p1.webp',
            selectedSize: 'M',
            quantity: 1,
            isUniquePiece: false,
            shopId: 'shop-1',
            shopName: 'Atelier Haie Vive',
            maxStock: 5,
          },
          {
            productId: 'p2',
            name: 'Veste Vintage',
            priceFcfa: 15000,
            imageUrl: '/p2.webp',
            selectedSize: 'L',
            quantity: 1,
            isUniquePiece: true,
            shopId: 'shop-2',
            shopName: 'Calavi Vintage',
            maxStock: 1,
          },
        ],
      },
      {
        id: 'ord-2',
        orderNumber: 'DLN-1002',
        buyerUid: 'buyer-2',
        shopIds: ['shop-1'],
        customerName: 'Koffi Dossou',
        phone: '+2290196001122',
        city: 'Cotonou',
        address: 'Fidjrossè',
        deliveryMode: 'pickup',
        pickupPointId: 'relay-haie-vive',
        paymentMethod: 'moov_money',
        paymentStatus: 'pending',
        fulfillmentStatus: 'cancelled',
        subtotalFcfa: 12000,
        shippingFcfa: 0,
        totalFcfa: 12000,
        itemCount: 1,
        estimatedDelivery: '24h',
        createdAt: '2026-12-18T22:30:00.000Z',
        updatedAt: '2026-12-20T09:00:00.000Z',
        items: [
          {
            productId: 'p3',
            name: 'Pantalon Chino',
            priceFcfa: 12000,
            imageUrl: '/p3.webp',
            selectedSize: '42',
            quantity: 1,
            isUniquePiece: false,
            shopId: 'shop-1',
            shopName: 'Atelier Haie Vive',
            maxStock: 3,
          },
        ],
      },
      {
        id: 'ord-3',
        orderNumber: 'DLN-1003',
        buyerUid: 'buyer-3',
        shopIds: ['shop-1'],
        customerName: 'Sèna Hounsou',
        phone: '+2290195002233',
        city: 'Cotonou',
        address: 'Akpakpa',
        deliveryMode: 'delivery',
        paymentMethod: 'cod',
        paymentStatus: 'cod_confirmed',
        fulfillmentStatus: 'pending',
        subtotalFcfa: 18000,
        shippingFcfa: 1500,
        totalFcfa: 19500,
        itemCount: 1,
        estimatedDelivery: '48h',
        createdAt: '2026-12-20T14:00:00.000Z',
        items: [],
      },
      {
        id: 'ord-4',
        orderNumber: 'DLN-1004',
        buyerUid: 'buyer-4',
        shopIds: ['shop-2'],
        customerName: 'Bénédicte Zinsou',
        phone: '+2290197334455',
        city: 'Cotonou',
        address: 'Cadjèhoun',
        deliveryMode: 'delivery',
        paymentMethod: 'card',
        paymentStatus: 'paid',
        fulfillmentStatus: 'preparing',
        subtotalFcfa: 25000,
        shippingFcfa: 0,
        totalFcfa: 25000,
        itemCount: 1,
        estimatedDelivery: '24h',
        createdAt: '2026-12-20T15:00:00.000Z',
        items: [
          {
            productId: 'p4',
            name: 'Robe Soie',
            priceFcfa: 25000,
            imageUrl: '/p4.webp',
            selectedSize: 'S',
            quantity: 1,
            isUniquePiece: false,
            shopId: 'shop-2',
            shopName: 'Calavi Vintage',
            maxStock: 2,
          },
        ],
      },
    ],
    paymentTransactions: [
      {
        id: 'tx-1',
        orderId: 'ord-1',
        orderNumber: 'DLN-1001',
        provider: 'fedapay',
        providerTxId: 'FP-9901',
        paymentMethod: 'mtn_money',
        expectedAmountFcfa: 35000,
        confirmedAmountFcfa: 35000,
        currency: 'FCFA',
        status: 'paid',
        verificationSource: 'webhook',
        dedupKey: 'fedapay:FP-9901',
        confirmedAt: '2026-12-20T10:02:00.000Z',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      // Webhook dupliqué sur même dedupKey — ne doit PAS être doublé
      {
        id: 'tx-1-dup',
        orderId: 'ord-1',
        orderNumber: 'DLN-1001',
        provider: 'fedapay',
        providerTxId: 'FP-9901',
        paymentMethod: 'mtn_money',
        expectedAmountFcfa: 35000,
        confirmedAmountFcfa: 35000,
        currency: 'FCFA',
        status: 'paid',
        verificationSource: 'polling',
        dedupKey: 'fedapay:FP-9901',
        confirmedAt: '2026-12-20T10:03:00.000Z',
        createdAt: '2026-12-20T10:03:00.000Z',
      },
      // Écart de montant sur ord-4 (25 000 attendu vs 24 000 confirmé)
      {
        id: 'tx-4',
        orderId: 'ord-4',
        orderNumber: 'DLN-1004',
        provider: 'fedapay',
        providerTxId: 'FP-9904',
        paymentMethod: 'card',
        expectedAmountFcfa: 25000,
        confirmedAmountFcfa: 24000,
        currency: 'FCFA',
        status: 'paid',
        verificationSource: 'webhook',
        dedupKey: 'fedapay:FP-9904',
        confirmedAt: '2026-12-20T15:01:00.000Z',
        createdAt: '2026-12-20T15:00:00.000Z',
      },
      // Paiement échoué et COD non confirmés sur le flux numérique
      {
        id: 'tx-fail',
        orderId: 'ord-2',
        orderNumber: 'DLN-1002',
        provider: 'fedapay',
        paymentMethod: 'moov_money',
        expectedAmountFcfa: 12000,
        currency: 'FCFA',
        status: 'failed',
        verificationSource: 'order_init',
        createdAt: '2026-12-20T08:00:00.000Z',
      },
      {
        id: 'tx-cod',
        orderId: 'ord-3',
        orderNumber: 'DLN-1003',
        provider: 'cod_declared',
        paymentMethod: 'cod',
        expectedAmountFcfa: 19500,
        currency: 'FCFA',
        status: 'cod_confirmed',
        verificationSource: 'order_init',
        createdAt: '2026-12-20T14:00:00.000Z',
      },
    ],
    orderStatusEvents: [
      {
        id: 'evt-1',
        orderId: 'ord-2',
        orderNumber: 'DLN-1002',
        shopIds: ['shop-1'],
        pickupPointId: 'relay-haie-vive',
        previousStatus: 'pending',
        newStatus: 'cancelled',
        origin: 'buyer',
        actorUid: 'buyer-uid-secret-9988',
        actorRole: 'buyer',
        reason: 'Changement de taille demandé, tel +229 97 11 22 33',
        paymentStatusAtEvent: 'pending',
        createdAt: '2026-12-20T09:00:00.000Z',
      },
    ],
    refundRecords: [
      {
        id: 'ref-1',
        orderId: 'ord-1',
        orderNumber: 'DLN-1001',
        paymentTxId: 'tx-1',
        refundType: 'partial',
        reason: 'Article retouché non conforme, contact client@goma.bj',
        initialPaidFcfa: 35000,
        requestedFcfa: 5000,
        executedFcfa: 5000,
        currency: 'FCFA',
        status: 'executed',
        requestedByUid: 'admin-lvl2',
        requestedByRole: 'admin',
        validatedByUid: 'super-admin-0',
        validatedAt: '2026-12-20T16:00:00.000Z',
        executedAt: '2026-12-20T16:30:00.000Z',
        providerRefundRef: 'FPR-5000',
        pdfNoticeRef: 'AVIS-RMB-001',
        createdAt: '2026-12-20T15:50:00.000Z',
      },
      {
        id: 'ref-2',
        orderId: 'ord-4',
        orderNumber: 'DLN-1004',
        paymentTxId: 'tx-4',
        refundType: 'total',
        reason: 'Demande en cours non exécutée',
        initialPaidFcfa: 24000,
        requestedFcfa: 24000,
        executedFcfa: 0,
        currency: 'FCFA',
        status: 'approved',
        createdAt: '2026-12-20T17:00:00.000Z',
        validatedAt: '2026-12-20T17:10:00.000Z',
      },
    ],
    refundValidationEvents: [
      {
        id: 'rve-1',
        refundId: 'ref-1',
        actorUid: 'super-admin-0',
        actorRole: 'super_admin',
        action: 'executed',
        previousStatus: 'approved',
        newStatus: 'executed',
        reason: 'Exécuté via FedaPay',
        createdAt: '2026-12-20T16:30:00.000Z',
      },
      {
        id: 'rve-2',
        refundId: 'ref-2',
        actorUid: 'admin-lvl1-8899',
        actorRole: 'admin',
        action: 'approved',
        previousStatus: 'requested',
        newStatus: 'approved',
        reason: 'En attente de virement effectif',
        createdAt: '2026-12-20T17:10:00.000Z',
      },
    ],
    commissionAllocations: [
      {
        id: 'com-1',
        orderId: 'ord-1',
        orderNumber: 'DLN-1001',
        shopId: 'shop-1',
        paymentTxId: 'tx-1',
        baseAmountFcfa: 20000,
        rateAppliedLabel: '10%',
        commissionInitialFcfa: 2000,
        adjustmentFcfa: -200,
        commissionNetFcfa: 1800,
        currency: 'FCFA',
        status: 'collected',
        attributedAt: '2026-12-20T10:05:00.000Z',
      },
    ],
    payouts: [
      {
        id: 'pay-1',
        shopId: 'shop-1',
        ownerUid: 'vend-1',
        amountFcfa: 18200,
        mobileMoneyNumber: '+229 01 97 88 99 00',
        provider: 'mtn_money',
        status: 'paid',
        createdAt: '2026-12-20T18:00:00.000Z',
        updatedAt: '2026-12-20T18:30:00.000Z',
      },
    ],
  };
}

test('Socle commun : timezone Africa/Porto-Novo et masquage PII strict niveaux 2-5 vs 0-1', () => {
  assert.equal(toPortoNovoDateKey('2026-12-19T23:30:00.000Z'), '2026-12-20');

  const dataset = buildFixtureDataset();
  const maskedReport = generateCancellationsReport(
    dataset,
    {
      documentType: 'cancellations',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'admin-2',
      role: 'admin',
      permissionLevel: 2,
      allowPersonalData: false,
      now: new Date('2026-12-20T19:00:00.000Z'),
    },
  );
  assert.equal(maskedReport.header.piiMode, 'restricted_masked');
  const joinedMasked = JSON.stringify(maskedReport);
  assert.equal(joinedMasked.includes('buyer-uid-secret-9988'), false);
  assert.equal(joinedMasked.includes('97 11 22 33'), false);
  assert.match(joinedMasked, /\[téléphone masqué\]/);

  const authorizedReport = generateCancellationsReport(
    dataset,
    {
      documentType: 'cancellations',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'super-admin-0',
      role: 'super_admin',
      permissionLevel: 0,
      allowPersonalData: true,
      now: new Date('2026-12-20T19:00:00.000Z'),
    },
  );
  assert.equal(authorizedReport.header.piiMode, 'authorized_lvl0_1');
  assert.ok(JSON.stringify(authorizedReport).includes('buyer-uid-secret-9988'));
});

test('1. Rapport journalier : déduplique webhooks, exclut COD/failed et déduit uniquement remboursements exécutés du jour', () => {
  const dataset = buildFixtureDataset();
  const report = generateDailyTransactionsReport(
    dataset,
    { documentType: 'daily_transactions', date: '2026-12-20' },
    {
      uid: 'super-admin-0',
      role: 'super_admin',
      permissionLevel: 0,
      allowPersonalData: true,
      now: new Date('2026-12-20T19:00:00.000Z'),
    },
  );
  // 35 000 (tx-1 dédupliqué) + 24 000 (tx-4) = 59 000 F ; remboursement exécuté ref-1 = 5 000 F -> solde = 54 000 F
  // (ref-2 est 'approved' non exécuté, tx-fail est failed, tx-cod est cod)
  assert.equal(report.summary.kpis[1].value, '59 000 F');
  assert.equal(report.summary.kpis[2].value, '5 000 F');
  assert.equal(report.summary.kpis[3].value, '54 000 F');
});

test('2. Rapprochement paiements : détecte concordant et ecart_de_montant sans mutation', () => {
  const dataset = buildFixtureDataset();
  const report = generatePaymentReconciliationReport(
    dataset,
    {
      documentType: 'payment_reconciliation',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'admin-1',
      role: 'admin',
      permissionLevel: 1,
      allowPersonalData: true,
    },
  );
  const serialized = JSON.stringify(report.rows);
  assert.ok(serialized.includes('concordant'));
  assert.ok(serialized.includes('ecart_de_montant'));
  assert.ok(report.anomalies.some((a) => a.code === 'ECART_MONTANT'));
});

test('3. Commissions : vérifie la règle historique et signale les commandes sans règle sans inventer de taux', () => {
  const dataset = buildFixtureDataset();
  const report = generateCommissionsReport(
    dataset,
    {
      documentType: 'commissions',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'admin-1',
      role: 'admin',
      permissionLevel: 1,
      allowPersonalData: true,
    },
  );
  assert.equal(report.summary.kpis[1].value, '2 000 F');
  assert.equal(report.summary.kpis[2].value, '1 800 F');
  assert.equal(report.summary.kpis[3].value, '1 800 F');
  assert.ok(
    report.anomalies.some((a) => a.code === 'ALLOCATION_COMMISSION_ABSENTE'),
  );
});

test('4. Reversements vendeurs : répartit multi-vendeurs par articles, masque Mobile Money, signale absence preuve externe', () => {
  const dataset = buildFixtureDataset();
  const report = generateVendorPayoutsReport(
    dataset,
    {
      documentType: 'vendor_payouts',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'super-admin-0',
      role: 'super_admin',
      permissionLevel: 0,
      allowPersonalData: true,
    },
  );
  const serialized = JSON.stringify(report);
  // Numéro confidentiel Mobile Money JAMAIS exposé dans le rapport
  assert.equal(serialized.includes('97 88 99 00'), false);
  // Multi-vendeurs : shop-1 reçoit 20 000 F, shop-2 reçoit 15 000 F + 25 000 F = 40 000 F (non dupliqué à 35 000 F chacun)
  assert.ok(serialized.includes('20 000 F'));
  assert.ok(serialized.includes('40 000 F'));
  // Sans externalRef/confirmedAt, le statut doit rester explicitement non vérifiable
  assert.ok(serialized.includes('Reversements effectifs non vérifiables'));
});

test('5. Journal annulations : filtre par date d événement (2026-12-20 pour ord-2 créée le 18)', () => {
  const dataset = buildFixtureDataset();
  const report = generateCancellationsReport(
    dataset,
    {
      documentType: 'cancellations',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'admin-1',
      role: 'admin',
      permissionLevel: 1,
      allowPersonalData: true,
    },
  );
  assert.equal(report.rows.length, 1);
  assert.equal(report.rows[0][1], 'DLN-1002');
});

test('6. Journal remboursements : sépare executed vs approved et détecte dépassement cumulé', () => {
  const dataset = buildFixtureDataset();
  dataset.refundRecords.push({
    id: 'ref-excess',
    orderId: 'ord-1',
    orderNumber: 'DLN-1001',
    paymentTxId: 'tx-1',
    refundType: 'total',
    reason: 'Doublon exécuté',
    initialPaidFcfa: 35000,
    requestedFcfa: 33000,
    executedFcfa: 33000,
    currency: 'FCFA',
    status: 'executed',
    executedAt: '2026-12-20T18:00:00.000Z',
    createdAt: '2026-12-20T17:55:00.000Z',
  });
  const report = generateRefundsReport(
    dataset,
    {
      documentType: 'refunds',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'admin-1',
      role: 'admin',
      permissionLevel: 1,
      allowPersonalData: true,
    },
  );
  assert.ok(
    report.anomalies.some((a) => a.code === 'DEPASSEMENT_CUMUL_REMBOURSEMENT'),
  );
});

test('Export CSV (protection injection formules) et PDF 1.4 multi-pages valide', () => {
  const dataset = buildFixtureDataset();
  dataset.orderStatusEvents[0].reason = '=CMD|"/C calc"!A0';
  const report = buildAdminDocumentReport(
    dataset,
    {
      documentType: 'cancellations',
      startDate: '2026-12-20',
      endDate: '2026-12-20',
    },
    {
      uid: 'admin-1',
      role: 'admin',
      permissionLevel: 1,
      allowPersonalData: true,
      now: new Date('2026-12-20T19:00:00.000Z'),
    },
  );

  assert.equal(sanitizeCsvCell('=1+1'), `"'=1+1"`);
  assert.equal(sanitizeCsvCell('+SUM(A1)'), `"'+SUM(A1)"`);
  const csv = buildAdminReportCsv(report);
  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes(`"'=CMD|""/C calc""!A0"`));

  const pdfBytes = buildAdminReportPdfBytes(report);
  const pdfText = new TextDecoder().decode(pdfBytes);
  assert.ok(pdfText.startsWith('%PDF-1.4'));
  assert.ok(pdfText.includes('%%EOF'));
  assert.ok(pdfText.includes('Page 1 /'));
});
