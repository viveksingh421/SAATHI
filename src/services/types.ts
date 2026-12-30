/** HTTP contracts shared with the FastAPI backend (backend/app). */

/** Error codes returned by the backend in `{ error: { code, message, details? } }`, plus client-side codes. */
export type ApiErrorCode =
  | 'NOT_CONFIGURED'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'UNAUTHORIZED'
  | 'TOKEN_EXPIRED'
  | 'INVALID_TOKEN'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_LOCKED'
  | 'ACCOUNT_DISABLED'
  | 'CONFLICT'
  | 'CONSENT_REQUIRED'
  | 'INVALID_RESET_CODE'
  | 'NOT_FOUND'
  | 'SCHEME_NOT_FOUND'
  | 'FILE_TOO_LARGE'
  | 'FILE_TYPE_NOT_ALLOWED'
  | 'STORAGE_QUOTA_EXCEEDED'
  | 'VALIDATION_ERROR'
  | 'SERVER_ERROR'
  | 'HTTP_ERROR';

export type ApiErrorBody = {
  error: {
    code: string;
    message: string;
    details?: Record<string, string>;
  };
};

export type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  headers?: Record<string, string>;
  /** Defaults to true. Set false for public endpoints (register, login, refresh, reset). */
  auth?: boolean;
};
