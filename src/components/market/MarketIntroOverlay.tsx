import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  MapPin,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  AUTH_LOOKBOOK_IMAGE,
  HERO_IMAGE_URL,
  SEGMENT_VISUALS,
} from '../../data/catalog';
import { GomaMarkIcon } from '../icons/BrandIcons';
import { ResilientImage } from '../ResilientImage';

interface MarketIntroOverlayProps {
  open: boolean;
  onComplete: (target?: 'home' | 'catalogue' | 'login') => void;
}

interface IntroStep {
  index: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  highlight: string;
  ctaLabel: string;
}

const INTRO_STEPS: IntroStep[] = [
  {
    index: '01',
    eyebrow: 'Studio Cotonou · Nouvelle Expérience',
    title: 'La mode choisie avec soin, entre atelier neuf et friperie vérifiée.',
    subtitle:
      'Découvrez les créations de boutiques partenaires et les pépites triées à la main à Cotonou et Abomey-Calavi, dès 500 F.',
    highlight: 'Neuf & Friperie 1er choix',
    ctaLabel: 'Continuer',
  },
  {
    index: '02',
    eyebrow: 'Sélection locale · Pièces uniques',
    title: 'Chaque pièce est contrôlée, photographiée et prête à porter.',
    subtitle:
      'Naviguez librement entre les séries limitées en lin naturel et des pièces uniques lavées et vérifiées.',
    highlight: 'Traçabilité boutique complète',
    ctaLabel: 'Continuer',
  },
  {
    index: '03',
    eyebrow: 'Mon Dressing · Proximité Bénin',
    title: 'Vos tailles favorites et les points relais à quelques minutes.',
    subtitle:
      'Enregistrez vos mensurations une fois pour filtrer tout le catalogue d’un geste et suivre les réapprovisionnements.',
    highlight: 'Filtre taille & quartier en 1 tap',
    ctaLabel: 'Continuer',
  },
  {
    index: '04',
    eyebrow: 'Paiement Souple & Remise QR',
    title: 'Réglez via MTN Money, Moov Money, Carte ou à la livraison.',
    subtitle:
      'Suivez votre colis jusqu’au point relais et présentez simplement votre QR code sécurisé au retrait.',
    highlight: 'Retrait gratuit en point relais (0 F)',
    ctaLabel: 'Entrer sur Goma',
  },
];

const COLLAGE_PHOTOS = [
  {
    src: HERO_IMAGE_URL,
    alt: 'Atelier partenaire Goma Cotonou',
    note: 'Atelier',
  },
  {
    src: SEGMENT_VISUALS.Femme.imageUrl,
    alt: 'Robe lin moutarde',
    note: 'Femme',
  },
  {
    src: SEGMENT_VISUALS.Homme.imageUrl,
    alt: 'Chemise lin argile',
    note: 'Homme',
  },
  {
    src: SEGMENT_VISUALS.Sacs.imageUrl,
    alt: 'Besace cuir et raphia',
    note: 'Sacs',
  },
  {
    src: SEGMENT_VISUALS.Chaussure.imageUrl,
    alt: 'Sneakers suède sable',
    note: 'Chaussures',
  },
  {
    src: AUTH_LOOKBOOK_IMAGE,
    alt: 'Lookbook Studio Cotonou',
    note: 'Lookbook',
  },
];

