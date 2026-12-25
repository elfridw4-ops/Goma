import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Lock,
  Store,
} from 'lucide-react';
import type { Shop, UserSession } from '../../types/marketplace';
import { BENIN_CITIES } from '../../utils/marketplaceLogic';
import { useUnsavedChangesWarning } from '../../utils/uiHelpers';
import { ResilientImage } from '../ResilientImage';

interface MarketBecomeSellerViewProps {
  session: UserSession | null;
  shops: Shop[];
  onBack: () => void;
  onGoLogin: () => void;
  onGoVendor: () => void;
  onApplyVendor: (params: {
    name: string;
    city: string;
    specialty: string;
    description: string;
    phone: string;
  }) => Promise<Shop>;
}

const HERO_IMAGE = '/src/assets/images/become_seller_hero_1798079025282.jpg';
const ATELIER_IMAGE = '/src/assets/images/become_seller_atelier_1798079027401.jpg';

const PILLARS = [
  {
    num: '01.',
    title: 'Publication rapide',
    desc: 'Pièces uniques de friperie ou séries neuves multi-tailles publiées avec compression WebP automatique et détection de teinte.',
  },
  {
    num: '02.',
    title: 'Visibilité locale ciblée',
    desc: 'Votre catalogue est découvert par taille, couleur, budget FCFA et proximité à Cotonou, Abomey-Calavi et au Bénin.',
  },
  {
    num: '03.',
    title: 'Encaissements tracés',
    desc: 'Suivez vos commandes en temps réel et demandez vos versements vers MTN Mobile Money ou Moov Money dès 1 000 F.',
  },
  {
    num: '04.',
    title: 'Remise QR & factures PDF',
    desc: 'Chaque retrait en point relais ou livraison est confirmé par code QR unique, avec facture PDF générée automatiquement.',
  },
] as const;

