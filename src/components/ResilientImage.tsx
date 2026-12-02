import { useEffect, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import { resolveOptimizedImageProps } from '../utils/imageOptimization';

interface ResilientImageProps {
  src: string;
  alt?: string;
  className?: string;
  priority?: boolean;
  decorative?: boolean;
  sizes?: string;
  lqip?: string;
}

export function ResilientImage({
  src,
  alt = '',
  className = '',
  priority = false,
  decorative = false,
  sizes = '(max-width: 639px) 50vw, (max-width: 1023px) 33vw, 25vw',
  lqip,
}: ResilientImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [errorSrc, setErrorSrc] = useState<string | null>(null);

  const resolved = resolveOptimizedImageProps(src, lqip);
  const hasError = !src || errorSrc === src;
  const isLoaded = loadedSrc === src;

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      setLoadedSrc(src);
    }
  }, [src, resolved.webpSrcSet]);

  if (hasError) {
    return (
      <div
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : alt}
        aria-hidden={decorative || undefined}
        className={`flex flex-col items-center justify-center bg-bg-surface-2 text-secondary p-6 text-center ${className}`}
      >
        <ImageOff className="w-7 h-7 mb-2 stroke-[1.5]" aria-hidden="true" />
        {!decorative && (
          <span className="font-display text-sm font-semibold text-text-high">
            {alt}
          </span>
        )}
      </div>
    );
  }

  const isAbsolute = /\babsolute\b/.test(className);
  const wrapperClass = isAbsolute
    ? 'absolute inset-0 block w-full h-full overflow-hidden'
    : 'relative block w-full h-full overflow-hidden';

  const imgOpacityClass = isLoaded ? '' : 'opacity-0';

  return (
    <span className={wrapperClass}>
      {!isLoaded && resolved.lqip && (
        <img
          src={resolved.lqip}
          alt=""
          aria-hidden="true"
          decoding="sync"
          className="absolute inset-0 w-full h-full object-cover scale-110 blur-md pointer-events-none select-none"
        />
      )}

      {!isLoaded && (
        <span
          aria-hidden="true"
          className={`absolute inset-0 pointer-events-none goma-skeleton-shimmer ${
            resolved.lqip ? 'goma-skeleton-lqip-veil' : 'goma-skeleton-base'
          }`}
        />
      )}

      <picture className="block w-full h-full">
        {resolved.webpSrcSet && (
          <source
            type="image/webp"
            srcSet={resolved.webpSrcSet}
            sizes={sizes}
          />
        )}
        <img
          ref={imgRef}
          src={resolved.fallbackSrc}
          alt={decorative ? '' : alt}
          aria-hidden={decorative || undefined}
          width={resolved.width}
          height={resolved.height}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding={priority ? 'sync' : 'async'}
          onLoad={() => setLoadedSrc(src)}
          onError={() => setErrorSrc(src)}
          className={`goma-img-reveal ${className} ${imgOpacityClass}`}
        />
      </picture>
    </span>
  );
}
