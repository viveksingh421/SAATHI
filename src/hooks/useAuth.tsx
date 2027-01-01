import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, configureSessionHandlers, setAccessToken } from '../services/apiClient';
import { authApi, type RegisterPayload, type TokenPairDto, type UserDto } from '../services/authApi';
import { clearRefreshToken, loadRefreshToken, saveRefreshToken } from '../services/tokenStorage';
import { clearReminderNotifications } from '../services/localNotifications';

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  state: string;
  district: string;
  onboardingCompleted: boolean;
};

export type SessionStatus = 'restoring' | 'signedOut' | 'signedIn';

type AuthState = {
  status: SessionStatus;
  isAuthenticated: boolean;
  user: AuthUser | null;
  /** One-off message explaining why the user is on the sign-in screen (e.g. session expired). */
  notice: string | null;
  clearNotice: () => void;
  signIn: (identifier: string, password: string) => Promise<void>;
  register: (payload: RegisterPayload) => Promise<void>;
  signOut: () => Promise<void>;
  completeOnboarding: () => Promise<void>;
};

const AuthContext = createContext<AuthState | undefined>(undefined);

const toUser = (dto: UserDto): AuthUser => ({
  id: dto.id,
  fullName: dto.full_name,
  email: dto.email,
  mobile: dto.mobile,
  state: dto.state,
  district: dto.district,
  onboardingCompleted: dto.onboarding_completed,
});

const SESSION_ENDED_CODES = ['UNAUTHORIZED', 'TOKEN_EXPIRED', 'INVALID_TOKEN'];

/**
 * Session management backed by the API:
 * - access token (JWT, short-lived) is kept in memory;
 * - refresh token (JWT, rotating) is kept in encrypted SecureStore and used to resume sessions on launch;
 * - any unrecoverable 401 clears the session and returns the user to sign-in with a notice.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<SessionStatus>('restoring');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);

  const applyTokens = useCallback(async (tokens: { access_token: string; refresh_token: string; expires_in: number }) => {
    setAccessToken(tokens.access_token, tokens.expires_in);
    refreshTokenRef.current = tokens.refresh_token;
    await saveRefreshToken(tokens.refresh_token);
  }, []);

  const endSession = useCallback(async (message: string | null) => {
    setAccessToken(null);
    refreshTokenRef.current = null;
    setUser(null);
    setStatus('signedOut');
    if (message) setNotice(message);
    await clearRefreshToken().catch(() => {});
  }, []);

  /** Exchanges the stored refresh token for a new access token (rotating the refresh token). */
  const refreshSession = useCallback(async (): Promise<boolean> => {
    const current = refreshTokenRef.current ?? (await loadRefreshToken().catch(() => null));
    if (!current) return false;
    try {
      const next = await authApi.refresh(current);
      await applyTokens(next);
      return true;
    } catch (error) {
      if (error instanceof ApiError && SESSION_ENDED_CODES.includes(error.code)) {
        await endSession('Your session has expired. Please sign in again.');
      }
      return false;
    }
  }, [applyTokens, endSession]);

  // Wire the HTTP layer to this provider.
  useEffect(() => {
    configureSessionHandlers({ refresh: refreshSession });
  }, [refreshSession]);

  // Restore the session on launch.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const stored = await loadRefreshToken().catch(() => null);
      if (!stored) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      refreshTokenRef.current = stored;
      const renewed = await refreshSession();
      if (!renewed) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      try {
        const me = await authApi.me();
        if (!cancelled) {
          setUser(toUser(me));
          setStatus('signedIn');
        }
      } catch {
        // Network trouble on launch: keep the stored refresh token for the next attempt.
        if (!cancelled) setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refreshSession]);

  const signIn = useCallback(
    async (identifier: string, password: string) => {
      const res: TokenPairDto = await authApi.login(identifier, password);
      await applyTokens(res);
      setUser(toUser(res.user));
      setNotice(null);
      setStatus('signedIn');
    },
    [applyTokens],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const res: TokenPairDto = await authApi.register(payload);
      await applyTokens(res);
      setUser(toUser(res.user));
      setNotice(null);
      setStatus('signedIn');
    },
    [applyTokens],
  );

  const signOut = useCallback(async () => {
    const token = refreshTokenRef.current;
    // Best effort: local sign-out must always succeed, even offline.
    await authApi.logout(token).catch(() => {});
    // Never leave one citizen's reminders on a shared device.
    await clearReminderNotifications();
    await endSession(null);
  }, [endSession]);

  const completeOnboarding = useCallback(async () => {
    // Applies locally at once so skipping never traps the user; the server flag is best effort.
    setUser((prev) => (prev ? { ...prev, onboardingCompleted: true } : prev));
    await authApi.completeOnboarding().catch(() => {});
  }, []);

  const clearNotice = useCallback(() => setNotice(null), []);

  const value = useMemo<AuthState>(
    () => ({
      status,
      isAuthenticated: status === 'signedIn',
      user,
      notice,
      clearNotice,
      signIn,
      register,
      signOut,
      completeOnboarding,
    }),
    [status, user, notice, clearNotice, signIn, register, signOut, completeOnboarding],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
