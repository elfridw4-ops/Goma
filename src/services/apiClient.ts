import { getSupabaseClient } from '../lib/supabase';

const API_BASE_URL = (
  (import.meta.env.VITE_API_URL as string | undefined)?.trim() || ''
).replace(/\/$/, '');

/**
 * Jeton JWT autonome conservé exclusivement en mémoire JS du processus navigateur
 * (jamais exposé dans localStorage / sessionStorage pour limiter la surface XSS).
 */
let memoryAuthToken: string | null = null;

export const apiClient = {
  getBaseUrl(): string {
    return API_BASE_URL;
  },

  buildUrl(path: string): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE_URL}${normalizedPath}`;
  },

  setMemoryToken(token: string | null): void {
    memoryAuthToken = token;
  },

  async getAccessToken(): Promise<string | null> {
    if (memoryAuthToken) {
      return memoryAuthToken;
    }
    const sb = getSupabaseClient();
    if (sb) {
      try {
        const { data } = await sb.auth.getSession();
        if (data.session?.access_token) {
          return data.session.access_token;
        }
      } catch {
        // Ignore transient Supabase storage lookup error
      }
    }
    return null;
  },

  async request<T>(
    path: string,
    options: RequestInit & { requireAuth?: boolean; timeoutMs?: number } = {},
  ): Promise<T> {
    const { requireAuth = false, timeoutMs = 10_000, headers, ...rest } = options;
    const token = await this.getAccessToken();

    if (requireAuth && !token) {
      throw new Error('Authentification requise pour effectuer cette action.');
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);

    try {
      const mergedHeaders = new Headers(headers);
      if (!mergedHeaders.has('Content-Type') && rest.body) {
        mergedHeaders.set('Content-Type', 'application/json');
      }
      if (token && !mergedHeaders.has('Authorization')) {
        mergedHeaders.set('Authorization', `Bearer ${token}`);
      }

      const response = await fetch(this.buildUrl(path), {
        ...rest,
        headers: mergedHeaders,
        signal: controller.signal,
      });

      const contentType = response.headers.get('content-type') || '';
      const payload = contentType.includes('application/json')
        ? ((await response.json()) as Record<string, unknown>)
        : {};

      if (!response.ok) {
        const message =
          typeof payload.error === 'string' && payload.error
            ? payload.error
            : `Erreur serveur (${response.status}).`;
        throw new Error(message);
      }

      return payload as T;
    } finally {
      window.clearTimeout(timer);
    }
  },
};
