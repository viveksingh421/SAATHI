import type { ConfigContext, ExpoConfig } from 'expo/config';

// Expo CLI already loads .env files for the app config, so `dotenv` is optional here.
// It is only used as a fallback (e.g. `npx expo config` in a bare checkout) and must never
// crash config resolution — a missing package here used to strip `scheme`, permissions and
// plugins from the resolved config.
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  require('dotenv').config();
} catch {
  // No .env support available; process.env values (if any) are still honoured below.
}

/**
 * Expo configuration for Scheme Saathi.
 * Android is the primary target platform; web is enabled for design review
 * and browser-based QA of the shared React Native UI.
 */
const config = ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Scheme Saathi',
  slug: 'scheme-saathi',
  scheme: 'schemesaathi',
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  icon: './assets/icon.png',
  android: {
    package: 'com.schemesaathi.app',
    adaptiveIcon: {
      foregroundImage: './assets/android-icon-foreground.png',
      backgroundImage: './assets/android-icon-background.png',
      monochromeImage: './assets/android-icon-monochrome.png',
      backgroundColor: '#0B6B4F',
    },
    predictiveBackGestureEnabled: false,
    permissions: ['INTERNET', 'ACCESS_NETWORK_STATE', 'POST_NOTIFICATIONS', 'VIBRATE'],
  },
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'in.schemesaathi.app',
  },
  web: {
    favicon: './assets/favicon.png',
    bundler: 'metro',
  },
  plugins: [
    [
      'expo-image-picker',
      {
        cameraPermission: 'Allow Scheme Saathi to photograph documents for your secure vault.',
        photosPermission: 'Allow Scheme Saathi to pick document scans and photos from your library.',
      },
    ],
    [
      'expo-notifications',
      {
        icon: './assets/android-icon-monochrome.png',
        color: '#0B6B4F',
        defaultChannel: 'saathi-reminders',
      },
    ],
    [
      'expo-speech-recognition',
      {
        microphonePermission: 'Allow Scheme Saathi to use the microphone so you can ask questions by voice.',
        speechRecognitionPermission: 'Allow Scheme Saathi to convert your speech into a question about government schemes.',
      },
    ],
  ],
  extra: {
    // Links this repo to the existing EAS project (keystore + preview env live there).
    // Without it, a fresh download asks to create a brand-new project on every machine.
    eas: {
      projectId: 'edede02c-5c8d-4f62-8749-4346bff90851',
    },
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? '',
    apiTimeoutMs: Number(process.env.EXPO_PUBLIC_API_TIMEOUT_MS ?? 15000),
    environment: process.env.EXPO_PUBLIC_ENV ?? 'development',
    analyticsEnabled: process.env.EXPO_PUBLIC_ANALYTICS_ENABLED === 'true',
    supportEmail: process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? 'support@schemesaathi.in',
  },
});

export default config;
