import type {
  AdminDocumentReport,
  AdminPermissionLevel,
  AdminReportAnomaly,
  AdminReportCurrencyTotal,
  AdminReportKpi,
  AdminReportQuery,
  AdminReportTableSection,
  AdminReportType,
  CommissionAllocationRecord,
  OrderConfirmation,
  OrderStatusEventRecord,
  PaymentMethod,
  PaymentTransactionRecord,
  PayoutRequest,
  ReconciliationResult,
  RefundRecord,
  RefundValidationEventRecord,
  Shop,
} from '../types/marketplace';
import { formatPriceFcfa, PAYMENT_METHOD_LABELS } from './marketplaceLogic';

export const ADMIN_REPORT_DEFINITIONS: ReadonlyArray<{
  type: AdminReportType;
  title: string;
  shortLabel: string;
  description: string;
  mode: 'single_day' | 'period';
  supportsShopFilter: boolean;
  supportsPaymentMethodFilter: boolean;
}> = [
  {
    type: 'daily_transactions',
    title: 'Rapport journalier des transactions et des encaissements',
    shortLabel: 'Transactions journalières',
    description:
      'Encaissements confirmés, remboursements exécutés, ventilation par moyen de paiement V1 et opérations non confirmées.',
    mode: 'single_day',
    supportsShopFilter: false,
    supportsPaymentMethodFilter: true,
  },
  {
    type: 'payment_reconciliation',
    title: 'Rapport de rapprochement des paiements confirmés avec les commandes',
    shortLabel: 'Rapprochement paiements',
    description:
      'Contrôle bidirectionnel commandes ↔ confirmations serveur prestataire, écarts monétaires et anomalies.',
    mode: 'period',
    supportsShopFilter: false,
    supportsPaymentMethodFilter: true,
  },
  {
    type: 'commissions',
    title: 'Rapport des commissions marketplace et de contrôle des revenus Goma',
    shortLabel: 'Commissions Goma',
    description:
      'Suivi des commissions brutes, ajustements, nettes et effectivement perçues par revendeur (hors abonnements).',
    mode: 'period',
    supportsShopFilter: true,
    supportsPaymentMethodFilter: false,
  },
  {
    type: 'vendor_payouts',
    title: 'Rapport de contrôle des reversements financiers aux revendeurs',
    shortLabel: 'Reversements vendeurs',
    description:
      'Rapprochement des ventes attribuées par boutique, commissions et reversements confirmés sans exposition des coordonnées.',
    mode: 'period',
    supportsShopFilter: true,
    supportsPaymentMethodFilter: false,
  },
  {
    type: 'cancellations',
    title: 'Journal chronologique des annulations de commandes et de leurs motifs',
    shortLabel: 'Journal annulations',
    description:
      'Historique des annulations par date d’événement, origine, motif, situation paiement et remboursements distincts.',
    mode: 'period',
    supportsShopFilter: true,
    supportsPaymentMethodFilter: false,
  },
  {
    type: 'refunds',
    title: 'Journal administratif des remboursements totaux et partiels',
    shortLabel: 'Journal remboursements',
    description:
      'Registre des demandes, validations, exécutions financières, cumul par paiement d’origine et historique des décisions.',
    mode: 'period',
    supportsShopFilter: false,
    supportsPaymentMethodFilter: false,
  },
] as const;

export interface AdminReportSourceDataset {
  orders: OrderConfirmation[];
  shops: Shop[];
  payouts: PayoutRequest[];
  paymentTransactions: PaymentTransactionRecord[];
  orderStatusEvents: OrderStatusEventRecord[];
  refundRecords: RefundRecord[];
  refundValidationEvents: RefundValidationEventRecord[];
  commissionAllocations: CommissionAllocationRecord[];
}

export interface AdminReportActorContext {
  uid: string;
  role: string;
  permissionLevel: AdminPermissionLevel;
  allowPersonalData: boolean;
  now?: Date;
}

const PORTO_NOVO_OFFSET_MS = 60 * 60 * 1000; // Africa/Porto-Novo = UTC+1 permanent (pas de changement d'heure)

export function toPortoNovoDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return '1970-01-01';
  const shifted = new Date(date.getTime() + PORTO_NOVO_OFFSET_MS);
  return shifted.toISOString().slice(0, 10);
}

export function formatPortoNovoDateTime(iso?: string | null): string {
  if (!iso) return 'N/D';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'N/D';
  const shifted = new Date(date.getTime() + PORTO_NOVO_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, '0');
  const d = String(shifted.getUTCDate()).padStart(2, '0');
  const hh = String(shifted.getUTCHours()).padStart(2, '0');
  const mm = String(shifted.getUTCMinutes()).padStart(2, '0');
  return `${d}/${m}/${y} ${hh}:${mm}`;
}

export function isDateKeyInRange(
  dateKey: string,
  startDate: string,
  endDate: string,
): boolean {
  return dateKey >= startDate && dateKey <= endDate;
}

export function isIsoInPortoNovoRange(
  iso: string | undefined | null,
  startDate: string,
  endDate: string,
): boolean {
  if (!iso) return false;
  const dateKey = toPortoNovoDateKey(iso);
  return isDateKeyInRange(dateKey, startDate, endDate);
}

function formatMoney(amount: number, currency = 'FCFA'): string {
  if (currency.toUpperCase() === 'FCFA' || currency.toUpperCase() === 'XOF') {
    return formatPriceFcfa(Math.round(amount));
  }
  return `${amount.toLocaleString('fr-FR')} ${currency}`;
}

export function maskActorReference(
  actorUid: string | undefined,
  actorRole: string | undefined,
  allowPersonalData: boolean,
): string {
  if (!actorUid && !actorRole) return 'Non documenté';
  const roleLabel = actorRole || 'acteur';
  if (!actorUid) return roleLabel;
  if (allowPersonalData) {
    return `${roleLabel}:${actorUid}`;
  }
  const compact = actorUid.replace(/[^a-zA-Z0-9]/g, '');
  const tail = compact.slice(-4) || '••••';
  return `${roleLabel} (#•••${tail})`;
}

export function sanitizeTextForPii(
  rawText: string | undefined | null,
  allowPersonalData: boolean,
): string {
  const clean = (rawText ?? '').trim();
  if (!clean) return 'Non renseigné';
  if (allowPersonalData) return clean;
  // Masque téléphones, e-mails et éventuels numéros longs potentiellement personnels pour les niveaux 2 à 5
  return clean
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[e-mail masqué]')
    .replace(/(?:\+?\d[\d\s.-]{6,}\d)/g, '[téléphone masqué]');
}

function resolveShopName(shops: Shop[], shopId: string | undefined): string {
  if (!shopId) return 'Non rattaché';
  const found = shops.find((s) => s.id === shopId);
  return found ? `${found.name} (${shopId})` : shopId;
}

function resolvePaymentMethodLabel(method: PaymentMethod | string | undefined): string {
  if (!method) return 'Non renseigné';
  if (method === 'mtn_money') return 'MTN Mobile Money';
  if (method === 'moov_money') return 'Moov Mobile Money';
  if (method === 'card') return 'Carte bancaire';
  if (method === 'cod') return 'Paiement à la livraison (hors flux numérique)';
  return PAYMENT_METHOD_LABELS[method as PaymentMethod] || method;
}

function buildCurrencyTotals(
  entries: Array<{ currency: string; label: string; amount: number }>,
): AdminReportCurrencyTotal[] {
  const grouped = new Map<string, { currency: string; label: string; amount: number }>();
  for (const item of entries) {
    const cur = (item.currency || 'FCFA').toUpperCase();
    const key = `${cur}::${item.label}`;
    const existing = grouped.get(key);
    if (existing) {
      existing.amount += item.amount;
    } else {
      grouped.set(key, { currency: cur, label: item.label, amount: item.amount });
    }
  }
  return Array.from(grouped.values()).map((g) => ({
    ...g,
    formatted: formatMoney(g.amount, g.currency),
  }));
}

function buildGenerationRef(type: AdminReportType, now: Date): string {
  const datePart = toPortoNovoDateKey(now).replace(/-/g, '');
  const timePart = String(now.getTime()).slice(-6);
  const codeMap: Record<AdminReportType, string> = {
    daily_transactions: 'TXJ',
    payment_reconciliation: 'RAP',
    commissions: 'COM',
    vendor_payouts: 'REV',
    cancellations: 'ANN',
    refunds: 'RMB',
  };
  return `DOC-GOMA-${codeMap[type]}-${datePart}-${timePart}`;
}

export function normalizeReportPeriod(query: AdminReportQuery, now: Date): {
  startDate: string;
  endDate: string;
  label: string;
} {
  const todayKey = toPortoNovoDateKey(now);
  if (query.documentType === 'daily_transactions') {
    const day = query.date?.trim() || query.startDate?.trim() || todayKey;
    return {
      startDate: day,
      endDate: day,
      label: `Journée du ${day} (00:00 → 23:59 Africa/Porto-Novo)`,
    };
  }
  const endDate = query.endDate?.trim() || todayKey;
  const defaultStartDate = toPortoNovoDateKey(
    new Date(now.getTime() - 29 * 24 * 60 * 60 * 1000),
  );
  const startDate = query.startDate?.trim() || defaultStartDate;
  const [safeStart, safeEnd] =
    startDate <= endDate ? [startDate, endDate] : [endDate, startDate];
  return {
    startDate: safeStart,
    endDate: safeEnd,
    label: `Du ${safeStart} au ${safeEnd}`,
  };
}

