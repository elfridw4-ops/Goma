import type { ProductColor } from '../types/marketplace';

export interface RgbaColorDetectionResult {
  color: ProductColor;
  isMulticolor: boolean;
}

/**
 * Convertit un triplet RGB (0..255) en HSL (h: 0..360, s: 0..100, l: 0..100).
 */
export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): { h: number; s: number; l: number } {
  const rn = Math.max(0, Math.min(255, r)) / 255;
  const gn = Math.max(0, Math.min(255, g)) / 255;
  const bn = Math.max(0, Math.min(255, b)) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: l * 100 };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return {
    h: (h * 60 + 360) % 360,
    s: s * 100,
    l: l * 100,
  };
}

/**
 * Associe un pixel RGB (issus de l'objet photographié) au libellé ProductColor le plus fidèle.
 */
export function classifyRgbToProductColor(
  r: number,
  g: number,
  b: number,
): ProductColor {
  const { h, s, l } = rgbToHsl(r, g, b);

  // Achromatiques (Noir, Gris, Blanc, Argenté, Ivoire)
  if (l <= 16) return 'Noir';
  if (l >= 91 && s <= 25) return 'Blanc';
  if (l >= 80 && s <= 26 && h >= 25 && h <= 65) return 'Ivoire';
  if (s <= 13) {
    if (l >= 68 && l < 84) return 'Argenté';
    if (l >= 84) return 'Blanc';
    return 'Gris';
  }

  // Tons neutres / terre à faible saturation
  if (s <= 36) {
    if (h >= 15 && h <= 52) {
      if (l >= 72) return 'Beige';
      if (l >= 56) return 'Sable';
      if (l >= 34) return 'Marron';
      return 'Marron';
    }
    if (l >= 74) return 'Gris';
    if (l <= 26) return 'Noir';
  }

  // Chromatique par teinte HSL (h: 0..360)
  if (h < 14 || h >= 345) {
    if (l < 34) return 'Bordeaux';
    if (l > 66) return 'Rose';
    return 'Rouge';
  }

  if (h >= 14 && h < 34) {
    if (l < 36) return 'Marron';
    if (s < 58 && l < 56) return 'Argile';
    if (s >= 55 && l >= 44 && l <= 66) return 'Orange';
    if (l < 52) return 'Cognac';
    return 'Argile';
  }

  if (h >= 34 && h < 56) {
    if (l < 36) return 'Marron';
    if (s >= 55 && l >= 58) return 'Jaune';
    if (s >= 42 && l >= 42) return 'Moutarde';
    if (l >= 64) return 'Sable';
    return 'Doré';
  }

  if (h >= 56 && h < 75) {
    if (l >= 58 && s >= 55) return 'Jaune';
    if (l < 48 || s < 48) return 'Olive';
    return 'Vert';
  }

  if (h >= 75 && h < 165) {
    if (s < 38 && l < 52) return 'Olive';
    return 'Vert';
  }

  if (h >= 165 && h < 252) {
    if (l < 36 || (h >= 210 && s < 55 && l < 48)) return 'Indigo';
    return 'Bleu';
  }

  if (h >= 252 && h < 305) {
    return 'Violet';
  }

  // 305..345 : Rose / Magenta / Bordeaux foncé
  if (l < 32) return 'Bordeaux';
  return 'Rose';
}

const CHROMATIC_MULTI_SET = new Set<ProductColor>([
  'Rouge',
  'Bordeaux',
  'Orange',
  'Jaune',
  'Moutarde',
  'Vert',
  'Olive',
  'Bleu',
  'Indigo',
  'Rose',
  'Violet',
]);

/**
 * Détecte la couleur dominante (ou Multicolore) à partir d'un buffer RGBA canvas.
 * Pondère fortement la zone centrale (60 % centraux) où se situe le vêtement/accessoire
 * afin de ne pas se faire piéger par un mur ou une table neutre en arrière-plan.
 */
export function detectDominantColorFromRgba(
  data: Uint8ClampedArray | number[],
  width: number,
  height: number,
): RgbaColorDetectionResult {
  if (width <= 0 || height <= 0 || data.length < width * height * 4) {
    return { color: 'Sable', isMulticolor: false };
  }

  const weights = new Map<ProductColor, number>();
  let totalWeight = 0;

  const xMin = Math.floor(width * 0.2);
  const xMax = Math.ceil(width * 0.8);
  const yMin = Math.floor(height * 0.2);
  const yMax = Math.ceil(height * 0.8);

  const step = width * height > 8192 ? 2 : 1;

  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const idx = (y * width + x) * 4;
      const a = data[idx + 3] ?? 255;
      if (a < 128) continue;

      const r = data[idx] ?? 0;
      const g = data[idx + 1] ?? 0;
      const b = data[idx + 2] ?? 0;

      const inCenter = x >= xMin && x <= xMax && y >= yMin && y <= yMax;
      const color = classifyRgbToProductColor(r, g, b);

      // Le centre a un poids x3 ; les pixels très pâles en bordure (fond studio) sont atténués
      const isLikelyBackdrop =
        !inCenter && (color === 'Blanc' || color === 'Ivoire' || color === 'Beige' || color === 'Sable');
      const w = inCenter ? 3 : isLikelyBackdrop ? 0.35 : 1;

      weights.set(color, (weights.get(color) ?? 0) + w);
      totalWeight += w;
    }
  }

  if (totalWeight <= 0 || weights.size === 0) {
    return { color: 'Sable', isMulticolor: false };
  }

  // Détection Multicolore : au moins 3 teintes chromatiques distinctes >= 14 % chacune
  let chromaticWeight = 0;
  for (const [col, w] of weights.entries()) {
    if (CHROMATIC_MULTI_SET.has(col)) {
      chromaticWeight += w;
    }
  }

  if (chromaticWeight >= totalWeight * 0.45) {
    let distinctMajorHues = 0;
    for (const [col, w] of weights.entries()) {
      if (CHROMATIC_MULTI_SET.has(col) && w / chromaticWeight >= 0.16) {
        distinctMajorHues += 1;
      }
    }
    if (distinctMajorHues >= 3) {
      return { color: 'Multicolore', isMulticolor: true };
    }
  }

  // Préférer la teinte chromatique si elle est proche du fond neutre en poids
  let bestColor: ProductColor = 'Sable';
  let bestScore = -1;
  for (const [col, w] of weights.entries()) {
    const isNeutralBackdrop =
      col === 'Blanc' || col === 'Ivoire' || col === 'Beige' || col === 'Sable';
    const score = isNeutralBackdrop ? w * 0.85 : w;
    if (score > bestScore) {
      bestScore = score;
      bestColor = col;
    }
  }

  return { color: bestColor, isMulticolor: false };
}
