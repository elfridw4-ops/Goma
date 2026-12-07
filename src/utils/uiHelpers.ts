import { useEffect } from 'react';

/**
 * Formate un libellé de raccourci clavier adapté au système de l'utilisateur
 * (⌘ sur macOS/iOS/iPadOS, Ctrl ailleurs), avec espaces insécables.
 */
export function formatSubmitShortcutHint(
  actionVerb = 'pour publier',
  platformOverride?: string,
): string {
  const rawPlatform =
    platformOverride ??
    (typeof navigator !== 'undefined'
      ? (navigator as Navigator & { userAgentData?: { platform?: string } })
          .userAgentData?.platform ||
        navigator.platform ||
        navigator.userAgent ||
        ''
      : '');
  const isApple = /mac|iphone|ipad|ipod/i.test(rawPlatform);
  const modifier = isApple ? '⌘' : 'Ctrl';
  return `${modifier}\u00A0+\u00A0Entrée ${actionVerb}`;
}

/**
 * Avertit l'utilisateur avant de quitter l'onglet ou de recharger la page
 * lorsqu'un formulaire contient des modifications non enregistrées.
 */
export function useUnsavedChangesWarning(isDirty: boolean): void {
  useEffect(() => {
    if (!isDirty || typeof window === 'undefined') return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // Chrome / Safari standard returnValue
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);
}
