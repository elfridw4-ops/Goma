import { useCallback, useEffect, useState } from 'react';
import {
  applyThemeToDocument,
  getSystemPrefersDark,
  persistThemePreference,
  readStoredThemePreference,
  resolveTheme,
  toggleResolvedTheme,
  type ResolvedTheme,
  type ThemePreference,
} from './theme';

const THEME_CHANGE_EVENT = 'goma:theme-change';

export function useTheme() {
  const [preference, setPreferenceState] = useState<ThemePreference>(() =>
    readStoredThemePreference(),
  );
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    getSystemPrefersDark(),
  );

  const resolvedTheme: ResolvedTheme = resolveTheme(preference, systemPrefersDark);

  useEffect(() => {
    applyThemeToDocument(preference, systemPrefersDark);
  }, [preference, systemPrefersDark]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleMediaChange = (event: MediaQueryListEvent) => {
      setSystemPrefersDark(event.matches);
    };

    const handleCustomThemeSync = (event: Event) => {
      const detail = (event as CustomEvent<ThemePreference>).detail;
      if (detail) {
        setPreferenceState(detail);
      } else {
        setPreferenceState(readStoredThemePreference());
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === 'goma_theme') {
        setPreferenceState(readStoredThemePreference());
      }
    };

    mediaQuery.addEventListener('change', handleMediaChange);
    window.addEventListener(THEME_CHANGE_EVENT, handleCustomThemeSync);
    window.addEventListener('storage', handleStorage);

    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener(THEME_CHANGE_EVENT, handleCustomThemeSync);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const setThemePreference = useCallback((next: ThemePreference) => {
    persistThemePreference(next);
    setPreferenceState(next);
    applyThemeToDocument(next, getSystemPrefersDark());
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<ThemePreference>(THEME_CHANGE_EVENT, { detail: next }));
    }
  }, []);

  const toggleTheme = useCallback(() => {
    const next = toggleResolvedTheme(resolvedTheme);
    setThemePreference(next);
  }, [resolvedTheme, setThemePreference]);

  return {
    themePreference: preference,
    resolvedTheme,
    setThemePreference,
    toggleTheme,
  };
}
