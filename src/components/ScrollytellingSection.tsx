import { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import { INITIAL_PRODUCTS, STORY_CHAPTERS } from '../data/catalog';
import { formatPriceFcfa } from '../utils/marketplaceLogic';
import { soundFx } from '../utils/soundService';
import { ResilientImage } from './ResilientImage';

function ChapterVisualStage({
  chapterIndex,
  compact = false,
}: {
  chapterIndex: number;
  compact?: boolean;
}) {
  if (chapterIndex === 0) {
    return (
      <div
        data-testid={compact ? 'mobile-scrolly-stage-0' : 'scrolly-stage-0'}
        className={`relative rounded-[var(--radius-card)] overflow-hidden bg-bg-surface-2 shadow-layer-lg ${
          compact ? 'aspect-[4/3]' : 'aspect-[4/5]'
        } flex flex-col justify-end`}
      >
        <ResilientImage
          src={INITIAL_PRODUCTS[0].images[0]}
          priority={!compact}
          sizes="(max-width: 1023px) 100vw, 42vw"
          alt={INITIAL_PRODUCTS[0].name}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1A120D]/90 via-[#2B211B]/25 to-transparent pointer-events-none" />
        <div className="relative z-10 p-4 sm:p-6 flex items-baseline justify-between gap-4 text-[#FBF7EF]">
          <p className="font-display text-sm sm:text-base font-bold">
            Sélection Frip &amp; Neuf · Cotonou
          </p>
          <span className="font-mono-tabular text-xs font-semibold text-[#D4A574] shrink-0">
            Dès {formatPriceFcfa(INITIAL_PRODUCTS[0].priceFcfa)}
          </span>
        </div>
      </div>
    );
  }

  if (chapterIndex === 1) {
    return (
      <div
        data-testid={compact ? 'mobile-scrolly-stage-1' : 'scrolly-stage-1'}
        className="space-y-3"
      >
        <div className="grid grid-cols-2 gap-3">
          {INITIAL_PRODUCTS.slice(5, 7).map((item) => (
            <div
              key={item.id}
              className="relative rounded-[var(--radius-button)] overflow-hidden bg-bg-surface-2 shadow-layer-md aspect-[4/5] flex flex-col justify-end"
            >
              <ResilientImage
                src={item.images[0]}
                priority={!compact}
                sizes="(max-width: 1023px) 50vw, 22vw"
                alt={item.name}
                className="absolute inset-0 w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1A120D]/85 via-transparent to-transparent pointer-events-none" />
              <div className="relative z-10 p-3 text-[#FBF7EF]">
                <p className="font-display text-xs font-bold truncate">
                  {item.name}
                </p>
                <span className="font-mono-tabular text-[11px] text-[#D4A574]">
                  {formatPriceFcfa(item.priceFcfa)}
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="rounded-[var(--radius-button)] bg-[#2B211B]/92 border border-[#453528] text-[#FBF7EF] p-3.5 sm:p-4 shadow-layer-md backdrop-blur-md">
          <p className="font-body text-xs sm:text-sm text-[#F2E9DA]">
            Mon Dressing mémorise vos tailles préférées et vous alerte dès le retour en stock de vos favoris.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid={compact ? 'mobile-scrolly-stage-2' : 'scrolly-stage-2'}
      className={`relative rounded-[var(--radius-card)] overflow-hidden bg-bg-surface-2 shadow-layer-lg ${
        compact ? 'aspect-[4/3]' : 'aspect-[4/5]'
      } flex flex-col justify-end`}
    >
      <ResilientImage
        src={INITIAL_PRODUCTS[7].images[0]}
        priority={!compact}
        sizes="(max-width: 1023px) 100vw, 42vw"
        alt={INITIAL_PRODUCTS[7].name}
        className="absolute inset-0 w-full h-full object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#1A120D]/90 via-[#2B211B]/25 to-transparent pointer-events-none" />
      <div className="relative z-10 p-4 sm:p-6 flex items-baseline justify-between gap-4 text-[#FBF7EF]">
        <p className="font-display text-sm sm:text-base font-bold">
          Cotonou · Calavi · Porto-Novo
        </p>
        <span className="font-mono-tabular text-xs font-semibold text-[#D4A574] shrink-0">
          <span translate="no">MTN</span> / <span translate="no">Moov</span> / Cash
        </span>
      </div>
    </div>
  );
}

export function ScrollytellingSection() {
  const containerRef = useRef<HTMLElement>(null);
  const mobileChapterRefs = useRef<Array<HTMLElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ['start start', 'end end'],
  });

  const railScaleY = useTransform(scrollYProgress, [0, 1], [0.1, 1]);

  useMotionValueEvent(scrollYProgress, 'change', (latest) => {
    if (shouldReduceMotion) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
    if (latest < 0.35) {
      setActiveIndex(0);
    } else if (latest < 0.7) {
      setActiveIndex(1);
    } else {
      setActiveIndex(2);
    }
  });

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (window.innerWidth >= 1024) return;
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const idxAttr = entry.target.getAttribute('data-chapter-index');
            const parsed = idxAttr ? Number.parseInt(idxAttr, 10) : NaN;
            if (Number.isFinite(parsed)) {
              setActiveIndex(parsed);
            }
          }
        }
      },
      {
        rootMargin: '-32% 0px -48% 0px',
        threshold: 0.1,
      },
    );

    for (const el of mobileChapterRefs.current) {
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const activeChapter = STORY_CHAPTERS[activeIndex];

  const jumpToChapter = (idx: number) => {
    soundFx.playClick();
    setActiveIndex(idx);
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    const targetEl = isDesktop
      ? document.getElementById(`story-chapter-${idx}`)
      : document.getElementById(`mobile-story-chapter-${idx}`);
    if (targetEl) {
      targetEl.scrollIntoView({
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
        block: isDesktop ? 'center' : 'start',
      });
    }
  };

  const mobileProgressPct = ((activeIndex + 1) / STORY_CHAPTERS.length) * 100;

  return (
    <section
      id="parcours"
      ref={containerRef}
      className="scroll-mt-24 relative py-14 sm:py-24 bg-bg-surface-1 border-y border-border"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="max-w-xl mb-6 sm:mb-14 lg:mb-16">
          <p className="text-xs font-display font-semibold tracking-[0.06em] text-secondary mb-2">
            L’Expérience <span translate="no">Goma</span>
          </p>
          <h2 className="font-display text-[clamp(1.75rem,3vw,2.4rem)] font-bold leading-[1.12] text-text-high [text-wrap:balance]">
            Acheter et vendre avec la même simplicité.
          </h2>
        </div>

        {/* --- VUE MOBILE --- */}
        <div className="block lg:hidden">
          <div className="sticky top-0 z-30 -mx-4 px-4 pt-3 pb-2.5 glass-surface-light border-b border-border mb-8">
            <div className="flex items-center justify-between gap-3">
              <div
                className="flex items-center gap-1.5"
                role="tablist"
                aria-label="Étapes du parcours client sur mobile"
              >
                {STORY_CHAPTERS.map((chapter, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={chapter.index}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => jumpToChapter(idx)}
                      className={`font-mono-tabular text-xs min-h-[44px] min-w-[44px] px-2.5 py-2 flex items-center justify-center rounded-md active:scale-[0.97] transition-[background-color,color,transform] duration-150 cursor-pointer touch-manipulation ${
                        isActive
                          ? 'font-bold text-text-high bg-primary/15 border-b-2 border-primary'
                          : 'text-text-medium hover:text-text-high'
                      }`}
                    >
                      {chapter.index}
                    </button>
                  );
                })}
              </div>

              <span className="font-display text-xs font-semibold text-secondary truncate">
                {activeChapter.eyebrow}
              </span>

              <span className="font-mono-tabular text-xs text-text-medium shrink-0">
                {activeChapter.index} / 03
              </span>
            </div>

            <div className="mt-2 h-[2px] w-full bg-border overflow-hidden rounded-full">
              <div
                className="h-full bg-primary transition-[width] duration-300 ease-out"
                style={{ width: `${mobileProgressPct}%` }}
              />
            </div>
          </div>

          <div className="space-y-12">
            {STORY_CHAPTERS.map((chapter, idx) => {
              const isCurrent = shouldReduceMotion || idx === activeIndex;
              return (
                <article
                  id={`mobile-story-chapter-${idx}`}
                  data-chapter-index={idx}
                  ref={(el) => {
                    mobileChapterRefs.current[idx] = el;
                  }}
                  key={chapter.index}
                  className={`scroll-mt-24 space-y-4 transition-opacity duration-300 ${
                    idx > 0 ? 'pt-8 border-t border-border' : ''
                  } ${isCurrent ? 'opacity-100' : 'opacity-90'}`}
                >
                  <div className="flex items-baseline justify-between gap-4">
                    <span className="font-mono-tabular text-xs font-medium text-secondary">
                      {chapter.index} · {chapter.eyebrow}
                    </span>
                    <span className="font-mono-tabular text-xs font-semibold text-text-medium">
                      {chapter.metricValue}
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold leading-snug text-text-high">
                    {chapter.title}
                  </h3>

                  <p className="font-body text-sm leading-[1.65] text-text-medium">
                    {chapter.summary}
                  </p>

                  <div className="pt-1">
                    <ChapterVisualStage chapterIndex={idx} compact />
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* --- VUE DESKTOP --- */}
        <div className="hidden lg:grid grid-cols-12 gap-16 items-start">
          <div className="col-span-5 sticky top-28 h-[calc(100vh-8rem)] flex flex-col justify-center">
            <div className="flex gap-6 items-stretch">
              <div
                aria-hidden="true"
                className="w-[2px] bg-border shrink-0 overflow-hidden"
              >
                <motion.div
                  style={
                    shouldReduceMotion
                      ? { scaleY: 1, transformOrigin: 'top' }
                      : { scaleY: railScaleY, transformOrigin: 'top' }
                  }
                  className="w-full h-full bg-primary"
                />
              </div>

              <div className="flex-1 min-w-0 space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div
                    className="flex items-center gap-4"
                    role="tablist"
                    aria-label="Étapes du parcours client"
                  >
                    {STORY_CHAPTERS.map((chapter, idx) => {
                      const isActive = idx === activeIndex;
                      return (
                        <button
                          key={chapter.index}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => jumpToChapter(idx)}
                          className={`font-mono-tabular text-xs pb-1 transition-colors cursor-pointer ${
                            isActive
                              ? 'font-medium text-text-high border-b border-primary'
                              : 'text-text-medium hover:text-text-high'
                          }`}
                        >
                          {chapter.index}
                        </button>
                      );
                    })}
                  </div>
                  <span className="font-mono-tabular text-xs text-text-medium">
                    {activeChapter.index} / 03
                  </span>
                </div>

                <ChapterVisualStage chapterIndex={activeIndex} />
              </div>
            </div>
          </div>

          <div className="col-span-7 space-y-[40vh] py-8">
            {STORY_CHAPTERS.map((chapter, idx) => {
              const isCurrent = shouldReduceMotion || idx === activeIndex;
              return (
                <article
                  id={`story-chapter-${idx}`}
                  key={chapter.index}
                  className={`scrolly-chapter border-t border-border pt-8 transition-opacity duration-300 ${
                    isCurrent ? 'opacity-100' : 'opacity-50'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-4 mb-3">
                    <span className="font-mono-tabular text-xs font-medium text-secondary">
                      {chapter.index} · {chapter.eyebrow}
                    </span>
                    <span className="font-mono-tabular text-xs text-text-medium">
                      {chapter.metricValue}
                    </span>
                  </div>

                  <h3 className="font-display text-xl sm:text-2xl font-bold leading-snug text-text-high mb-3">
                    {chapter.title}
                  </h3>

                  <p className="font-body text-base leading-[1.7] text-text-medium max-w-[65ch]">
                    {chapter.summary}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
