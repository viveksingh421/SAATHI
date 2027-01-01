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
    categories: '/v1/schemes/categories',
    deadlines: '/v1/schemes/deadlines',
    recommended: '/v1/schemes/recommended',
    saved: '/v1/schemes/saved',
    recent: '/v1/schemes/recent',
    save: (id: string) => `/v1/schemes/${id}/save`,
    view: (id: string) => `/v1/schemes/${id}/view`,
  },
  payments: {
    events: '/v1/payments/events',
  },
  documents: {
    list: '/v1/documents',
    upload: '/v1/documents',
    categories: '/v1/documents/categories',
    detail: (id: string) => `/v1/documents/${id}`,
    download: (id: string, inline = false) => `/v1/documents/${id}/download${inline ? '?inline=true' : ''}`,
    verify: (id: string) => `/v1/documents/${id}/verify`,
    replace: (id: string) => `/v1/documents/${id}/replace`,
    checklist: '/v1/documents/checklist',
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
  rejection: {
    analyze: '/v1/rejection/analyze',
    analyzeNotice: '/v1/rejection/analyze-notice',
    list: '/v1/rejection/analyses',
    detail: (id: string) => `/v1/rejection/analyses/${id}`,
  },
  grievance: {
    timelines: '/v1/grievance/timelines',
    channels: '/v1/grievance/channels',
    checkDelay: '/v1/grievance/check-delay',
    drafts: '/v1/grievance/drafts',
    draft: (id: string) => `/v1/grievance/drafts/${id}`,
    approve: (id: string) => `/v1/grievance/drafts/${id}/approve`,
  },
  autofill: {
    drafts: '/v1/autofill/drafts',
    draft: (schemeId: string) => `/v1/autofill/drafts/${schemeId}`,
    approve: (schemeId: string) => `/v1/autofill/drafts/${schemeId}/approve`,
  },
  schemeChanges: {
    list: '/v1/scheme-changes',
    detail: (id: string) => `/v1/scheme-changes/${id}`,
    impact: '/v1/scheme-changes/impact',
    refresh: '/v1/scheme-changes/refresh',
    readAll: '/v1/scheme-changes/notifications/read-all',
    markRead: (id: string) => `/v1/scheme-changes/notifications/${id}/read`,
    dismiss: (id: string) => `/v1/scheme-changes/notifications/${id}`,
  },
  assistant: {
    message: '/v1/assistant/message',
    history: '/v1/assistant/history',
    clearHistory: '/v1/assistant/history',
    eligibilityCheck: '/v1/assistant/eligibility/check',
    eligibilityFor: (id: string) => `/v1/assistant/eligibility/${id}`,
    languages: '/v1/assistant/languages',
    suggestions: '/v1/assistant/suggestions',
    status: '/v1/assistant/status',
  },
} as const;