function buildBaseReport(params: {
  type: AdminReportType;
  period: { startDate: string; endDate: string; label: string };
  query: AdminReportQuery;
  actor: AdminReportActorContext;
  sourcesUsed: string[];
  scopeDisclaimer: string;
  kpis: AdminReportKpi[];
  totalsByCurrency: AdminReportCurrencyTotal[];
  sections: AdminReportTableSection[];
  columns: string[];
  rows: string[][];
  anomalies: AdminReportAnomaly[];
}): AdminDocumentReport {
  const now = params.actor.now ?? new Date();
  const def = ADMIN_REPORT_DEFINITIONS.find((d) => d.type === params.type)!;
  const currencies = Array.from(
    new Set(params.totalsByCurrency.map((t) => t.currency)),
  );
  return {
    header: {
      issuer: 'Goma',
      documentType: params.type,
      title: def.title,
      generationRef: buildGenerationRef(params.type, now),
      period: params.period,
      generatedAt: now.toISOString(),
      referenceTimestamp: now.toISOString(),
      timezone: 'Africa/Porto-Novo',
      currency: currencies.length > 0 ? currencies.join(' / ') : 'FCFA',
      filters: {
        ...(params.query.date ? { date: params.query.date } : {}),
        ...(params.query.shopId ? { shopId: params.query.shopId } : {}),
        ...(params.query.paymentMethod && params.query.paymentMethod !== 'all'
          ? { paymentMethod: params.query.paymentMethod }
          : {}),
      },
      piiMode: params.actor.allowPersonalData
        ? 'authorized_lvl0_1'
        : 'restricted_masked',
      sourcesUsed: params.sourcesUsed,
      scopeDisclaimer: params.scopeDisclaimer,
    },
    summary: {
      kpis: params.kpis,
      totalsByCurrency: params.totalsByCurrency,
    },
    sections: params.sections,
    columns: params.columns,
    rows: params.rows,
    anomalies: params.anomalies,
    footer: {
      internalNotice:
        'Document administratif et financier interne — Goma (Delano Collection). Lecture seule sans mutation des opérations sources.',
      ...(params.rows.length === 0
        ? {
            emptyStateMessage:
              'Aucune opération enregistrée ne correspond aux critères sélectionnés sur cette période.',
          }
        : {}),
      totalRows: params.rows.length,
    },
  };
}

// ---------------------------------------------------------------------------
// 1. Rapport journalier des transactions et des encaissements
// ---------------------------------------------------------------------------
export function generateDailyTransactionsReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  const now = actor.now ?? new Date();
  const period = normalizeReportPeriod(
    { ...query, documentType: 'daily_transactions' },
    now,
  );
  const targetDay = period.startDate;
  const methodFilter =
    query.paymentMethod && query.paymentMethod !== 'all'
      ? query.paymentMethod
      : null;

  const anomalies: AdminReportAnomaly[] = [];
  const ordersById = new Map<string, OrderConfirmation>();
  for (const o of dataset.orders) {
    if (o.id) ordersById.set(o.id, o);
    ordersById.set(o.orderNumber, o);
  }

  // Déduplication stricte des transactions (contre-cas : webhooks ou polling répétés)
  const dedupedTxMap = new Map<string, PaymentTransactionRecord>();
  for (const tx of dataset.paymentTransactions) {
    const key =
      tx.dedupKey ||
      (tx.provider && tx.providerTxId
        ? `${tx.provider}:${tx.providerTxId}`
        : tx.id);
    const existing = dedupedTxMap.get(key);
    if (!existing) {
      dedupedTxMap.set(key, tx);
    } else if (tx.status === 'paid' && existing.status !== 'paid') {
      dedupedTxMap.set(key, tx);
    }
  }

  interface DailyOpRow {
    timestamp: string;
    internalRef: string;
    orderRef: string;
    providerRef: string;
    nature: 'Paiement' | 'Remboursement';
    paymentMethod: PaymentMethod | string;
    status: string;
    confirmed: boolean;
    amount: number;
    currency: string;
    observation: string;
  }

  const operations: DailyOpRow[] = [];

  for (const tx of dedupedTxMap.values()) {
    if (methodFilter && tx.paymentMethod !== methodFilter) continue;
    const effectiveIso =
      tx.status === 'paid' ? tx.confirmedAt || tx.createdAt : tx.createdAt;
    if (!isDateKeyInRange(toPortoNovoDateKey(effectiveIso), targetDay, targetDay)) {
      continue;
    }

    const isConfirmedPaid =
      tx.status === 'paid' &&
      tx.paymentMethod !== 'cod' &&
      typeof tx.confirmedAmountFcfa === 'number' &&
      tx.confirmedAmountFcfa > 0;

    const amount = isConfirmedPaid
      ? Number(tx.confirmedAmountFcfa)
      : Number(tx.expectedAmountFcfa || 0);

    const linkedOrder =
      ordersById.get(tx.orderId) ?? ordersById.get(tx.orderNumber);
    let obs = '';
    if (!linkedOrder) {
      obs = 'Commande associée introuvable';
      anomalies.push({
        severity: 'warning',
        code: 'TX_SANS_COMMANDE',
        reference: tx.id,
        message: `Transaction ${tx.id} sans commande correspondante (${tx.orderNumber}).`,
      });
    } else if (tx.status === 'paid' && !isConfirmedPaid) {
      obs = 'Montant confirmé manquant ou paiement hors flux numérique';
      anomalies.push({
        severity: 'warning',
        code: 'CONFIRMATION_INCOMPLETE',
        reference: tx.orderNumber,
        message: `Transaction ${tx.id} marquée payée sans montant confirmé numérique.`,
      });
    } else if (tx.status === 'pending' || tx.status === 'cod_confirmed') {
      obs = 'Non encaissé sur la journée (en attente de confirmation)';
    } else if (tx.status === 'failed') {
      obs = 'Paiement échoué — exclu des encaissements';
    } else {
      obs = `Source: ${tx.verificationSource}`;
    }

    operations.push({
      timestamp: effectiveIso,
      internalRef: tx.id,
      orderRef: tx.orderNumber,
      providerRef: tx.providerTxId || 'N/D',
      nature: 'Paiement',
      paymentMethod: tx.paymentMethod,
      status: tx.status,
      confirmed: isConfirmedPaid,
      amount,
      currency: tx.currency || 'FCFA',
      observation: obs,
    });
  }

  // Vérifier si des commandes marquées payées ce jour n'ont aucune entrée payment_transactions
  const txOrderRefs = new Set<string>();
  for (const tx of dedupedTxMap.values()) {
    txOrderRefs.add(tx.orderId);
    txOrderRefs.add(tx.orderNumber);
  }
  for (const o of dataset.orders) {
    if (methodFilter && o.paymentMethod !== methodFilter) continue;
    const refDate = toPortoNovoDateKey(o.createdAt);
    if (
      refDate === targetDay &&
      o.paymentStatus === 'paid' &&
      !txOrderRefs.has(o.id ?? '') &&
      !txOrderRefs.has(o.orderNumber)
    ) {
      anomalies.push({
        severity: 'warning',
        code: 'COMMANDE_PAYEE_SANS_TX_SERVEUR',
        reference: o.orderNumber,
        message: `Commande ${o.orderNumber} (${formatPriceFcfa(o.totalFcfa)}) en statut payé sans enregistrement payment_transactions vérifié.`,
      });
    }
  }

  // Remboursements exécutés EFFECTIVEMENT à cette date (jamais rattachés à la date du paiement initial)
  const seenRefundIds = new Set<string>();
  for (const ref of dataset.refundRecords) {
    if (seenRefundIds.has(ref.id)) continue;
    seenRefundIds.add(ref.id);
    const linkedOrder =
      ordersById.get(ref.orderId) ?? ordersById.get(ref.orderNumber);
    const method = linkedOrder?.paymentMethod || 'mtn_money';
    if (methodFilter && method !== methodFilter) continue;

    const effectiveIso =
      ref.status === 'executed'
        ? ref.executedAt || ref.updatedAt || ref.createdAt
        : ref.createdAt;
    if (toPortoNovoDateKey(effectiveIso) !== targetDay) continue;

    const isExecuted = ref.status === 'executed' && ref.executedFcfa > 0;
    operations.push({
      timestamp: effectiveIso,
      internalRef: ref.id,
      orderRef: ref.orderNumber,
      providerRef: ref.providerRefundRef || 'N/D',
      nature: 'Remboursement',
      paymentMethod: method,
      status: ref.status,
      confirmed: isExecuted,
      amount: isExecuted ? ref.executedFcfa : ref.requestedFcfa,
      currency: ref.currency || 'FCFA',
      observation: isExecuted
        ? `Remboursement ${ref.refundType === 'total' ? 'total' : 'partiel'} exécuté`
        : `Statut ${ref.status} — exclu du solde confirmé`,
    });
  }

  operations.sort((a, b) => a.timestamp.localeCompare(b.timestamp));

  const distinctOrders = new Set(operations.map((op) => op.orderRef));
  const confirmedPayments = operations.filter(
    (op) => op.nature === 'Paiement' && op.confirmed,
  );
  const confirmedRefunds = operations.filter(
    (op) => op.nature === 'Remboursement' && op.confirmed,
  );
  const unconfirmedOps = operations.filter((op) => !op.confirmed);

  const paymentMethodsV1: Array<{ key: PaymentMethod; label: string }> = [
    { key: 'mtn_money', label: 'MTN Mobile Money' },
    { key: 'moov_money', label: 'Moov Mobile Money' },
    { key: 'card', label: 'Carte bancaire' },
  ];

  const methodBreakdownRows: string[][] = paymentMethodsV1.map((pm) => {
    const matchingConfirmed = confirmedPayments.filter(
      (op) => op.paymentMethod === pm.key,
    );
    const matchingUnconfirmed = unconfirmedOps.filter(
      (op) => op.nature === 'Paiement' && op.paymentMethod === pm.key,
    );
    const total = matchingConfirmed.reduce((s, op) => s + op.amount, 0);
    return [
      pm.label,
      String(matchingConfirmed.length),
      formatPriceFcfa(total),
      String(matchingUnconfirmed.length),
    ];
  });

  const totalsEntries: Array<{ currency: string; label: string; amount: number }> = [];
  const currencies = Array.from(
    new Set(operations.map((op) => op.currency || 'FCFA')),
  );
  for (const cur of currencies.length > 0 ? currencies : ['FCFA']) {
    const paidSum = confirmedPayments
      .filter((o) => o.currency === cur)
      .reduce((s, o) => s + o.amount, 0);
    const refSum = confirmedRefunds
      .filter((o) => o.currency === cur)
      .reduce((s, o) => s + o.amount, 0);
    totalsEntries.push(
      { currency: cur, label: 'Encaissements confirmés', amount: paidSum },
      { currency: cur, label: 'Remboursements confirmés', amount: refSum },
      {
        currency: cur,
        label: 'Solde des flux confirmés (encaissements - remboursements)',
        amount: paidSum - refSum,
      },
    );
  }

  const primaryCurrencyTotals = buildCurrencyTotals(totalsEntries);
  const defaultFcfaPaid = confirmedPayments
    .filter((o) => o.currency === 'FCFA')
    .reduce((s, o) => s + o.amount, 0);
  const defaultFcfaRefund = confirmedRefunds
    .filter((o) => o.currency === 'FCFA')
    .reduce((s, o) => s + o.amount, 0);

  const columns = [
    'Date & heure (UTC+1)',
    'Réf. transaction interne',
    'Réf. commande',
    'Réf. prestataire autorisée',
    'Nature',
    'Moyen de paiement',
    'Statut',
    'Montant',
    'Devise',
    'Observation',
  ];

  const toRow = (op: DailyOpRow): string[] => [
    formatPortoNovoDateTime(op.timestamp),
    op.internalRef,
    op.orderRef,
    op.providerRef,
    op.nature,
    resolvePaymentMethodLabel(op.paymentMethod),
    op.status,
    formatMoney(op.amount, op.currency),
    op.currency,
    op.observation,
  ];

  return buildBaseReport({
    type: 'daily_transactions',
    period,
    query,
    actor,
    sourcesUsed: ['payment_transactions', 'refund_records', 'orders'],
    scopeDisclaimer:
      'Le solde journalier affiché est un indicateur de flux confirmés (encaissements confirmés moins remboursements confirmés sur la journée) et ne constitue ni le bénéfice ni le revenu propre de Goma.',
    kpis: [
      {
        label: 'Commandes distinctes',
        value: String(distinctOrders.size),
        helper: `${operations.length} opération(s) suivie(s)`,
      },
      {
        label: 'Paiements confirmés',
        value: formatPriceFcfa(defaultFcfaPaid),
        helper: `${confirmedPayments.length} transaction(s) confirmée(s)`,
        tone: 'accent',
      },
      {
        label: 'Remboursements confirmés',
        value: formatPriceFcfa(defaultFcfaRefund),
        helper: `${confirmedRefunds.length} remboursement(s) exécuté(s)`,
      },
      {
        label: 'Solde flux confirmés',
        value: formatPriceFcfa(defaultFcfaPaid - defaultFcfaRefund),
        helper: 'Indicateur de flux brut',
        tone: 'accent',
      },
    ],
    totalsByCurrency: primaryCurrencyTotals,
    sections: [
      {
        id: 'payment_methods_breakdown',
        title: 'Répartition par moyen de paiement V1',
        description:
          'Seuls les moyens numériques V1 confirmés (MTN Mobile Money, Moov Mobile Money, Carte bancaire) entrent dans les encaissements.',
        columns: [
          'Moyen de paiement',
          'Opérations confirmées',
          'Montant confirmé',
          'Opérations en attente / échouées',
        ],
        rows: methodBreakdownRows,
      },
      {
        id: 'unconfirmed_operations',
        title: 'Opérations en attente, échouées ou non confirmées',
        description:
          'Opérations exclues des montants confirmés et du solde journalier.',
        columns,
        rows: unconfirmedOps.map(toRow),
        emptyMessage: 'Aucune opération en attente ou échouée sur cette journée.',
      },
    ],
    columns,
    rows: operations.map(toRow),
    anomalies,
  });
}

