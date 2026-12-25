import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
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
  title: string;
  subtitle: string;
  ctaLabel: string;
}

const INTRO_STEPS: IntroStep[] = [
  {
    title: 'Bienvenue sur Goma',
    subtitle:
      'Atelier neuf et friperie vérifiée à Cotonou et Calavi, dès 500 F.',
    ctaLabel: 'Continuer',
  },
  {
    title: 'Pièces contrôlées',
    subtitle:
      'Chaque article est trié, photographié en studio et prêt à porter.',
    ctaLabel: 'Continuer',
  },
  {
    title: 'Vos tailles en un geste',
    subtitle:
      'Filtrez tout le catalogue par coupe, budget FCFA et quartier proche.',
    ctaLabel: 'Continuer',
  },
  {
    title: 'Paiement souple & QR',
    subtitle:
      'MTN Money, Moov Money, carte ou espèces au retrait gratuit en relais.',
    ctaLabel: 'Entrer sur Goma',
  },
];

const COLLAGE_PHOTOS = [
  { src: HERO_IMAGE_URL },
  { src: SEGMENT_VISUALS.Femme.imageUrl },
  { src: SEGMENT_VISUALS.Homme.imageUrl },
  { src: SEGMENT_VISUALS.Sacs.imageUrl },
  { src: SEGMENT_VISUALS.Chaussure.imageUrl },
  { src: AUTH_LOOKBOOK_IMAGE },
];

