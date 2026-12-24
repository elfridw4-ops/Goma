import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { initPWAInstallListener } from './components/pwa/usePWAInstall.ts';
import {
  canTriggerControllerReload,
  isStaleDevCacheName,
  shouldCheckForSwUpdate,
} from './utils/swUpdateLogic.ts';
import './index.css';

initPWAInstallListener();

const RELOAD_STORAGE_KEY = 'goma_sw_last_reload_ms';

async function purgeLegacyDevModuleCaches(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => isStaleDevCacheName(name))
        .map((name) => caches.delete(name)),
    );
  } catch {
    // Ignore CacheStorage access errors in restricted frames
  }
}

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
    if (!navigator.onLine) return;

    const urlsToWarm = new Set<string>([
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

    const targets = Array.from(urlsToWarm);
    const BATCH_SIZE = 8;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      if (!navigator.onLine) break;
      const batch = targets.slice(i, i + BATCH_SIZE);
      await Promise.allSettled(
        batch.map(async (url) => {
          const isExternal =
            /^https?:\/\//i.test(url) && !url.startsWith(window.location.origin);
          if (isExternal && url.includes('fonts.googleapis.com')) {
            const res = await fetch(url, { mode: 'cors', credentials: 'omit' });
            if (res.ok) {
              const cssText = await res.text();
              const woffMatches =
                cssText.match(/https:\/\/fonts\.gstatic\.com\/[^)\s'"]+/g) || [];
              await Promise.allSettled(
                Array.from(new Set(woffMatches))
                  .slice(0, 12)
                  .map((fontUrl) =>
                    fetch(fontUrl, { mode: 'cors', credentials: 'omit' }),
                  ),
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

void purgeLegacyDevModuleCaches();

let hadInitialController =
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  Boolean(navigator.serviceWorker.controller);
let alreadyReloadedInTab = false;
let lastUpdateCheckMs = 0;

function promoteWaitingWorker(registration: ServiceWorkerRegistration | undefined): void {
  if (!registration?.waiting) return;
  try {
    registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  } catch {
    // Ignore postMessage failure
  }
}

registerSW({
  immediate: true,
  onOfflineReady() {
    window.dispatchEvent(new CustomEvent('goma:pwa-offline-ready'));
  },
  onNeedRefresh() {
    window.dispatchEvent(new CustomEvent('goma:pwa-update-found'));
    void navigator.serviceWorker
      ?.getRegistration()
      .then((reg) => promoteWaitingWorker(reg))
      .catch(() => {});
  },
  onRegisteredSW(_swUrl, registration) {
    if (!registration) return;

    const triggerUpdateCheck = () => {
      const nowMs = Date.now();
      const online = typeof navigator === 'undefined' ? true : navigator.onLine;
      if (!shouldCheckForSwUpdate(lastUpdateCheckMs, nowMs, online)) return;
      lastUpdateCheckMs = nowMs;
      void registration.update().catch(() => {});
    };

    // Vérifier immédiatement au montage s'il existe une nouvelle version
    lastUpdateCheckMs = Date.now();
    void registration.update().catch(() => {});
    promoteWaitingWorker(registration);

    window.addEventListener('focus', triggerUpdateCheck);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        triggerUpdateCheck();
      }
    });
    window.setInterval(triggerUpdateCheck, 60_000);
  },
});

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadInitialController) {
      hadInitialController = true;
      return;
    }

    const nowMs = Date.now();
    let lastReloadTimestampMs: number | null = null;
    try {
      const stored = sessionStorage.getItem(RELOAD_STORAGE_KEY);
      if (stored) {
        const parsed = Number.parseInt(stored, 10);
        if (Number.isFinite(parsed)) lastReloadTimestampMs = parsed;
      }
    } catch {
      // Ignore sessionStorage restrictions
    }

    if (
      !canTriggerControllerReload({
        hadController: hadInitialController,
        alreadyReloadedInTab,
        lastReloadTimestampMs,
        nowMs,
      })
    ) {
      return;
    }

    alreadyReloadedInTab = true;
    try {
      sessionStorage.setItem(RELOAD_STORAGE_KEY, String(nowMs));
    } catch {
      // Ignore sessionStorage restrictions
    }
    window.location.reload();
  });

  window.addEventListener(
    'load',
    () => {
      void warmOfflineAssets();
    },
    { once: true },
  );
}

createRoot(document.getElementById('root')!).render(<App />);
