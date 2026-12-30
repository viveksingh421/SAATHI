import { env } from '../config/env';
import type { ApiEnvelope, ApiErrorCode, RequestOptions } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly code: ApiErrorCode,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** In-memory bearer token only; Phase 1 does not persist credentials. */
let authToken: string | null = null;

export const setAuthToken = (token: string | null) => {
  authToken = token;
};

export const getAuthToken = () => authToken;

/**
 * Single HTTP entry point for future backend integration.
 * Phase 1 intentionally performs no network calls or mocked responses:
 * with EXPO_PUBLIC_API_BASE_URL unset it fails fast with a clear NOT_CONFIGURED error.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<ApiEnvelope<T>> {
  if (!env.apiBaseUrl) {
    throw new ApiError(
      'Backend service is not configured for this build. Set EXPO_PUBLIC_API_BASE_URL to connect the API.',
      'NOT_CONFIGURED',
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), env.apiTimeoutMs);
  const externalSignal = options.signal;
  if (externalSignal) {
    externalSignal.addEventListener('abort', () => controller.abort(), { once: true });
  }

  try {
    const response = await fetch(`${env.apiBaseUrl.replace(/\/$/, '')}${path}`, {
      method: options.method ?? 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        ...options.headers,
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });

    if (response.status === 401) {
      throw new ApiError('Your session has expired. Please sign in again.', 'UNAUTHORIZED', 401);
    }
    if (!response.ok) {
      throw new ApiError(
        `Request failed (${response.status}). Please try again.`,
        response.status >= 500 ? 'SERVER_ERROR' : 'VALIDATION_ERROR',
        response.status,
      );
    }

    return (await response.json()) as ApiEnvelope<T>;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('The request timed out. Please check your connection.', 'TIMEOUT');
    }
    throw new ApiError('Unable to reach the server. Check your internet connection.', 'NETWORK_ERROR');
  } finally {
    clearTimeout(timeout);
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
