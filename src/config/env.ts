import Constants from 'expo-constants';

type Extra = {
  apiBaseUrl?: string;
  apiTimeoutMs?: number;
  environment?: string;
  analyticsEnabled?: boolean;
  supportEmail?: string;
};

const extra: Extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/**
 * Typed, client-safe runtime configuration.
 * Values come from .env via app.config.ts (EXPO_PUBLIC_* only).
 * Never place secrets in EXPO_PUBLIC_* variables.
 */
export const env = {
  apiBaseUrl: (extra.apiBaseUrl || process.env.EXPO_PUBLIC_API_BASE_URL || '').trim(),
  apiTimeoutMs: Number(extra.apiTimeoutMs ?? process.env.EXPO_PUBLIC_API_TIMEOUT_MS ?? 15000),
  environment: extra.environment ?? process.env.EXPO_PUBLIC_ENV ?? 'development',
  analyticsEnabled: Boolean(extra.analyticsEnabled ?? process.env.EXPO_PUBLIC_ANALYTICS_ENABLED === 'true'),
  supportEmail: extra.supportEmail ?? process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@schemesaathi.in',
  isBackendConfigured: Boolean((extra.apiBaseUrl || process.env.EXPO_PUBLIC_API_BASE_URL || '').trim()),
} as const;
