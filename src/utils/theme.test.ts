import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getThemeMetaColor,
  parseThemePreference,
  persistThemePreference,
  readStoredThemePreference,
  resolveTheme,
  THEME_STORAGE_KEY,
  toggleResolvedTheme,
} from './theme';

test('parseThemePreference handles valid and invalid inputs safely', () => {
  assert.equal(parseThemePreference('light'), 'light');
  assert.equal(parseThemePreference('dark'), 'dark');
  assert.equal(parseThemePreference('system'), 'system');
  assert.equal(parseThemePreference(null), 'light');
  assert.equal(parseThemePreference(undefined), 'light');
  assert.equal(parseThemePreference('sepia'), 'light');
});

test('resolveTheme respects explicit choices and falls back to system media query', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('light', false), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('dark', true), 'dark');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
  assert.equal(resolveTheme(), 'light');
});

test('toggleResolvedTheme flips directly between light and dark', () => {
  assert.equal(toggleResolvedTheme('light'), 'dark');
  assert.equal(toggleResolvedTheme('dark'), 'light');
});

test('getThemeMetaColor matches canvas background tokens', () => {
  assert.equal(getThemeMetaColor('light'), '#F2E9DA');
  assert.equal(getThemeMetaColor('dark'), '#1A120D');
});

test('readStoredThemePreference and persistThemePreference round-trip storage values', () => {
  const map = new Map<string, string>();
  const mockStorage = {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  };

  assert.equal(readStoredThemePreference(mockStorage), 'light');
  persistThemePreference('dark', mockStorage);
  assert.equal(map.get(THEME_STORAGE_KEY), 'dark');
  assert.equal(readStoredThemePreference(mockStorage), 'dark');

  persistThemePreference('light', mockStorage);
  assert.equal(readStoredThemePreference(mockStorage), 'light');
});
