import { ArrowRight, Moon, Sun } from 'lucide-react';
import { useTheme } from '../utils/useTheme';
import { PWAInstallButton } from './pwa/PWAInstallButton';

interface ConversionFooterProps {
  onEnterMarketplace: () => void;
}

export function ConversionFooter({ onEnterMarketplace }: ConversionFooterProps) {
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <footer className="bg-[#2B211B] dark:bg-bg-surface-1 dark:border-t dark:border-border text-[#FBF7EF] py-14 sm:py-16">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-12 border-b border-[#F2E9DA]/15 dark:border-border">
          <div className="max-w-lg">
            <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-[#FBF7EF] mb-2">
              Entrez sur la marketplace <span translate="no">Goma</span>.
            </h2>
            <p className="font-body text-sm sm:text-base text-[#F2E9DA]/85">
              Parcourez les pièces neuves de créateurs béninois, la friperie
              sélectionnée au premier choix et les points relais en FCFA.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onEnterMarketplace}
              className="inline-flex items-center gap-2 rounded-[var(--radius-button)] bg-primary px-5 py-3 text-sm font-display font-semibold text-[#2B211B] whitespace-nowrap hover:bg-accent active:scale-[0.97] transition-[background-color,transform] duration-150 cursor-pointer"
            >
              <span>Accéder à la marketplace</span>
              <ArrowRight className="w-4 h-4 stroke-[2]" aria-hidden="true" />
            </button>

            <a
              href="#accueil"
              className="inline-flex items-center rounded-[var(--radius-button)] border border-[#F2E9DA]/30 px-5 py-3 text-sm font-display font-semibold text-[#FBF7EF] whitespace-nowrap hover:border-accent transition-colors"
            >
              <span>Haut de la vitrine</span>
            </a>
          </div>
        </div>

        <div className="pt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#F2E9DA]/75">
          <p className="font-body">
            <strong
              translate="no"
              className="font-display text-sm text-[#FBF7EF] mr-2"
            >
              Goma
            </strong>
            © 2026 <span translate="no">Goma</span> — Marketplace mode propulsée par{' '}
            <span translate="no">Delano Collection</span>.
          </p>

          <div className="flex flex-wrap items-center gap-5">
            <a href="#univers" className="hover:text-[#FBF7EF] transition-colors">
              Univers
            </a>
            <a href="#parcours" className="hover:text-[#FBF7EF] transition-colors">
              Parcours
            </a>
            <a href="#boutiques" className="hover:text-[#FBF7EF] transition-colors">
              Maisons
            </a>
            <span className="font-mono-tabular text-[#D4A574]">Français · FCFA</span>
          </div>
        </div>

        <div className="pt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#F2E9DA]/10 dark:border-border mt-6 text-xs text-[#F2E9DA]/75">
          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton variant="footer" className="text-[#F2E9DA]/85 hover:text-[#FBF7EF]" />
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 font-body text-xs text-[#F2E9DA]/85 hover:text-[#FBF7EF] transition-colors cursor-pointer"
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
          <span className="font-body text-[11px]">
            Cotonou · Abomey-Calavi · Porto-Novo · Ouidah · Parakou
          </span>
        </div>
      </div>
    </footer>
  );
}
