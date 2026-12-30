import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAuthToken } from '../services/apiClient';

export type AuthUser = {
  phone: string;
  fullName: string;
};

type AuthState = {
  isAuthenticated: boolean;
  user: AuthUser | null;
  isRestoring: boolean;
  signIn: (credentials: { phone: string; password: string }) => void;
  signUp: (user: AuthUser) => void;
  signOut: () => void;
};

const AuthContext = createContext<AuthState | undefined>(undefined);
const STORAGE_KEY = '@schemesaathi/auth';

/**
 * Local-only authentication store for the Phase 1 UI foundation.
 * There is no network call here: credentials are not transmitted until the
 * backend integration (Phase 2) is configured.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (raw) {
          setUser(JSON.parse(raw) as AuthUser);
        }
      })
      .catch(() => {})
      .finally(() => setIsRestoring(false));
  }, []);

  const persist = useCallback((next: AuthUser | null) => {
    if (next) {
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => {});
      setAuthToken('local-session-placeholder');
    } else {
      AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
      setAuthToken(null);
    }
  }, []);

  const signIn = useCallback(
    (credentials: { phone: string; password: string }) => {
      // Phase 1: local UI session only. No network call; backend not configured.
      setUser({ phone: credentials.phone, fullName: 'Aarav Ravi Deshpande' });
      persist({ phone: credentials.phone, fullName: 'Aarav Ravi Deshpande' });
    },
    [persist],
  );

  const signUp = useCallback(
    (next: AuthUser) => {
      setUser(next);
      persist(next);
    },
    [persist],
  );

  const signOut = useCallback(() => {
    setUser(null);
    persist(null);
  }, [persist]);

  const value = useMemo<AuthState>(
    () => ({
      isAuthenticated: Boolean(user),
      user,
      isRestoring,
      signIn,
      signUp,
      signOut,
    }),
    [user, isRestoring, signIn, signUp, signOut],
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
