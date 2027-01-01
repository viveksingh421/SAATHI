/** Scheme Change Impact Detector API (Phase 7 — SIMULATED sample feed). */
import { api } from './apiClient';
import { endpoints } from './endpoints';

export type ChangeType = 'eligibility' | 'benefits' | 'deadline' | 'documents';
export type ImpactSeverity = 'high' | 'medium' | 'low';
export type ImpactStatus = 'unread' | 'read' | 'dismissed';

export type SchemeChangeDetail = {
  field: string;
  label: string;
  before: string;
  after: string;
};

export type SchemeChangeUpdate = {
  id: string;
  schemeId: string;
  title: string;
  summary: string;
  publishedAt: string;
  effectiveDate: string;
  sourceLabel: string;
  sourceUrl: string;
  lastVerified: string;
  verificationStatus: string;
  simulated: boolean;
  changeTypes: ChangeType[];
  changes: SchemeChangeDetail[];
  suggestedNextAction: string;
  officialHelp: string;
};

export type SchemeChangeCatalogue = {
  items: SchemeChangeUpdate[];
  total: number;
  simulated: boolean;
  notice: string;
  disclaimer: string;
};

export type SchemeChangeImpact = {
  id: string;
  updateId: string;
  schemeId: string;
  schemeTitle: string;
  title: string;
  summary: string;
  severity: ImpactSeverity;
  status: ImpactStatus;
  affected: boolean;
  changeTypes: ChangeType[];
  changes: SchemeChangeDetail[];
  reasons: string[];
  nextAction: string;
  officialSourceLabel: string;
  officialUrl: string;
  sourceLabel: string;
  sourceUrl: string;
  officialHelp: string;
  lastVerified: string;
  publishedAt: string;
  effectiveDate: string;
  simulated: boolean;
  verificationStatus: string;
  createdAt: string | null;
  readAt: string | null;
  disclaimer: string;
};

export type SchemeChangeImpactResponse = {
  matchingEnabled: boolean;
  informationComplete: boolean;
  unreadCount: number;
  highCount: number;
  items: SchemeChangeImpact[];
  notice: string | null;
  simulated: boolean;
  noticeBanner: string;
  disclaimer: string;
};

export const changeApi = {
  /** Public sample updates (no session required). */
  catalogue: () => api.get<SchemeChangeCatalogue>(endpoints.schemeChanges.list, { auth: false }),

  /** Personalised impact alerts; requires `scheme_matching` consent. */
  impact: () => api.get<SchemeChangeImpactResponse>(endpoints.schemeChanges.impact),
  refresh: () => api.post<SchemeChangeImpactResponse>(endpoints.schemeChanges.refresh),
  markRead: (id: string) =>
    api.patch<{ id: string; status: ImpactStatus }>(endpoints.schemeChanges.markRead(id)),
  markAllRead: () => api.post<{ updated: number }>(endpoints.schemeChanges.readAll),
  dismiss: (id: string) =>
    api.delete<{ id: string; status: ImpactStatus }>(endpoints.schemeChanges.dismiss(id)),
};
