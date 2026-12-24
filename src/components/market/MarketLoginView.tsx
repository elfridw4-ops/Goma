import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Heart,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Truck,
  User,
} from 'lucide-react';
import { AUTH_LOOKBOOK_IMAGE } from '../../data/catalog';
import { marketplaceService } from '../../services/marketplaceService';
import type { DevTestAccountDescriptor } from '../../utils/devTestAccounts';
import { GomaMarkIcon, GoogleLogoIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';

interface MarketLoginViewProps {
  pendingGuestFavoritesCount: number;
  hasGoogleOAuth: boolean;
  onLoginGoogle: (rememberMe: boolean) => Promise<void>;
  onLoginEmailPassword: (params: {
    email: string;
    password: string;
    rememberMe: boolean;
  }) => Promise<void>;
  onRegisterEmailPassword: (params: {
    email: string;
    password: string;
    fullName: string;
    city: string;
    rememberMe: boolean;
  }) => Promise<void>;
  onDevTestLogin?: (accountId: string) => Promise<void>;
  onContinueWithoutAccount: () => void;
}

function mapAuthError(err: unknown): string {
  const message =
    err instanceof Error ? err.message : String(err || '');
  if (!message) {
    return 'Impossible de finaliser la connexion. Réessayez dans un instant.';
  }
  if (message.toLowerCase().includes('verrouillé') || message.toLowerCase().includes('locked')) {
    return message;
  }
  if (message.toLowerCase().includes('fetch')) {
    return 'Serveur temporairement inaccessible. Vérifiez votre connexion internet.';
  }
  return message;
}

export function MarketLoginView({
  pendingGuestFavoritesCount,
  hasGoogleOAuth,
  onLoginGoogle,
  onLoginEmailPassword,
  onRegisterEmailPassword,
  onDevTestLogin,
  onContinueWithoutAccount,
}: MarketLoginViewProps) {
  const [authTab, setAuthTab] = useState<'login' | 'register'>('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('Cotonou');
  const [rememberMe, setRememberMe] = useState(true);
  const [loadingMode, setLoadingMode] = useState<'email' | 'google' | string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devAccounts, setDevAccounts] = useState<DevTestAccountDescriptor[]>([]);

  const isBusy = loadingMode !== null;

  useEffect(() => {
    let cancelled = false;
    void marketplaceService.getDevTestAccounts().then((list) => {
      if (!cancelled) setDevAccounts(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDevAccountClick = async (accountId: string) => {
    if (isBusy || !onDevTestLogin) return;
    setErrorMessage(null);
    setLoadingMode(`dev:${accountId}`);
    try {
      await onDevTestLogin(accountId);
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setLoadingMode(null);
    }
  };

  const handleEmailSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isBusy) return;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMessage(
        'Connexion Internet requise pour ouvrir votre session. Vous pouvez continuer à parcourir le catalogue, vos favoris et votre panier hors connexion.',
      );
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setErrorMessage('Saisissez une adresse e-mail valide (ex. nom@exemple.bj).');
      return;
    }
    if (password.length < (authTab === 'register' ? 8 : 1)) {
      setErrorMessage(
        authTab === 'register'
          ? 'Choisissez un mot de passe d’au moins 8 caractères.'
          : 'Saisissez votre mot de passe.',
      );
      return;
    }
    if (authTab === 'register' && fullName.trim().length < 2) {
      setErrorMessage('Saisissez votre nom complet (minimum 2 caractères).');
      return;
    }

    setErrorMessage(null);
    setLoadingMode('email');
    try {
      if (authTab === 'login') {
        await onLoginEmailPassword({
          email: trimmedEmail,
          password,
          rememberMe,
        });
      } else {
        await onRegisterEmailPassword({
          email: trimmedEmail,
          password,
          fullName: fullName.trim(),
          city,
          rememberMe,
        });
      }
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setLoadingMode(null);
    }
  };

  const handleGoogleClick = async () => {
    if (isBusy) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      setErrorMessage(
        'Connexion Internet requise pour ouvrir Google Sign-In. Vous pouvez continuer à parcourir le catalogue, vos favoris et votre panier hors connexion.',
      );
      return;
    }
    setErrorMessage(null);
    setLoadingMode('google');
    try {
      await onLoginGoogle(rememberMe);
    } catch (err) {
      setErrorMessage(mapAuthError(err));
    } finally {
      setLoadingMode(null);
    }
  };

  return (
    <div className="relative min-h-[100dvh] flex flex-col justify-between lg:justify-center bg-bg-surface-1 lg:bg-bg-canvas overflow-x-hidden">
      {/* Fond photo en tête d'écran sur mobile (ne dépasse jamais sous le panneau) */}
      <div
        aria-hidden="true"
        className="lg:hidden absolute inset-x-0 top-0 h-[44vh] max-h-[340px] z-0 bg-[#1A120D] overflow-hidden"
      >
        <ResilientImage
          src={AUTH_LOOKBOOK_IMAGE}
          decorative
          priority
          sizes="100vw"
          className="w-full h-full object-cover object-[50%_20%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#1A120D]/55 via-[#1A120D]/38 to-[#1A120D]/90" />
      </div>

      {/* En-tête minimal mobile au-dessus de l'image plein écran */}
      <div className="lg:hidden relative z-10 flex items-center justify-between gap-3 px-4 pt-3 pb-1">
        <div className="inline-flex items-center gap-2 text-[#FBF7EF]">
          <GomaMarkIcon className="w-5 h-5 shrink-0" />
          <span
            translate="no"
            className="font-display text-base font-bold tracking-tight"
          >
            Goma
          </span>
        </div>
        <button
          type="button"
          onClick={onContinueWithoutAccount}
          className="inline-flex items-center gap-1.5 min-h-[34px] rounded-full bg-[#1A120D]/55 backdrop-blur-md border border-[#FBF7EF]/20 px-3 py-1 text-xs font-display font-semibold text-[#FBF7EF] hover:bg-[#1A120D]/75 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Boutique</span>
        </button>
      </div>

      {/* Accroche compacte mobile sur le lookbook */}
      <div className="lg:hidden relative z-10 px-4 pt-3 pb-3 text-[#FBF7EF] space-y-0.5">
        <h1 className="font-display text-[1.35rem] font-bold leading-[1.15] [text-wrap:balance]">
          Retrouvez votre dressing <span translate="no">Goma</span>
        </h1>
        <p className="font-body text-xs text-[#F2E9DA]/90">
          Favoris, tailles enregistrées et suivi de commandes.
        </p>
      </div>

      {/* Conteneur principal : bottom sheet mobile sans scroll / split éditorial desktop */}
      <div className="relative z-10 w-full flex-1 flex flex-col lg:flex-none lg:mx-auto lg:max-w-[1080px] lg:px-6 lg:py-10">
        <div className="flex-1 lg:flex-none grid grid-cols-1 lg:grid-cols-12 rounded-t-[24px] lg:rounded-3xl overflow-hidden lg:border lg:border-border bg-bg-surface-1 shadow-[0_-16px_48px_-16px_rgba(26,18,13,0.45)] lg:shadow-lg items-stretch">
          {/* Panneau éditorial photo desktop */}
          <div className="hidden lg:flex lg:col-span-5 relative lg:min-h-[640px] bg-[#1A120D] overflow-hidden flex-col justify-between p-9 text-[#FBF7EF]">
            <ResilientImage
              src={AUTH_LOOKBOOK_IMAGE}
              priority
              sizes="42vw"
              alt="Boutiques partenaires sur la marketplace Goma à Cotonou"
              className="absolute inset-0 w-full h-full object-cover object-center"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#1A120D] via-[#1A120D]/55 to-[#1A120D]/35"
            />

            <div className="relative z-10 flex items-center gap-2.5">
              <GomaMarkIcon className="w-7 h-7 shrink-0" />
              <span
                translate="no"
                className="font-display text-lg font-bold tracking-tight text-[#FBF7EF]"
              >
                Goma
              </span>
            </div>

            <div className="relative z-10 space-y-5">
              <h2 className="font-display text-3xl font-bold leading-[1.14] [text-wrap:balance]">
                Vos pièces, vos favoris et vos commandes en 48 h.
              </h2>

              <ul className="space-y-2.5 text-sm text-[#F2E9DA]/92 font-body">
                <li className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                  <span>Favoris et tailles synchronisés</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Truck className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                  <span>Livraison suivie à Cotonou, Calavi &amp; Porto-Novo</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <ShieldCheck className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                  <span>
                    Paiement <span translate="no">MTN</span>,{' '}
                    <span translate="no">Moov</span>, Carte ou livraison
                  </span>
                </li>
              </ul>

              <p className="text-xs text-[#F2E9DA]/65 font-body pt-2 border-t border-[#F2E9DA]/15">
                Propulsé par Delano Collection
              </p>
            </div>
          </div>

          {/* Panneau formulaire */}
          <div className="lg:col-span-7 px-4 pt-4 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:p-9 lg:p-11 flex-1 flex flex-col justify-between lg:justify-center bg-bg-surface-1">
            <div className="mx-auto w-full max-w-md space-y-2.5 lg:space-y-4">
              {/* Retour desktop */}
              <div className="hidden lg:flex items-center justify-between gap-2 pb-1">
                <button
                  type="button"
                  onClick={onContinueWithoutAccount}
                  className="inline-flex items-center gap-1.5 text-xs font-display font-semibold text-text-medium hover:text-text-high cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Retour à la boutique</span>
                </button>
              </div>

              {/* Titre desktop */}
              <div className="hidden lg:block space-y-1">
                <h1 className="font-display text-3xl font-bold text-text-high leading-tight">
                  Connexion
                </h1>
                <p className="font-body text-sm text-text-medium">
                  Accédez à votre dressing, vos commandes et vos alertes de stock.
                </p>
              </div>

              {pendingGuestFavoritesCount > 0 && (
                <div
                  data-testid="pending-favorites-sync-notice"
                  className="rounded-xl border border-primary/40 bg-bg-surface-2 px-3 py-1.5 text-xs font-body text-text-high"
                >
                  <strong>
                    {pendingGuestFavoritesCount}{' '}
                    {pendingGuestFavoritesCount > 1
                      ? 'favoris locaux'
                      : 'favori local'}
                  </strong>{' '}
                  : synchronisés dès votre connexion.
                </div>
              )}

              {/* Sélecteur Connexion / Inscription */}
              <div
                role="tablist"
                aria-label="Mode d’authentification"
                className="grid grid-cols-2 rounded-xl border border-border bg-bg-surface-2 p-0.5 lg:p-1 gap-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'login'}
                  onClick={() => {
                    setAuthTab('login');
                    setErrorMessage(null);
                  }}
                  className={`min-h-[36px] lg:min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-display font-bold transition-[background-color,color] duration-150 cursor-pointer ${
                    authTab === 'login'
                      ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] shadow-xs'
                      : 'text-text-medium hover:text-text-high'
                  }`}
                >
                  Se connecter
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={authTab === 'register'}
                  onClick={() => {
                    setAuthTab('register');
                    setErrorMessage(null);
                  }}
                  className={`min-h-[36px] lg:min-h-[40px] rounded-lg px-3 py-1.5 text-xs font-display font-bold transition-[background-color,color] duration-150 cursor-pointer ${
                    authTab === 'register'
                      ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] shadow-xs'
                      : 'text-text-medium hover:text-text-high'
                  }`}
                >
                  Créer un compte
                </button>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  aria-live="polite"
                  className="rounded-xl border border-error/35 bg-error/10 px-3 py-2 flex items-start gap-2 text-xs text-error"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleEmailSubmit} noValidate className="space-y-2 lg:space-y-3">
                {authTab === 'register' && (
                  <div className="grid grid-cols-12 gap-2">
                    <div className="col-span-7 space-y-1">
                      <label
                        htmlFor="login-fullname"
                        className="block font-display text-[11px] lg:text-xs font-semibold text-text-high"
                      >
                        Nom complet
                      </label>
                      <div className="relative">
                        <User
                          className="w-3.5 h-3.5 lg:w-4 lg:h-4 text-text-medium absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          id="login-fullname"
                          name="fullName"
                          type="text"
                          autoComplete="name"
                          placeholder="Adjoua Kouassi"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          className="w-full min-h-[40px] lg:min-h-[44px] rounded-xl border border-border bg-bg-surface-2 pl-9 pr-2.5 py-1.5 lg:py-2.5 text-sm font-body text-text-high placeholder:text-text-low focus-visible:outline-none focus-visible:border-primary"
                        />
                      </div>
                    </div>

                    <div className="col-span-5 space-y-1">
                      <label
                        htmlFor="login-city"
                        className="block font-display text-[11px] lg:text-xs font-semibold text-text-high"
                      >
                        Ville
                      </label>
                      <select
                        id="login-city"
                        name="city"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        className="w-full min-h-[40px] lg:min-h-[44px] rounded-xl border border-border bg-bg-surface-2 px-2.5 py-1.5 lg:py-2.5 text-sm font-body text-text-high focus-visible:outline-none focus-visible:border-primary"
                      >
                        <option value="Cotonou">Cotonou</option>
                        <option value="Abomey-Calavi">Abomey-Calavi</option>
                        <option value="Porto-Novo">Porto-Novo</option>
                        <option value="Ouidah">Ouidah</option>
                        <option value="Parakou">Parakou</option>
                        <option value="Sèmè-Kpodji">Sèmè-Kpodji</option>
                      </select>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="login-email"
                    className="block font-display text-[11px] lg:text-xs font-semibold text-text-high"
                  >
                    Adresse e-mail
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-text-medium absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      name="email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      spellCheck={false}
                      placeholder="nom@exemple.bj"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full min-h-[40px] lg:min-h-[44px] rounded-xl border border-border bg-bg-surface-2 pl-10 pr-3.5 py-1.5 lg:py-2.5 text-sm font-body text-text-high placeholder:text-text-low focus-visible:outline-none focus-visible:border-primary"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="login-password"
                    className="block font-display text-[11px] lg:text-xs font-semibold text-text-high"
                  >
                    Mot de passe
                  </label>
                  <div className="relative">
                    <Lock
                      className="w-4 h-4 text-text-medium absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-password"
                      name="password"
                      type="password"
                      autoComplete={
                        authTab === 'login' ? 'current-password' : 'new-password'
                      }
                      placeholder={
                        authTab === 'register'
                          ? 'Minimum 8 caractères'
                          : 'Votre mot de passe'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full min-h-[40px] lg:min-h-[44px] rounded-xl border border-border bg-bg-surface-2 pl-10 pr-3.5 py-1.5 lg:py-2.5 text-sm font-body text-text-high placeholder:text-text-low focus-visible:outline-none focus-visible:border-primary"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 min-h-[28px] lg:min-h-[34px] text-xs text-text-medium cursor-pointer">
                  <input
                    name="rememberMe"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 accent-primary rounded cursor-pointer"
                  />
                  <span>Rester connecté sur cet appareil</span>
                </label>

                <button
                  type="submit"
                  disabled={isBusy}
                  aria-busy={loadingMode === 'email'}
                  className="w-full min-h-[42px] lg:min-h-[48px] rounded-full bg-primary px-5 py-2 lg:py-3 text-sm font-display font-bold text-[#1A120D] hover:bg-accent active:scale-[0.98] disabled:opacity-60 transition-[background-color,transform] duration-150 flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  {loadingMode === 'email' && (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  )}
                  <span>
                    {loadingMode === 'email'
                      ? authTab === 'login'
                        ? 'Connexion…'
                        : 'Création…'
                      : authTab === 'login'
                        ? 'Se connecter'
                        : 'Créer mon compte'}
                  </span>
                </button>
              </form>

              {hasGoogleOAuth && (
                <>
                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-border" />
                    <span className="shrink mx-3 text-[11px] text-text-low">ou</span>
                    <div className="flex-grow border-t border-border" />
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    aria-busy={loadingMode === 'google'}
                    onClick={handleGoogleClick}
                    className="w-full min-h-[40px] lg:min-h-[46px] rounded-full border border-border bg-bg-surface-2 px-4 py-2 text-xs lg:text-sm font-display font-semibold text-text-high hover:border-primary hover:bg-bg-surface-1 active:scale-[0.98] disabled:opacity-60 transition-[background-color,border-color,transform] duration-150 flex items-center justify-center gap-2.5 cursor-pointer"
                  >
                    {loadingMode === 'google' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-secondary" aria-hidden="true" />
                    ) : (
                      <GoogleLogoIcon className="w-[18px] h-[18px] shrink-0" />
                    )}
                    <span>
                      {loadingMode === 'google'
                        ? 'Ouverture Google…'
                        : 'Continuer avec Google'}
                    </span>
                  </button>
                </>
              )}

              {authTab === 'login' && devAccounts.length > 0 && onDevTestLogin && (
                <section
                  aria-label="Comptes de test aperçu développement"
                  className="rounded-2xl border border-border bg-bg-surface-2 p-2.5 lg:p-3.5 space-y-1.5 lg:space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-[11px] lg:text-xs font-bold text-text-high">
                      Comptes de test · Aperçu dev
                    </p>
                    <span className="font-mono-tabular text-[10px] lg:text-[11px] text-text-low">
                      RBAC
                    </span>
                  </div>
                  <div className="flex flex-wrap sm:grid sm:grid-cols-2 gap-1.5">
                    {devAccounts.map((acc) => {
                      const isLoadingThis = loadingMode === `dev:${acc.id}`;
                      return (
                        <button
                          key={acc.id}
                          type="button"
                          disabled={isBusy}
                          aria-busy={isLoadingThis}
                          title={`${acc.roleLabel} — ${acc.email}`}
                          onClick={() => void handleDevAccountClick(acc.id)}
                          className="min-h-[32px] sm:min-h-[40px] rounded-lg sm:rounded-xl border border-border bg-bg-surface-1 px-2.5 py-1 sm:py-1.5 text-left hover:border-primary/70 active:scale-[0.98] disabled:opacity-60 transition-[border-color,transform] cursor-pointer inline-flex items-center justify-between gap-1.5"
                        >
                          <div className="min-w-0">
                            <p className="font-display text-[11px] font-bold text-text-high truncate">
                              {acc.roleLabel}
                            </p>
                            <p className="hidden sm:block font-mono-tabular text-[10px] text-text-medium truncate">
                              {acc.email}
                            </p>
                          </div>
                          {isLoadingThis && (
                            <Loader2
                              className="w-3.5 h-3.5 animate-spin text-secondary shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              <div className="flex items-center justify-between gap-3 pt-1.5 border-t border-border text-[11px] lg:text-xs text-text-medium">
                <span>Données protégées (APDP · Bénin)</span>
                <button
                  type="button"
                  onClick={onContinueWithoutAccount}
                  className="font-display font-semibold text-secondary dark:text-primary hover:underline underline-offset-4 whitespace-nowrap cursor-pointer"
                >
                  Sans compte
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