export function MarketIntroOverlay({ open, onComplete }: MarketIntroOverlayProps) {
  const [stepIdx, setStepIdx] = useState(0);
  const dialogRef = useRef<HTMLDivElement>(null);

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
    // Focus sur le conteneur de dialogue plutôt que sur le bouton Passer pour éviter l'anneau marron dès l'ouverture
    const timer = window.setTimeout(() => dialogRef.current?.focus(), 30);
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
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenue sur Goma"
      data-testid="market-intro-overlay"
      className="fixed inset-0 z-[500] bg-[#FBF7EF] text-[#1A120D] flex flex-col lg:grid lg:grid-cols-12 outline-none overflow-hidden"
    >
      {/* Barre supérieure épurée */}
      <div className="absolute top-0 inset-x-0 z-30 flex items-center justify-between gap-4 px-5 sm:px-8 pt-4 sm:pt-6 pointer-events-none">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FBF7EF]/88 backdrop-blur-md px-3 py-1.5 shadow-sm border border-[#1A120D]/8 pointer-events-auto">
          <GomaMarkIcon className="w-5 h-5 shrink-0" />
          <span
            translate="no"
            className="font-display text-sm font-bold tracking-tight text-[#1A120D]"
          >
            Goma
          </span>
        </div>

        <button
          type="button"
          data-testid="intro-skip-btn"
          onClick={() => onComplete('home')}
          className="pointer-events-auto min-h-[40px] rounded-full bg-[#FBF7EF]/88 backdrop-blur-md border border-[#1A120D]/10 px-4 py-1.5 text-xs font-display font-semibold text-[#5C4B3F] hover:text-[#1A120D] hover:border-[#1A120D]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C08A2E] cursor-pointer shadow-sm"
        >
          Passer
        </button>
      </div>

      {/* Mosaïque diagonale lumineuse sans texte superposé (inspirée de Premier_arrive.jpg) */}
      <div className="relative lg:col-span-7 flex-1 min-h-[48dvh] lg:min-h-screen overflow-hidden bg-[#F2E9DA] flex items-center justify-center px-3 lg:p-10">
        <div
          aria-hidden="true"
          className="relative z-10 w-[124%] sm:w-[110%] lg:w-full max-w-[700px] grid grid-cols-3 gap-3 sm:gap-4 transform -rotate-12 scale-[1.06] -translate-y-4 lg:translate-y-0 transition-transform duration-500"
        >
          {COLLAGE_PHOTOS.map((item, idx) => {
            const isHighlighted =
              (stepIdx === 0 && (idx === 0 || idx === 1 || idx === 5)) ||
              (stepIdx === 1 && (idx === 1 || idx === 2 || idx === 4)) ||
              (stepIdx === 2 && (idx === 2 || idx === 3 || idx === 4)) ||
              stepIdx === 3;
            return (
              <div
                key={item.src}
                className={`relative aspect-[3/4] rounded-[22px] overflow-hidden bg-[#E5D8C5] shadow-[0_14px_36px_-14px_rgba(26,18,13,0.28)] border border-white/60 transition-all duration-500 ${
                  idx % 3 === 1
                    ? '-translate-y-5 sm:-translate-y-6'
                    : idx % 3 === 2
                      ? 'translate-y-3 sm:translate-y-4'
                      : 'translate-y-0'
                } ${isHighlighted ? 'opacity-100 scale-[1.02]' : 'opacity-72'}`}
              >
                <ResilientImage
                  src={item.src}
                  decorative
                  priority={idx < 4}
                  sizes="(max-width: 1023px) 38vw, 240px"
                  className="w-full h-full object-cover"
                />
              </div>
            );
          })}
        </div>

        {/* Fondu doux vers la surface crème #FBF7EF */}
        <div
          aria-hidden="true"
          className="lg:hidden absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#FBF7EF] via-[#FBF7EF]/85 to-transparent z-20"
        />
        <div
          aria-hidden="true"
          className="hidden lg:block absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-[#FBF7EF] via-[#FBF7EF]/75 to-transparent z-20"
        />
      </div>

      {/* Panneau d'accueil épuré : tout visible au-dessus de la ligne de flottaison */}
      <div className="relative z-20 lg:col-span-5 shrink-0 flex flex-col justify-end lg:justify-center bg-[#FBF7EF] px-6 sm:px-10 lg:px-14 pt-2 pb-8 sm:pb-10 lg:py-14">
        <div className="mx-auto w-full max-w-[380px] text-center lg:text-left space-y-5">
          <div className="space-y-2.5">
            <h1 className="font-display text-[2rem] sm:text-[2.35rem] lg:text-[2.6rem] font-bold tracking-tight text-[#1A120D] leading-[1.08] [text-wrap:balance]">
              {currentStep.title}
            </h1>
            <p className="font-body text-sm sm:text-[15px] text-[#5C4B3F] leading-relaxed max-w-[34ch] mx-auto lg:mx-0">
              {currentStep.subtitle}
            </p>
          </div>

          {/* Indicateurs discrets d'étape */}
          <div
            className="flex items-center justify-center lg:justify-start gap-2"
            role="tablist"
            aria-label="Étapes de découverte"
          >
            {INTRO_STEPS.map((st, idx) => {
              const active = idx === stepIdx;
              return (
                <button
                  key={st.title}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Étape ${idx + 1} sur ${INTRO_STEPS.length}`}
                  onClick={() => setStepIdx(idx)}
                  className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                    active
                      ? 'w-7 bg-[#C08A2E]'
                      : idx < stepIdx
                        ? 'w-2.5 bg-[#8A4B2D]/60'
                        : 'w-2 bg-[#1A120D]/18 hover:bg-[#1A120D]/35'
                  }`}
                />
              );
            })}
          </div>

          <div className="space-y-3 pt-1">
            <button
              type="button"
              data-testid="intro-next-btn"
              onClick={handleNext}
              className="w-full min-h-[52px] rounded-full bg-[#1A120D] px-6 py-3.5 text-sm font-display font-semibold text-[#FBF7EF] hover:bg-[#2B211B] active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-[0_10px_24px_-12px_rgba(26,18,13,0.45)] cursor-pointer"
            >
              <span>{currentStep.ctaLabel}</span>
              <ArrowRight className="w-4 h-4 text-[#D4A574]" aria-hidden="true" />
            </button>

            <div className="flex items-center justify-center lg:justify-start gap-4 text-xs pt-0.5">
              <button
                type="button"
                onClick={() => onComplete('catalogue')}
                className="min-h-[36px] font-display font-semibold text-[#8A4B2D] hover:underline underline-offset-4 cursor-pointer"
              >
                Explorer le catalogue
              </button>
              <span aria-hidden="true" className="text-[#1A120D]/25">
                ·
              </span>
              <button
                type="button"
                onClick={() => onComplete('login')}
                className="min-h-[36px] font-display font-semibold text-[#5C4B3F] hover:text-[#1A120D] cursor-pointer"
              >
                Me connecter
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
