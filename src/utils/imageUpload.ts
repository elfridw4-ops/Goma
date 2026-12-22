import type { ProductColor } from '../types/marketplace';
import { apiClient } from '../services/apiClient';
import { marketplaceService } from '../services/marketplaceService';
import { detectDominantColorFromRgba } from './colorDetection';
import { cacheLqipForUrl } from './imageOptimization';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_RAW_BYTES = 5 * 1024 * 1024; // 5 MB raw file limit
export const IMAGE_UPLOAD_TARGET_MAX_BYTES = 110_000; // ~110 KB max payload after strict WebP compression

export interface OptimizedUploadResult {
  url: string;
  lqip: string;
  width: number;
  height: number;
  compressedBytes: number;
  suggestedColor?: ProductColor;
}

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const b64Len = dataUrl.length - (commaIdx + 1);
  return Math.floor((b64Len * 3) / 4);
}

/**
 * Compresse strictement en WebP côté client (multi-passes jusqu'à <= 110 Ko)
 * + génère un micro-aperçu flouté LQIP (20px, < 600 octets), sans aucun service cloud externe.
 * Tente ensuite un envoi authentifié vers POST /api/uploads/product-image.
 */
export async function compressAndUploadProductImageWithMeta(
  file: File,
): Promise<OptimizedUploadResult> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      'Format non supporté. Utilisez uniquement JPG, PNG ou WebP.',
    );
  }
  if (file.size > MAX_UPLOAD_RAW_BYTES) {
    throw new Error('La taille de l’image ne doit pas dépasser 5 Mo.');
  }

  const compressed = await compressFileToStrictWebp(file);

  try {
    const token = await marketplaceService.getIdToken();
    if (token) {
      const res = await fetch(apiClient.buildUrl('/api/uploads/product-image'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dataUrl: compressed.dataUrl,
          filename: file.name,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) {
          cacheLqipForUrl(json.url, compressed.lqip);
          return {
            url: json.url,
            lqip: compressed.lqip,
            width: compressed.width,
            height: compressed.height,
            compressedBytes: compressed.compressedBytes,
            suggestedColor: compressed.suggestedColor,
          };
        }
      }
    }
  } catch {
    // Graceful fallback to validated strict WebP compressed dataUrl when serverless FS is read-only
  }

  return {
    url: compressed.dataUrl,
    lqip: compressed.lqip,
    width: compressed.width,
    height: compressed.height,
    compressedBytes: compressed.compressedBytes,
    suggestedColor: compressed.suggestedColor,
  };
}

export async function compressAndUploadProductImage(
  file: File,
): Promise<string> {
  const result = await compressAndUploadProductImageWithMeta(file);
  return result.url;
}

function renderCanvasScaled(
  img: HTMLImageElement,
  maxDim: number,
): { canvas: HTMLCanvasElement; width: number; height: number } {
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Contexte graphique indisponible.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, 0, 0, width, height);
  return { canvas, width, height };
}

function encodeBestUnderLimit(
  canvas: HTMLCanvasElement,
  mime: 'image/webp' | 'image/jpeg',
  qualities: number[],
): { dataUrl: string; bytes: number } | null {
  let lastDataUrl = '';
  let lastBytes = Infinity;
  for (const q of qualities) {
    const encoded = canvas.toDataURL(mime, q);
    if (!encoded.startsWith(`data:${mime}`)) {
      return null;
    }
    const bytes = estimateDataUrlBytes(encoded);
    lastDataUrl = encoded;
    lastBytes = bytes;
    if (bytes <= IMAGE_UPLOAD_TARGET_MAX_BYTES) {
      return { dataUrl: encoded, bytes };
    }
  }
  return lastDataUrl ? { dataUrl: lastDataUrl, bytes: lastBytes } : null;
}

function compressFileToStrictWebp(file: File): Promise<{
  dataUrl: string;
  lqip: string;
  width: number;
  height: number;
  compressedBytes: number;
  suggestedColor?: ProductColor;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Fichier image corrompu.'));
      img.onload = () => {
        try {
          // 1. Generate ultra-light 20px LQIP preview (< 600 bytes)
          const lqipRender = renderCanvasScaled(img, 20);
          const lqipWebp = lqipRender.canvas.toDataURL('image/webp', 0.45);
          const lqip = lqipWebp.startsWith('data:image/webp')
            ? lqipWebp
            : lqipRender.canvas.toDataURL('image/jpeg', 0.45);

          // 1b. Analyze 64px canvas sample for dominant / multicolor product swatch suggestion
          let suggestedColor: ProductColor | undefined;
          try {
            const sampleRender = renderCanvasScaled(img, 64);
            const sampleCtx = sampleRender.canvas.getContext('2d');
            if (sampleCtx) {
              const imageData = sampleCtx.getImageData(
                0,
                0,
                sampleRender.width,
                sampleRender.height,
              );
              suggestedColor = detectDominantColorFromRgba(
                imageData.data,
                sampleRender.width,
                sampleRender.height,
              ).color;
            }
          } catch {
            // Color suggestion is best-effort only
          }

          // 2. Strict WebP adaptive pass at 800px max, falling back to 640px if needed
          const pass800 = renderCanvasScaled(img, 800);
          const webp800 = encodeBestUnderLimit(
            pass800.canvas,
            'image/webp',
            [0.78, 0.66, 0.54, 0.44],
          );

          if (webp800 && webp800.bytes <= IMAGE_UPLOAD_TARGET_MAX_BYTES) {
            resolve({
              dataUrl: webp800.dataUrl,
              lqip,
              width: pass800.width,
              height: pass800.height,
              compressedBytes: webp800.bytes,
              suggestedColor,
            });
            return;
          }

          const pass640 = renderCanvasScaled(img, 640);
          const webp640 = encodeBestUnderLimit(
            pass640.canvas,
            'image/webp',
            [0.64, 0.52, 0.42],
          );
          if (webp640) {
            resolve({
              dataUrl: webp640.dataUrl,
              lqip,
              width: pass640.width,
              height: pass640.height,
              compressedBytes: webp640.bytes,
              suggestedColor,
            });
            return;
          }

          // Fallback only if browser canvas lacks WebP encoding
          const jpgFallback = encodeBestUnderLimit(
            pass640.canvas,
            'image/jpeg',
            [0.72, 0.58, 0.46],
          );
          if (!jpgFallback) {
            reject(new Error('Échec de compression image.'));
            return;
          }
          resolve({
            dataUrl: jpgFallback.dataUrl,
            lqip,
            width: pass640.width,
            height: pass640.height,
            compressedBytes: jpgFallback.bytes,
            suggestedColor,
          });
        } catch (err) {
          reject(
            err instanceof Error
              ? err
              : new Error('Impossible de compresser la photo.'),
          );
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
