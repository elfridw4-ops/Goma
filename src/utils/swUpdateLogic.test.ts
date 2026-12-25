import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SW_RELOAD_COOLDOWN_MS,
  SW_UPDATE_CHECK_MIN_INTERVAL_MS,
  canTriggerControllerReload,
  isStaleDevCacheName,
  shouldCheckForSwUpdate,
} from './swUpdateLogic';

test('isStaleDevCacheName flags legacy vite dev module caches without touching media caches', () => {
  assert.equal(isStaleDevCacheName('goma-vite-dev-modules'), true);
  assert.equal(isStaleDevCacheName('custom-vite-dev-modules-v2'), true);
  assert.equal(isStaleDevCacheName('goma-product-and-atelier-images'), false);
  assert.equal(isStaleDevCacheName('workbox-precache-v2'), false);
});

test('shouldCheckForSwUpdate respects online status and throttle interval', () => {
  assert.equal(shouldCheckForSwUpdate(0, 1000, true), true);
  assert.equal(shouldCheckForSwUpdate(0, 1000, false), false);
  assert.equal(
    shouldCheckForSwUpdate(10_000, 10_000 + SW_UPDATE_CHECK_MIN_INTERVAL_MS - 1, true),
    false,
  );
  assert.equal(
    shouldCheckForSwUpdate(10_000, 10_000 + SW_UPDATE_CHECK_MIN_INTERVAL_MS, true),
    true,
  );
});

test('canTriggerControllerReload prevents first-install reload and rapid reload loops', () => {
  assert.equal(
    canTriggerControllerReload({
      hadController: false,
      alreadyReloadedInTab: false,
      lastReloadTimestampMs: null,
      nowMs: 50_000,
    }),
    false,
  );
  assert.equal(
    canTriggerControllerReload({
      hadController: true,
      alreadyReloadedInTab: true,
      lastReloadTimestampMs: null,
      nowMs: 50_000,
    }),
    false,
  );
  assert.equal(
    canTriggerControllerReload({
      hadController: true,
      alreadyReloadedInTab: false,
      lastReloadTimestampMs: 45_000,
      nowMs: 45_000 + SW_RELOAD_COOLDOWN_MS - 500,
    }),
    false,
  );
  assert.equal(
    canTriggerControllerReload({
      hadController: true,
      alreadyReloadedInTab: false,
      lastReloadTimestampMs: 30_000,
      nowMs: 30_000 + SW_RELOAD_COOLDOWN_MS,
    }),
    true,
  );
});