export function MarketBecomeSellerView({
  session,
  shops,
  onBack,
  onGoLogin,
  onGoVendor,
  onApplyVendor,
}: MarketBecomeSellerViewProps) {
  const [vendorTier, setVendorTier] = useState<'frip' | 'neuf'>('frip');
  const [shopName, setShopName] = useState('');
  const [shopCity, setShopCity] = useState('Cotonou');
  const [shopSpecialty, setShopSpecialty] = useState(
    'Friperie 1er choix & pièces uniques',
  );
  const [shopDescription, setShopDescription] = useState('');
  const [shopPhone, setShopPhone] = useState(session?.phone || '');
  const [vendorApplying, setVendorApplying] = useState(false);
  const [vendorError, setVendorError] = useState<string | null>(null);
  const [vendorFeedback, setVendorFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (session?.phone) setShopPhone(session.phone);
  }, [session?.phone]);

  const userShop = session
    ? shops.find((s) => s.ownerUid === session.id || s.id === session.shopId) ??
      null
    : null;

  const isDirty =
    Boolean(session) &&
    !userShop &&
    !vendorApplying &&
    (shopName.trim() !== '' || shopDescription.trim() !== '');

  useUnsavedChangesWarning(isDirty);

  const handleTierSwitch = (tier: 'frip' | 'neuf') => {
    setVendorTier(tier);
    setShopSpecialty(
      tier === 'frip'
        ? 'Friperie 1er choix & pièces uniques'
        : 'Prêt-à-porter neuf & création locale',
    );
  };

  const scrollToForm = () => {
    document
      .getElementById('candidature-vendeur')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!session || vendorApplying) return;
    setVendorError(null);
    setVendorFeedback(null);

    if (shopName.trim().length < 2 || shopDescription.trim().length < 10) {
      setVendorError(
        'Indiquez le nom de votre boutique et une description d’au moins 10 caractères.',
      );
      return;
    }

    setVendorApplying(true);
    try {
      const created = await onApplyVendor({
        name: shopName.trim(),
        city: shopCity,
        specialty: shopSpecialty.trim(),
        description: shopDescription.trim(),
        phone: shopPhone.trim(),
      });
      setVendorFeedback(
        `Demande envoyée pour « ${created.name} ». Notre équipe valide chaque boutique avant mise en ligne.`,
      );
      setShopName('');
      setShopDescription('');
    } catch (err) {
      setVendorError(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer votre demande boutique.',
      );
    } finally {
      setVendorApplying(false);
    }
  };

  const comparisonRows = [
    {
      title: 'Publication express pièce unique',
      desc: 'Idéal pour la friperie triée à la main : stock unitaire, mise en ligne rapide.',
      included: vendorTier === 'frip',
    },
    {
      title: 'Gestion multi-tailles & variantes',
      desc: 'Suivi automatique S/M/L/XL et pointures avec alerte de stock faible.',
      included: vendorTier === 'neuf',
    },
    {
      title: 'Page publique dédiée à votre boutique',
      desc: 'Présentation éditoriale, horaires de retrait, avis vérifiés et catalogue filtrable.',
      included: true,
    },
    {
      title: 'Versements Mobile Money & remise QR',
      desc: 'MTN Money, Moov Money et validation sécurisée en point relais.',
      included: true,
    },
  ];

  return (
    <div
      data-testid="become-seller-page"
      className="min-h-[100dvh] bg-bg-canvas text-text-high pb-20"
    >
      {/* Barre supérieure épurée (3 zones) */}
      <header className="sticky top-0 z-30 border-b border-border bg-bg-canvas/95 backdrop-blur-md pt-[env(safe-area-inset-top)]">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-8 h-16 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-display font-medium text-text-high hover:text-primary transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Retour</span>
          </button>

          <span
            translate="no"
            className="font-display text-sm font-bold tracking-tight text-text-high whitespace-nowrap shrink-0 hidden sm:inline"
          >
            Goma
          </span>

          <button
            type="button"
            onClick={userShop?.status === 'active' ? onGoVendor : scrollToForm}
            className="px-4 py-2 rounded-[10px] bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] text-xs font-display font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0 cursor-pointer"
          >
            {userShop?.status === 'active' ? 'Mon tableau de bord' : 'Déposer une boutique'}
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[1280px] px-4 sm:px-8">
        {/* Hero éditorial asymétrique */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-8 sm:pt-14 pb-16 sm:pb-24 border-b border-border">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8 lg:py-4">
            <div className="space-y-6">
              <p className="text-xs font-display font-medium text-text-medium tracking-wide">
                Programme partenaires · Bénin
              </p>

              <h1 className="font-display text-[clamp(2.25rem,5vw,4rem)] font-bold leading-[1.06] tracking-tight text-text-high [text-wrap:balance]">
                Ouvrez votre boutique sur <span translate="no">Goma</span>.
              </h1>

              <p className="font-body text-base sm:text-lg text-text-medium max-w-[54ch] leading-relaxed">
                Un espace pensé pour les ateliers indépendants, les friperies premier choix et les créateurs qui veulent vendre simplement à Cotonou, Abomey-Calavi et au-delà.
              </p>
            </div>

            <div className="space-y-8">
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={userShop?.status === 'active' ? onGoVendor : scrollToForm}
                  className="inline-flex items-center gap-2 min-h-[48px] rounded-[12px] bg-primary px-6 py-3 text-sm font-display font-bold text-[#1A120D] hover:bg-accent transition-colors whitespace-nowrap cursor-pointer"
                >
                  <span>
                    {userShop?.status === 'active'
                      ? 'Accéder à ma boutique'
                      : 'Déposer ma candidature'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <a
                  href="#formules-vendeur"
                  className="text-sm font-display font-semibold text-text-high underline underline-offset-4 decoration-border hover:decoration-primary transition-colors whitespace-nowrap"
                >
                  Comparer les formules
                </a>
              </div>

              <div className="grid grid-cols-3 gap-3 sm:gap-6 pt-5 border-t border-border">
                <div>
                  <p className="font-mono-tabular text-lg sm:text-xl font-bold text-text-high">
                    24 h
                  </p>
                  <p className="font-body text-[11px] sm:text-xs text-text-medium mt-0.5 leading-snug">
                    Examen éditorial
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-lg sm:text-xl font-bold text-text-high">
                    0 F
                  </p>
                  <p className="font-body text-[11px] sm:text-xs text-text-medium mt-0.5 leading-snug">
                    Ouverture vitrine
                  </p>
                </div>
                <div>
                  <p className="font-mono-tabular text-lg sm:text-xl font-bold text-text-high">
                    1 000 F
                  </p>
                  <p className="font-body text-[11px] sm:text-xs text-text-medium mt-0.5 leading-snug">
                    Seuil Mobile Money
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="h-[360px] sm:h-[460px] lg:h-full lg:min-h-[520px] w-full overflow-hidden rounded-3xl bg-bg-surface-2">
              <ResilientImage
                src={HERO_IMAGE}
                alt="Atelier de mode indépendant lumineux partenaire de Goma"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </section>

        {/* Manifeste typographique */}
        <section className="py-16 sm:py-24 border-b border-border text-center">
          <p className="font-display text-[clamp(1.35rem,2.6vw,2.15rem)] font-medium leading-[1.35] text-text-high max-w-3xl mx-auto [text-wrap:balance]">
            Vos pièces méritent un écrin calme, lisible et fiable — sans algorithme bruyant ni logistique improvisée.
          </p>
          <p className="font-body text-xs text-text-medium mt-5">
            Plateforme opérée par <span translate="no">Delano Collection</span> · Vérification humaine de chaque boutique.
          </p>
        </section>

        {/* Mécanismes numérotés (sans cartes imbriquées) */}
        <section className="py-16 sm:py-24 border-b border-border space-y-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-text-high [text-wrap:balance]">
              Pensé pour le rythme réel des boutiques locales
            </h2>
            <p className="font-body text-sm text-text-medium max-w-sm">
              De la première photo à la remise au client, chaque étape reste claire sur mobile.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-10">
            {PILLARS.map((item) => (
              <div
                key={item.num}
                className="pt-6 border-t border-border space-y-2.5"
              >
                <span className="font-mono-tabular text-xs font-semibold text-primary">
                  {item.num}
                </span>
                <h3 className="font-display text-lg font-bold text-text-high">
                  {item.title}
                </h3>
                <p className="font-body text-sm text-text-medium leading-relaxed max-w-[46ch]">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Comparaison éditoriale des 2 formules */}
        <section
          id="formules-vendeur"
          className="py-16 sm:py-24 border-b border-border grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch scroll-mt-20"
        >
          <div className="lg:col-span-5">
            <div className="h-[280px] sm:h-[360px] lg:h-full lg:min-h-[420px] overflow-hidden rounded-3xl bg-bg-surface-2">
              <ResilientImage
                src={ATELIER_IMAGE}
                alt="Tissus en lin pliés et outils de coupe dans un atelier partenaire"
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div className="space-y-1.5">
                  <p className="font-display text-xs font-medium text-text-medium">
                    Étape 1 · Choix de formule
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-text-high">
                    Deux formats, une même exigence
                  </h2>
                </div>

                <div
                  role="tablist"
                  aria-label="Choisir le format de boutique"
                  className="inline-flex rounded-xl border border-border bg-bg-surface-1 p-1 self-start sm:self-end shrink-0"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={vendorTier === 'frip'}
                    onClick={() => handleTierSwitch('frip')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-display font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      vendorTier === 'frip'
                        ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D]'
                        : 'text-text-medium hover:text-text-high'
                    }`}
                  >
                    Friperie 1er choix
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={vendorTier === 'neuf'}
                    onClick={() => handleTierSwitch('neuf')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-display font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      vendorTier === 'neuf'
                        ? 'bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D]'
                        : 'text-text-medium hover:text-text-high'
                    }`}
                  >
                    Atelier Neuf
                  </button>
                </div>
              </div>

              <div className="divide-y divide-border border-y border-border">
                {comparisonRows.map((row) => (
                  <div
                    key={row.title}
                    className="py-4 flex items-start justify-between gap-4"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p
                        className={`font-display text-sm font-bold ${
                          row.included ? 'text-text-high' : 'text-text-muted'
                        }`}
                      >
                        {row.title}
                      </p>
                      <p className="font-body text-xs text-text-medium leading-relaxed">
                        {row.desc}
                      </p>
                    </div>
                    {row.included ? (
                      <span
                        aria-label="Inclus dans cette formule"
                        className="w-7 h-7 rounded-full bg-primary text-[#1A120D] flex items-center justify-center shrink-0 mt-0.5"
                      >
                        <Check className="w-4 h-4 stroke-[2.5]" aria-hidden="true" />
                      </span>
                    ) : (
                      <span
                        aria-label="Réservé à l’autre formule"
                        className="w-7 h-7 rounded-full border border-border text-text-muted flex items-center justify-center shrink-0 mt-0.5"
                      >
                        <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Formulaire de candidature épuré */}
        <section
          id="candidature-vendeur"
          className="py-16 sm:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 scroll-mt-20"
        >
          <div className="lg:col-span-5 space-y-3">
            <p className="font-display text-xs font-medium text-text-medium">
              Étape 2 · Fiche boutique
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-text-high [text-wrap:balance]">
              Présentez votre sélection
            </h2>
            <p className="font-body text-sm text-text-medium leading-relaxed max-w-md">
              Chaque dossier est relu manuellement par notre équipe afin de garantir des photos authentiques et des prix clairs en FCFA.
            </p>
          </div>

          <div className="lg:col-span-7">
            {userShop ? (
              <div className="rounded-3xl border border-border bg-bg-surface-1 p-6 sm:p-8 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <p className="font-mono-tabular text-xs font-semibold text-primary">
                      {userShop.status === 'active'
                        ? 'Boutique active & vérifiée'
                        : userShop.status === 'pending_verification'
                          ? 'En attente de validation'
                          : userShop.status === 'suspended'
                            ? 'Boutique suspendue'
                            : 'Demande refusée'}
                    </p>
                    <h3
                      translate="no"
                      className="font-display text-xl font-bold text-text-high"
                    >
                      {userShop.name}
                    </h3>
                  </div>
                  <Store className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
                </div>
                <p className="font-body text-sm text-text-medium">
                  {userShop.city} · {userShop.specialty}
                </p>
                <p className="font-body text-xs text-text-medium leading-relaxed">
                  {userShop.description}
                </p>
                {userShop.status === 'active' && (
                  <button
                    type="button"
                    onClick={onGoVendor}
                    className="inline-flex items-center gap-2 min-h-[44px] rounded-[10px] bg-primary px-5 py-2.5 text-sm font-display font-bold text-[#1A120D] hover:bg-accent cursor-pointer"
                  >
                    <span>Ouvrir mon tableau de bord</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            ) : !session ? (
              <div className="rounded-3xl border border-border bg-bg-surface-1 p-6 sm:p-8 space-y-4">
                <h3 className="font-display text-lg font-bold text-text-high">
                  Connectez-vous pour déposer votre dossier
                </h3>
                <p className="font-body text-sm text-text-medium leading-relaxed">
                  Un compte Goma nous permet de rattacher votre boutique, vos versements Mobile Money et le suivi de validation en toute sécurité.
                </p>
                <button
                  type="button"
                  onClick={onGoLogin}
                  className="inline-flex items-center gap-2 min-h-[44px] rounded-[10px] bg-[#1A120D] text-[#FBF7EF] dark:bg-primary dark:text-[#1A120D] px-5 py-2.5 text-sm font-display font-semibold hover:opacity-90 cursor-pointer"
                >
                  <span>Se connecter ou créer un compte</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                className="rounded-3xl border border-border bg-bg-surface-1 p-6 sm:p-8 grid grid-cols-1 sm:grid-cols-2 gap-5"
              >
                <div>
                  <label
                    htmlFor="bs-name"
                    className="block text-xs font-display font-semibold text-text-high mb-1.5"
                  >
                    Nom de l’atelier ou boutique
                  </label>
                  <input
                    id="bs-name"
                    name="shopName"
                    type="text"
                    autoComplete="organization"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="Atelier Zongo Couture"
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-sm text-text-high placeholder:text-text-muted focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bs-city"
                    className="block text-xs font-display font-semibold text-text-high mb-1.5"
                  >
                    Ville d’activité
                  </label>
                  <select
                    id="bs-city"
                    name="shopCity"
                    autoComplete="address-level2"
                    value={shopCity}
                    onChange={(e) => setShopCity(e.target.value)}
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-sm text-text-high focus:border-primary focus:outline-none"
                  >
                    {BENIN_CITIES.filter((c) => c !== 'Autre ville').map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="bs-specialty"
                    className="block text-xs font-display font-semibold text-text-high mb-1.5"
                  >
                    Spécialité
                  </label>
                  <input
                    id="bs-specialty"
                    name="shopSpecialty"
                    type="text"
                    value={shopSpecialty}
                    onChange={(e) => setShopSpecialty(e.target.value)}
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-sm text-text-high focus:border-primary focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="bs-phone"
                    className="block text-xs font-display font-semibold text-text-high mb-1.5"
                  >
                    Téléphone professionnel
                  </label>
                  <input
                    id="bs-phone"
                    name="shopPhone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    spellCheck={false}
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                    placeholder="+229 97 00 00 00"
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-sm font-mono-tabular text-text-high placeholder:text-text-muted focus:border-primary focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor="bs-desc"
                    className="block text-xs font-display font-semibold text-text-high mb-1.5"
                  >
                    Présentation de vos pièces
                  </label>
                  <textarea
                    id="bs-desc"
                    name="shopDescription"
                    rows={4}
                    value={shopDescription}
                    onChange={(e) => setShopDescription(e.target.value)}
                    placeholder="Décrivez votre univers (neuf, friperie premier choix, maroquinerie…) et votre rythme d’expédition."
                    className="w-full rounded-xl border border-border bg-bg-surface-2 px-3.5 py-2.5 text-sm text-text-high placeholder:text-text-muted focus:border-primary focus:outline-none"
                  />
                </div>

                {vendorError && (
                  <p className="sm:col-span-2 text-xs text-error" role="alert">
                    {vendorError}
                  </p>
                )}

                {vendorFeedback && (
                  <p
                    className="sm:col-span-2 text-xs font-semibold text-secondary dark:text-primary"
                    role="status"
                  >
                    {vendorFeedback}
                  </p>
                )}

                <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="font-body text-xs text-text-medium">
                    Format sélectionné :{' '}
                    <span className="font-semibold text-text-high">
                      {vendorTier === 'frip' ? 'Friperie 1er choix' : 'Atelier Neuf'}
                    </span>
                  </p>
                  <button
                    type="submit"
                    disabled={vendorApplying}
                    aria-busy={vendorApplying}
                    className="inline-flex items-center gap-2 min-h-[46px] rounded-xl bg-primary px-6 py-2.5 text-sm font-display font-bold text-[#1A120D] hover:bg-accent disabled:opacity-60 cursor-pointer"
                  >
                    {vendorApplying && (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    )}
                    <span>
                      {vendorApplying
                        ? 'Envoi en cours…'
                        : 'Soumettre ma demande'}
                    </span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