// ---------------------------------------------------------------------------
// 2. Rapport de rapprochement des paiements confirmés avec les commandes
// ---------------------------------------------------------------------------
export function generatePaymentReconciliationReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  const now = actor.now ?? new Date();
  const period = normalizeReportPeriod(
    { ...query, documentType: 'payment_reconciliation' },
    now,
  );
  const methodFilter =
    query.paymentMethod && query.paymentMethod !== 'all'
      ? query.paymentMethod
      : null;

  const ordersById = new Map<string, OrderConfirmation>();
  for (const o of dataset.orders) {
    if (o.id) ordersById.set(o.id, o);
    ordersById.set(o.orderNumber, o);
  }

  const refundsByOrderRef = new Map<string, RefundRecord[]>();
  for (const r of dataset.refundRecords) {
    const key = r.orderNumber || r.orderId;
    const list = refundsByOrderRef.get(key) ?? [];
    list.push(r);
    refundsByOrderRef.set(key, list);
  }

  const txByOrderKey = new Map<string, PaymentTransactionRecord[]>();
  const checkedTx: PaymentTransactionRecord[] = [];
  for (const tx of dataset.paymentTransactions) {
    if (methodFilter && tx.paymentMethod !== methodFilter) continue;
    const linkedOrder =
      ordersById.get(tx.orderId) ?? ordersById.get(tx.orderNumber);
    const txInPeriod = isIsoInPortoNovoRange(
      tx.confirmedAt || tx.createdAt,
      period.startDate,
      period.endDate,
    );
    const orderInPeriod = linkedOrder
      ? isIsoInPortoNovoRange(
          linkedOrder.createdAt,
          period.startDate,
          period.endDate,
        )
      : false;
    if (!txInPeriod && !orderInPeriod) continue;
    checkedTx.push(tx);
    const mapKey = linkedOrder?.orderNumber || tx.orderNumber;
    const arr = txByOrderKey.get(mapKey) ?? [];
    arr.push(tx);
    txByOrderKey.set(mapKey, arr);
  }

  const periodOrders = dataset.orders.filter((o) => {
    if (methodFilter && o.paymentMethod !== methodFilter) return false;
    const hasTx = txByOrderKey.has(o.orderNumber);
    return (
      hasTx ||
      isIsoInPortoNovoRange(o.createdAt, period.startDate, period.endDate)
    );
  });

  const anomalies: AdminReportAnomaly[] = [];
  const countsByResult = new Map<ReconciliationResult, number>();
  const incResult = (res: ReconciliationResult) => {
    countsByResult.set(res, (countsByResult.get(res) ?? 0) + 1);
  };

  const columns = [
    'Réf. commande',
    'Réf. interne paiement',
    'Réf. prestataire autorisée',
    'Date commande',
    'Date confirmation',
    'Moyen paiement',
    'Statut commande',
    'Statut paiement',
    'Montant attendu',
    'Montant confirmé',
    'Devise',
    'Écart calculé',
    'Résultat rapprochement',
    'Observation',
  ];

  const allRows: Array<{ result: ReconciliationResult; row: string[] }> = [];
  const handledOrderNumbers = new Set<string>();

  for (const order of periodOrders) {
    handledOrderNumbers.add(order.orderNumber);
    const matchingTxs = txByOrderKey.get(order.orderNumber) ?? [];
    const associatedRefunds = refundsByOrderRef.get(order.orderNumber) ?? [];
    const refundNote =
      associatedRefunds.length > 0
        ? `Remboursement(s) associé(s) : ${associatedRefunds.map((r) => `${r.id} (${r.status})`).join(', ')}`
        : '';

    if (matchingTxs.length === 0) {
      let result: ReconciliationResult = 'en_attente';
      let obs = 'Aucune confirmation serveur prestataire enregistrée';
      if (order.paymentStatus === 'paid' || order.paymentStatus === 'refunded') {
        result = 'commande_sans_paiement_confirme';
        obs = 'Commande marquée payée/remboursée sans confirmation serveur prestataire';
        anomalies.push({
          severity: 'critical',
          code: 'COMMANDE_SANS_PAIEMENT_CONFIRME',
          reference: order.orderNumber,
          message: `Commande ${order.orderNumber} (${formatPriceFcfa(order.totalFcfa)}) en statut "${order.paymentStatus}" sans transaction serveur associée.`,
        });
      }
      incResult(result);
      allRows.push({
        result,
        row: [
          order.orderNumber,
          'N/D',
          order.fedapayTransactionId || 'N/D',
          formatPortoNovoDateTime(order.createdAt),
          'N/D',
          resolvePaymentMethodLabel(order.paymentMethod),
          order.fulfillmentStatus || 'pending',
          order.paymentStatus || 'pending',
          formatPriceFcfa(order.totalFcfa),
          'N/D',
          'FCFA',
          'N/D',
          result,
          [obs, refundNote].filter(Boolean).join(' · '),
        ],
      });
      continue;
    }

    // Détecter confirmations multiples distinctes sur une même commande
    const distinctConfirmedTx = matchingTxs.filter(
      (t) => t.status === 'paid',
    );
    const uniqueProviderRefs = new Set(
      distinctConfirmedTx.map((t) => t.providerTxId || t.id),
    );
    const hasMultipleConfirmations = uniqueProviderRefs.size > 1;

    for (const tx of matchingTxs) {
      const currency = (tx.currency || 'FCFA').toUpperCase();
      let result: ReconciliationResult = 'en_attente';
      let gapLabel = 'N/D';
      let obs = `Source vérification : ${tx.verificationSource}`;

      if (hasMultipleConfirmations && tx.status === 'paid') {
        result = 'confirmations_multiples_a_examiner';
        obs = `${uniqueProviderRefs.size} confirmations distinctes sur la commande`;
        anomalies.push({
          severity: 'critical',
          code: 'CONFIRMATIONS_MULTIPLES',
          reference: order.orderNumber,
          message: `Plusieurs confirmations distinctes détectées sur ${order.orderNumber} (${tx.id}).`,
        });
      } else if (currency !== 'FCFA' && currency !== 'XOF') {
        result = 'incoherence_de_devise';
        obs = `Devise transaction (${currency}) différente de la devise commande (FCFA)`;
        anomalies.push({
          severity: 'critical',
          code: 'INCOHERENCE_DEVISE',
          reference: order.orderNumber,
          message: `Incohérence de devise sur ${order.orderNumber} : ${currency} vs FCFA.`,
        });
      } else if (tx.status === 'pending' || tx.status === 'cod_confirmed') {
        result = 'en_attente';
        obs = 'Confirmation prestataire encore en attente';
      } else if (tx.status === 'failed') {
        result =
          order.paymentStatus === 'paid'
            ? 'commande_sans_paiement_confirme'
            : 'donnees_insuffisantes';
        obs = 'Transaction échouée côté prestataire';
        if (order.paymentStatus === 'paid') {
          anomalies.push({
            severity: 'critical',
            code: 'STATUT_INCOHERENT',
            reference: order.orderNumber,
            message: `Commande ${order.orderNumber} payée malgré transaction échouée ${tx.id}.`,
          });
        }
      } else if (
        tx.status === 'paid' &&
        (typeof tx.confirmedAmountFcfa !== 'number' ||
          tx.verificationSource === 'order_init' ||
          (!tx.providerTxId && tx.provider === 'fedapay'))
      ) {
        result = 'donnees_insuffisantes';
        obs =
          'Preuve serveur prestataire incomplète (redirection seule non probante)';
        anomalies.push({
          severity: 'warning',
          code: 'PREUVE_SERVEUR_INCOMPLETE',
          reference: order.orderNumber,
          message: `Transaction ${tx.id} (${order.orderNumber}) sans référence prestataire ou montant confirmé serveur.`,
        });
      } else if (tx.status === 'paid' || tx.status === 'refunded') {
        const confirmed = Number(tx.confirmedAmountFcfa ?? 0);
        const gap = confirmed - order.totalFcfa;
        gapLabel = gap === 0 ? '0 F' : `${gap > 0 ? '+' : ''}${formatPriceFcfa(gap)}`;
        if (gap !== 0) {
          result = 'ecart_de_montant';
          obs = `Écart détecté (${gapLabel})`;
          anomalies.push({
            severity: 'critical',
            code: 'ECART_MONTANT',
            reference: order.orderNumber,
            message: `Écart de ${gapLabel} entre attendu (${formatPriceFcfa(order.totalFcfa)}) et confirmé (${formatPriceFcfa(confirmed)}) sur ${order.orderNumber}.`,
          });
        } else {
          result = 'concordant';
        }
      }

      incResult(result);
      allRows.push({
        result,
        row: [
          order.orderNumber,
          tx.id,
          tx.providerTxId || 'N/D',
          formatPortoNovoDateTime(order.createdAt),
          formatPortoNovoDateTime(tx.confirmedAt),
          resolvePaymentMethodLabel(tx.paymentMethod),
          order.fulfillmentStatus || 'pending',
          tx.status,
          formatPriceFcfa(order.totalFcfa),
          typeof tx.confirmedAmountFcfa === 'number'
            ? formatMoney(tx.confirmedAmountFcfa, currency)
            : 'N/D',
          currency,
          gapLabel,
          result,
          [obs, refundNote].filter(Boolean).join(' · '),
        ],
      });
    }
  }

  // Paiements confirmés sans commande correspondante
  for (const tx of checkedTx) {
    const linked =
      ordersById.get(tx.orderId) ?? ordersById.get(tx.orderNumber);
    if (linked || handledOrderNumbers.has(tx.orderNumber)) continue;
    const currency = (tx.currency || 'FCFA').toUpperCase();
    const result: ReconciliationResult = 'paiement_sans_commande';
    incResult(result);
    anomalies.push({
      severity: 'critical',
      code: 'PAIEMENT_SANS_COMMANDE',
      reference: tx.id,
      message: `Transaction ${tx.id} (${formatMoney(tx.confirmedAmountFcfa ?? tx.expectedAmountFcfa, currency)}) sans commande correspondante.`,
    });
    allRows.push({
      result,
      row: [
        tx.orderNumber || 'Inconnue',
        tx.id,
        tx.providerTxId || 'N/D',
        'N/D',
        formatPortoNovoDateTime(tx.confirmedAt),
        resolvePaymentMethodLabel(tx.paymentMethod),
        'Absente',
        tx.status,
        'N/D',
        typeof tx.confirmedAmountFcfa === 'number'
          ? formatMoney(tx.confirmedAmountFcfa, currency)
          : 'N/D',
        currency,
        'N/D',
        result,
        'Paiement enregistré sans commande associée dans Goma',
      ],
    });
  }

  const anomalyRows = allRows
    .filter((r) => r.result !== 'concordant' && r.result !== 'en_attente')
    .map((r) => r.row);

  const concordantCount = countsByResult.get('concordant') ?? 0;
  const pendingCount = countsByResult.get('en_attente') ?? 0;

  return buildBaseReport({
    type: 'payment_reconciliation',
    period,
    query,
    actor,
    sourcesUsed: ['orders', 'payment_transactions', 'refund_records'],
    scopeDisclaimer:
      'Contrôle reposant uniquement sur les confirmations prestataire enregistrées côté serveur Goma (aucun relevé bancaire externe importé). Une anomalie documentaire ne préjuge jamais d’une fraude.',
    kpis: [
      {
        label: 'Paiements contrôlés',
        value: String(checkedTx.length),
        helper: `${periodOrders.length} commande(s) vérifiée(s)`,
      },
      {
        label: 'Concordants',
        value: String(concordantCount),
        tone: 'accent',
      },
      {
        label: 'En attente',
        value: String(pendingCount),
      },
      {
        label: 'Anomalies à examiner',
        value: String(anomalyRows.length),
        tone: anomalyRows.length > 0 ? 'danger' : 'default',
      },
    ],
    totalsByCurrency: buildCurrencyTotals([
      {
        currency: 'FCFA',
        label: 'Montant attendu (commandes période)',
        amount: periodOrders.reduce((s, o) => s + o.totalFcfa, 0),
      },
      {
        currency: 'FCFA',
        label: 'Montant confirmé serveur (paiements contrôlés)',
        amount: checkedTx
          .filter((t) => t.status === 'paid' && (t.currency || 'FCFA') === 'FCFA')
          .reduce((s, t) => s + Number(t.confirmedAmountFcfa ?? 0), 0),
      },
    ]),
    sections: [
      {
        id: 'reconciliation_anomalies',
        title: 'Anomalies nécessitant un examen administratif',
        description:
          'Lignes présentant un écart, une preuve serveur absente, des confirmations multiples ou une transaction orpheline (aucune correction automatique déclenchée).',
        columns,
        rows: anomalyRows,
        emptyMessage: 'Aucune anomalie critique détectée sur la période.',
      },
    ],
    columns,
    rows: allRows.map((r) => r.row),
    anomalies,
  });
}

