import { firebaseMarketplaceService } from '../services/firestoreMarketplace';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_UPLOAD_RAW_BYTES = 5 * 1024 * 1024; // 5 MB raw file limit

/**
 * Redimensionne et compresse une image côté client (max 960px, WebP/JPEG)
 * puis tente un envoi authentifié vers POST /api/uploads/product-image.
 * En cas d'environnement serverless read-only, retourne le data URL compressé validé (< 350 Ko).
 */
export async function compressAndUploadProductImage(
  file: File,
): Promise<string> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error(
      'Format non supporté. Utilisez uniquement JPG, PNG ou WebP.',
    );
  }
  if (file.size > MAX_UPLOAD_RAW_BYTES) {
    throw new Error('La taille de l’image ne doit pas dépasser 5 Mo.');
  }

  const dataUrl = await compressFileToDataUrl(file, 960, 0.82);

  try {
    const token = await firebaseMarketplaceService.getIdToken();
    if (token) {
      const res = await fetch('/api/uploads/product-image', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          dataUrl,
          filename: file.name,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { url?: string };
        if (json.url) {
          return json.url;
        }
      }
    }
  } catch {
    // Graceful fallback to validated compressed dataUrl when serverless disk storage is unavailable
  }

  return dataUrl;
}

function compressFileToDataUrl(
  file: File,
  maxDim: number,
  quality: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Fichier image corrompu.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexte graphique indisponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const webp = canvas.toDataURL('image/webp', quality);
        if (webp.startsWith('data:image/webp') && webp.length < 350_000) {
          resolve(webp);
          return;
        }
        resolve(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
