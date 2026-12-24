export const STALE_DEV_CACHE_NAMES = ['goma-vite-dev-modules'] as const;

export const SW_UPDATE_CHECK_MIN_INTERVAL_MS = 15_000;
export const SW_RELOAD_COOLDOWN_MS = 10_000;

export function isStaleDevCacheName(cacheName: string): boolean {
  return (
    STALE_DEV_CACHE_NAMES.includes(
      cacheName as (typeof STALE_DEV_CACHE_NAMES)[number],
    ) || cacheName.includes('vite-dev-modules')
  );
}

export function shouldCheckForSwUpdate(
  lastCheckMs: number,
  nowMs: number,
  isOnline = true,
): boolean {
  if (!isOnline) return false;
  if (!Number.isFinite(lastCheckMs) || lastCheckMs <= 0) return true;
  return nowMs - lastCheckMs >= SW_UPDATE_CHECK_MIN_INTERVAL_MS;
}

export function canTriggerControllerReload(params: {
  hadController: boolean;
  alreadyReloadedInTab: boolean;
  lastReloadTimestampMs: number | null;
  nowMs: number;
}): boolean {
  if (!params.hadController) return false;
  if (params.alreadyReloadedInTab) return false;
  if (
    params.lastReloadTimestampMs !== null &&
    Number.isFinite(params.lastReloadTimestampMs) &&
    params.nowMs - params.lastReloadTimestampMs < SW_RELOAD_COOLDOWN_MS
  ) {
    return false;
  }
  return true;
}
