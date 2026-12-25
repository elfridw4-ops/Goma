import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Download,
  FileText,
  Flag,
  HelpCircle,
  Lock,
  ScrollText,
  X,
} from 'lucide-react';
import type { UserSession } from '../../types/marketplace';
import { marketplaceService } from '../../services/marketplaceService';

export type SupportLegalSection =
  | 'report'
  | 'help'
  | 'terms'
  | 'privacy'
  | 'licenses';

interface SupportLegalSheetProps {
  section: SupportLegalSection | null;
  session: UserSession | null;
  onClose: () => void;
  onSignOut?: () => Promise<void>;
}

const SECTION_META: Record<
  SupportLegalSection,
  { title: string; subtitle: string; Icon: typeof HelpCircle }
> = {
  report: {
    title: 'Signaler un problème',
    subtitle: 'Remontez un dysfonctionnement ou une gêne constatée sur Goma.',
    Icon: Flag,
  },
  help: {
    title: 'Centre d’aide',
    subtitle: 'Guides pratiques, questions fréquentes et assistance.',
    Icon: HelpCircle,
  },
  terms: {
    title: 'Conditions d’utilisation',
    subtitle: 'Règles de fonctionnement de la plateforme Goma.',
    Icon: FileText,
  },
  privacy: {
    title: 'Politique de confidentialité',
    subtitle: 'Protection des données · Loi APDP Bénin.',
    Icon: Lock,
  },
  licenses: {
    title: 'Licences & mentions',
    subtitle: 'Mentions légales et crédits · Delano Collection.',
    Icon: ScrollText,
  },
};

