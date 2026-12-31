import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('site.webmanifest and manifest.json exist and contain required PWA install fields', () => {
  const rootDir = process.cwd();
  const manifestPath = path.resolve(rootDir, 'public/site.webmanifest');
  const manifestJsonPath = path.resolve(rootDir, 'public/manifest.json');

  assert.ok(fs.existsSync(manifestPath), 'public/site.webmanifest must exist');
  assert.ok(fs.existsSync(manifestJsonPath), 'public/manifest.json must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
  assert.equal(manifest.name, 'Goma · Marketplace Bénin');
  assert.equal(manifest.short_name, 'Goma');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.display, 'fullscreen');
  const manifestJson = JSON.parse(fs.readFileSync(manifestJsonPath, 'utf-8'));
  assert.ok(
    manifestJson.display === 'fullscreen' || manifestJson.display === 'standalone',
  );
  assert.ok(
    Array.isArray(manifestJson.display_override) &&
      manifestJson.display_override.includes('fullscreen'),
  );
  assert.ok(Array.isArray(manifest.icons), 'icons must be an array');
  assert.ok(manifest.icons.some((i: { sizes: string }) => i.sizes === '192x192'));
  assert.ok(manifest.icons.some((i: { sizes: string }) => i.sizes === '512x512'));
});

test('index.html explicitly references /site.webmanifest', () => {
  const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf-8');
  assert.match(indexHtml, /<link\s+rel="manifest"\s+href="\/site\.webmanifest"/i);
});

test('vercel.json excludes index.html from dynamic rewrite to protect Workbox precache hash', () => {
  const vercelJson = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'vercel.json'), 'utf-8'));
  const rewrite = vercelJson.rewrites.find((r: { destination: string }) => r.destination.includes('api/render'));
  assert.ok(rewrite, 'rewrite to api/render must exist');
  assert.match(rewrite.source, /index\\\.html/, 'index.html must be excluded from dynamic rewrite');
});
