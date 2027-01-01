/**
 * Pure planning logic for device (local) reminder notifications.
 *
 * Reminders are produced by the backend (Phase 11). This module decides *when* an unread
 * reminder should surface as an OS notification. It performs no I/O so the rules can be
 * unit-tested; `src/services/localNotifications.ts` applies them via expo-notifications.
 */
import type { ReminderItem } from '../services/reminderApi';

export const NOTIFICATION_PREFIX = 'saathi-reminder-';
export const DEFAULT_HOUR = 9;
export const DEFAULT_MAX = 20;

export type PlannedNotification = {
  /** Stable OS identifier so re-syncing replaces instead of duplicating. */
  identifier: string;
  reminderId: string;
  title: string;
  body: string;
  /** Absolute ISO timestamp at which the OS should show the notification. */
  fireAt: string;
  actionRoute: string;
  kind: ReminderItem['kind'];
};

export type PlanOptions = {
  now?: Date;
  /** Local hour (0–23) on the due date at which the alert should fire. Default 09:00. */
  hour?: number;
  /** Hard cap on scheduled alerts, nearest first. */
  max?: number;
};

function isValidDate(value: string | null | undefined): value is string {
  if (!value) return false;
  return !Number.isNaN(new Date(value).getTime());
}

/**
 * Turn reminders into OS notifications.
 *
 * Rules:
 * - read reminders are skipped (they have already been seen in-app);
 * - only reminders with a valid `dueDate` are scheduled — no due date means no honest
 *   "when" to attach, and inventing one would be misleading;
 * - the alert fires at `hour` on the due date; a due date that has already passed is
 *   skipped rather than fired immediately (stale alerts are noise);
 * - results are de-duplicated by reminder id, sorted ascending and capped at `max`.
 */
export function planReminderNotifications(
  reminders: ReminderItem[],
  options: PlanOptions = {},
): PlannedNotification[] {
  const now = options.now ?? new Date();
  const hour = options.hour ?? DEFAULT_HOUR;
  const max = options.max ?? DEFAULT_MAX;
  const seen = new Set<string>();
  const planned: PlannedNotification[] = [];

  for (const reminder of reminders) {
    if (reminder.read) continue;
    if (!reminder.id || seen.has(reminder.id)) continue;
    if (!isValidDate(reminder.dueDate)) continue;

    const due = new Date(`${reminder.dueDate}T00:00:00`);
    if (Number.isNaN(due.getTime())) continue;
    const fireAt = new Date(due.getFullYear(), due.getMonth(), due.getDate(), hour, 0, 0, 0);
    if (fireAt.getTime() <= now.getTime()) continue;

    seen.add(reminder.id);
    planned.push({
      identifier: `${NOTIFICATION_PREFIX}${reminder.id}`,
      reminderId: reminder.id,
      title: reminder.title,
      body: reminder.body,
      fireAt: fireAt.toISOString(),
      actionRoute: reminder.actionRoute,
      kind: reminder.kind,
    });
  }

  planned.sort((a, b) => new Date(a.fireAt).getTime() - new Date(b.fireAt).getTime());
  return planned.slice(0, Math.max(1, max));
}

/** Identifiers we own, so a re-sync can cancel only our own pending notifications. */
export function isSaathiIdentifier(identifier: string): boolean {
  return identifier.startsWith(NOTIFICATION_PREFIX);
}

/**
 * Reminder ids that currently have a pending notification. Used to skip re-scheduling
 * unchanged alerts while still replacing ones whose description changed.
 */
export function staleIdentifiers(
  planned: PlannedNotification[],
  existing: { identifier: string; body?: string }[],
): string[] {
  const wanted = new Map(planned.map((p) => [p.identifier, p.body]));
  return existing
    .filter((item) => isSaathiIdentifier(item.identifier))
    .filter((item) => !wanted.has(item.identifier) || (item.body !== undefined && wanted.get(item.identifier) !== item.body))
    .map((item) => item.identifier);
}