// ---------------------------------------------------------------------------
// 3. Rapport des commissions marketplace et contrôle des revenus Goma
// ---------------------------------------------------------------------------
export function generateCommissionsReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  const now = actor.now ?? new Date();
  const period = normalizeReportPeriod(
    { ...query, documentType: 'commissions' },
    now,
  );
  const shopFilter = query.shopId?.trim() || null;

  const ordersById = new Map<string, OrderConfirmation>();
  for (const o of dataset.orders) {
    if (o.id) ordersById.set(o.id, o);
    ordersById.set(o.orderNumber, o);
  }

  const filteredAllocations = dataset.commissionAllocations.filter((c) => {
    if (shopFilter && c.shopId !== shopFilter) return false;
    return isIsoInPortoNovoRange(
      c.attributedAt,
      period.startDate,
      period.endDate,
    );
  });

  const anomalies: AdminReportAnomaly[] = [];
  const seenAllocationIds = new Set<string>();
  const dedupedAllocations: CommissionAllocationRecord[] = [];
  for (const alloc of filteredAllocations) {
    if (seenAllocationIds.has(alloc.id)) {
      anomalies.push({
        severity: 'warning',
        code: 'DOUBLON_COMMISSION',
        reference: alloc.id,
        message: `Doublon potentiel d'allocation commission ${alloc.id}.`,
      });
      continue;
    }
    seenAllocationIds.add(alloc.id);
    dedupedAllocations.push(alloc);
  }

  // Détecter les commandes payées/livrées de la période sans allocation de commission enregistrée
  const allocatedOrderNumbers = new Set(
    dataset.commissionAllocations.map((c) => c.orderNumber),
  );
  for (const order of dataset.orders) {
    if (
      shopFilter &&
      !(order.shopIds ?? []).includes(shopFilter) &&
      !(order.items ?? []).some((i) => i.shopId === shopFilter)
    ) {
      continue;
    }
    if (
      isIsoInPortoNovoRange(order.createdAt, period.startDate, period.endDate) &&
      (order.paymentStatus === 'paid' || order.fulfillmentStatus === 'delivered') &&
      !allocatedOrderNumbers.has(order.orderNumber)
    ) {
      anomalies.push({
        severity: 'info',
        code: 'ALLOCATION_COMMISSION_ABSENTE',
        reference: order.orderNumber,
        message: `Commande ${order.orderNumber} sans règle ni allocation de commission historique enregistrée — recalcul indépendant impossible sans inventer de taux.`,
      });
    }
  }

  const byShop = new Map<
    string,
    {
      shopId: string;
      currency: string;
      orders: Set<string>;
      baseSum: number;
      gross: number;
      adjustments: number;
      net: number;
      collected: number;
    }
  >();

  const columns = [
    'Réf. commission',
    'Réf. commande',
    'Réf. revendeur',
    'Date attribution',
    'Réf. paiement',
    'Base calcul',
    'Règle / taux appliqué',
    'Commission initiale',
    'Ajustement associé',
    'Montant net',
    'Devise',
    'Statut financier',
    'Observation',
  ];

  const detailRows: string[][] = [];
  for (const c of dedupedAllocations) {
    const cur = (c.currency || 'FCFA').toUpperCase();
    const linkedOrder =
      ordersById.get(c.orderId) ?? ordersById.get(c.orderNumber);
    let obs = c.note ? sanitizeTextForPii(c.note, actor.allowPersonalData) : '';

    if (!linkedOrder) {
      anomalies.push({
        severity: 'warning',
        code: 'COMMISSION_SANS_COMMANDE',
        reference: c.id,
        message: `Allocation ${c.id} rattachée à une commande introuvable (${c.orderNumber}).`,
      });
      obs = [obs, 'Commande introuvable'].filter(Boolean).join(' · ');
    }

    if (!c.rateAppliedLabel) {
      anomalies.push({
        severity: 'warning',
        code: 'REGLE_HISTORIQUE_MANQUANTE',
        reference: c.id,
        message: `Règle de calcul absente pour ${c.id} — recalcul indépendant impossible.`,
      });
      obs = [obs, 'Règle absente — non recalculable'].filter(Boolean).join(' · ');
    } else {
      const pctMatch = c.rateAppliedLabel.match(/(\d+(?:[.,]\d+)?)\s*%/);
      if (pctMatch) {
        const pct = Number(pctMatch[1].replace(',', '.'));
        const expected = Math.round((c.baseAmountFcfa * pct) / 100);
        if (Math.abs(expected - c.commissionInitialFcfa) > 1) {
          anomalies.push({
            severity: 'warning',
            code: 'ECART_CALCUL_COMMISSION',
            reference: c.id,
            message: `Écart entre règle (${c.rateAppliedLabel} -> ${formatPriceFcfa(expected)}) et commission initiale (${formatPriceFcfa(c.commissionInitialFcfa)}).`,
          });
          obs = [obs, 'Écart recalcul historique'].filter(Boolean).join(' · ');
        }
      }
    }

    const netValue =
      c.status === 'cancelled'
        ? 0
        : Number(c.commissionNetFcfa ?? c.commissionInitialFcfa + c.adjustmentFcfa);

    const shopBucketKey = `${c.shopId}::${cur}`;
    const bucket = byShop.get(shopBucketKey) ?? {
      shopId: c.shopId,
      currency: cur,
      orders: new Set<string>(),
      baseSum: 0,
      gross: 0,
      adjustments: 0,
      net: 0,
      collected: 0,
    };
    bucket.orders.add(c.orderNumber);
    bucket.baseSum += c.baseAmountFcfa;
    if (c.status !== 'cancelled') {
      bucket.gross += c.commissionInitialFcfa;
      bucket.adjustments += c.adjustmentFcfa;
      bucket.net += netValue;
      if (c.status === 'collected') {
        bucket.collected += netValue;
      }
    }
    byShop.set(shopBucketKey, bucket);

    detailRows.push([
      c.id,
      c.orderNumber,
      resolveShopName(dataset.shops, c.shopId),
      formatPortoNovoDateTime(c.attributedAt),
      c.paymentTxId || 'N/D',
      formatMoney(c.baseAmountFcfa, cur),
      c.rateAppliedLabel || 'Règle absente',
      formatMoney(c.commissionInitialFcfa, cur),
      formatMoney(c.adjustmentFcfa, cur),
      formatMoney(netValue, cur),
      cur,
      c.status,
      obs || 'RAS',
    ]);
  }

  const vendorRows = Array.from(byShop.values()).map((b) => [
    resolveShopName(dataset.shops, b.shopId),
    String(b.orders.size),
    formatMoney(b.baseSum, b.currency),
    formatMoney(b.gross, b.currency),
    formatMoney(b.adjustments, b.currency),
    formatMoney(b.net, b.currency),
    formatMoney(b.collected, b.currency),
    b.currency,
  ]);

  const distinctOrders = new Set(dedupedAllocations.map((c) => c.orderNumber));
  const distinctShops = new Set(dedupedAllocations.map((c) => c.shopId));
  const totalGrossFcfa = Array.from(byShop.values())
    .filter((b) => b.currency === 'FCFA')
    .reduce((s, b) => s + b.gross, 0);
  const totalNetFcfa = Array.from(byShop.values())
    .filter((b) => b.currency === 'FCFA')
    .reduce((s, b) => s + b.net, 0);
  const totalCollectedFcfa = Array.from(byShop.values())
    .filter((b) => b.currency === 'FCFA')
    .reduce((s, b) => s + b.collected, 0);

  return buildBaseReport({
    type: 'commissions',
    period,
    query,
    actor,
    sourcesUsed: ['commission_allocations', 'orders', 'shops'],
    scopeDisclaimer:
      'Rapport de contrôle des commissions marketplace sur ventes (hors abonnements Goma Privilège). Ne constitue pas un compte de résultat comptable certifié et n’assimile pas le volume brut des ventes aux revenus de Goma.',
    kpis: [
      {
        label: 'Commandes / Revendeurs',
        value: `${distinctOrders.size} / ${distinctShops.size}`,
      },
      {
        label: 'Commissions brutes',
        value: formatPriceFcfa(totalGrossFcfa),
      },
      {
        label: 'Commissions nettes',
        value: formatPriceFcfa(totalNetFcfa),
        tone: 'accent',
      },
      {
        label: 'Effectivement perçues',
        value: formatPriceFcfa(totalCollectedFcfa),
      },
    ],
    totalsByCurrency: buildCurrencyTotals(
      Array.from(byShop.values()).flatMap((b) => [
        { currency: b.currency, label: 'Base cumulée', amount: b.baseSum },
        { currency: b.currency, label: 'Commissions brutes', amount: b.gross },
        { currency: b.currency, label: 'Ajustements', amount: b.adjustments },
        { currency: b.currency, label: 'Commissions nettes', amount: b.net },
        {
          currency: b.currency,
          label: 'Commissions effectivement perçues',
          amount: b.collected,
        },
      ]),
    ),
    sections: [
      {
        id: 'commissions_by_vendor',
        title: 'Commissions par revendeur',
        columns: [
          'Référence revendeur',
          'Commandes',
          'Base cumulée',
          'Commissions brutes',
          'Ajustements',
          'Commissions nettes',
          'Effectivement perçues',
          'Devise',
        ],
        rows: vendorRows,
        emptyMessage: 'Aucune commission enregistrée sur la période.',
      },
    ],
    columns,
    rows: detailRows,
    anomalies,
  });
}

