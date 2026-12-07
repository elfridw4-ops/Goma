import type { OrderConfirmation } from '../types/marketplace';
import { formatPriceFcfa, PAYMENT_METHOD_LABELS } from './marketplaceLogic';

/**
 * Encode une chaîne UTF-8 en séquence compatible WinAnsiEncoding pour PDF 1.4 standard
 * sans embarquer de police externe (caractères accentués français préservés).
 */
function escapePdfText(input: string): string {
  const sanitized = input
    .replace(/\u202f|\u00a0/g, ' ')
    .replace(/[«»]/g, '"')
    .replace(/…/g, '...')
    .replace(/—|–/g, '-')
    .replace(/’/g, "'");

  let result = '';
  for (let i = 0; i < sanitized.length; i += 1) {
    const ch = sanitized[i];
    const code = sanitized.charCodeAt(i);
    if (ch === '\\' || ch === '(' || ch === ')') {
      result += `\\${ch}`;
    } else if (code >= 32 && code <= 126) {
      result += ch;
    } else if (code >= 160 && code <= 255) {
      // WinAnsi octal encoding for Latin-1 French accents (é, è, ê, à, ç, ô, ù, etc.)
      result += `\\${code.toString(8).padStart(3, '0')}`;
    } else {
      result += '?';
    }
  }
  return result;
}

