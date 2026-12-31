import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Download,
  FileSpreadsheet,
  FileText,
  Filter,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { marketplaceService } from '../../services/marketplaceService';
import type {
  AdminDocumentReport,
  AdminReportType,
  PaymentMethod,
  Shop,
  UserSession,
} from '../../types/marketplace';
import {
  ADMIN_REPORT_DEFINITIONS,
  formatPortoNovoDateTime,
  toPortoNovoDateKey,
} from '../../utils/adminReports';
import {
  downloadAdminReportCsv,
  downloadAdminReportPdf,
} from '../../utils/adminReportExport';

interface AdminReportsPanelProps {
  session: UserSession;
  shops: Shop[];
  onAfterAuditAction?: () => Promise<void> | void;
}

export function AdminReportsPanel({
  session,
  shops,
  onAfterAuditAction,
}: AdminReportsPanelProps) {
  const todayKey = useMemo(() => toPortoNovoDateKey(new Date()), []);
  const defaultStartKey = useMemo(
    () => toPortoNovoDateKey(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000)),
    [],
  );

  const [documentType, setDocumentType] =
    useState<AdminReportType>('daily_transactions');
  const [singleDate, setSingleDate] = useState<string>(todayKey);
  const [startDate, setStartDate] = useState<string>(defaultStartKey);
  const [endDate, setEndDate] = useState<string>(todayKey);
  const [shopId, setShopId] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | 'all'>(
    'all',
  );

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState<'pdf' | 'csv' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<AdminDocumentReport | null>(null);

  const activeDef = useMemo(
    () =>
      ADMIN_REPORT_DEFINITIONS.find((d) => d.type === documentType) ??
      ADMIN_REPORT_DEFINITIONS[0],
    [documentType],
  );

  const generateNow = useCallback(
    async (overrideType?: AdminReportType) => {
      const targetType = overrideType ?? documentType;
      const targetDef =
        ADMIN_REPORT_DEFINITIONS.find((d) => d.type === targetType) ??
        ADMIN_REPORT_DEFINITIONS[0];

      setLoading(true);
      setErrorMsg(null);
      try {
        const generated = await marketplaceService.adminGenerateReport({
          documentType: targetType,
          ...(targetDef.mode === 'single_day'
            ? { date: singleDate }
            : { startDate, endDate }),
          ...(targetDef.supportsShopFilter && shopId ? { shopId } : {}),
          ...(targetDef.supportsPaymentMethodFilter
            ? { paymentMethod }
            : {}),
        });
        setReport(generated);
        if (onAfterAuditAction) {
          void onAfterAuditAction();
        }
      } catch (err) {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Impossible de générer ce document administratif.',
        );
      } finally {
        setLoading(false);
      }
    },
    [
      documentType,
      endDate,
      onAfterAuditAction,
      paymentMethod,
      shopId,
      singleDate,
      startDate,
    ],
  );

  useEffect(() => {
    void generateNow(documentType);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentType]);

  const handleExport = async (format: 'pdf' | 'csv') => {
    if (!report) return;
    setExporting(format);
    try {
      if (format === 'pdf') {
        downloadAdminReportPdf(report);
      } else {
        downloadAdminReportCsv(report);
      }
      await marketplaceService.adminLogReportExport({
        documentType: report.header.documentType,
        format,
        generationRef: report.header.generationRef,
        periodLabel: report.header.period.label,
      });
      if (onAfterAuditAction) {
        void onAfterAuditAction();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Export impossible pour le moment.',
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-reports-panel">
      {/* Sélecteur des 6 documents administratifs & financiers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {ADMIN_REPORT_DEFINITIONS.map((def) => {
          const active = def.type === documentType;
          return (
            <button
              key={def.type}
              type="button"
              data-testid={`report-type-${def.type}`}
              onClick={() => setDocumentType(def.type)}
              className={`text-left rounded-xl border p-4 transition-all cursor-pointer ${
                active
                  ? 'bg-[#1A120D] text-[#FBF7EF] border-[#C08A2E] shadow-sm'
                  : 'bg-bg-surface-1 border-border text-text-high hover:border-secondary'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span
                  className={`font-display text-xs font-bold ${
                    active ? 'text-[#D4A574]' : 'text-secondary dark:text-primary'
                  }`}
                >
                  {def.shortLabel}
                </span>
                <span
                  className={`font-mono-tabular text-[10px] px-2 py-0.5 rounded-md ${
                    active
                      ? 'bg-[#2B211B] text-[#F2E9DA]'
                      : 'bg-bg-surface-2 text-text-medium'
                  }`}
                >
                  {def.mode === 'single_day' ? 'Journalier' : 'Période'}
                </span>
              </div>
              <p
                className={`font-body text-xs leading-relaxed ${
                  active ? 'text-[#F2E9DA]/85' : 'text-text-medium'
                }`}
              >
                {def.description}
              </p>
            </button>
          );
        })}
      </div>

      {/* Barre de paramètres & déclenchement */}
      <div className="rounded-xl border border-border bg-bg-surface-1 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 flex-1">
            {activeDef.mode === 'single_day' ? (
              <label className="block space-y-1">
                <span className="flex items-center gap-1.5 font-display text-[11px] font-semibold text-text-medium">
                  <Calendar className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  <span>Date ciblée (UTC+1)</span>
                </span>
                <input
                  type="date"
                  value={singleDate}
                  onChange={(e) => setSingleDate(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs font-mono-tabular text-text-high"
                />
              </label>
            ) : (
              <>
                <label className="block space-y-1">
                  <span className="flex items-center gap-1.5 font-display text-[11px] font-semibold text-text-medium">
                    <Calendar className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                    <span>Date de début</span>
                  </span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs font-mono-tabular text-text-high"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="flex items-center gap-1.5 font-display text-[11px] font-semibold text-text-medium">
                    <Calendar className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                    <span>Date de fin</span>
                  </span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs font-mono-tabular text-text-high"
                  />
                </label>
              </>
            )}

            {activeDef.supportsShopFilter && (
              <label className="block space-y-1">
                <span className="flex items-center gap-1.5 font-display text-[11px] font-semibold text-text-medium">
                  <Filter className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  <span>Revendeur / boutique</span>
                </span>
                <select
                  value={shopId}
                  onChange={(e) => setShopId(e.target.value)}
                  className="w-full min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs font-display text-text-high"
                >
                  <option value="">Toutes les boutiques</option>
                  {shops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.city})
                    </option>
                  ))}
                </select>
              </label>
            )}

            {activeDef.supportsPaymentMethodFilter && (
              <label className="block space-y-1">
                <span className="flex items-center gap-1.5 font-display text-[11px] font-semibold text-text-medium">
                  <Filter className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
                  <span>Moyen de paiement</span>
                </span>
                <select
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(e.target.value as PaymentMethod | 'all')
                  }
                  className="w-full min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3 py-2 text-base sm:text-xs font-display text-text-high"
                >
                  <option value="all">Tous les moyens</option>
                  <option value="mtn_money">MTN Mobile Money</option>
                  <option value="moov_money">Moov Mobile Money</option>
                  <option value="card">Carte bancaire</option>
                  <option value="cod">Paiement à la livraison</option>
                </select>
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void generateNow()}
              data-testid="generate-report-btn"
              className="inline-flex items-center justify-center gap-2 min-h-[42px] rounded-xl bg-[#C08A2E] px-4 py-2 text-xs font-display font-bold text-[#1A120D] hover:opacity-90 disabled:opacity-50 cursor-pointer"
            >
              {loading ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <FileText className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{loading ? 'Génération…' : 'Générer le document'}</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-[11px] text-text-medium">
          <span className="inline-flex items-center gap-1.5">
            {(session.permissionLevel ?? 5) <= 1 ? (
              <ShieldCheck className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-secondary" aria-hidden="true" />
            )}
            <span>
              {(session.permissionLevel ?? 5) <= 1
                ? `Habilitation Niveau ${session.permissionLevel ?? 0} : données complètes autorisées sur les champs audités.`
                : `Habilitation Niveau ${session.permissionLevel ?? 2} : identifiants personnels et coordonnées automatiquement masqués.`}
            </span>
          </span>
          <span className="font-mono-tabular">
            Fuseau : Africa/Porto-Novo (UTC+1) · Lecture seule
          </span>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl border border-error/35 bg-error/10 px-4 py-3 text-xs text-error"
        >
          {errorMsg}
        </div>
      )}

      {/* Document structuré généré */}
      {report && (
        <article
          data-testid="generated-report-document"
          className="rounded-2xl border border-border bg-bg-surface-1 shadow-sm overflow-hidden"
        >
          {/* En-tête officiel du document */}
          <div className="bg-[#1A120D] text-[#FBF7EF] p-5 sm:p-6 border-b border-[#3B2B22] flex flex-col lg:flex-row lg:items-start justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono-tabular text-[#D4A574]">
                <span className="uppercase tracking-wider font-bold">
                  {report.header.issuer} · DOCUMENT ADMINISTRATIF
                </span>
                <span>·</span>
                <span>{report.header.generationRef}</span>
              </div>
              <h2 className="font-display text-lg sm:text-xl font-bold text-[#FBF7EF] leading-snug">
                {report.header.title}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#F2E9DA]/80 font-mono-tabular pt-1">
                <span>Période : {report.header.period.label}</span>
                <span>
                  Généré le : {formatPortoNovoDateTime(report.header.generatedAt)} ({report.header.timezone})
                </span>
                <span>Devise : {report.header.currency}</span>
                <span>
                  PII :{' '}
                  {report.header.piiMode === 'authorized_lvl0_1'
                    ? 'Complètes (niv. 0-1)'
                    : 'Masquées (niv. 2-5)'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('pdf')}
                data-testid="export-report-pdf-btn"
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl bg-[#C08A2E] px-3.5 py-2 text-xs font-display font-bold text-[#1A120D] hover:opacity-90 disabled:opacity-50 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{exporting === 'pdf' ? 'Export…' : 'Exporter PDF'}</span>
              </button>
              <button
                type="button"
                disabled={exporting !== null}
                onClick={() => void handleExport('csv')}
                data-testid="export-report-csv-btn"
                className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-[#F2E9DA]/25 bg-[#2B211B] px-3.5 py-2 text-xs font-display font-semibold text-[#FBF7EF] hover:border-[#D4A574] disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#D4A574]" aria-hidden="true" />
                <span>{exporting === 'csv' ? 'Export…' : 'Exporter CSV'}</span>
              </button>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-6">
            {/* Avertissement de périmètre */}
            <div className="rounded-xl border border-[#C08A2E]/35 bg-bg-surface-2 px-4 py-3 text-xs text-text-high leading-relaxed">
              <strong className="font-display text-secondary dark:text-primary">
                Périmètre & Sources ({report.header.sourcesUsed.join(', ')}) :
              </strong>{' '}
              {report.header.scopeDisclaimer}
            </div>

            {/* Synthèse KPI */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {report.summary.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className={`rounded-xl border p-4 ${
                    kpi.tone === 'danger'
                      ? 'border-error/40 bg-error/8'
                      : kpi.tone === 'accent'
                        ? 'border-[#C08A2E]/45 bg-bg-surface-2'
                        : 'border-border bg-bg-surface-2/60'
                  }`}
                >
                  <p className="font-mono-tabular text-[10px] uppercase tracking-wider text-text-medium">
                    {kpi.label}
                  </p>
                  <p className="font-mono-tabular text-base sm:text-lg font-extrabold text-text-high mt-1">
                    {kpi.value}
                  </p>
                  {kpi.helper && (
                    <p className="text-[11px] text-text-medium mt-0.5">
                      {kpi.helper}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Totaux regroupés par devise */}
            {report.summary.totalsByCurrency.length > 0 && (
              <div className="flex flex-wrap gap-2.5">
                {report.summary.totalsByCurrency.map((t) => (
                  <div
                    key={`${t.currency}-${t.label}`}
                    className="rounded-lg border border-border bg-bg-surface-2 px-3 py-2 text-xs"
                  >
                    <span className="text-text-medium">{t.label} : </span>
                    <strong className="font-mono-tabular text-text-high">
                      {t.formatted}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            {/* Anomalies & écarts détectés */}
            {report.anomalies.length > 0 && (
              <div
                data-testid="report-anomalies-list"
                className="rounded-xl border border-error/35 bg-error/8 p-4 space-y-2"
              >
                <div className="flex items-center gap-2 font-display text-xs font-bold text-error">
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Anomalies et points d’examen ({report.anomalies.length})
                  </span>
                </div>
                <ul className="space-y-1.5 text-xs text-text-high">
                  {report.anomalies.map((a, idx) => (
                    <li key={`${a.code}-${a.reference}-${idx}`}>
                      <span className="font-mono-tabular font-bold text-error">
                        [{a.code}]
                      </span>{' '}
                      <span className="font-mono-tabular text-text-medium">
                        ({a.reference})
                      </span>{' '}
                      — {a.message}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Sections analytiques secondaires */}
            {report.sections.map((section) => (
              <section key={section.id} className="space-y-2.5">
                <div>
                  <h3 className="font-display text-sm font-bold text-text-high">
                    {section.title}
                  </h3>
                  {section.description && (
                    <p className="text-xs text-text-medium">
                      {section.description}
                    </p>
                  )}
                </div>
                {section.rows.length === 0 ? (
                  <div className="rounded-xl border border-border bg-bg-surface-2/60 px-4 py-3 text-xs text-text-medium">
                    {section.emptyMessage ?? 'Aucune donnée enregistrée.'}
                  </div>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-border">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#1A120D] text-[#FBF7EF]">
                          {section.columns.map((col) => (
                            <th
                              key={col}
                              className="px-3 py-2.5 font-display font-semibold whitespace-nowrap"
                            >
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {section.rows.map((r, rIdx) => (
                          <tr
                            key={rIdx}
                            className="bg-bg-surface-1 hover:bg-bg-surface-2/70"
                          >
                            {r.map((cell, cIdx) => (
                              <td
                                key={cIdx}
                                className="px-3 py-2 font-mono-tabular text-text-high whitespace-nowrap"
                              >
                                {cell}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            ))}

            {/* Table détaillée principale */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-text-high">
                  Registre détaillé ({report.footer.totalRows} ligne
                  {report.footer.totalRows > 1 ? 's' : ''})
                </h3>
              </div>

              {report.rows.length === 0 ? (
                <div
                  data-testid="report-empty-state"
                  className="rounded-xl border border-dashed border-border bg-bg-surface-2/50 px-5 py-8 text-center text-xs text-text-medium"
                >
                  {report.footer.emptyStateMessage ??
                    'Aucune opération enregistrée sur cette période.'}
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#1A120D] text-[#FBF7EF]">
                        {report.columns.map((col) => (
                          <th
                            key={col}
                            className="px-3 py-2.5 font-display font-semibold whitespace-nowrap"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {report.rows.map((r, rIdx) => (
                        <tr
                          key={rIdx}
                          className="bg-bg-surface-1 hover:bg-bg-surface-2/70"
                        >
                          {r.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-3 py-2 font-mono-tabular text-text-high whitespace-nowrap"
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Pied de document */}
            <div className="pt-3 border-t border-border text-[11px] text-text-medium flex flex-wrap items-center justify-between gap-2">
              <span>{report.footer.internalNotice}</span>
              <span className="font-mono-tabular">
                Réf. {report.header.generationRef}
              </span>
            </div>
          </div>
        </article>
      )}
    </div>
  );
}
