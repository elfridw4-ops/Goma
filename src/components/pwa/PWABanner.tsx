import { useEffect, useRef, useState } from 'react';
import { Download, RefreshCw, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

export function PWABanner() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem('goma_pwa_dismissed') === 'true';
    } catch {
      return false;
    }
  });
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const hadControllerRef = useRef(
    typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      Boolean(navigator.serviceWorker.controller),
  );

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    let isMounted = true;

    void navigator.serviceWorker.ready.then((registration) => {
      if (!isMounted) return;
      registration.addEventListener('updatefound', () => {
        const installingWorker = registration.installing;
        if (!installingWorker) return;
        installingWorker.addEventListener('statechange', () => {
          if (
            installingWorker.state === 'installed' &&
            navigator.serviceWorker.controller
          ) {
            setUpdateAvailable(true);
            try {
              localStorage.removeItem('goma_pwa_dismissed');
            } catch {
              // Ignore storage quota errors
            }
            setDismissed(false);
          }
        });
      });
    });

    let refreshing = false;
    const handleControllerChange = () => {
      // Ne pas recharger lors de la toute première prise de contrôle du Service Worker
      if (!hadControllerRef.current) {
        hadControllerRef.current = true;
        return;
      }
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    };

    navigator.serviceWorker.addEventListener(
      'controllerchange',
      handleControllerChange,
    );

    return () => {
      isMounted = false;
      navigator.serviceWorker.removeEventListener(
        'controllerchange',
        handleControllerChange,
      );
    };
  }, []);

  const handleDismiss = () => {
    try {
      localStorage.setItem('goma_pwa_dismissed', 'true');
    } catch {
      // Ignore storage quota errors
    }
    setDismissed(true);
    setUpdateAvailable(false);
    setShowIOSGuide(false);
  };

  const handleUpdateOrInstall = async () => {
    if (updateAvailable) {
      window.location.reload();
      return;
    }
    if (isIOS && !isInstallable) {
      setShowIOSGuide((prev) => !prev);
      return;
    }
    await install();
  };

  if (isInstalled || (dismissed && !updateAvailable)) {
    return null;
  }

  if (!isInstallable && !isIOS && !updateAvailable) {
    return null;
  }

  return (
    <aside
      aria-label="Installation de l'application Goma"
      data-testid="pwa-install-banner"
      className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:right-4 sm:max-w-md z-[200] rounded-2xl border border-[#C08A2E]/40 bg-[#2B211B] text-[#FDFCFB] p-4 shadow-layer-lg flex items-start gap-3.5 animate-in fade-in slide-in-from-bottom-4 duration-300"
    >
      <div className="w-10 h-10 rounded-xl bg-[#C08A2E] text-[#201F1C] flex items-center justify-center shrink-0 mt-0.5">
        {updateAvailable ? (
          <RefreshCw className="w-5 h-5 animate-spin" aria-hidden="true" />
        ) : isIOS ? (
          <Smartphone className="w-5 h-5" aria-hidden="true" />
        ) : (
          <Download className="w-5 h-5" aria-hidden="true" />
        )}
      </div>

      <div className="flex-1 min-w-0 space-y-1">
        <h3 className="font-display text-sm font-bold text-[#FDFCFB]">
          {updateAvailable
            ? 'Mise à jour disponible · Goma'
            : 'Ajouter Goma à l’écran d’accueil'}
        </h3>
        <p className="font-body text-xs text-[#F2E9DA]/90 leading-relaxed">
          {updateAvailable
            ? 'Une nouvelle version de Goma est disponible. Actualisez pour profiter des dernières améliorations.'
            : 'Profitez d’une expérience en plein écran ultra-rapide et consultable hors connexion.'}
        </p>

        {showIOSGuide && isIOS && !updateAvailable && (
          <div className="mt-2 rounded-xl border border-[#F2E9DA]/20 bg-black/25 p-2.5 text-xs text-[#F2E9DA] space-y-1">
            <p>
              1. Touchez <strong>Partager</strong>{' '}
              <Share className="inline w-3.5 h-3.5 text-[#C08A2E]" aria-hidden="true" />{' '}
              en bas de Safari.
            </p>
            <p>
              2. Choisissez <strong>« Sur l’écran d’accueil »</strong> puis{' '}
              <strong>Ajouter</strong>.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => void handleUpdateOrInstall()}
            className="rounded-lg bg-[#C08A2E] px-3.5 py-2 min-h-[38px] text-xs font-display font-bold text-[#201F1C] hover:bg-[#D4973B] active:scale-[0.97] transition-transform cursor-pointer"
          >
            {updateAvailable
              ? 'Mettre à jour maintenant'
              : isIOS
                ? showIOSGuide
                  ? 'Masquer le guide'
                  : 'Voir le guide d’installation'
                : 'Ajouter à l’écran d’accueil'}
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="rounded-lg border border-[#F2E9DA]/30 bg-transparent px-3 py-2 min-h-[38px] text-xs font-display font-semibold text-[#F2E9DA] hover:bg-white/10 active:scale-[0.97] transition-colors cursor-pointer"
          >
            Refuser / Plus tard
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label="Fermer la notification"
        className="text-[#F2E9DA]/70 hover:text-white p-1 rounded-lg cursor-pointer shrink-0"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
