import { env } from '../config/env';
import type { ApiErrorBody, ApiErrorCode, RequestOptions } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: ApiErrorCode,
    public readonly status?: number,
    public readonly details?: Record<string, string>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const KNOWN_CODES: ApiErrorCode[] = [
  'UNAUTHORIZED', 'TOKEN_EXPIRED', 'INVALID_TOKEN', 'INVALID_CREDENTIALS', 'ACCOUNT_LOCKED',
  'ACCOUNT_DISABLED', 'CONFLICT', 'CONSENT_REQUIRED', 'INVALID_RESET_CODE', 'VALIDATION_ERROR',
  'NOT_FOUND', 'SCHEME_NOT_FOUND', 'FILE_TOO_LARGE', 'FILE_TYPE_NOT_ALLOWED', 'STORAGE_QUOTA_EXCEEDED',
];

/** Refresh this long before the access token actually expires. */
const REFRESH_LEEWAY_MS = 30_000;

// ---- In-memory access token (never persisted; the refresh token lives in SecureStore). ----
let accessToken: string | null = null;
let accessExpiresAt = 0;

/** Renews the session. Resolves true when a new access token is in place; the provider ends the session itself when the server says it is gone. */
let refreshHandler: (() => Promise<boolean>) | null = null;
let refreshInFlight: Promise<boolean> | null = null;

export function setAccessToken(token: string | null, expiresInSeconds = 0) {
  accessToken = token;
  accessExpiresAt = token ? Date.now() + expiresInSeconds * 1000 : 0;
}

export const getAuthToken = () => accessToken;

/** Wired by the auth provider. */
export function configureSessionHandlers(handlers: { refresh: () => Promise<boolean> }) {
  refreshHandler = handlers.refresh;
}

/** Single-flight: concurrent requests share one refresh call (refresh tokens rotate, so no races). */
function refreshOnce(): Promise<boolean> {
  if (!refreshHandler) return Promise.resolve(false);
  if (!refreshInFlight) {
    refreshInFlight = refreshHandler().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function ensureFreshAccessToken(): Promise<void> {
  if (accessToken && Date.now() < accessExpiresAt - REFRESH_LEEWAY_MS) return;
  if (refreshHandler) await refreshOnce();
}

function mapStatus(status: number): ApiErrorCode {
  if (status === 401) return 'UNAUTHORIZED';
  if (status === 422) return 'VALIDATION_ERROR';
  if (status >= 500) return 'SERVER_ERROR';
  return 'HTTP_ERROR';
}

async function readError(response: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> | null = null;
  try {
    body = (await response.json()) as Partial<ApiErrorBody>;
  } catch {
    body = null;
  }
  const code = body?.error?.code;
  const message = body?.error?.message ?? fallbackMessage(response.status);
  const mapped = (KNOWN_CODES as string[]).includes(code ?? '')
    ? (code as ApiErrorCode)
    : mapStatus(response.status);
  return new ApiError(message, mapped, response.status, body?.error?.details);
}

function fallbackMessage(status: number): string {
  if (status >= 500) return 'The server is having trouble. Please try again shortly.';
  if (status === 429) return 'Too many requests. Please wait and try again.';
  return `Request failed (${status}). Please try again.`;
}

async function send<T>(path: string, options: RequestOptions, tokenOverride?: string | null): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.apiTimeoutMs);
  const externalSignal = options.signal;
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const token = tokenOverride === undefined ? accessToken : tokenOverride;
    const response = await fetch(`${env.apiBaseUrl.replace(/\/$/, '')}${path}`, {
      method: options.method ?? 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(options.auth !== false && token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (!response.ok) throw await readError(response);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('The request timed out. Please check your connection.', 'TIMEOUT');
    }
    throw new ApiError('Unable to reach the server. Check your internet connection.', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

/**
 * Single HTTP entry point. Protected calls attach the access token, refresh it when close to expiry,
 * and on a 401 refresh once and retry. A failed renewal (for example a network drop) does not sign the
 * user out here; only the auth provider ends a session, and only when the server reports it is gone.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!env.apiBaseUrl) {
    throw new ApiError(
      'This build does not know where the Scheme Saathi server is. Set EXPO_PUBLIC_API_BASE_URL '
        + '(for a phone use http://<your-computer-LAN-IP>:8000) and restart with `npx expo start -c`.',
      'NOT_CONFIGURED',
    );
  }

  const protectedCall = options.auth !== false;
  if (protectedCall) await ensureFreshAccessToken();

  try {
    return await send<T>(path, options);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401 || !protectedCall) throw error;

    const renewed = await refreshOnce();
    if (renewed) return send<T>(path, options);
    throw error;
  }
}

/** Current access token after a freshness check — for native file APIs that need the header directly. */
export async function getFreshAccessToken(): Promise<string | null> {
  try {
    await ensureFreshAccessToken();
  } catch {
    // Fall through with whatever token (if any) is already in memory.
  }
  return accessToken;
}

/** Uploads may need OCR time on the server, so they get a longer budget than JSON calls. */
const UPLOAD_TIMEOUT_MS = 120_000;

async function sendForm<T>(path: string, form: FormData, tokenOverride?: string | null): Promise<T> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), Math.max(env.apiTimeoutMs, UPLOAD_TIMEOUT_MS));
  try {
    const token = tokenOverride === undefined ? accessToken : tokenOverride;
    const response = await fetch(`${env.apiBaseUrl.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        // No Content-Type: the platform must set the multipart boundary itself.
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form,
    });
    if (!response.ok) throw await readError(response);
    return (await response.json()) as T;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('The upload timed out. Please check your connection and try again.', 'TIMEOUT');
    }
    throw new ApiError('Unable to reach the server. Check your internet connection.', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
  }
}

/** Multipart POST with the same token refresh + single 401 retry as JSON calls. */
export async function requestForm<T>(path: string, form: FormData): Promise<T> {
  await ensureFreshAccessToken();
  try {
    return await sendForm<T>(path, form);
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const renewed = await refreshOnce();
    if (renewed) return sendForm<T>(path, form);
    throw error;
  }
}

/** Authenticated file download as a Blob (web preview / save-to-device flows). */
export async function fetchBlob(path: string): Promise<Blob> {
  const attempt = async (tokenOverride?: string | null): Promise<Blob> => {
    const token = tokenOverride === undefined ? accessToken : tokenOverride;
    const response = await fetch(`${env.apiBaseUrl.replace(/\/$/, '')}${path}`, {
      method: 'GET',
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    });
    if (!response.ok) throw await readError(response);
    return response.blob();
  };
  await ensureFreshAccessToken();
  try {
    return await attempt();
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    const renewed = await refreshOnce();
    if (renewed) return attempt();
    throw error;
  }
}

export const api = {
  get: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'POST', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<RequestOptions, 'method' | 'body'>) =>
    request<T>(path, { ...options, method: 'DELETE' }),
};
