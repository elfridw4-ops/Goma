import {createRoot} from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { initPWAInstallListener } from './components/pwa/usePWAInstall.ts';
import './index.css';

initPWAInstallListener();

async function warmOfflineAssets(): Promise<void> {
  if (
    typeof window === 'undefined' ||
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !navigator.onLine
  ) {
    return;
  }

  try {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 1500);
        navigator.serviceWorker.addEventListener(
          'controllerchange',
          () => {
            window.clearTimeout(timer);
            resolve();
          },
          { once: true },
        );
      });
    }

    if (!navigator.onLine) return;

    const urlsToWarm = new Set<string>([
      '/',
      '/index.html',
      '/site.webmanifest',
      '/manifest.json',
      '/pwa-192x192.png',
      '/pwa-512x512.png',
      '/icon.svg',
    ]);

    // Réchauffer les feuilles de styles Google Fonts (et leurs woff2) via le Service Worker
    const fontLinks = Array.from(
      document.querySelectorAll<HTMLLinkElement>(
        'link[rel="stylesheet"][href*="fonts.googleapis.com"]',
      ),
    );
    for (const link of fontLinks) {
      if (link.href) urlsToWarm.add(link.href);
    }

    if (import.meta.env.DEV) {
      urlsToWarm.add('/@react-refresh');
      urlsToWarm.add('/@vite-plugin-pwa/pwa-entry-point-loaded');

      const origin = window.location.origin;
      const entries = performance.getEntriesByType(
        'resource',
      ) as PerformanceResourceTiming[];
      for (const entry of entries) {
        if (!entry.name.startsWith(origin)) continue;
        const rel = entry.name.slice(origin.length);
        if (
          rel.startsWith('/@') ||
          rel.startsWith('/src/') ||
          rel.startsWith('/node_modules/') ||
          rel.startsWith('/optimized/images/') ||
          rel.includes('firebase-applet-config.json') ||
          rel.includes('?import')
        ) {
          urlsToWarm.add(rel);
        }
      }

      try {
        const { IMAGE_OPTIMIZATION_MANIFEST } = await import('./data/imageManifest');
        for (const meta of Object.values(IMAGE_OPTIMIZATION_MANIFEST)) {
          if (meta.src400) urlsToWarm.add(meta.src400);
        }
      } catch {
        // Manifeste optionnel
      }
    }

    const targets = Array.from(urlsToWarm);
    const BATCH_SIZE = 12;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      if (!navigator.onLine) break;
      const batch = targets.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (url) => {
          const isExternal = /^https?:\/\//i.test(url) && !url.startsWith(window.location.origin);
          if (isExternal && url.includes('fonts.googleapis.com')) {
            const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
            if (res.ok) {
              const cssText = await res.text();
              const woffMatches = cssText.match(/https:\/\/fonts\.gstatic\.com\/[^)\s'"]+/g) || [];
              await Promise.allSettled(
                Array.from(new Set(woffMatches))
                  .slice(0, 12)
                  .map((fontUrl) => fetch(fontUrl, { mode: 'cors', credentials: 'omit' })),
              );
            }
            return;
          }
          await fetch(url, {
            credentials: 'same-origin',
          });
        }),
      );
    }
  } catch {
    // Préchauffage non bloquant en arrière-plan
  }
}

registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('goma:pwa-offline-ready'));
  },
});

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener(
    'load',
    () => {
      void warmOfflineAssets();
    },
    { once: true },
  );
}

createRoot(document.getElementById('root')!).render(<App />);