// ---------------------------------------------------------------------------
// 4. Rapport de contrôle des reversements financiers aux revendeurs
// ---------------------------------------------------------------------------
export function generateVendorPayoutsReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  const now = actor.now ?? new Date();
  const period = normalizeReportPeriod(
    { ...query, documentType: 'vendor_payouts' },
    now,
  );
  const shopFilter = query.shopId?.trim() || null;

  const anomalies: AdminReportAnomaly[] = [];
  const shopNameMap = new Map<string, Shop>();
  for (const s of dataset.shops) {
    shopNameMap.set(s.id, s);
  }

  // Attribuer UNIQUEMENT les lignes d'articles de chaque boutique (contre-cas : ne jamais attribuer toute la commande à plusieurs revendeurs)
  const vendorAgg = new Map<
    string,
    {
      shopId: string;
      orders: Set<string>;
      grossAllocated: number;
      commissions: number;
      adjustments: number;
      paidConfirmed: number;
      paidUnverified: number;
      inProgress: number;
    }
  >();

  const ensureVendor = (shopId: string) => {
    const existing = vendorAgg.get(shopId);
    if (existing) return existing;
    const created = {
      shopId,
      orders: new Set<string>(),
      grossAllocated: 0,
      commissions: 0,
      adjustments: 0,
      paidConfirmed: 0,
      paidUnverified: 0,
      inProgress: 0,
    };
    vendorAgg.set(shopId, created);
    return created;
  };

  for (const order of dataset.orders) {
    if (
      !isIsoInPortoNovoRange(order.createdAt, period.startDate, period.endDate)
    ) {
      continue;
    }
    if (order.fulfillmentStatus === 'cancelled') continue;
    // Seules les commandes payées ou livrées comptent dans les montants attribués
    if (order.paymentStatus !== 'paid' && order.fulfillmentStatus !== 'delivered') {
      continue;
    }
    for (const item of order.items ?? []) {
      const targetShopId =
        item.shopId ||
        dataset.shops.find((s) => s.ownerUid && s.ownerUid === item.ownerUid)?.id ||
        order.shopIds?.[0];
      if (!targetShopId) continue;
      if (shopFilter && targetShopId !== shopFilter) continue;
      const bucket = ensureVendor(targetShopId);
      bucket.orders.add(order.orderNumber);
      bucket.grossAllocated += Number(item.priceFcfa || 0) * Number(item.quantity || 1);
    }
  }

  for (const c of dataset.commissionAllocations) {
    if (shopFilter && c.shopId !== shopFilter) continue;
    if (!isIsoInPortoNovoRange(c.attributedAt, period.startDate, period.endDate)) {
      continue;
    }
    if (c.status === 'cancelled') continue;
    const bucket = ensureVendor(c.shopId);
    bucket.commissions += c.commissionInitialFcfa;
    bucket.adjustments += c.adjustmentFcfa;
  }

  const periodPayouts = dataset.payouts.filter((p) => {
    if (shopFilter && p.shopId !== shopFilter) return false;
    return isIsoInPortoNovoRange(
      p.confirmedAt || p.createdAt,
      period.startDate,
      period.endDate,
    );
  });

  const detailColumns = [
    'Réf. reversement',
    'Réf. revendeur',
    'Commandes / allocations associées',
    'Période',
    'Date initiation',
    'Date confirmation',
    'Montant',
    'Devise',
    'Statut',
    'Réf. externe autorisée',
    'Observation',
  ];

  const detailRows: string[][] = [];

  for (const p of periodPayouts) {
    const bucket = ensureVendor(p.shopId);
    const hasConfirmedRef = Boolean(p.externalRef && p.confirmedAt);
    if (p.status === 'paid') {
      if (hasConfirmedRef) {
        bucket.paidConfirmed += p.amountFcfa;
      } else {
        bucket.paidUnverified += p.amountFcfa;
        anomalies.push({
          severity: 'warning',
          code: 'REVERSEMENT_SANS_JUSTIFICATIF_EXTERNE',
          reference: p.id,
          message: `Reversement ${p.id} (${resolveShopName(dataset.shops, p.shopId)}) marqué versé sans référence de confirmation externe horodatée.`,
        });
      }
    } else if (p.status === 'requested' || p.status === 'approved') {
      bucket.inProgress += p.amountFcfa;
    }

    const associatedOrders = Array.from(bucket.orders).slice(0, 6).join(', ') || 'Non relié';
    const obs =
      p.status === 'paid' && !hasConfirmedRef
        ? 'Marqué versé sans justificatif externe — vérification requise'
        : p.status === 'requested' || p.status === 'approved'
          ? 'Reversement en cours (non exécuté)'
          : p.status === 'rejected'
            ? 'Demande rejetée'
            : `Canal ${p.provider} (coordonnées confidentielles masquées)`;

    detailRows.push([
      p.id,
      resolveShopName(dataset.shops, p.shopId),
      associatedOrders,
      period.label,
      formatPortoNovoDateTime(p.createdAt),
      formatPortoNovoDateTime(p.confirmedAt || (p.status === 'paid' ? p.updatedAt : undefined)),
      formatPriceFcfa(p.amountFcfa),
      'FCFA',
      p.status,
      p.externalRef || 'Non renseignée',
      obs,
    ]);
  }

  const vendorRows: string[][] = [];
  let totalGross = 0;
  let totalCom = 0;
  let totalAdj = 0;
  let totalNetExpected = 0;
  let totalPaidConfirmed = 0;

  for (const b of vendorAgg.values()) {
    const netExpected = Math.max(0, b.grossAllocated - b.commissions + b.adjustments);
    const hasVerifiableExecution = b.paidConfirmed > 0;
    const reconciliationStatus = hasVerifiableExecution
      ? netExpected - b.paidConfirmed === 0
        ? 'Concordant'
        : 'Écart à examiner'
      : 'Reversements effectifs non vérifiables';

    if (!hasVerifiableExecution && (b.grossAllocated > 0 || b.paidUnverified > 0)) {
      anomalies.push({
        severity: 'info',
        code: 'REVERSEMENTS_NON_VERIFIABLES',
        reference: b.shopId,
        message: `${resolveShopName(dataset.shops, b.shopId)} : aucune preuve d’exécution de virement externe confirmée sur la période.`,
      });
    }

    totalGross += b.grossAllocated;
    totalCom += b.commissions;
    totalAdj += b.adjustments;
    totalNetExpected += netExpected;
    totalPaidConfirmed += b.paidConfirmed;

    vendorRows.push([
      resolveShopName(dataset.shops, b.shopId),
      String(b.orders.size),
      formatPriceFcfa(b.grossAllocated),
      formatPriceFcfa(b.commissions),
      formatPriceFcfa(b.adjustments),
      formatPriceFcfa(netExpected),
      hasVerifiableExecution
        ? formatPriceFcfa(b.paidConfirmed)
        : 'Non vérifiable',
      hasVerifiableExecution
        ? formatPriceFcfa(netExpected - b.paidConfirmed)
        : 'N/D',
      'FCFA',
      reconciliationStatus,
    ]);
  }

  return buildBaseReport({
    type: 'vendor_payouts',
    period,
    query,
    actor,
    sourcesUsed: ['orders', 'commission_allocations', 'payout_requests', 'shops'],
    scopeDisclaimer:
      'Les encaissements client et le calcul de commission ne constituent pas une preuve de virement au revendeur. Les coordonnées Mobile Money / bancaires restent strictement masquées. En l’absence de confirmation d’exécution externe, le statut affiché est « Reversements effectifs non vérifiables ». Aucun reversement n’est déclenché depuis ce rapport.',
    kpis: [
      {
        label: 'Revendeurs concernés',
        value: String(vendorAgg.size),
      },
      {
        label: 'Ventes brutes attribuées',
        value: formatPriceFcfa(totalGross),
      },
      {
        label: 'Net attendu déterminable',
        value: formatPriceFcfa(totalNetExpected),
        tone: 'accent',
      },
      {
        label: 'Reversé confirmé (externe)',
        value:
          totalPaidConfirmed > 0
            ? formatPriceFcfa(totalPaidConfirmed)
            : 'Non vérifiable',
      },
    ],
    totalsByCurrency: buildCurrencyTotals([
      { currency: 'FCFA', label: 'Ventes brutes attribuées', amount: totalGross },
      { currency: 'FCFA', label: 'Commissions Goma associées', amount: totalCom },
      { currency: 'FCFA', label: 'Ajustements enregistrés', amount: totalAdj },
      { currency: 'FCFA', label: 'Montants nets attendus', amount: totalNetExpected },
      {
        currency: 'FCFA',
        label: 'Montants reversés confirmés',
        amount: totalPaidConfirmed,
      },
    ]),
    sections: [
      {
        id: 'vendor_payout_situations',
        title: 'Situation par revendeur',
        columns: [
          'Réf. revendeur',
          'Commandes',
          'Brut attribué',
          'Commissions Goma',
          'Ajustements',
          'Net attendu',
          'Reversé confirmé',
          'Écart',
          'Devise',
          'Statut rapprochement',
        ],
        rows: vendorRows,
        emptyMessage: 'Aucune allocation ni demande de reversement sur la période.',
      },
    ],
    columns: detailColumns,
    rows: detailRows,
    anomalies,
  });
}

