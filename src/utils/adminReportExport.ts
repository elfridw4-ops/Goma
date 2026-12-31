import type { AdminDocumentReport } from '../types/marketplace';

/**
 * Neutralise les formules tableur (=, +, -, @, tab, CR) selon OWASP CSV Injection
 * avant d'échapper les guillemets RFC 4180.
 */
export function sanitizeCsvCell(value: unknown): string {
  const raw = String(value ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  const escaped = safe.replace(/"/g, '""');
  return `"${escaped}"`;
}

function csvRow(cells: Array<string | number | undefined | null>): string {
  return cells.map((cell) => sanitizeCsvCell(cell ?? '')).join(';');
}

/**
 * Génère un fichier CSV UTF-8 avec BOM et séparateur point-virgule compatible Excel FR,
 * reprenant toutes les métadonnées, KPI, sections, lignes de détail et anomalies du document.
 */
export function buildAdminReportCsv(report: AdminDocumentReport): string {
  const lines: string[] = [];
  const { header, summary, sections, columns, rows, anomalies, footer } = report;

  lines.push(csvRow(['Émetteur', header.issuer]));
  lines.push(csvRow(['Document', header.title]));
  lines.push(csvRow(['Référence document', header.generationRef]));
  lines.push(csvRow(['Type', header.documentType]));
  lines.push(csvRow(['Période', header.period.label]));
  lines.push(csvRow(['Généré le', header.generatedAt]));
  lines.push(csvRow(['Fuseau horaire', header.timezone]));
  lines.push(csvRow(['Devise', header.currency]));
  lines.push(
    csvRow([
      'Mode PII',
      header.piiMode === 'authorized_lvl0_1'
        ? 'Complet (habilité niveau 0-1)'
        : 'Masqué / anonymisé (niveau 2-5)',
    ]),
  );
  lines.push(csvRow(['Sources', header.sourcesUsed.join(', ')]));
  lines.push(csvRow(['Avertissement périmètre', header.scopeDisclaimer]));
  lines.push('');

  lines.push(csvRow(['SYNTHÈSE — INDICATEURS CLÉS']));
  lines.push(csvRow(['Indicateur', 'Valeur', 'Précision']));
  for (const kpi of summary.kpis) {
    lines.push(csvRow([kpi.label, kpi.value, kpi.helper ?? '']));
  }
  lines.push('');

  if (summary.totalsByCurrency.length > 0) {
    lines.push(csvRow(['TOTAUX PAR DEVISE']));
    lines.push(csvRow(['Devise', 'Libellé', 'Montant formaté', 'Valeur brute']));
    for (const tot of summary.totalsByCurrency) {
      lines.push(csvRow([tot.currency, tot.label, tot.formatted, tot.amount]));
    }
    lines.push('');
  }

  for (const section of sections) {
    lines.push(csvRow([`SECTION — ${section.title.toUpperCase()}`]));
    if (section.description) {
      lines.push(csvRow([section.description]));
    }
    lines.push(csvRow(section.columns));
    if (section.rows.length === 0) {
      lines.push(csvRow([section.emptyMessage ?? 'Aucune donnée.']));
    } else {
      for (const r of section.rows) {
        lines.push(csvRow(r));
      }
    }
    lines.push('');
  }

  lines.push(csvRow(['REGISTRE DÉTAILLÉ DES OPÉRATIONS']));
  lines.push(csvRow(columns));
  if (rows.length === 0) {
    lines.push(
      csvRow([
        footer.emptyStateMessage ??
          'Aucune opération enregistrée sur cette période.',
      ]),
    );
  } else {
    for (const r of rows) {
      lines.push(csvRow(r));
    }
  }
  lines.push('');

  if (anomalies.length > 0) {
    lines.push(csvRow(['ANOMALIES ET ÉCARTS SIGNALÉS']));
    lines.push(csvRow(['Sévérité', 'Code', 'Référence', 'Description']));
    for (const a of anomalies) {
      lines.push(csvRow([a.severity, a.code, a.reference, a.message]));
    }
    lines.push('');
  }

  lines.push(csvRow(['Mention légale', footer.internalNotice]));
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

/**
 * Encode une chaîne en séquence compatible WinAnsiEncoding pour PDF 1.4 sans police externe.
 */
function escapePdfText(input: string): string {
  const sanitized = String(input ?? '')
    .replace(/\u202f|\u00a0/g, ' ')
    .replace(/[«»]/g, '"')
    .replace(/…/g, '...')
    .replace(/—|–/g, '-')
    .replace(/→/g, '->')
    .replace(/↔/g, '<->')
    .replace(/’/g, "'")
    .replace(/•/g, '*');

  let result = '';
  for (let i = 0; i < sanitized.length; i += 1) {
    const ch = sanitized[i];
    const code = sanitized.charCodeAt(i);
    if (ch === '\\' || ch === '(' || ch === ')') {
      result += `\\${ch}`;
    } else if (code >= 32 && code <= 126) {
      result += ch;
    } else if (code >= 160 && code <= 255) {
      result += `\\${code.toString(8).padStart(3, '0')}`;
    } else {
      result += '?';
    }
  }
  return result;
}

function wrapTextLines(text: string, maxChars: number): string[] {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [''];
  const words = clean.split(' ');
  const out: string[] = [];
  let current = '';
  for (const word of words) {
    if (!current) {
      if (word.length <= maxChars) {
        current = word;
      } else {
        out.push(word.slice(0, maxChars));
        current = word.slice(maxChars);
      }
      continue;
    }
    if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      out.push(current);
      current = word.length > maxChars ? word.slice(0, maxChars) : word;
    }
  }
  if (current) out.push(current);
  return out;
}

/**
 * Construit un document PDF 1.4 multi-pages (format A4 portrait, zéro dépendance)
 * respectant le socle commun des rapports administratifs et financiers Goma.
 */
export function buildAdminReportPdfBytes(
  report: AdminDocumentReport,
): Uint8Array {
  const pages: string[][] = [];
  let currentLines: string[] = [];
  let cursorY = 788;
  const pageWidth = 595;
  const leftX = 36;
  const contentWidth = 523;
  const minCursorY = 66;

  const startNewPage = (isFirst: boolean) => {
    currentLines = [];
    pages.push(currentLines);
    if (isFirst) {
      currentLines.push(`0.96 0.94 0.91 rg ${leftX} 736 ${contentWidth} 72 re f`);
      currentLines.push(`0.66 0.32 0.23 RG 1.4 w ${leftX} 736 m 559 736 l S`);
      currentLines.push(
        `BT /F2 14 Tf 0.10 0.07 0.05 rg 1 0 0 1 46 786 Tm (${escapePdfText('GOMA · ADMINISTRATION & FINANCE')}) Tj ET`,
      );
      currentLines.push(
        `BT /F2 9.5 Tf 0.66 0.32 0.23 rg 1 0 0 1 46 770 Tm (${escapePdfText(report.header.title)}) Tj ET`,
      );
      currentLines.push(
        `BT /F1 8.5 Tf 0.28 0.24 0.20 rg 1 0 0 1 46 755 Tm (${escapePdfText(`Réf. ${report.header.generationRef} · ${report.header.period.label}`)}) Tj ET`,
      );
      currentLines.push(
        `BT /F1 8 Tf 0.35 0.30 0.26 rg 1 0 0 1 46 742 Tm (${escapePdfText(`Émis le ${report.header.generatedAt.slice(0, 16).replace('T', ' ')} · Fuseau : ${report.header.timezone} · Devise : ${report.header.currency}`)}) Tj ET`,
      );
      cursorY = 716;
    } else {
      currentLines.push(
        `BT /F2 9 Tf 0.28 0.24 0.20 rg 1 0 0 1 ${leftX} 808 Tm (${escapePdfText(`GOMA · ${report.header.title} (${report.header.generationRef})`)}) Tj ET`,
      );
      currentLines.push(`0.82 0.78 0.72 RG 0.6 w ${leftX} 798 m 559 798 l S`);
      cursorY = 780;
    }
  };

  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < minCursorY) {
      startNewPage(false);
    }
  };

  const pushTextLine = (
    text: string,
    opts?: {
      x?: number;
      size?: number;
      font?: 'F1' | 'F2';
      gray?: number;
      lineGap?: number;
    },
  ) => {
    const size = opts?.size ?? 8.5;
    const gap = opts?.lineGap ?? size + 3.5;
    ensureSpace(gap);
    const x = opts?.x ?? leftX;
    const font = opts?.font ?? 'F1';
    const gray = opts?.gray ?? 0.12;
    currentLines.push(
      `BT /${font} ${size} Tf ${gray.toFixed(2)} g 1 0 0 1 ${x} ${cursorY} Tm (${escapePdfText(text)}) Tj ET`,
    );
    cursorY -= gap;
  };

  const pushWrappedBlock = (
    text: string,
    opts?: {
      maxChars?: number;
      x?: number;
      size?: number;
      font?: 'F1' | 'F2';
      gray?: number;
    },
  ) => {
    const lines = wrapTextLines(text, opts?.maxChars ?? 98);
    for (const ln of lines) {
      pushTextLine(ln, {
        x: opts?.x,
        size: opts?.size ?? 8.5,
        font: opts?.font ?? 'F1',
        gray: opts?.gray ?? 0.2,
      });
    }
  };

  const pushSectionTitle = (title: string) => {
    ensureSpace(24);
    cursorY -= 4;
    currentLines.push(`0.94 0.91 0.86 rg ${leftX} ${cursorY - 4} ${contentWidth} 16 re f`);
    currentLines.push(
      `BT /F2 9 Tf 0.10 0.07 0.05 rg 1 0 0 1 ${leftX + 6} ${cursorY} Tm (${escapePdfText(title)}) Tj ET`,
    );
    cursorY -= 18;
  };

  startNewPage(true);

  // Périmètre, PII & sources
  pushWrappedBlock(
    `Périmètre : ${report.header.scopeDisclaimer} | Sources : ${report.header.sourcesUsed.join(', ')} | Données personnelles : ${report.header.piiMode === 'authorized_lvl0_1' ? 'complètes (niveau 0-1)' : 'masquées (niveau 2-5)'}`,
    { maxChars: 102, size: 8, gray: 0.28 },
  );
  cursorY -= 4;

  // Indicateurs clés
  pushSectionTitle('1. Synthèse des indicateurs');
  for (const kpi of report.summary.kpis) {
    const line = `${kpi.label} : ${kpi.value}${kpi.helper ? ` (${kpi.helper})` : ''}`;
    pushWrappedBlock(line, { maxChars: 96, size: 8.5, font: 'F2', gray: 0.12 });
  }
  for (const tot of report.summary.totalsByCurrency) {
    pushTextLine(`Total [${tot.currency}] ${tot.label} : ${tot.formatted}`, {
      size: 8.5,
      gray: 0.2,
    });
  }

  // Sections secondaires
  for (const section of report.sections) {
    pushSectionTitle(section.title);
    if (section.description) {
      pushWrappedBlock(section.description, { maxChars: 100, size: 7.5, gray: 0.35 });
    }
    if (section.rows.length === 0) {
      pushTextLine(section.emptyMessage ?? 'Aucune donnée sur cette section.', {
        size: 8,
        gray: 0.35,
      });
      continue;
    }
    for (let i = 0; i < section.rows.length; i += 1) {
      const r = section.rows[i];
      const formattedPairs = section.columns
        .map((col, idx) => `${col}: ${r[idx] ?? 'N/D'}`)
        .join(' | ');
      pushWrappedBlock(`${i + 1}. ${formattedPairs}`, {
        maxChars: 100,
        size: 7.8,
        gray: 0.14,
      });
      ensureSpace(4);
      currentLines.push(`0.89 0.86 0.81 RG 0.4 w ${leftX} ${cursorY + 2} m 559 ${cursorY + 2} l S`);
      cursorY -= 3;
    }
  }

  // Registre détaillé
  pushSectionTitle(`Registre détaillé (${report.rows.length} ligne(s))`);
  if (report.rows.length === 0) {
    pushWrappedBlock(
      report.footer.emptyStateMessage ??
        'Aucune opération enregistrée sur cette période.',
      { maxChars: 96, size: 8.5, gray: 0.3 },
    );
  } else {
    for (let i = 0; i < report.rows.length; i += 1) {
      const row = report.rows[i];
      const summaryLine = report.columns
        .map((col, idx) => `${col}: ${row[idx] ?? 'N/D'}`)
        .join(' · ');
      pushWrappedBlock(`#${i + 1} — ${summaryLine}`, {
        maxChars: 102,
        size: 7.6,
        gray: 0.12,
      });
      ensureSpace(4);
      currentLines.push(`0.90 0.87 0.82 RG 0.4 w ${leftX} ${cursorY + 2} m 559 ${cursorY + 2} l S`);
      cursorY -= 3;
    }
  }

  // Anomalies
  if (report.anomalies.length > 0) {
    pushSectionTitle(`Anomalies et écarts à examiner (${report.anomalies.length})`);
    for (const a of report.anomalies) {
      pushWrappedBlock(
        `[${a.severity.toUpperCase()} · ${a.code}] (${a.reference}) ${a.message}`,
        { maxChars: 100, size: 8, gray: 0.18 },
      );
    }
  }

  // Ajouter pied de page paginé sur toutes les pages
  const totalPages = pages.length;
  for (let p = 0; p < totalPages; p += 1) {
    const pageLines = pages[p];
    pageLines.push(`0.82 0.78 0.72 RG 0.6 w ${leftX} 44 m 559 44 l S`);
    pageLines.push(
      `BT /F1 7.5 Tf 0.42 0.38 0.34 rg 1 0 0 1 ${leftX} 31 Tm (${escapePdfText(report.footer.internalNotice)}) Tj ET`,
    );
    pageLines.push(
      `BT /F2 8 Tf 0.25 0.20 0.16 rg 1 0 0 1 ${pageWidth - 95} 31 Tm (${escapePdfText(`Page ${p + 1} / ${totalPages}`)}) Tj ET`,
    );
  }

  const encoder = new TextEncoder();
  const objects: string[] = [];
  // Obj 1 = Catalog, Obj 2 = Pages, Obj 3 = Font F1, Obj 4 = Font F2, then pairs of (Page, Content)
  const pageObjectIds: number[] = [];
  let nextId = 5;
  for (let p = 0; p < totalPages; p += 1) {
    pageObjectIds.push(nextId);
    nextId += 2;
  }

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>\nendobj\n`,
  );
  objects.push(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>\nendobj\n',
  );
  objects.push(
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>\nendobj\n',
  );

  for (let p = 0; p < totalPages; p += 1) {
    const pageObjId = pageObjectIds[p];
    const contentObjId = pageObjId + 1;
    const streamContent = pages[p].join('\n');
    const streamBytes = encoder.encode(streamContent);
    objects.push(
      `${pageObjId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjId} 0 R >>\nendobj\n`,
    );
    objects.push(
      `${contentObjId} 0 obj\n<< /Length ${streamBytes.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    );
  }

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

export function downloadAdminReportCsv(report: AdminDocumentReport): void {
  const csv = buildAdminReportCsv(report);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${report.header.generationRef}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadAdminReportPdf(report: AdminDocumentReport): void {
  const bytes = buildAdminReportPdfBytes(report);
  const blob = new Blob([bytes as unknown as BlobPart], {
    type: 'application/pdf',
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${report.header.generationRef}.pdf`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
