import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { resolveApiBaseUrl, type ApiPlatform } from './apiBaseUrl';

type Extra = {
  apiBaseUrl?: string;
  apiTimeoutMs?: number;
  environment?: string;
  analyticsEnabled?: boolean;
  supportEmail?: string;
};

const extra: Extra = (Constants.expoConfig?.extra ?? {}) as Extra;

const platform: ApiPlatform =
  Platform.OS === 'web' ? 'web' : Platform.OS === 'android' ? 'android' : Platform.OS === 'ios' ? 'ios' : 'other';

const isDev = typeof __DEV__ === 'boolean' ? __DEV__ : process.env.NODE_ENV !== 'production';

const webLocation = platform === 'web' && typeof window !== 'undefined' ? window.location : undefined;

/** Metro dev-server address (`192.168.1.5:8081`); null in production or on web. */
const hostUri = (Constants.expoConfig as { hostUri?: string } | null)?.hostUri ?? null;

const resolution = resolveApiBaseUrl({
  configured: extra.apiBaseUrl || process.env.EXPO_PUBLIC_API_BASE_URL || '',
  platform,
  isDev,
  hostUri,
  webOrigin: webLocation?.origin ?? null,
  webPort: webLocation?.port ?? null,
});

/**
 * Typed, client-safe runtime configuration.
 * Values come from .env via app.config.ts (EXPO_PUBLIC_* only).
 * Never place secrets in EXPO_PUBLIC_* variables.
 *
 * `apiBaseUrl` falls back to a derived address during development (see `./apiBaseUrl.ts`) so a
 * missing `.env` no longer breaks the very first screen; production builds must configure it.
 */
export const env = {
  apiBaseUrl: resolution.apiBaseUrl,
  apiBaseUrlSource: resolution.source,
  apiBaseUrlNote: resolution.explanation,
  apiTimeoutMs: Number(extra.apiTimeoutMs ?? process.env.EXPO_PUBLIC_API_TIMEOUT_MS ?? 15000),
  environment: extra.environment ?? process.env.EXPO_PUBLIC_ENV ?? 'development',
  analyticsEnabled: Boolean(extra.analyticsEnabled ?? process.env.EXPO_PUBLIC_ANALYTICS_ENABLED === 'true'),
  supportEmail: extra.supportEmail ?? process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@schemesaathi.in',
  isBackendConfigured: Boolean(resolution.apiBaseUrl),
} as const;
