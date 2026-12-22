import { MapPin, Moon, ShieldCheck, Sun } from 'lucide-react';
import { PAYMENT_METHOD_LABELS } from '../../utils/marketplaceLogic';
import { useTheme } from '../../utils/useTheme';
import { GomaMarkIcon, PaymentMethodIcon } from '../icons/BrandIcons';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

interface MarketFooterProps {
  onGoHome: () => void;
  onGoCatalogue: () => void;
  onGoBestSellers: () => void;
  onGoAccount: () => void;
  onGoVitrine: () => void;
}

export function MarketFooter({
  onGoHome,
  onGoCatalogue,
  onGoBestSellers,
  onGoAccount,
  onGoVitrine,
}: MarketFooterProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <footer className="mt-10 bg-[#1A120D] text-[#FBF7EF] border-t border-[#D4A574]/20 pb-24 md:pb-12 pt-12">
      <div className="mx-auto max-w-[1280px] px-4 sm:px-6 space-y-10">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10">
          {/* Colonne Marque */}
          <div className="md:col-span-5 space-y-3.5">
            <button
              type="button"
              translate="no"
              onClick={onGoHome}
              className="inline-flex items-center gap-2 font-display text-xl font-bold text-[#FBF7EF] hover:opacity-90 cursor-pointer"
            >
              <GomaMarkIcon className="w-6 h-6 shrink-0" />
              <span>Goma · Marketplace Bénin</span>
            </button>
            <p className="font-body text-sm text-[#F2E9DA]/80 max-w-md leading-relaxed">
              Marketplace béninoise dédiée à la mode neuve d’atelier et à la friperie premier choix vérifiée. Paiement sécurisé et remise en main propre ou point relais.
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-mono-tabular text-[#D4A574]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Cotonou · Calavi · Porto-Novo · Ouidah</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Boutiques vérifiées</span>
              </span>
            </div>
          </div>

          {/* Navigation */}
          <div className="md:col-span-3 space-y-3">
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#D4A574]">
              Navigation
            </p>
            <ul className="space-y-2 text-xs sm:text-sm font-body text-[#F2E9DA]/85">
              <li>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="hover:text-[#FBF7EF] transition-colors cursor-pointer"
                >
                  Accueil marketplace
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoCatalogue}
                  className="hover:text-[#FBF7EF] transition-colors cursor-pointer"
                >
                  Catalogue complet
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoBestSellers}
                  className="hover:text-[#FBF7EF] transition-colors cursor-pointer"
                >
                  Meilleures ventes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoAccount}
                  className="hover:text-[#FBF7EF] transition-colors cursor-pointer"
                >
                  Mon Dressing &amp; Commandes
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onGoVitrine}
                  className="text-[#D4A574] hover:text-[#FBF7EF] transition-colors cursor-pointer"
                >
                  À propos · Goma &amp; Delano Collection
                </button>
              </li>
            </ul>
          </div>

          {/* Paiements & Relais */}
          <div className="md:col-span-4 space-y-3">
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-wider text-[#D4A574]">
              Règlements &amp; Remise au Bénin
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(['mtn_money', 'moov_money', 'cod', 'card'] as const).map((method) => (
                <div
                  key={method}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#F2E9DA]/15 bg-[#2B211B]/70 px-2.5 py-2 text-xs font-display font-semibold text-[#FBF7EF]"
                >
                  <PaymentMethodIcon method={method} className="w-4 h-4 shrink-0" />
                  <span
                    translate={
                      method === 'mtn_money' || method === 'moov_money' ? 'no' : undefined
                    }
                    className="truncate"
                  >
                    {PAYMENT_METHOD_LABELS[method]}
                  </span>
                </div>
              ))}
            </div>
            <p className="font-body text-xs text-[#F2E9DA]/75 leading-relaxed">
              Retrait gratuit 0 F à Haie Vive, Akpakpa et Calavi UAC. Livraison offerte dès 25 000 F sur Cotonou &amp; Abomey-Calavi.
            </p>
          </div>
        </div>

        <div className="pt-6 border-t border-[#F2E9DA]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-[#F2E9DA]/75">
          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton
              variant="footer"
              className="text-[#F2E9DA]/90 hover:text-[#FBF7EF]"
            />
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 font-body text-xs text-[#F2E9DA]/90 hover:text-[#FBF7EF] transition-colors cursor-pointer"
            >
              {resolvedTheme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#D4A574]" aria-hidden="true" />
                  <span>Passer au thème clair</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#D4A574]" aria-hidden="true" />
                  <span>Passer au thème sombre</span>
                </>
              )}
            </button>
          </div>

          <p className="font-mono-tabular text-[11px] text-[#F2E9DA]/70">
            © 2026 <span translate="no">Goma</span> · Propulsé par{' '}
            <span translate="no">Delano Collection</span> · Bénin · FCFA
          </p>
        </div>
      </div>
    </footer>
  );
}
