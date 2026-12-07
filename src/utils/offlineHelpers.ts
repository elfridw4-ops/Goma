/**
 * Utilitaires purs pour la résilience hors-ligne (PWA / Firestore).
 * Découplés du DOM et du SDK Firebase pour rester testables sous `node:test`.
 */

const OFFLINE_ERROR_MARKERS = [
  'client is offline',
  'the client is offline',
  'failed to get document because the client is offline',
  'network-request-failed',
  'err_internet_disconnected',
  'failed to fetch',
  'networkerror',
  'unavailable',
];

/**
 * Détermine si une erreur Firestore / Auth / réseau provient d'une coupure
 * ou absence de connectivité réseau.
 */
export function isOfflineError(error: unknown, navigatorOnLine?: boolean): boolean {
  if (navigatorOnLine === false) {
    return true;
  }
  if (!error) return false;

  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';

  if (
    code === 'unavailable' ||
    code === 'auth/network-request-failed' ||
    code === 'failed-precondition'
  ) {
    return true;
  }

  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';

  return OFFLINE_ERROR_MARKERS.some((marker) => message.includes(marker));
}
