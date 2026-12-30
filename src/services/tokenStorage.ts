import * as SecureStore from 'expo-secure-store';

/**
 * Only the refresh token is persisted, and only in the platform keystore/keychain
 * (Android Keystore-backed encrypted storage via expo-secure-store).
 * Access tokens stay in memory and are re-issued on launch.
 */
const REFRESH_KEY = 'saathi.session.refreshToken';

export async function saveRefreshToken(token: string): Promise<void> {
  await SecureStore.setItemAsync(REFRESH_KEY, token, {
    keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
  });
}

export async function loadRefreshToken(): Promise<string | null> {
  return SecureStore.getItemAsync(REFRESH_KEY);
}

export async function clearRefreshToken(): Promise<void> {
  await SecureStore.deleteItemAsync(REFRESH_KEY);
}
