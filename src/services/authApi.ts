import { api } from './apiClient';
import { endpoints } from './endpoints';

export type UserDto = {
  id: string;
  full_name: string;
  email: string;
  mobile: string;
  state: string;
  district: string;
  onboarding_completed: boolean;
  created_at: string;
};

export type TokenPairDto = {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
  user: UserDto;
};

export type RefreshDto = {
  access_token: string;
  refresh_token: string;
  token_type: 'bearer';
  expires_in: number;
};

export type RegisterPayload = {
  full_name: string;
  email: string;
  mobile: string;
  password: string;
  state: string;
  district: string;
  accept_terms: boolean;
  accept_privacy: boolean;
};

/** Public calls: no bearer token is attached. */
export const authApi = {
  register: (payload: RegisterPayload) =>
    api.post<TokenPairDto>(endpoints.auth.register, payload, { auth: false }),
  login: (identifier: string, password: string) =>
    api.post<TokenPairDto>(endpoints.auth.login, { identifier, password }, { auth: false }),
  refresh: (refreshToken: string) =>
    api.post<RefreshDto>(endpoints.auth.refresh, { refresh_token: refreshToken }, { auth: false }),
  logout: (refreshToken: string | null) =>
    api.post<void>(endpoints.auth.logout, { refresh_token: refreshToken }, { auth: false }),
  forgotPassword: (identifier: string) =>
    api.post<{ message: string; dev_reset_code?: string | null }>(
      endpoints.auth.forgotPassword,
      { identifier },
      { auth: false },
    ),
  resetPassword: (identifier: string, code: string, newPassword: string) =>
    api.post<{ message: string }>(
      endpoints.auth.resetPassword,
      { identifier, code, new_password: newPassword },
      { auth: false },
    ),

  /** Protected calls: bearer token attached automatically. */
  me: () => api.get<UserDto>(endpoints.auth.me),
  completeOnboarding: () => api.post<{ onboarding_completed: boolean }>(endpoints.auth.onboardingComplete),
};
