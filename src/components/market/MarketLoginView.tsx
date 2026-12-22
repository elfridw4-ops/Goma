import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  Heart,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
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
    <div className="relative min-h-[calc(100dvh-64px)] lg:min-h-0 flex flex-col justify-end lg:block overflow-hidden lg:overflow-visible">
      {/* Mobile-only fullscreen background photography with measured contrast scrim */}
      <div
        aria-hidden="true"
        className="lg:hidden absolute inset-0 z-0 bg-[#1A120D]"
      >
        <ResilientImage
          src={AUTH_LOOKBOOK_IMAGE}
          decorative
          priority
          sizes="100vw"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#1A120D]/55 via-[#1A120D]/68 to-[#1A120D]/95" />
      </div>

      {/* Mobile editorial top banner over fullscreen image */}
      <div className="lg:hidden relative z-10 px-5 pt-7 pb-5 text-[#FBF7EF] space-y-3">
        <div className="inline-flex items-center gap-2 rounded-xl bg-[#1A120D]/65 backdrop-blur-md border border-[#F2E9DA]/15 px-3 py-1.5">
          <GomaMarkIcon className="w-5 h-5 shrink-0" />
          <span
            translate="no"
            className="font-display text-sm font-bold tracking-tight text-[#FBF7EF]"
          >
            Goma · Marketplace Bénin
          </span>
        </div>
        <div className="space-y-1">
          <p className="font-mono-tabular text-[10px] uppercase tracking-[0.14em] text-[#D4A574]">
            Espace Membre Bénin
          </p>
          <p className="font-display text-xl font-bold leading-snug text-[#FBF7EF] [text-wrap:balance]">
            Vos pièces favorites, tailles et commandes en 48 h.
          </p>
        </div>
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[1120px] px-3 sm:px-6 pb-28 pt-1 lg:py-10 md:pb-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-border/90 lg:border-border bg-bg-surface-1/96 lg:bg-bg-surface-1 backdrop-blur-xl lg:backdrop-blur-none shadow-2xl lg:shadow-md items-stretch">
          {/* Desktop Left Editorial Lookbook Panel (masqué sur mobile car remplacé par le fond plein écran) */}
          <div className="hidden lg:flex lg:col-span-5 relative lg:min-h-[620px] bg-[#2B211B] overflow-hidden flex-col justify-between p-8 text-[#FBF7EF]">
            <ResilientImage
              src={AUTH_LOOKBOOK_IMAGE}
              priority
              sizes="42vw"
              alt="Boutiques partenaires sur la marketplace Goma à Cotonou"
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
                Goma · Marketplace Bénin
              </span>
            </div>

            <div className="relative z-10 space-y-5 mt-8">
              <div className="space-y-2">
                <p className="font-mono-tabular text-[11px] uppercase tracking-[0.08em] text-[#D4A574]">
                  Espace Membre Bénin
                </p>
                <h2 className="font-display text-3xl font-bold leading-tight [text-wrap:balance]">
                  Retrouvez vos pièces, vos favoris et vos commandes en 48 h.
                </h2>
              </div>

              <ul className="space-y-2.5 text-sm text-[#F2E9DA] font-body">
                <li className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4 text-[#D4A574] shrink-0" aria-hidden="true" />
                  <span>Synchronisation sécurisée de vos favoris et tailles</span>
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

          {/* Right Auth Card (Supabase Auth + JWT Autonome) */}
          <div className="lg:col-span-7 p-5 sm:p-10 lg:p-12 flex flex-col justify-center bg-transparent lg:bg-bg-surface-1">
            <div className="mx-auto w-full max-w-md space-y-5">
              <div>
                <p className="font-mono-tabular text-xs font-semibold uppercase tracking-wide text-secondary mb-1">
                  Authentification sécurisée
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
                  Connexion à votre espace <span translate="no">Goma</span>
                </h1>
                <p className="font-body text-sm text-text-medium mt-1.5">
                  Connectez-vous ou créez votre compte en quelques secondes pour commander, activer le suivi de disponibilité et synchroniser votre dressing.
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
                  : ils seront automatiquement synchronisés sur votre compte Goma dès validation.
                </p>
              </div>
            )}

            {/* Mode switcher: Connexion / Création de compte */}
            <div
              role="tablist"
              aria-label="Mode d’authentification"
              className="grid grid-cols-2 rounded-xl border border-border bg-bg-surface-2 p-1 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={authTab === 'login'}
                onClick={() => {
                  setAuthTab('login');
                  setErrorMessage(null);
                }}
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-display font-bold transition-[background-color,color] duration-150 cursor-pointer ${
                  authTab === 'login'
                    ? 'bg-primary text-[#2B211B] shadow-xs'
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
                className={`min-h-[40px] rounded-lg px-3 py-2 text-xs font-display font-bold transition-[background-color,color] duration-150 cursor-pointer ${
                  authTab === 'register'
                    ? 'bg-primary text-[#2B211B] shadow-xs'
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
                className="rounded-xl border border-error/35 bg-error/10 px-4 py-3 flex items-start gap-2.5 text-xs text-error"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} noValidate className="space-y-3.5">
              {authTab === 'register' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-fullname"
                    className="block font-display text-xs font-semibold text-text-high"
                  >
                    Nom complet
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-text-medium absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="login-fullname"
                      name="fullName"
                      type="text"
                      autoComplete="name"
                      placeholder="Ex. Adjoua Kouassi"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl border border-border bg-bg-surface-2 pl-10 pr-3.5 py-2.5 text-base font-body text-text-high placeholder:text-text-low focus-visible:outline-none focus-visible:border-primary"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="login-email"
                  className="block font-display text-xs font-semibold text-text-high"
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
                    placeholder="Ex. client@goma.bj"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-border bg-bg-surface-2 pl-10 pr-3.5 py-2.5 text-base font-body text-text-high placeholder:text-text-low focus-visible:outline-none focus-visible:border-primary"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="login-password"
                  className="block font-display text-xs font-semibold text-text-high"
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
                        ? 'Minimum 8 caractères…'
                        : 'Votre mot de passe…'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-border bg-bg-surface-2 pl-10 pr-3.5 py-2.5 text-base font-body text-text-high placeholder:text-text-low focus-visible:outline-none focus-visible:border-primary"
                  />
                </div>
              </div>

              {authTab === 'register' && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="login-city"
                    className="block font-display text-xs font-semibold text-text-high"
                  >
                    Ville au Bénin
                  </label>
                  <select
                    id="login-city"
                    name="city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-base font-body text-text-high focus-visible:outline-none focus-visible:border-primary"
                  >
                    <option value="Cotonou">Cotonou</option>
                    <option value="Abomey-Calavi">Abomey-Calavi</option>
                    <option value="Porto-Novo">Porto-Novo</option>
                    <option value="Ouidah">Ouidah</option>
                    <option value="Parakou">Parakou</option>
                    <option value="Sèmè-Kpodji">Sèmè-Kpodji</option>
                  </select>
                </div>
              )}

              <label className="inline-flex items-center gap-2.5 min-h-[44px] py-1 text-xs text-text-medium cursor-pointer">
                <input
                  name="rememberMe"
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-5 h-5 accent-primary rounded cursor-pointer"
                />
                <span>Maintenir ma session ouverte sur cet appareil</span>
              </label>

              <button
                type="submit"
                disabled={isBusy}
                aria-busy={loadingMode === 'email'}
                className="w-full min-h-[46px] rounded-xl bg-primary px-4 py-3 text-sm font-display font-bold text-[#2B211B] hover:bg-accent active:scale-[0.98] disabled:opacity-60 transition-[background-color,transform] duration-150 flex items-center justify-center gap-2.5 shadow-sm cursor-pointer"
              >
                {loadingMode === 'email' && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>
                  {loadingMode === 'email'
                    ? authTab === 'login'
                      ? 'Connexion en cours…'
                      : 'Création du compte…'
                    : authTab === 'login'
                      ? 'Se connecter'
                      : 'Créer mon compte Goma'}
                </span>
              </button>
            </form>

            {hasGoogleOAuth && (
              <>
                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-border" />
                  <span className="shrink mx-3 text-[11px] font-mono-tabular uppercase tracking-wide text-text-low">
                    ou
                  </span>
                  <div className="flex-grow border-t border-border" />
                </div>

                <button
                  type="button"
                  disabled={isBusy}
                  aria-busy={loadingMode === 'google'}
                  onClick={handleGoogleClick}
                  className="w-full min-h-[44px] rounded-xl border border-border bg-bg-surface-2 px-4 py-3 text-sm font-display font-bold text-text-high hover:border-primary hover:bg-bg-surface-1 active:scale-[0.98] disabled:opacity-60 transition-[background-color,border-color,transform] duration-150 flex items-center justify-center gap-3 shadow-sm cursor-pointer"
                >
                  {loadingMode === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin text-secondary" aria-hidden="true" />
                  ) : (
                    <GoogleLogoIcon className="w-[18px] h-[18px] shrink-0" />
                  )}
                  <span>
                    {loadingMode === 'google'
                      ? 'Ouverture de Google Sign-In…'
                      : 'Continuer avec Google'}
                  </span>
                </button>
              </>
            )}

            {devAccounts.length > 0 && onDevTestLogin && (
              <section
                aria-label="Comptes de test aperçu développement"
                className="rounded-xl border border-border bg-bg-surface-2 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="font-display text-xs font-bold text-text-high">
                    Comptes de test (Aperçu dev · sans impact)
                  </p>
                  <span className="font-mono-tabular text-[11px] text-text-low">
                    RBAC
                  </span>
                </div>
                <p className="font-body text-[11px] text-text-medium">
                  Basculez en un clic entre chaque rôle pour inspecter les écrans sans base de production.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {devAccounts.map((acc) => {
                    const isLoadingThis = loadingMode === `dev:${acc.id}`;
                    return (
                      <button
                        key={acc.id}
                        type="button"
                        disabled={isBusy}
                        aria-busy={isLoadingThis}
                        onClick={() => void handleDevAccountClick(acc.id)}
                        className="min-h-[44px] rounded-xl border border-border bg-bg-surface-1 px-3 py-2 text-left hover:border-primary/70 active:scale-[0.98] disabled:opacity-60 transition-[border-color,transform] cursor-pointer flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-display text-xs font-bold text-text-high truncate">
                            {acc.roleLabel}
                          </p>
                          <p className="font-mono-tabular text-[10px] text-text-medium truncate">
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

            <div className="rounded-xl border border-border bg-bg-surface-2 p-4 space-y-1.5 text-xs text-text-medium">
              <p className="font-display font-bold text-text-high">
                Protection de vos données (APDP · Bénin)
              </p>
              <p className="font-body leading-relaxed">
                Votre e-mail et votre numéro de livraison restent chiffrés côté serveur PostgreSQL et ne sont jamais exposés dans le catalogue public.
              </p>
            </div>

            <div className="text-center pt-1 border-t border-border">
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
    </div>
  );
}
