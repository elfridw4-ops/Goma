export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'goma_theme';
export const DEFAULT_THEME_PREFERENCE: ThemePreference = 'light';

/**
 * Valide une valeur brute stockée et retombe sur 'light' par défaut.
 */
export function parseThemePreference(raw: string | null | undefined): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return DEFAULT_THEME_PREFERENCE;
}

/**
 * Résout le thème effectif ('light' | 'dark') à partir de la préférence utilisateur
 * et de l'état système prefers-color-scheme.
 * Par défaut, l'application est en mode clair ('light').
 */
export function resolveTheme(
  preference: ThemePreference = DEFAULT_THEME_PREFERENCE,
  systemPrefersDark: boolean = false,
): ResolvedTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'system') return systemPrefersDark ? 'dark' : 'light';
  return 'light';
}

/**
 * Inverse directement le thème affiché pour un bouton bascule rapide clair/sombre.
 */
export function toggleResolvedTheme(resolved: ResolvedTheme): 'light' | 'dark' {
  return resolved === 'dark' ? 'light' : 'dark';
}

/**
 * Couleur de barre navigateur (<meta name="theme-color">) associée au thème actif.
 */
export function getThemeMetaColor(resolved: ResolvedTheme): string {
  return resolved === 'dark' ? '#1A120D' : '#F2E9DA';
}

export function getSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function readStoredThemePreference(
  storage?: Pick<Storage, 'getItem'> | null,
): ThemePreference {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return DEFAULT_THEME_PREFERENCE;
    return parseThemePreference(store.getItem(THEME_STORAGE_KEY));
  } catch {
    return DEFAULT_THEME_PREFERENCE;
  }
}

export function persistThemePreference(
  preference: ThemePreference,
  storage?: Pick<Storage, 'setItem'> | null,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : null);
    if (!store) return;
    store.setItem(THEME_STORAGE_KEY, preference);
  } catch {
    // Ignore storage quota / private browsing errors
  }
}

/**
 * Applique les classes .dark / .light sur <html> ainsi que la balise <meta name="theme-color">.
 */
export function applyThemeToDocument(
  preference: ThemePreference,
  systemPrefersDark: boolean = getSystemPrefersDark(),
  doc?: Document,
): ResolvedTheme {
  const resolved = resolveTheme(preference, systemPrefersDark);
  const targetDoc = doc ?? (typeof document !== 'undefined' ? document : undefined);
  if (!targetDoc) return resolved;

  const root = targetDoc.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.classList.toggle('light', resolved === 'light');
  root.dataset.theme = resolved;
  root.dataset.themePreference = preference;

  const metaTheme = targetDoc.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', getThemeMetaColor(resolved));
  }

  return resolved;
}
