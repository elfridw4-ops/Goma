import { useCallback, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { useModalAccessibility } from '../../utils/useModalAccessibility';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  className?: string;
  variant?: 'pill' | 'header' | 'footer' | 'account';
}

export function PWAInstallButton({
  className = '',
  variant = 'pill',
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  const closeGuide = useCallback(() => setShowGuide(false), []);
  useModalAccessibility(showGuide, closeGuide, closeBtnRef);

  if (isInstalled) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      const success = await install();
      if (!success) {
        setShowGuide(true);
      }
    } else {
      setShowGuide(true);
    }
  };

  const getButtonText = () => {
    if (variant === 'header') {
      return 'App Goma';
    }
    if (variant === 'account') {
      return 'Ajouter à l’écran d’accueil';
    }
    if (variant === 'footer') {
      return 'Ajouter à l’écran d’accueil';
    }
    return 'Installer l’app';
  };

  const hasCustomDisplay = /\b(?:[a-z]+:)?(?:hidden|block|inline-block|flex|inline-flex|grid)\b/.test(
    className,
  );

  const renderButton = () => {
    if (variant === 'account') {
      return (
        <button
          type="button"
          onClick={() => void handleAction()}
          className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-[var(--radius-button)] bg-text-high px-4 py-3 text-xs font-display font-bold text-bg-surface-1 hover:opacity-90 active:scale-[0.97] transition-[opacity,transform] duration-150 ease-out cursor-pointer ${className}`}
        >
          {isIOS ? (
            <Smartphone className="w-4 h-4 text-primary" aria-hidden="true" />
          ) : (
            <Download className="w-4 h-4 text-primary" aria-hidden="true" />
          )}
          <span>{getButtonText()}</span>
        </button>
      );
    }

    if (variant === 'footer') {
      return (
        <button
          type="button"
          onClick={() => void handleAction()}
          className={`min-h-[44px] sm:min-h-0 inline-flex items-center gap-1.5 font-body text-xs text-[#F2E9DA]/85 hover:text-[#FBF7EF] transition-colors duration-150 ease-out cursor-pointer ${className}`}
        >
          <Download className="w-3.5 h-3.5 text-[#D4A574]" aria-hidden="true" />
          <span>{getButtonText()}</span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => void handleAction()}
        className={`${hasCustomDisplay ? '' : 'inline-flex '}items-center gap-1.5 rounded-[var(--radius-button)] border border-border bg-bg-surface-1 px-3 py-1.5 text-xs font-display font-semibold text-text-high hover:border-primary active:scale-[0.97] transition-[border-color,transform] duration-150 ease-out cursor-pointer ${className}`}
      >
        <Download className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
        <span>{getButtonText()}</span>
      </button>
    );
  };

  return (
    <>
      {renderButton()}

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-guide-title"
            onClick={closeGuide}
            className="fixed inset-0 z-[300] glass-surface-toast flex items-center justify-center p-4 cursor-pointer"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-[var(--radius-modal)] bg-bg-surface-1 p-6 shadow-layer-lg border border-border space-y-4 cursor-default"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#2B211B] border border-[#453528] flex items-center justify-center text-[#F2E9DA]">
                    <Smartphone className="w-4 h-4 text-[#D4A574]" aria-hidden="true" />
                  </div>
                  <h3
                    id="pwa-guide-title"
                    className="font-display text-base font-bold text-text-high"
                  >
                    Ajouter <span translate="no">Goma</span> à l’écran d’accueil
                  </h3>
                </div>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeGuide}
                  aria-label="Fermer le guide d’installation"
                  className="w-11 h-11 sm:w-9 sm:h-9 rounded-lg inline-flex items-center justify-center text-text-medium hover:text-text-high hover:bg-bg-surface-2 transition-colors duration-150 cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <div className="space-y-3 font-body text-sm text-text-medium">
                {isIOS ? (
                  <>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-bg-surface-2 text-text-high font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <p>
                        Touchez le bouton <strong>Partager</strong>{' '}
                        <Share className="inline w-3.5 h-3.5 text-secondary mx-0.5" aria-hidden="true" />{' '}
                        dans la barre Safari.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-bg-surface-2 text-text-high font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <p>
                        Faites défiler puis touchez{' '}
                        <strong>«{'\u00A0'}Sur l’écran d’accueil{'\u00A0'}»</strong>.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-bg-surface-2 text-text-high font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <p>
                        Touchez <strong>Ajouter</strong> en haut à droite pour profiter d’un accès direct plein écran.
                      </p>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-bg-surface-2 text-text-high font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        1
                      </span>
                      <p>
                        Ouvrez le menu de votre navigateur (icône <strong>⋮</strong> en haut à droite ou menu de partage).
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-bg-surface-2 text-text-high font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        2
                      </span>
                      <p>
                        Sélectionnez <strong>«{'\u00A0'}Ajouter à l’écran d’accueil{'\u00A0'}»</strong> ou <strong>«{'\u00A0'}Installer{'\u00A0'}»</strong>.
                      </p>
                    </div>
                    <div className="flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-bg-surface-2 text-text-high font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                        3
                      </span>
                      <p>
                        Profitez d’un accès direct plein écran, rapide et disponible hors ligne.
                      </p>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={closeGuide}
                data-testid="pwa-guide-close-btn"
                className="w-full min-h-[44px] rounded-[var(--radius-button)] bg-text-high py-2.5 text-xs font-display font-bold text-bg-surface-1 hover:opacity-90 active:scale-[0.97] transition-[opacity,transform] duration-150 ease-out cursor-pointer"
              >
                Compris
              </button>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