// ---------------------------------------------------------------------------
// 5. Journal chronologique des annulations de commandes et motifs
// ---------------------------------------------------------------------------
export function generateCancellationsReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  const now = actor.now ?? new Date();
  const period = normalizeReportPeriod(
    { ...query, documentType: 'cancellations' },
    now,
  );
  const shopFilter = query.shopId?.trim() || null;

  const ordersById = new Map<string, OrderConfirmation>();
  for (const o of dataset.orders) {
    if (o.id) ordersById.set(o.id, o);
    ordersById.set(o.orderNumber, o);
  }
  const refundsByOrder = new Map<string, RefundRecord>();
  for (const r of dataset.refundRecords) {
    refundsByOrder.set(r.orderNumber, r);
  }

  const anomalies: AdminReportAnomaly[] = [];
  const cancelEvents = dataset.orderStatusEvents.filter((ev) => {
    if (ev.newStatus !== 'cancelled') return false;
    if (shopFilter && !(ev.shopIds ?? []).includes(shopFilter)) return false;
    return isIsoInPortoNovoRange(ev.createdAt, period.startDate, period.endDate);
  });

  const eventsOrderNumbers = new Set(
    dataset.orderStatusEvents
      .filter((ev) => ev.newStatus === 'cancelled')
      .map((ev) => ev.orderNumber),
  );

  // Commandes annulées sans événement historisé correspondant
  const fallbackCancelledOrders = dataset.orders.filter((o) => {
    if (o.fulfillmentStatus !== 'cancelled') return false;
    if (eventsOrderNumbers.has(o.orderNumber)) return false;
    if (
      shopFilter &&
      !(o.shopIds ?? []).includes(shopFilter) &&
      !(o.items ?? []).some((i) => i.shopId === shopFilter)
    ) {
      return false;
    }
    return isIsoInPortoNovoRange(
      o.updatedAt || o.createdAt,
      period.startDate,
      period.endDate,
    );
  });

  interface CancelEntry {
    eventId: string;
    orderNumber: string;
    orderCreatedAt: string;
    cancelledAt: string;
    shopRef: string;
    relayRef: string;
    origin: string;
    actorRef: string;
    previousStatus: string;
    newStatus: string;
    reason: string;
    amountFcfa: number;
    paymentStatus: string;
    refundRef: string;
    refundStatus: string;
  }

  const entries: CancelEntry[] = [];

  for (const ev of cancelEvents) {
    const order = ordersById.get(ev.orderId) ?? ordersById.get(ev.orderNumber);
    const refund = refundsByOrder.get(ev.orderNumber);
    const cleanReason = sanitizeTextForPii(ev.reason, actor.allowPersonalData);
    if (!ev.reason?.trim()) {
      anomalies.push({
        severity: 'info',
        code: 'MOTIF_ANNULATION_ABSENT',
        reference: ev.orderNumber,
        message: `Annulation ${ev.id} sur ${ev.orderNumber} enregistrée sans motif explicite.`,
      });
    }
    entries.push({
      eventId: ev.id,
      orderNumber: ev.orderNumber,
      orderCreatedAt: order?.createdAt || '',
      cancelledAt: ev.createdAt,
      shopRef:
        (ev.shopIds?.length ? ev.shopIds : order?.shopIds ?? [])
          .map((id) => resolveShopName(dataset.shops, id))
          .join(', ') || 'Non renseigné',
      relayRef: ev.pickupPointId || order?.pickupPointId || 'Livraison domicile',
      origin: ev.origin,
      actorRef: maskActorReference(ev.actorUid, ev.actorRole, actor.allowPersonalData),
      previousStatus: ev.previousStatus || 'Non historisé',
      newStatus: ev.newStatus,
      reason: cleanReason,
      amountFcfa: order?.totalFcfa ?? 0,
      paymentStatus: ev.paymentStatusAtEvent || order?.paymentStatus || 'Non renseigné',
      refundRef: refund?.id || 'Aucun',
      refundStatus: refund?.status || 'Aucun remboursement prouvé',
    });
  }

  for (const o of fallbackCancelledOrders) {
    const refund = refundsByOrder.get(o.orderNumber);
    anomalies.push({
      severity: 'warning',
      code: 'HISTORIQUE_ANNULATION_INCOMPLET',
      reference: o.orderNumber,
      message: `Commande ${o.orderNumber} en statut annulé sans événement d'historique ni acteur/motif enregistré.`,
    });
    entries.push({
      eventId: `legacy-cancel-${o.orderNumber}`,
      orderNumber: o.orderNumber,
      orderCreatedAt: o.createdAt,
      cancelledAt: o.updatedAt || o.createdAt,
      shopRef:
        (o.shopIds ?? [])
          .map((id) => resolveShopName(dataset.shops, id))
          .join(', ') || 'Non renseigné',
      relayRef: o.pickupPointId || 'Livraison domicile',
      origin: 'Non documenté',
      actorRef: 'Non documenté',
      previousStatus: 'Non historisé',
      newStatus: 'cancelled',
      reason: 'Motif non enregistré (historique incomplet)',
      amountFcfa: o.totalFcfa,
      paymentStatus: o.paymentStatus || 'Non renseigné',
      refundRef: refund?.id || 'Aucun',
      refundStatus: refund?.status || 'Aucun remboursement prouvé',
    });
  }

  entries.sort((a, b) => a.cancelledAt.localeCompare(b.cancelledAt));

  const distinctCancelledOrders = new Set(entries.map((e) => e.orderNumber));
  const withPaidOrRefunded = entries.filter(
    (e) => e.paymentStatus === 'paid' || e.refundRef !== 'Aucun',
  ).length;

  const decisionHistoryRows = dataset.orderStatusEvents
    .filter((ev) => distinctCancelledOrders.has(ev.orderNumber))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((ev) => [
      ev.orderNumber,
      formatPortoNovoDateTime(ev.createdAt),
      ev.previousStatus || 'Initial',
      ev.newStatus,
      ev.origin,
      maskActorReference(ev.actorUid, ev.actorRole, actor.allowPersonalData),
      sanitizeTextForPii(ev.reason, actor.allowPersonalData),
    ]);

  const columns = [
    'Réf. événement',
    'Réf. commande',
    'Création commande',
    'Date & heure annulation',
    'Réf. revendeur',
    'Réf. point relais',
    'Origine',
    'Réf. acteur autorisée',
    'Statut précédent',
    'Statut résultant',
    'Motif',
    'Montant commande',
    'Devise',
    'Situation paiement',
    'Réf. remboursement',
    'Statut remboursement',
  ];

  const rows = entries.map((e) => [
    e.eventId,
    e.orderNumber,
    formatPortoNovoDateTime(e.orderCreatedAt),
    formatPortoNovoDateTime(e.cancelledAt),
    e.shopRef,
    e.relayRef,
    e.origin,
    e.actorRef,
    e.previousStatus,
    e.newStatus,
    e.reason,
    formatPriceFcfa(e.amountFcfa),
    'FCFA',
    e.paymentStatus,
    e.refundRef,
    e.refundStatus,
  ]);

  return buildBaseReport({
    type: 'cancellations',
    period,
    query,
    actor,
    sourcesUsed: ['order_status_events', 'orders', 'refund_records'],
    scopeDisclaimer:
      'Seules les commandes explicitement annulées sont comptabilisées (un paiement échoué ou une absence de retrait non annulée ne sont pas assimilés à une annulation). Une annulation ne vaut pas preuve de remboursement.',
    kpis: [
      {
        label: 'Commandes annulées distinctes',
        value: String(distinctCancelledOrders.size),
        helper: `${entries.length} événement(s) d’annulation`,
      },
      {
        label: 'Avec paiement ou remboursement',
        value: String(withPaidOrRefunded),
      },
      {
        label: 'Historiques complets',
        value: String(entries.length - fallbackCancelledOrders.length),
      },
      {
        label: 'Anomalies / motifs manquants',
        value: String(anomalies.length),
        tone: anomalies.length > 0 ? 'warning' : 'default',
      },
    ],
    totalsByCurrency: buildCurrencyTotals([
      {
        currency: 'FCFA',
        label: 'Montant des commandes annulées distinctes',
        amount: Array.from(distinctCancelledOrders).reduce((s, ordNum) => {
          const ord = ordersById.get(ordNum);
          return s + (ord?.totalFcfa ?? 0);
        }, 0),
      },
    ]),
    sections: [
      {
        id: 'cancellation_decisions_history',
        title: 'Historique chronologique des décisions',
        columns: [
          'Réf. commande',
          'Horodatage',
          'Ancien statut',
          'Nouveau statut',
          'Origine',
          'Réf. acteur autorisée',
          'Motif',
        ],
        rows: decisionHistoryRows,
        emptyMessage: 'Aucun historique détaillé disponible pour ces commandes.',
      },
    ],
    columns,
    rows,
    anomalies,
  });
}

