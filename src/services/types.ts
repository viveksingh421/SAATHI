/** Shared HTTP contracts for the future FastAPI backend integration. */

export type ApiErrorCode =
  | 'NOT_CONFIGURED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'VALIDATION_ERROR'
  | 'SERVER_ERROR';

export type ApiEnvelope<T> = {
  data: T;
  message?: string;
  meta?: {
    page?: number;
    total?: number;
    verifiedAt?: string;
    simulated?: boolean;
  };
};

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};
