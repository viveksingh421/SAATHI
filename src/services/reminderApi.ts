/** Smart reminders API (Phase 11 / Feature 3). */
import { api } from './apiClient';
import { endpoints } from './endpoints';

export type ReminderKind = 'deadline' | 'renewal' | 'document_expiry' | 'missing_document';
export type PreferenceKey = 'deadlines' | 'documents' | 'eligibility' | 'scheme_updates';

export type ReminderItem = {
  id: string;
  kind: ReminderKind;
  schemeId: string | null;
  documentId: string | null;
  severity: 'high' | 'medium' | 'low';
  title: string;
  body: string;
  dueDate: string | null;
  actionRoute: string;
  actionLabel: string;
  indicative: boolean;
  read: boolean;
  createdAt: string | null;
  updatedAt: string | null;
};

export type ReminderListResponse = {
  items: ReminderItem[];
  total: number;
  unreadCount: number;
  simulated: true;
  notice: string;
  disclaimer: string;
  refresh?: { created: number; updated: number; removed: number; total: number };
};

export type PreferencesResponse = { items: Record<PreferenceKey, boolean> };

export const reminderApi = {
  list: () => api.get<ReminderListResponse>(endpoints.reminders.list),
  refresh: () => api.post<ReminderListResponse>(endpoints.reminders.refresh),
  markRead: (id: string) => api.patch<ReminderItem>(endpoints.reminders.read(id)),
  markAllRead: () => api.post<{ updated: number }>(endpoints.reminders.readAll),
  dismiss: (id: string) => api.delete<{ dismissed: boolean; id: string }>(endpoints.reminders.dismiss(id)),
  preferences: () => api.get<PreferencesResponse>(endpoints.reminders.preferences),
  setPreference: (key: PreferenceKey, enabled: boolean) =>
    api.patch<PreferencesResponse>(endpoints.reminders.preferences, { key, enabled }),
};
