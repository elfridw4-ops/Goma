import QRCode from 'qrcode';
import type { Product, RelayPoint } from '../types/marketplace';
import { formatPriceFcfa } from './marketplaceLogic';

export function buildProductShareUrl(
  productId: string,
  origin = typeof window !== 'undefined'
    ? window.location.origin
    : 'https://goma-collection.bj',
): string {
  return `${origin.replace(/\/$/, '')}/market/product/${encodeURIComponent(productId)}`;
}

export function buildWhatsAppShareUrl(product: Product, shareUrl: string): string {
  const text = [
    `Découvre « ${product.name} » sur Goma Marketplace`,
    `Prix : ${formatPriceFcfa(product.priceFcfa)} · ${product.condition === 'neuf' ? 'Neuf' : 'Friperie 1er choix'}`,
    `Boutique : ${product.shopName} (${product.geoCity})`,
    shareUrl,
  ].join('\n');

  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildFacebookShareUrl(shareUrl: string): string {
  return `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function loadImageElement(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Génère une carte verticale 1080×1920 (format Instagram Stories 9:16) avec photo produit,
 * prix FCFA, point relais et QR code scannable.
 */
export async function renderInstagramStoryCanvas(
  canvas: HTMLCanvasElement,
  product: Product,
  relay: RelayPoint,
  shareUrl: string,
): Promise<void> {
  const WIDTH = 1080;
  const HEIGHT = 1920;
  canvas.width = WIDTH;
  canvas.height = HEIGHT;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Fond éditorial crème chaud & dégradé subtil
  const grad = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
  grad.addColorStop(0, '#F5F0E8');
  grad.addColorStop(0.65, '#EDE4D5');
  grad.addColorStop(1, '#E3D4BE');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // En-tête Goma
  ctx.fillStyle = '#1E1A16';
  ctx.font = '700 38px Georgia, serif';
  ctx.fillText('GOMA — DELANO COLLECTION', 80, 128);

  ctx.fillStyle = '#B4533C';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText(
    `${product.condition === 'neuf' ? 'ÉDITION NEUVE' : 'FRIPERIE VÉRIFIÉE'} · ${product.segment.toUpperCase()}`,
    80,
    176,
  );

  // Carte photo produit
  const cardX = 80;
  const cardY = 230;
  const cardW = 920;
  const cardH = 1020;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.clip();

  ctx.fillStyle = '#DDD3C2';
  ctx.fillRect(cardX, cardY, cardW, cardH);

  const imgSrc = product.images[0];
  if (imgSrc) {
    const img = await loadImageElement(imgSrc);
    if (img) {
      const scale = Math.max(cardW / img.width, cardH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      const drawX = cardX + (cardW - drawW) / 2;
      const drawY = cardY + (cardH - drawH) / 2;
      ctx.drawImage(img, drawX, drawY, drawW, drawH);
    }
  }
  ctx.restore();

  // Bordure fine carte photo
  ctx.strokeStyle = 'rgba(30, 26, 22, 0.14)';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 36);
  ctx.stroke();

  // Panneau info inférieur
  const infoY = 1300;
  ctx.fillStyle = '#1E1A16';
  ctx.font = '700 54px Georgia, serif';
  const title =
    product.name.length > 30 ? `${product.name.slice(0, 29)}…` : product.name;
  ctx.fillText(title, 80, infoY + 46);

  // Prix
  ctx.fillStyle = '#B4533C';
  ctx.font = '700 66px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatPriceFcfa(product.priceFcfa), 80, infoY + 132);

  // Tailles & couleur
  ctx.fillStyle = '#4A4138';
  ctx.font = '500 30px system-ui, -apple-system, sans-serif';
  const colorPart = product.color ? `Couleur : ${product.color} · ` : '';
  ctx.fillText(
    `${colorPart}Tailles : ${product.sizes.join(', ')}`,
    80,
    infoY + 195,
  );

  // Point relais
  ctx.fillStyle = '#2B251F';
  ctx.font = '600 28px system-ui, -apple-system, sans-serif';
  ctx.fillText(`Retrait : ${relay.name}`, 80, infoY + 252);
  ctx.fillStyle = '#6A5D51';
  ctx.font = '400 25px system-ui, -apple-system, sans-serif';
  ctx.fillText(`${relay.hours} · Paiement Mobile Money`, 80, infoY + 295);

  // QR Code en bas à droite
  try {
    const qrDataUrl = await QRCode.toDataURL(shareUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#1E1A16', light: '#FFFFFF' },
    });
    const qrImg = await loadImageElement(qrDataUrl);
    if (qrImg) {
      ctx.fillStyle = '#FFFFFF';
      drawRoundedRect(ctx, 780, 1520, 220, 220, 20);
      ctx.fill();
      ctx.drawImage(qrImg, 792, 1532, 196, 196);
    }
  } catch {
    // Fallback silencieux si génération QR indisponible
  }

  // Pied Story
  ctx.fillStyle = '#1E1A16';
  ctx.font = '600 24px system-ui, -apple-system, sans-serif';
  ctx.fillText('Scannez pour commander sur Goma Bénin', 80, 1790);
}

export async function canvasToPngBlob(
  canvas: HTMLCanvasElement,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 0.95);
  });
}