export function MarketIntroOverlay({ open, onComplete }: MarketIntroOverlayProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    setStepIdx(0);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onComplete('home');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 30);
    return () => {
      window.clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onComplete]);

  if (!open) return null;

  const currentStep = INTRO_STEPS[stepIdx];
  const isLast = stepIdx === INTRO_STEPS.length - 1;

  const handleNext = () => {
    if (!isLast) {
      setStepIdx((prev) => prev + 1);
    } else {
      onComplete('home');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenue sur Goma — Studio Cotonou"
      data-testid="market-intro-overlay"
      className="fixed inset-0 z-[500] bg-[#1A120D] text-[#FBF7EF] flex flex-col lg:grid lg:grid-cols-12 overflow-y-auto"
    >
      {/* Top Bar (Mobile + Desktop absolute header) */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-4 px-5 sm:px-8 pt-4 pb-3 pointer-events-none">
        <div className="inline-flex items-center gap-2.5 rounded-xl bg-[#1A120D]/80 backdrop-blur-md border border-[#F2E9DA]/15 px-3 py-1.5 pointer-events-auto">
          <GomaMarkIcon className="w-6 h-6 shrink-0" />
          <span
            translate="no"
            className="font-display text-sm font-bold tracking-tight text-[#FBF7EF]"
          >
            Goma · Studio Cotonou
          </span>
        </div>

        <button
          ref={closeBtnRef}
          type="button"
          data-testid="intro-skip-btn"
          onClick={() => onComplete('home')}
          className="pointer-events-auto inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[38px] rounded-xl border border-[#F2E9DA]/25 bg-[#1A120D]/85 backdrop-blur-md px-3.5 py-2 text-xs font-display font-semibold text-[#F2E9DA] hover:border-[#D4A574] hover:text-[#FBF7EF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4A574]/70 cursor-pointer"
        >
          <span>Passer</span>
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Stage 1 (Top on mobile, Left 7 cols on desktop): Tilted Editorial Mosaic (Premier_arrive.jpg + Studio Cotonou) */}
      <div className="relative lg:col-span-7 min-h-[42vh] sm:min-h-[46vh] lg:min-h-screen overflow-hidden bg-[#1A120D] flex items-center justify-center px-4 pt-16 pb-6 lg:p-10">
        {/* Warm ambient radial backdrop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(192,138,46,0.22),transparent_58%),radial-gradient(circle_at_80%_75%,rgba(138,75,45,0.24),transparent_55%)]"
        />

        {/* Diagonal Tilted 3x2 Lookbook Grid */}
        <div
          className="relative z-10 w-full max-w-[660px] grid grid-cols-3 gap-2.5 sm:gap-4 transform -rotate-6 scale-[1.03] transition-transform duration-500"
          aria-hidden="true"
        >
          {COLLAGE_PHOTOS.map((item, idx) => {
            const isHighlighted =
              (stepIdx === 0 && (idx === 0 || idx === 5)) ||
              (stepIdx === 1 && (idx === 1 || idx === 2)) ||
              (stepIdx === 2 && (idx === 3 || idx === 4)) ||
              stepIdx === 3;
            return (
              <div
                key={item.src}
                className={`relative aspect-[3/4] rounded-2xl overflow-hidden border shadow-xl transition-all duration-500 ${
                  idx % 2 === 1 ? 'translate-y-4 sm:translate-y-6' : '-translate-y-1'
                } ${
                  isHighlighted
                    ? 'border-[#D4A574]/80 opacity-100 scale-[1.02]'
                    : 'border-[#F2E9DA]/15 opacity-55 grayscale-[25%]'
                }`}
              >
                <ResilientImage
                  src={item.src}
                  decorative
                  priority={idx < 3}
                  sizes="(max-width: 1023px) 32vw, 220px"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#1A120D]/85 via-[#1A120D]/30 to-transparent px-2.5 py-2">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-[#F2E9DA]/90">
                    {item.note}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom seamless gradient fade on mobile */}
        <div
          aria-hidden="true"
          className="lg:hidden absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#1A120D] to-transparent z-20"
        />
      </div>

      {/* Stage 2 (Bottom Sheet on mobile, Right 5 cols on desktop): Funica-inspired 4-step editorial flow */}
      <div className="relative z-20 lg:col-span-5 flex-1 flex flex-col justify-between bg-[#FBF7EF] text-[#1A120D] rounded-t-[28px] lg:rounded-none lg:border-l lg:border-[#D4A574]/25 px-6 sm:px-10 lg:px-12 py-7 sm:py-10 lg:py-14">
        <div className="lg:pt-10 space-y-6">
          {/* Step Progress Bar + Counter */}
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2" role="tablist" aria-label="Étapes de découverte">
              {INTRO_STEPS.map((st, idx) => {
                const active = idx === stepIdx;
                return (
                  <button
                    key={st.index}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Étape ${idx + 1} sur ${INTRO_STEPS.length}`}
                    onClick={() => setStepIdx(idx)}
                    className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      active
                        ? 'w-8 bg-[#C08A2E]'
                        : idx < stepIdx
                          ? 'w-3 bg-[#8A4B2D]'
                          : 'w-2 bg-[#1A120D]/20 hover:bg-[#1A120D]/40'
                    }`}
                  />
                );
              })}
            </div>
            <span className="font-mono-tabular text-xs font-semibold text-[#6F5C4D]">
              {currentStep.index} / 0{INTRO_STEPS.length}
            </span>
          </div>

          <div className="space-y-3">
            <p className="font-mono-tabular text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8A4B2D]">
              {currentStep.eyebrow}
            </p>
            <h1 className="font-display text-2xl sm:text-3xl lg:text-[2.1rem] font-bold text-[#1A120D] leading-[1.15] [text-wrap:balance]">
              {currentStep.title}
            </h1>
            <p className="font-body text-sm sm:text-base text-[#5C4B3F] leading-relaxed">
              {currentStep.subtitle}
            </p>
          </div>

          {/* Crisp factual highlight row (Zero-pill styling) */}
          <div className="rounded-2xl border border-[#E2D5C3] bg-[#F2E9DA]/65 p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#1A120D] text-[#D4A574] flex items-center justify-center shrink-0">
              {stepIdx === 0 ? (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              ) : stepIdx === 1 ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : stepIdx === 2 ? (
                <MapPin className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              )}
            </div>
            <div className="space-y-0.5">
              <p className="font-display text-xs font-bold text-[#1A120D]">
                {currentStep.highlight}
              </p>
              <p className="font-body text-xs text-[#5C4B3F]">
                {stepIdx === 0 && 'Cotonou, Abomey-Calavi, Porto-Novo & Ouidah'}
                {stepIdx === 1 && 'Photos réelles compressées et tailles vérifiées'}
                {stepIdx === 2 && 'Calcul de distance quartier & suivi réappro'}
                {stepIdx === 3 && 'Facture PDF immédiate et confirmation SMS'}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="pt-6 mt-6 border-t border-[#E2D5C3] space-y-3">
          <button
            type="button"
            data-testid="intro-next-btn"
            onClick={handleNext}
            className="w-full min-h-[48px] rounded-xl bg-[#1A120D] px-5 py-3.5 text-sm font-display font-bold text-[#FBF7EF] hover:bg-[#2B211B] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span>{currentStep.ctaLabel}</span>
            <ArrowRight className="w-4 h-4 text-[#D4A574]" aria-hidden="true" />
          </button>

          <div className="flex items-center justify-between gap-3 text-xs">
            <button
              type="button"
              onClick={() => onComplete('catalogue')}
              className="min-h-[40px] px-2 font-display font-semibold text-[#8A4B2D] hover:underline underline-offset-4 cursor-pointer"
            >
              Explorer le catalogue →
            </button>
            <button
              type="button"
              onClick={() => onComplete('login')}
              className="min-h-[40px] px-2 font-display font-semibold text-[#5C4B3F] hover:text-[#1A120D] cursor-pointer"
            >
              Me connecter
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
