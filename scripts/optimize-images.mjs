import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const srcImagesDir = path.join(rootDir, 'src', 'assets', 'images');
const outOptimizedDir = path.join(rootDir, 'public', 'optimized', 'images');
const manifestOutPath = path.join(rootDir, 'src', 'data', 'imageManifest.ts');

const HERO_PREFIXES = ['hero_delano_atelier_', 'auth_atelier_lookbook_'];

function isHeroOrLookbook(filename) {
  return HERO_PREFIXES.some((prefix) => filename.startsWith(prefix));
}

function getDimensions(filePath) {
  const out = execFileSync('identify', ['-format', '%w %h', filePath], {
    encoding: 'utf-8',
  }).trim();
  const [wStr, hStr] = out.split(/\s+/);
  return {
    width: Number.parseInt(wStr, 10) || 800,
    height: Number.parseInt(hStr, 10) || 600,
  };
}

function generateLqipDataUrl(sourcePath) {
  const tmpPath = path.join('/tmp', `lqip-${process.pid}-${Math.random().toString(36).slice(2)}.webp`);
  try {
    execFileSync('convert', [
      sourcePath,
      '-auto-orient',
      '-strip',
      '-resize',
      '20x20>',
      '-quality',
      '45',
      '-define',
      'webp:method=6',
      tmpPath,
    ]);
    const buf = fs.readFileSync(tmpPath);
    return `data:image/webp;base64,${buf.toString('base64')}`;
  } finally {
    if (fs.existsSync(tmpPath)) {
      fs.unlinkSync(tmpPath);
    }
  }
}

function main() {
  if (!fs.existsSync(srcImagesDir)) {
    throw new Error(`Dossier introuvable : ${srcImagesDir}`);
  }
  fs.mkdirSync(outOptimizedDir, { recursive: true });

  const files = fs
    .readdirSync(srcImagesDir)
    .filter((f) => /\.(jpe?g|png|webp)$/i.test(f))
    .sort();

  let totalRawBytes = 0;
  let totalFallbackJpgBytes = 0;
  let totalWebp400Bytes = 0;
  let totalWebp800Bytes = 0;
  let totalWebp1200Bytes = 0;

  const entries = {};

  for (const file of files) {
    const srcPath = path.join(srcImagesDir, file);
    const baseName = file.replace(/\.[^.]+$/, '');
    const rawSize = fs.statSync(srcPath).size;
    totalRawBytes += rawSize;

    const needs1200 = isHeroOrLookbook(file);

    // 1. Generate WebP 400w (mobile & grid cards)
    const out400Name = `${baseName}-400.webp`;
    const out400Path = path.join(outOptimizedDir, out400Name);
    execFileSync('convert', [
      srcPath,
      '-auto-orient',
      '-strip',
      '-resize',
      '400x400>',
      '-quality',
      '78',
      '-define',
      'webp:method=6',
      out400Path,
    ]);
    totalWebp400Bytes += fs.statSync(out400Path).size;

    // 2. Generate WebP 800w (PDP gallery & desktop editorial)
    const out800Name = `${baseName}-800.webp`;
    const out800Path = path.join(outOptimizedDir, out800Name);
    execFileSync('convert', [
      srcPath,
      '-auto-orient',
      '-strip',
      '-resize',
      '800x800>',
      '-quality',
      '80',
      '-define',
      'webp:method=6',
      out800Path,
    ]);
    totalWebp800Bytes += fs.statSync(out800Path).size;

    // 3. Optional 1200w WebP for hero / lookbook banners
    let src1200;
    if (needs1200) {
      const out1200Name = `${baseName}-1200.webp`;
      const out1200Path = path.join(outOptimizedDir, out1200Name);
      execFileSync('convert', [
        srcPath,
        '-auto-orient',
        '-strip',
        '-resize',
        '1280x1280>',
        '-quality',
        '82',
        '-define',
        'webp:method=6',
        out1200Path,
      ]);
      totalWebp1200Bytes += fs.statSync(out1200Path).size;
      src1200 = `/optimized/images/${out1200Name}`;
    }

    // 4. Generate tiny 20px LQIP WebP data URL
    const lqip = generateLqipDataUrl(out400Path);

    // 5. Recompress fallback JPG in src/assets/images/ as progressive lightweight JPEG
    const maxJpgDim = needs1200 ? '1280x1280>' : '960x960>';
    const tmpJpg = path.join('/tmp', `opt-${process.pid}-${file}`);
    execFileSync('convert', [
      srcPath,
      '-auto-orient',
      '-strip',
      '-interlace',
      'Plane',
      '-sampling-factor',
      '4:2:0',
      '-resize',
      maxJpgDim,
      '-quality',
      '80',
      tmpJpg,
    ]);
    if (fs.statSync(tmpJpg).size < rawSize) {
      fs.copyFileSync(tmpJpg, srcPath);
    }
    fs.unlinkSync(tmpJpg);
    totalFallbackJpgBytes += fs.statSync(srcPath).size;

    const dims = getDimensions(srcPath);
    const key = `/src/assets/images/${file}`;
    entries[key] = {
      lqip,
      width: dims.width,
      height: dims.height,
      src400: `/optimized/images/${out400Name}`,
      src800: `/optimized/images/${out800Name}`,
      ...(src1200 ? { src1200 } : {}),
      fallbackJpg: key,
    };
  }

  const tsContent = `// Fichier généré automatiquement par scripts/optimize-images.mjs
// Ne pas éditer manuellement : exécutez "npm run optimize:images" après ajout de visuels statiques.

export interface OptimizedImageMeta {
  lqip: string;
  width: number;
  height: number;
  src400: string;
  src800: string;
  src1200?: string;
  fallbackJpg: string;
}

export const IMAGE_OPTIMIZATION_MANIFEST: Record<string, OptimizedImageMeta> = ${JSON.stringify(
    entries,
    null,
    2,
  )};
`;

  fs.writeFileSync(manifestOutPath, tsContent, 'utf-8');

  console.log(`Images traitées : ${files.length}`);
  console.log(`Avant (JPG bruts)        : ${(totalRawBytes / 1024 / 1024).toFixed(2)} Mo`);
  console.log(`Après fallback JPG       : ${(totalFallbackJpgBytes / 1024 / 1024).toFixed(2)} Mo`);
  console.log(`Variantes WebP 400w total: ${(totalWebp400Bytes / 1024).toFixed(0)} Ko (~${Math.round(totalWebp400Bytes / files.length / 1024)} Ko/img)`);
  console.log(`Variantes WebP 800w total: ${(totalWebp800Bytes / 1024).toFixed(0)} Ko (~${Math.round(totalWebp800Bytes / files.length / 1024)} Ko/img)`);
  if (totalWebp1200Bytes > 0) {
    console.log(`Variantes WebP 1200w     : ${(totalWebp1200Bytes / 1024).toFixed(0)} Ko`);
  }
}

main();
