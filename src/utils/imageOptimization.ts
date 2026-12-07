import {
  IMAGE_OPTIMIZATION_MANIFEST,
  type OptimizedImageMeta,
} from '../data/imageManifest';

const LQIP_CACHE_KEY = 'goma_lqip_cache_v1';
const MAX_LOCAL_LQIP_ENTRIES = 150;

export interface ResolvedOptimizedImage {
  meta?: OptimizedImageMeta;
  webpSrcSet?: string;
  webpFallbackSrc?: string;
  fallbackSrc: string;
  lqip?: string;
  width?: number;
  height?: number;
  isInlineDataUrl: boolean;
}

function readLocalLqipMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(LQIP_CACHE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object'
      ? (parsed as Record<string, string>)
      : {};
  } catch {
    return {};
  }
}

export function cacheLqipForUrl(url: string, lqip: string): void {
  if (
    typeof window === 'undefined' ||
    !url ||
    !lqip ||
    url.startsWith('data:') ||
    !lqip.startsWith('data:image/')
  ) {
    return;
  }
  try {
    const current = readLocalLqipMap();
    const entries = Object.entries(current).filter(([k]) => k !== url);
    entries.push([url, lqip]);
    const trimmed = entries.slice(-MAX_LOCAL_LQIP_ENTRIES);
    window.localStorage.setItem(
      LQIP_CACHE_KEY,
      JSON.stringify(Object.fromEntries(trimmed)),
    );
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function getCachedLqip(url: string): string | undefined {
  if (!url || url.startsWith('data:')) return undefined;
  const manifestHit = IMAGE_OPTIMIZATION_MANIFEST[url];
  if (manifestHit) return manifestHit.lqip;
  const localMap = readLocalLqipMap();
  return localMap[url];
}

export function resolveOptimizedImageProps(
  src: string,
  explicitLqip?: string,
): ResolvedOptimizedImage {
  const cleanSrc = (src || '').trim();
  const isInlineDataUrl = cleanSrc.startsWith('data:');
  const meta = IMAGE_OPTIMIZATION_MANIFEST[cleanSrc];

  if (meta) {
    const srcSetParts = [`${meta.src400} 400w`, `${meta.src800} 800w`];
    if (meta.src1200) {
      srcSetParts.push(`${meta.src1200} 1200w`);
    }
    return {
      meta,
      webpSrcSet: srcSetParts.join(', '),
      webpFallbackSrc: meta.src800,
      fallbackSrc: meta.fallbackJpg,
      lqip: explicitLqip || meta.lqip,
      width: meta.width,
      height: meta.height,
      isInlineDataUrl: false,
    };
  }

  return {
    fallbackSrc: cleanSrc,
    lqip: explicitLqip || (isInlineDataUrl ? undefined : getCachedLqip(cleanSrc)),
    isInlineDataUrl,
  };
}
