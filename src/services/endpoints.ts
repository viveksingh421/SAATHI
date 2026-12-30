/**
 * REST endpoints of the FastAPI backend. Auth endpoints are implemented (Phase 2);
 * the rest are planned and consumed as their phases land.
 */
export const endpoints = {
  health: '/health',
  auth: {
    register: '/v1/auth/register',
    login: '/v1/auth/login',
    refresh: '/v1/auth/refresh',
    logout: '/v1/auth/logout',
    me: '/v1/auth/me',
    onboardingComplete: '/v1/auth/onboarding/complete',
    forgotPassword: '/v1/auth/forgot-password',
    resetPassword: '/v1/auth/reset-password',
  },
  profile: {
    get: '/v1/profile',
    update: '/v1/profile',
    completeness: '/v1/profile/completeness',
  },
  schemes: {
    list: '/v1/schemes',
    detail: (id: string) => `/v1/schemes/${id}`,
    eligible: '/v1/schemes/eligible',
    saved: '/v1/schemes/saved',
  },
  documents: {
    list: '/v1/documents',
    upload: '/v1/documents',
    detail: (id: string) => `/v1/documents/${id}`,
    verify: (id: string) => `/v1/documents/${id}/verify`,
  },
  applications: {
    list: '/v1/applications',
    detail: (id: string) => `/v1/applications/${id}`,
    status: (id: string) => `/v1/applications/${id}/status`,
  },
  notifications: {
    list: '/v1/notifications',
    markRead: (id: string) => `/v1/notifications/${id}/read`,
  },
  assistant: {
    message: '/v1/assistant/message',
    history: '/v1/assistant/history',
  },
} as const;
