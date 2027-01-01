import { API_PORT, resolveApiBaseUrl, type ApiBaseUrlInputs } from '../apiBaseUrl';

const base: ApiBaseUrlInputs = { platform: 'other', isDev: false };

describe('resolveApiBaseUrl', () => {
  it('always honours an explicit EXPO_PUBLIC_API_BASE_URL', () => {
    const res = resolveApiBaseUrl({
      ...base,
      platform: 'android',
      isDev: true,
      hostUri: '192.168.1.5:8081',
      configured: '  https://api.schemesaathi.in/  ',
    });
    expect(res).toMatchObject({ apiBaseUrl: 'https://api.schemesaathi.in', source: 'env' });
  });

  it('derives the backend from the Metro host when running on a device', () => {
    const res = resolveApiBaseUrl({ ...base, platform: 'android', isDev: true, hostUri: '192.168.1.5:8081' });
    expect(res.apiBaseUrl).toBe(`http://192.168.1.5:${API_PORT}`);
    expect(res.source).toBe('lan-dev');
  });

  it('handles a tunnel-style host and a host without a port', () => {
    expect(resolveApiBaseUrl({ ...base, platform: 'ios', isDev: true, hostUri: 'abc.exp.direct' }).apiBaseUrl).toBe(
      `http://abc.exp.direct:${API_PORT}`,
    );
  });

  it('falls back to the Android emulator alias only in a dev bundle', () => {
    const res = resolveApiBaseUrl({ ...base, platform: 'android', isDev: true, hostUri: '' });
    expect(res.apiBaseUrl).toBe(`http://10.0.2.2:${API_PORT}`);
    expect(res.source).toBe('android-emulator');
  });

  it('uses localhost for an iOS simulator without a dev-server address (dev bundle only)', () => {
    expect(resolveApiBaseUrl({ ...base, platform: 'ios', isDev: true }).apiBaseUrl).toBe(
      `http://localhost:${API_PORT}`,
    );
  });

  it('never uses emulator/simulator aliases in a release bundle', () => {
    // A release APK on a physical phone cannot reach 10.0.2.2 (that alias only
    // exists inside an Android emulator), so guessing it only produced a
    // misleading "Unable to reach the server" network error. Release builds
    // without EXPO_PUBLIC_API_BASE_URL must report `unset` instead.
    for (const platform of ['android', 'ios'] as const) {
      const res = resolveApiBaseUrl({ ...base, platform, isDev: false, hostUri: '192.168.1.5:8081' });
      expect(res).toMatchObject({ apiBaseUrl: '', source: 'unset' });
      expect(res.explanation).toContain('EXPO_PUBLIC_API_BASE_URL');
    }
  });

  it('points the Expo web dev server at localhost:8000', () => {
    const res = resolveApiBaseUrl({
      ...base,
      platform: 'web',
      isDev: true,
      webOrigin: 'http://localhost:8081',
      webPort: '8081',
    });
    expect(res.apiBaseUrl).toBe(`http://localhost:${API_PORT}`);
    expect(res.source).toBe('web-dev');
  });

  it('uses the page origin for a deployed web build', () => {
    const res = resolveApiBaseUrl({
      ...base,
      platform: 'web',
      webOrigin: 'https://8080-demo.e2b.app',
      webPort: '',
    });
    expect(res.apiBaseUrl).toBe('https://8080-demo.e2b.app');
    expect(res.source).toBe('web-origin');
  });

  it('never guesses in a production native build', () => {
    const unknown = resolveApiBaseUrl({ ...base, platform: 'other', isDev: false });
    expect(unknown).toMatchObject({ apiBaseUrl: '', source: 'unset' });
    expect(unknown.explanation).toContain('EXPO_PUBLIC_API_BASE_URL');
  });

  it('reports unset for web without a location', () => {
    expect(resolveApiBaseUrl({ ...base, platform: 'web', isDev: false }).source).toBe('unset');
  });

  it('treats a blank configured value as missing', () => {
    const dev = resolveApiBaseUrl({ ...base, platform: 'ios', isDev: true, configured: '   ' });
    expect(dev.source).toBe('ios-simulator');
    const release = resolveApiBaseUrl({ ...base, platform: 'ios', isDev: false, configured: '   ' });
    expect(release.source).toBe('unset');
  });
});
