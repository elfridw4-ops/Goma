import { useState } from 'react';
import {
  AlertCircle,
  Heart,
  Loader2,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { AUTH_LOOKBOOK_IMAGE } from '../../data/catalog';
import { GomaMarkIcon, GoogleLogoIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';

interface MarketLoginViewProps {
  pendingGuestFavoritesCount: number;
  onLoginGoogle: (rememberMe: boolean) => Promise<void>;
  onContinueWithoutAccount: () => void;
}

function mapFirebaseAuthError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code)
      : '';

  if (code === 'auth/popup-closed-by-user') {
    return 'Fenêtre de connexion fermée avant validation.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Votre navigateur a bloqué la fenêtre Google. Autorisez les popups pour ce site et réessayez.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Connexion réseau indisponible. Vérifiez votre accès internet et réessayez.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Ce domaine n’est pas encore autorisé dans Firebase Authentication.';
  }
  return 'Impossible de finaliser la connexion Google. Réessayez dans un instant.';
}

export function MarketLoginView({
  pendingGuestFavoritesCount,
  onLoginGoogle,
  onContinueWithoutAccount,
}: MarketLoginViewProps) {
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleClick = async () => {
    if (loading) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMessage(
        'Connexion Internet requise pour ouvrir Google Sign-In. Vous pouvez continuer à parcourir le catalogue, vos favoris et votre panier hors connexion.',
      );
      return;
    }
    setErrorMessage(null);
    setLoading(true);
    try {
      await onLoginGoogle(rememberMe);
    } catch (err) {
      setErrorMessage(mapFirebaseAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1120px] px-4 sm:px-6 py-6 sm:py-10 pb-28 md:pb-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-border bg-bg-surface-1 shadow-md items-stretch">
        {/* Left Editorial Lookbook Panel (intentionnellement sombre sur photographie) */}
        <div className="lg:col-span-5 relative min-h-[240px] sm:min-h-[300px] lg:min-h-[580px] bg-[#2B211B] overflow-hidden flex flex-col justify-between p-6 sm:p-8 text-[#FBF7EF]">
          <ResilientImage
            src={AUTH_LOOKBOOK_IMAGE}
            priority
            sizes="(max-width: 1023px) 100vw, 42vw"
            alt="Atelier Delano Collection à Cotonou — sélection Argile et Moutarde"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#1A120D] via-[#2B211B]/60 to-[#2B211B]/40"
          />

          <div className="relative z-10 flex items-center gap-2.5">
            <GomaMarkIcon className="w-7 h-7 shrink-0" />
            <span
              translate="no"
              className="font-display text-lg font-bold tracking-tight text-[#FBF7EF]"
            >
              Goma · Delano Collection
            </span>
          </div>

          <div className="relative z-10 space-y-5 mt-8">
            <div className="space-y-2">
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[#D4A574]">
                Espace Membre Bénin
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold leading-tight [text-wrap:balance]">
                Retrouvez vos pièces, vos favoris et vos commandes en 48 h.
              </h2>
            </div>

            <ul className="space-y-2.5 text-xs sm:text-sm text-[#F2E9DA] font-body">
              <li className="flex items-center gap-2.5">
                <Heart className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                <span>Synchronisation cloud de vos favoris locaux</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                <span>Livraison suivie à Cotonou, Calavi &amp; Porto-Novo</span>
              </li>
              <li className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                <span>
                  Paiement sécurisé <span translate="no">FedaPay</span> (
                  <span translate="no">MTN Money</span>,{' '}
                  <span translate="no">Moov Money</span>, Carte)
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* Right Firebase Google Auth Card */}
        <div className="lg:col-span-7 p-6 sm:p-10 lg:p-12 flex flex-col justify-center bg-bg-surface-1">
          <div className="mx-auto w-full max-w-md space-y-6">
            <div>
              <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary mb-1">
                Authentification sécurisée
              </p>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
                Connexion à votre espace <span translate="no">Goma</span>
              </h1>
              <p className="font-body text-sm text-text-medium mt-1.5">
                Connectez-vous en un clic avec votre compte Google vérifié pour passer commande, synchroniser vos favoris ou demander l’ouverture d’une boutique vendeur.
              </p>
            </div>

            {pendingGuestFavoritesCount > 0 && (
              <div
                data-testid="pending-favorites-sync-notice"
                className="rounded-xl border border-primary/40 bg-bg-surface-2 px-4 py-3 flex items-start gap-3"
              >
                <Sparkles
                  className="w-4 h-4 text-secondary dark:text-primary shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="font-body text-xs leading-relaxed text-text-high">
                  <strong>
                    {pendingGuestFavoritesCount}{' '}
                    {pendingGuestFavoritesCount > 1
                      ? 'favoris enregistrés localement'
                      : 'favori enregistré localement'}
                  </strong>{' '}
                  : ils seront automatiquement synchronisés sur votre compte Firebase dès validation.
                </p>
              </div>
            )}

            {errorMessage && (
              <div
                role="alert"
                aria-live="polite"
                className="rounded-xl border border-error/35 bg-error/10 px-4 py-3 flex items-start gap-2.5 text-xs text-error"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="space-y-4">
              <button
                type="button"
                disabled={loading}
                aria-busy={loading}
                onClick={handleGoogleClick}
                className="w-full min-h-[44px] rounded-xl border border-border bg-bg-surface-2 px-4 py-3.5 text-sm font-display font-bold text-text-high hover:border-primary hover:bg-bg-surface-1 active:scale-[0.98] disabled:opacity-60 transition-[background-color,border-color,transform] duration-150 flex items-center justify-center gap-3 shadow-sm cursor-pointer"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-secondary" aria-hidden="true" />
                ) : (
                  <GoogleLogoIcon className="w-[18px] h-[18px] shrink-0" />
                )}
                <span>
                  {loading
                    ? 'Ouverture de Google Sign-In…'
                    : 'Continuer avec Google'}
                </span>
              </button>

              <label className="inline-flex items-center gap-2.5 min-h-[44px] py-2 text-xs text-text-medium cursor-pointer">
                <input
                  name="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-5 h-5 accent-primary rounded cursor-pointer"
                />
                <span>Maintenir ma session ouverte sur cet appareil</span>
              </label>
            </div>

            <div className="rounded-xl border border-border bg-bg-surface-2 p-4 space-y-1.5 text-xs text-text-medium">
              <p className="font-display font-bold text-text-high">
                Protection de vos données (APDP · Bénin)
              </p>
              <p className="font-body leading-relaxed">
                Votre e-mail et votre numéro de livraison restent privés et ne sont jamais exposés dans le catalogue public. La connexion par SMS/téléphone direct n’est pas activée afin de garantir l’intégrité des comptes.
              </p>
            </div>

            <div className="text-center pt-2 border-t border-border">
              <button
                type="button"
                onClick={onContinueWithoutAccount}
                className="min-h-[44px] px-3 font-display text-xs font-semibold text-text-medium underline underline-offset-4 hover:text-text-high cursor-pointer"
              >
                Parcourir la marketplace sans compte
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