export function SupportLegalSheet({
  section,
  session,
  onClose,
  onSignOut,
}: SupportLegalSheetProps) {
  const [reportText, setReportText] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [reportSubmitted, setReportSubmitted] = useState(false);

  const [gdprBusy, setGdprBusy] = useState<'export' | 'anonymize' | null>(null);
  const [gdprFeedback, setGdprFeedback] = useState<string | null>(null);
  const [confirmAnonymize, setConfirmAnonymize] = useState(false);

  useEffect(() => {
    setReportError(null);
    setReportSubmitted(false);
    setGdprFeedback(null);
    setConfirmAnonymize(false);
  }, [section]);

  useEffect(() => {
    if (!section) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [section, onClose]);

  if (!section) return null;

  const { title, subtitle, Icon } = SECTION_META[section];

  const handleReportSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (reportText.trim().length < 8) {
      setReportError('Décrivez brièvement le problème (8 caractères minimum).');
      return;
    }
    setReportError(null);
    setReportSubmitted(true);
    setReportText('');
  };

  return (
    <div
      className="fixed inset-0 z-[260] flex items-end sm:items-center justify-center bg-[#1A120D]/55 backdrop-blur-[2px] p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-legal-title"
        data-testid={`legal-sheet-${section}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg max-h-[88dvh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-border bg-bg-surface-1 shadow-xl overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Retour"
              className="w-8 h-8 rounded-full bg-bg-surface-2 flex items-center justify-center text-text-high hover:bg-border/60 shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              <h2
                id="support-legal-title"
                className="font-display text-base font-bold text-text-high truncate"
              >
                {title}
              </h2>
              <p className="font-body text-xs text-text-medium truncate">
                {subtitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 rounded-full flex items-center justify-center text-text-medium hover:text-text-high shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto px-5 py-6 space-y-5 flex-1">
          {section === 'report' ? (
            reportSubmitted ? (
              <div className="rounded-2xl border border-border bg-bg-surface-2 p-5 text-center space-y-2">
                <Flag className="w-6 h-6 text-primary mx-auto" aria-hidden="true" />
                <p className="font-display text-sm font-bold text-text-high">
                  Signalement enregistré
                </p>
                <p className="font-body text-xs text-text-medium">
                  Merci pour votre retour. L’équipe Goma analysera ce point prochainement.
                </p>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="report-issue-input"
                    className="block font-display text-xs font-semibold text-text-high"
                  >
                    Que s’est-il passé ?
                  </label>
                  <textarea
                    id="report-issue-input"
                    rows={4}
                    value={reportText}
                    onChange={(e) => setReportText(e.target.value)}
                    placeholder="Décrivez l’écran concerné et le problème rencontré…"
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-sm text-text-high placeholder:text-text-muted focus:border-primary focus:outline-none"
                  />
                  {reportError && (
                    <p role="alert" className="text-xs text-error">
                      {reportError}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  className="w-full min-h-[44px] rounded-xl bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] px-4 py-2.5 text-xs font-display font-bold hover:opacity-90 cursor-pointer"
                >
                  Envoyer le signalement
                </button>
              </form>
            )
          ) : (
            <div className="space-y-5">
              <div className="rounded-2xl border border-border bg-bg-surface-2/70 p-6 text-center space-y-2.5">
                <div className="w-10 h-10 rounded-full bg-bg-surface-1 border border-border flex items-center justify-center mx-auto text-primary">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <p className="font-display text-sm font-bold text-text-high">
                  Contenu en cours de rédaction
                </p>
                <p className="font-body text-xs text-text-medium max-w-sm mx-auto leading-relaxed">
                  Cet espace accueillera prochainement les textes officiels relatifs à « {title.toLowerCase()} » de la plateforme Goma.
                </p>
              </div>

              {section === 'privacy' && session && (
                <div className="space-y-3 pt-4 border-t border-border">
                  <div className="space-y-0.5">
                    <p className="font-display text-sm font-bold text-text-high">
                      Mes données personnelles
                    </p>
                    <p className="font-body text-xs text-text-medium">
                      Exportez votre archive JSON ou demandez l’anonymisation de votre compte.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={gdprBusy !== null}
                      onClick={async () => {
                        setGdprBusy('export');
                        setGdprFeedback(null);
                        try {
                          const data = await marketplaceService.exportMyGdprData();
                          const blob = new Blob([JSON.stringify(data, null, 2)], {
                            type: 'application/json',
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `goma-export-apdp-${new Date().toISOString().slice(0, 10)}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                          setGdprFeedback('Export JSON APDP téléchargé.');
                        } catch (err) {
                          setGdprFeedback(
                            err instanceof Error
                              ? err.message
                              : 'Échec de l’export APDP.',
                          );
                        } finally {
                          setGdprBusy(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 min-h-[40px] rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2 text-xs font-display font-semibold text-text-high hover:border-primary cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {gdprBusy === 'export'
                          ? 'Export…'
                          : 'Exporter mes données (JSON)'}
                      </span>
                    </button>

                    {!confirmAnonymize ? (
                      <button
                        type="button"
                        disabled={gdprBusy !== null}
                        onClick={() => setConfirmAnonymize(true)}
                        className="min-h-[40px] rounded-xl border border-error/35 px-3.5 py-2 text-xs font-display font-semibold text-error hover:bg-error/10 cursor-pointer"
                      >
                        Anonymiser mon compte…
                      </button>
                    ) : (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={gdprBusy !== null}
                          onClick={async () => {
                            setGdprBusy('anonymize');
                            setGdprFeedback(null);
                            try {
                              await marketplaceService.anonymizeMyAccount();
                              if (onSignOut) await onSignOut();
                              onClose();
                            } catch (err) {
                              setGdprFeedback(
                                err instanceof Error
                                  ? err.message
                                  : 'Impossible d’anonymiser ce compte.',
                              );
                              setConfirmAnonymize(false);
                            } finally {
                              setGdprBusy(null);
                            }
                          }}
                          className="min-h-[40px] rounded-xl bg-error px-3 py-2 text-xs font-display font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
                        >
                          Confirmer
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmAnonymize(false)}
                          className="min-h-[40px] rounded-xl border border-border px-3 py-2 text-xs font-display font-semibold text-text-medium cursor-pointer"
                        >
                          Annuler
                        </button>
                      </div>
                    )}
                  </div>
                  {gdprFeedback && (
                    <p role="status" aria-live="polite" className="text-xs text-secondary dark:text-primary">
                      {gdprFeedback}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
