import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  AUTH_LOOKBOOK_IMAGE,
  HERO_IMAGE_URL,
  INITIAL_PRODUCTS,
  MARKET_BANNERS,
  SEGMENT_VISUALS,
} from '../data/catalog';
import { IMAGE_OPTIMIZATION_MANIFEST } from '../data/imageManifest';
import { isValidImageUrl } from './catalogHelpers';
import { resolveOptimizedImageProps } from './imageOptimization';
import { createProductFromDraft } from './marketplaceLogic';

test('toutes les images statiques du catalogue et des visuels ont un manifest et des fichiers WebP sur disque', () => {
  const referencedImages = new Set<string>([
    HERO_IMAGE_URL,
    AUTH_LOOKBOOK_IMAGE,
    ...Object.values(SEGMENT_VISUALS).map((v) => v.imageUrl),
    ...MARKET_BANNERS.map((b) => b.imageUrl),
    ...INITIAL_PRODUCTS.flatMap((p) => p.images),
  ]);

  assert.ok(referencedImages.size >= 30, 'Le catalogue doit référencer au moins 30 images statiques');

  for (const imgPath of referencedImages) {
    const meta = IMAGE_OPTIMIZATION_MANIFEST[imgPath];
    assert.ok(meta, `Image manquante dans IMAGE_OPTIMIZATION_MANIFEST : ${imgPath}`);
    assert.ok(meta.width > 0 && meta.height > 0, `Dimensions invalides pour ${imgPath}`);
    assert.match(meta.lqip, /^data:image\/webp;base64,[A-Za-z0-9+/=]+$/, `LQIP WebP invalide pour ${imgPath}`);
    assert.ok(Buffer.byteLength(meta.lqip, 'utf-8') < 1000, `LQIP trop lourd pour ${imgPath}`);

    const path400 = path.resolve(process.cwd(), 'public', meta.src400.replace(/^\/+/, ''));
    const path800 = path.resolve(process.cwd(), 'public', meta.src800.replace(/^\/+/, ''));
    const pathFallback = path.resolve(process.cwd(), meta.fallbackJpg.replace(/^\/+/, ''));

    assert.ok(fs.existsSync(path400), `Variante 400w absente : ${meta.src400}`);
    assert.ok(fs.existsSync(path800), `Variante 800w absente : ${meta.src800}`);
    assert.ok(fs.existsSync(pathFallback), `Fallback JPG absent : ${meta.fallbackJpg}`);

    const size400 = fs.statSync(path400).size;
    const size800 = fs.statSync(path800).size;
    assert.ok(size400 > 0 && size400 < 80_000, `Variante 400w trop lourde (${size400} o) : ${meta.src400}`);
    assert.ok(size800 > 0 && size800 < 160_000, `Variante 800w trop lourde (${size800} o) : ${meta.src800}`);

    if (meta.src1200) {
      const path1200 = path.resolve(process.cwd(), 'public', meta.src1200.replace(/^\/+/, ''));
      assert.ok(fs.existsSync(path1200), `Variante 1200w absente : ${meta.src1200}`);
    }
  }
});

test('resolveOptimizedImageProps construit srcSet multi-tailles, lqip et gère les URL externes ou data', () => {
  const heroResolved = resolveOptimizedImageProps(HERO_IMAGE_URL);
  assert.equal(heroResolved.isInlineDataUrl, false);
  assert.ok(heroResolved.webpSrcSet?.includes('400w'));
  assert.ok(heroResolved.webpSrcSet?.includes('800w'));
  assert.ok(heroResolved.webpSrcSet?.includes('1200w'));
  assert.equal(heroResolved.webpFallbackSrc, '/optimized/images/hero_delano_atelier_1795342523809-800.webp');
  assert.equal(heroResolved.fallbackSrc, HERO_IMAGE_URL);
  assert.ok(heroResolved.lqip?.startsWith('data:image/webp;base64,'));
  assert.equal(heroResolved.width, 1280);
  assert.equal(heroResolved.height, 714);

  const inlineData = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
  const inlineResolved = resolveOptimizedImageProps(inlineData, 'data:image/webp;base64,ignored');
  assert.equal(inlineResolved.isInlineDataUrl, true);
  assert.equal(inlineResolved.fallbackSrc, inlineData);
  assert.equal(inlineResolved.webpSrcSet, undefined);

  const uploadUrl = '/uploads/products/test-123.webp';
  const explicitLqip = 'data:image/webp;base64,UklGRh4=';
  const uploadResolved = resolveOptimizedImageProps(uploadUrl, explicitLqip);
  assert.equal(uploadResolved.fallbackSrc, uploadUrl);
  assert.equal(uploadResolved.lqip, explicitLqip);
});

test('isValidImageUrl accepte /optimized/, /uploads/ et WebP data URL, et rejette les schémas dangereux', () => {
  assert.equal(isValidImageUrl('/optimized/images/prod_test-400.webp'), true);
  assert.equal(isValidImageUrl('/uploads/products/abc.webp'), true);
  assert.equal(isValidImageUrl('https://cdn.example.com/photo.webp'), true);
  assert.equal(isValidImageUrl('data:image/webp;base64,UklGRh4='), true);
  assert.equal(isValidImageUrl('javascript:alert(1)'), false);
  assert.equal(isValidImageUrl('http://insecure.example.com/a.jpg'), false);
});

test('createProductFromDraft préserve imageBlurMap pour les uploads vendeurs', () => {
  const product = createProductFromDraft(
    {
      name: 'Robe Indigo Cotonou',
      condition: 'neuf',
      segment: 'Femme',
      color: 'Indigo',
      priceFcfa: '15000',
      material: 'Coton tissé',
      sizesInput: 'M',
      stockCount: '2',
      isUniquePiece: false,
      images: ['/uploads/products/robe.webp'],
      imageBlurMap: { '/uploads/products/robe.webp': 'data:image/webp;base64,UklGRh4=' },
      description: 'Coupe fluide réalisée à Cotonou.',
      geoCity: 'Cotonou',
    },
    1,
    'Atelier Haie Vive',
    { shopId: 'shop-atelier-haie-vive', ownerUid: 'vendor-uid-1' },
  );

  assert.deepEqual(product.imageBlurMap, {
    '/uploads/products/robe.webp': 'data:image/webp;base64,UklGRh4=',
  });
});