// ---------------------------------------------------------------------------
// 6. Journal administratif des remboursements totaux et partiels
// ---------------------------------------------------------------------------
export function generateRefundsReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  const now = actor.now ?? new Date();
  const period = normalizeReportPeriod(
    { ...query, documentType: 'refunds' },
    now,
  );
  const anomalies: AdminReportAnomaly[] = [];

  // Déduplication stricte des remboursements (contre-cas : multiples validations ne doivent pas doubler les totaux)
  const uniqueRefunds = new Map<string, RefundRecord>();
  for (const r of dataset.refundRecords) {
    if (!uniqueRefunds.has(r.id)) {
      uniqueRefunds.set(r.id, r);
    }
  }

  const periodRefunds = Array.from(uniqueRefunds.values()).filter((r) => {
    const refDate = r.executedAt || r.validatedAt || r.createdAt;
    return (
      isIsoInPortoNovoRange(r.createdAt, period.startDate, period.endDate) ||
      isIsoInPortoNovoRange(refDate, period.startDate, period.endDate)
    );
  });

  // Vérifier les commandes en statut 'refunded' sans enregistrement refund_records
  const refundOrderNums = new Set(
    Array.from(uniqueRefunds.values()).map((r) => r.orderNumber),
  );
  for (const o of dataset.orders) {
    if (
      o.paymentStatus === 'refunded' &&
      !refundOrderNums.has(o.orderNumber) &&
      isIsoInPortoNovoRange(
        o.updatedAt || o.createdAt,
        period.startDate,
        period.endDate,
      )
    ) {
      anomalies.push({
        severity: 'warning',
        code: 'COMMANDE_REMBOURSEE_SANS_REGISTRE',
        reference: o.orderNumber,
        message: `Commande ${o.orderNumber} en statut "refunded" sans entrée correspondante dans le registre des remboursements.`,
      });
    }
  }

  // Contrôle du cumul des remboursements exécutés par paiement initial
  const cumulativeByPaymentKey = new Map<
    string,
    { initialPaid: number; executedSum: number; orderNumber: string }
  >();
  for (const r of uniqueRefunds.values()) {
    if (r.status !== 'executed') continue;
    const key = r.paymentTxId || r.orderId || r.orderNumber;
    const bucket = cumulativeByPaymentKey.get(key) ?? {
      initialPaid: r.initialPaidFcfa,
      executedSum: 0,
      orderNumber: r.orderNumber,
    };
    bucket.executedSum += r.executedFcfa;
    cumulativeByPaymentKey.set(key, bucket);
  }
  for (const [key, b] of cumulativeByPaymentKey.entries()) {
    if (b.executedSum > b.initialPaid) {
      anomalies.push({
        severity: 'critical',
        code: 'DEPASSEMENT_CUMUL_REMBOURSEMENT',
        reference: b.orderNumber,
        message: `Cumul des remboursements exécutés (${formatPriceFcfa(b.executedSum)}) supérieur au montant initialement encaissé (${formatPriceFcfa(b.initialPaid)}) pour ${key}.`,
      });
    }
  }

  const columns = [
    'Réf. remboursement',
    'Réf. commande',
    'Réf. paiement initial',
    'Date demande',
    'Type',
    'Motif',
    'Montant initial encaissé',
    'Montant demandé',
    'Montant remboursé effectif',
    'Devise',
    'Statut',
    'Date validation',
    'Réf. validateur autorisée',
    'Date exécution',
    'Réf. prestataire / Avis PDF',
  ];

  const rows: string[][] = [];
  let requestedTotal = 0;
  let executedTotal = 0;
  let totalCount = 0;
  let partialCount = 0;

  for (const r of periodRefunds) {
    if (r.refundType === 'total') totalCount += 1;
    else partialCount += 1;
    requestedTotal += r.requestedFcfa;
    if (r.status === 'executed') {
      executedTotal += r.executedFcfa;
    }
    const cur = (r.currency || 'FCFA').toUpperCase();
    const providerAndNotice = [
      r.providerRefundRef || 'Réf. prestataire N/D',
      r.pdfNoticeRef ? `Avis: ${r.pdfNoticeRef}` : '',
    ]
      .filter(Boolean)
      .join(' · ');

    rows.push([
      r.id,
      r.orderNumber,
      r.paymentTxId || 'N/D',
      formatPortoNovoDateTime(r.createdAt),
      r.refundType === 'total' ? 'Total' : 'Partiel',
      sanitizeTextForPii(r.reason, actor.allowPersonalData),
      formatMoney(r.initialPaidFcfa, cur),
      formatMoney(r.requestedFcfa, cur),
      r.status === 'executed' ? formatMoney(r.executedFcfa, cur) : '0 F (non exécuté)',
      cur,
      r.status,
      formatPortoNovoDateTime(r.validatedAt),
      maskActorReference(r.validatedByUid, 'admin', actor.allowPersonalData),
      formatPortoNovoDateTime(r.executedAt),
      providerAndNotice,
    ]);
  }

  const periodRefundIds = new Set(periodRefunds.map((r) => r.id));
  const validationRows = dataset.refundValidationEvents
    .filter((ev) => periodRefundIds.has(ev.refundId))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map((ev) => [
      ev.refundId,
      formatPortoNovoDateTime(ev.createdAt),
      ev.action,
      ev.previousStatus || 'Initial',
      ev.newStatus,
      maskActorReference(ev.actorUid, ev.actorRole, actor.allowPersonalData),
      sanitizeTextForPii(ev.reason, actor.allowPersonalData),
    ]);

  return buildBaseReport({
    type: 'refunds',
    period,
    query,
    actor,
    sourcesUsed: ['refund_records', 'refund_validation_events', 'orders'],
    scopeDisclaimer:
      'Une demande ou validation administrative ne vaut pas exécution financière. Seuls les remboursements en statut « executed » entrent dans le total remboursé effectif. Aucun avis PDF n’est régénéré ni aucune écriture financière modifiée.',
    kpis: [
      {
        label: 'Demandes (Total / Partiel)',
        value: `${periodRefunds.length} (${totalCount}T / ${partialCount}P)`,
      },
      {
        label: 'Montant demandé',
        value: formatPriceFcfa(requestedTotal),
      },
      {
        label: 'Effectivement remboursé',
        value: formatPriceFcfa(executedTotal),
        tone: 'accent',
      },
      {
        label: 'Anomalies cumul / traçabilité',
        value: String(anomalies.length),
        tone: anomalies.length > 0 ? 'danger' : 'default',
      },
    ],
    totalsByCurrency: buildCurrencyTotals([
      { currency: 'FCFA', label: 'Montant total demandé', amount: requestedTotal },
      {
        currency: 'FCFA',
        label: 'Montant effectivement remboursé',
        amount: executedTotal,
      },
    ]),
    sections: [
      {
        id: 'refund_validation_history',
        title: 'Historique des validations et décisions',
        columns: [
          'Réf. remboursement',
          'Horodatage',
          'Nature action',
          'Ancien statut',
          'Nouveau statut',
          'Réf. acteur autorisée',
          'Motif décision',
        ],
        rows: validationRows,
        emptyMessage: 'Aucun événement de validation historisé sur cette période.',
      },
    ],
    columns,
    rows,
    anomalies,
  });
}

export function buildAdminDocumentReport(
  dataset: AdminReportSourceDataset,
  query: AdminReportQuery,
  actor: AdminReportActorContext,
): AdminDocumentReport {
  switch (query.documentType) {
    case 'daily_transactions':
      return generateDailyTransactionsReport(dataset, query, actor);
    case 'payment_reconciliation':
      return generatePaymentReconciliationReport(dataset, query, actor);
    case 'commissions':
      return generateCommissionsReport(dataset, query, actor);
    case 'vendor_payouts':
      return generateVendorPayoutsReport(dataset, query, actor);
    case 'cancellations':
      return generateCancellationsReport(dataset, query, actor);
    case 'refunds':
      return generateRefundsReport(dataset, query, actor);
  }
}
