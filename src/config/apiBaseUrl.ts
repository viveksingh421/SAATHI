/**
 * Resolve which backend the app should talk to.
 *
 * `EXPO_PUBLIC_API_BASE_URL` always wins. When it is missing (the usual cause of
 * "The Scheme Saathi server is not configured for this build") we derive a best-effort address
 * from the environment the app is running in, so `npm start` on a phone or in a browser works
 * without any `.env` file:
 *
 * | Where                       | Derived backend                        |
 * |-----------------------------|----------------------------------------|
 * | Expo Go / dev client        | `http://<Metro LAN host>:8000`         |
 * | Web on the Expo dev ports   | `http://localhost:8000`                |
 * | Web behind a proxy/host     | same origin as the page                |
 * | Android emulator (dev only) | `http://10.0.2.2:8000`                 |
 * | iOS simulator (dev only)    | `http://localhost:8000`                |
 * | Production native bundle    | none — the URL must be configured      |
 *
 * Emulator/simulator aliases are only used in development bundles. A release APK installed on a
 * physical phone cannot reach `10.0.2.2:8000` (that address only exists inside an Android emulator),
 * so release builds with no configured URL report `unset` instead of silently failing with a
 * misleading "Unable to reach the server" error.
 *
 * Pure function (no React Native imports) so the rules can be unit-tested.
 */

export const API_PORT = 8000;
export const EXPO_DEV_WEB_PORTS = ['8081', '19000', '19001', '19006'];

export type ApiPlatform = 'web' | 'android' | 'ios' | 'other';

export type ApiBaseUrlSource =
  | 'env'
  | 'web-origin'
  | 'web-dev'
  | 'lan-dev'
  | 'android-emulator'
  | 'ios-simulator'
  | 'unset';

export type ApiBaseUrlInputs = {
  /** Value of EXPO_PUBLIC_API_BASE_URL / expo config `extra.apiBaseUrl`. */
  configured?: string | null;
  platform: ApiPlatform;
  /** True for development JS bundles (Expo `__DEV__`). */
  isDev: boolean;
  /** Metro host as `<ip-or-host>:<port>`, e.g. `192.168.1.5:8081` (native dev only). */
  hostUri?: string | null;
  /** `window.location.origin` when running on the web. */
  webOrigin?: string | null;
  /** `window.location.port` when running on the web. */
  webPort?: string | null;
};

export type ApiBaseUrlResolution = {
  apiBaseUrl: string;
  source: ApiBaseUrlSource;
  /** Human-readable reason, shown in Settings and error states. */
  explanation: string;
};

const trimBase = (value: string): string => value.trim().replace(/\/+$/, '');

/** `192.168.1.5:8081` → `192.168.1.5`; also accepts a bare host or a URL. */
function hostFromUri(hostUri: string): string | null {
  const cleaned = hostUri.trim();
  if (!cleaned) return null;
  const withoutScheme = cleaned.replace(/^[a-z]+:\/\//i, '');
  const host = withoutScheme.split('/')[0].split(':')[0];
  if (!host) return null;
  // Android emulators reach the host machine through 10.0.2.2, not 127.0.0.1/localhost.
  return host;
}

export function resolveApiBaseUrl(inputs: ApiBaseUrlInputs): ApiBaseUrlResolution {
  const configured = trimBase(inputs.configured ?? '');
  if (configured) {
    return {
      apiBaseUrl: configured,
      source: 'env',
      explanation: 'Configured with EXPO_PUBLIC_API_BASE_URL.',
    };
  }

  if (inputs.platform === 'web') {
    if (inputs.webPort && EXPO_DEV_WEB_PORTS.includes(inputs.webPort)) {
      return {
        apiBaseUrl: `http://localhost:${API_PORT}`,
        source: 'web-dev',
        explanation: 'Derived from the Expo web dev server (localhost backend).',
      };
    }
    if (inputs.webOrigin) {
      return {
        apiBaseUrl: trimBase(inputs.webOrigin),
        source: 'web-origin',
        explanation: 'Using this page’s origin; the backend is expected behind the same host.',
      };
    }
    return {
      apiBaseUrl: '',
      source: 'unset',
      explanation: 'Set EXPO_PUBLIC_API_BASE_URL to your backend URL.',
    };
  }

  if (inputs.isDev && inputs.hostUri) {
    const host = hostFromUri(inputs.hostUri);
    if (host) {
      return {
        apiBaseUrl: `http://${host}:${API_PORT}`,
        source: 'lan-dev',
        explanation: `Derived from the Expo dev server at ${host}; the phone must reach this machine on port ${API_PORT}.`,
      };
    }
  }

  if (inputs.isDev && inputs.platform === 'android') {
    return {
      apiBaseUrl: `http://10.0.2.2:${API_PORT}`,
      source: 'android-emulator',
      explanation: 'Default Android emulator address for a backend running on this computer.',
    };
  }

  if (inputs.isDev && inputs.platform === 'ios') {
    return {
      apiBaseUrl: `http://localhost:${API_PORT}`,
      source: 'ios-simulator',
      explanation: 'Default iOS simulator address for a backend running on this computer.',
    };
  }

  return {
    apiBaseUrl: '',
    source: 'unset',
    explanation:
      'Set EXPO_PUBLIC_API_BASE_URL to your public HTTPS backend URL (EAS env or eas.json) and rebuild the app.',
  };
}

/** Short label for Settings, e.g. "auto: Expo dev server". */
export const SOURCE_LABELS: Record<ApiBaseUrlSource, string> = {
  env: 'configured',
  'web-origin': 'auto: page origin',
  'web-dev': 'auto: Expo web dev',
  'lan-dev': 'auto: Expo dev server',
  'android-emulator': 'auto: Android emulator',
  'ios-simulator': 'auto: iOS simulator',
  unset: 'not configured',
};