function truncateLabel(text: string, maxLen: number): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, Math.max(1, maxLen - 3))}...`;
}

/**
 * Construit un document PDF 1.4 valide (zero-dependency) contenant la facture détaillée en FCFA.
 */
export function buildOrderInvoicePdfBytes(order: OrderConfirmation): Uint8Array {
  const lines: string[] = [];
  const pushText = (
    x: number,
    y: number,
    size: number,
    font: 'F1' | 'F2',
    text: string,
    gray = 0.08,
  ) => {
    lines.push(
      `BT /${font} ${size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${x} ${y} Tm (${escapePdfText(text)}) Tj ET`,
    );
  };

  // En-tête de facture
  lines.push('0.96 0.94 0.91 rg 36 735 523 72 re f');
  lines.push('0.71 0.33 0.24 RG 1.2 w 36 735 m 559 735 l S');

  pushText(50, 782, 18, 'F2', 'GOMA — DELANO COLLECTION', 0.07);
  pushText(50, 762, 10, 'F1', 'FACTURE CLIENT OFFICIELLE · MARKETPLACE BÉNIN', 0.35);
  pushText(395, 782, 11, 'F2', `N° ${order.orderNumber}`, 0.07);
  const formattedDate = new Date(order.createdAt || Date.now()).toLocaleDateString('fr-FR');
  pushText(395, 762, 10, 'F1', `Émise le ${formattedDate}`, 0.35);

  // Bloc Client & Livraison
  pushText(50, 704, 11, 'F2', 'CLIENT & LIVRAISON');
  pushText(50, 686, 10, 'F1', `Client : ${truncateLabel(order.customerName, 44)}`, 0.15);
  pushText(50, 671, 10, 'F1', `Téléphone : ${order.phone}`, 0.15);
  pushText(
    50,
    656,
    10,
    'F1',
    `Mode : ${order.deliveryMode === 'pickup' ? 'Retrait point relais (gratuit)' : 'Livraison à domicile'}`,
    0.15,
  );
  pushText(
    50,
    641,
    10,
    'F1',
    `Zone : ${truncateLabel(`${order.city} — ${order.address}`, 54)}`,
    0.15,
  );

  // Bloc Paiement & Vérification QR
  pushText(340, 704, 11, 'F2', 'PAIEMENT & RETRAIT');
  pushText(
    340,
    686,
    10,
    'F1',
    `Moyen : ${PAYMENT_METHOD_LABELS[order.paymentMethod] || order.paymentMethod}`,
    0.15,
  );
  pushText(
    340,
    671,
    10,
    'F1',
    `Statut : ${
      order.paymentStatus === 'paid'
        ? 'Payée'
        : order.paymentStatus === 'cod_confirmed'
          ? 'À régler à la remise'
          : 'Confirmée Mobile Money'
    }`,
    0.15,
  );
  pushText(
    340,
    656,
    10,
    'F1',
    `Délai : ${truncateLabel(order.estimatedDelivery, 32)}`,
    0.15,
  );
  pushText(
    340,
    641,
    9,
    'F2',
    `Code QR : ${order.qrToken || `GOMA-QR-${order.orderNumber}`}`,
    0.25,
  );

  // Tableau des articles
  const tableTopY = 602;
  lines.push(`0.14 0.12 0.11 rg 36 ${tableTopY} 523 24 re f`);
  lines.push('1 1 1 rg');
  lines.push(
    `BT /F2 9.5 Tf 1 0 0 1 46 ${tableTopY + 8} Tm (ARTICLE) Tj ET`,
  );
  lines.push(
    `BT /F2 9.5 Tf 1 0 0 1 285 ${tableTopY + 8} Tm (TAILLE) Tj ET`,
  );
  lines.push(
    `BT /F2 9.5 Tf 1 0 0 1 350 ${tableTopY + 8} Tm (QTE) Tj ET`,
  );
  lines.push(
    `BT /F2 9.5 Tf 1 0 0 1 405 ${tableTopY + 8} Tm (PRIX UNIT.) Tj ET`,
  );
  lines.push(
    `BT /F2 9.5 Tf 1 0 0 1 488 ${tableTopY + 8} Tm (TOTAL) Tj ET`,
  );

  let rowY = tableTopY - 22;
  const maxItems = Math.min(order.items.length, 14);
  for (let idx = 0; idx < maxItems; idx += 1) {
    const item = order.items[idx];
    if (idx % 2 === 1) {
      lines.push(`0.97 0.96 0.94 rg 36 ${rowY - 6} 523 22 re f`);
    }
    pushText(46, rowY, 9.5, 'F1', truncateLabel(item.name, 38), 0.1);
    pushText(285, rowY, 9.5, 'F1', truncateLabel(item.selectedSize, 10), 0.2);
    pushText(355, rowY, 9.5, 'F1', String(item.quantity), 0.1);
    pushText(405, rowY, 9.5, 'F1', formatPriceFcfa(item.priceFcfa), 0.1);
    pushText(
      488,
      rowY,
      9.5,
      'F2',
      formatPriceFcfa(item.priceFcfa * item.quantity),
      0.08,
    );
    lines.push(`0.88 0.85 0.80 RG 0.5 w 36 ${rowY - 6} m 559 ${rowY - 6} l S`);
    rowY -= 24;
  }

  if (order.items.length > maxItems) {
    pushText(
      46,
      rowY,
      9,
      'F1',
      `... et ${order.items.length - maxItems} autre(s) article(s) inclus dans la commande.`,
      0.4,
    );
    rowY -= 24;
  }

  // Récapitulatif montants
  const summaryY = Math.max(150, rowY - 18);
  lines.push(`0.96 0.94 0.91 rg 325 ${summaryY - 56} 234 78 re f`);
  pushText(340, summaryY, 10, 'F1', 'Sous-total articles', 0.25);
  pushText(475, summaryY, 10, 'F1', formatPriceFcfa(order.subtotalFcfa), 0.1);

  pushText(340, summaryY - 18, 10, 'F1', 'Frais de livraison', 0.25);
  pushText(
    475,
    summaryY - 18,
    10,
    'F1',
    order.shippingFcfa === 0 ? 'Gratuit' : formatPriceFcfa(order.shippingFcfa),
    0.1,
  );

  lines.push(`0.71 0.33 0.24 RG 1 w 340 ${summaryY - 30} m 545 ${summaryY - 30} l S`);
  pushText(340, summaryY - 46, 12, 'F2', 'TOTAL PAYABLE', 0.07);
  pushText(470, summaryY - 46, 12, 'F2', formatPriceFcfa(order.totalFcfa), 0.71);

  // Pied de page
  lines.push('0.85 0.82 0.77 RG 0.7 w 36 86 m 559 86 l S');
  pushText(
    50,
    68,
    9,
    'F1',
    'Merci pour votre confiance. Présentez ce reçu ou le QR code lors du retrait ou de la livraison.',
    0.35,
  );
  pushText(
    50,
    53,
    8.5,
    'F1',
    'Goma Marketplace · Delano Collection · Cotonou & Abomey-Calavi, Bénin · contact@goma-collection.bj',
    0.45,
  );

  const streamContent = lines.join('\n');
  const encoder = new TextEncoder();
  const streamBytes = encoder.encode(streamContent);

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
    `6 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n';
  let body = header;
  const offsets: number[] = [0];

  for (const obj of objects) {
    offsets.push(encoder.encode(body).length);
    body += obj;
  }

  const xrefOffset = encoder.encode(body).length;
  let xref = `xref\n0 ${objects.length + 1}\n`;
  xref += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    xref += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }

  const trailer = `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return encoder.encode(body + xref + trailer);
}

export function downloadOrderInvoicePdf(order: OrderConfirmation): void {
  const bytes = buildOrderInvoicePdfBytes(order);
  const blob = new Blob([bytes as unknown as BlobPart], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `Facture-${order.orderNumber}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
