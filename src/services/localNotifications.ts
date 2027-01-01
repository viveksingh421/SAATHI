/**
 * Device (local) reminder notifications.
 *
 * The backend owns reminder content; this module mirrors unread, dated reminders into OS
 * notifications so a citizen is nudged without opening the app. Everything degrades to a
 * no-op when notifications are unsupported (web), denied, or the module is unavailable —
 * the in-app Notifications screen always remains the source of truth.
 */
import { Platform } from 'react-native';

import type { ReminderItem } from './reminderApi';
import {
  NOTIFICATION_PREFIX,
  isSaathiIdentifier,
  planReminderNotifications,
  staleIdentifiers,
  type PlannedNotification,
} from '../utils/reminderSchedule';

export type SyncResult = {
  supported: boolean;
  permission: 'granted' | 'denied' | 'undetermined' | 'unsupported';
  scheduled: number;
  cancelled: number;
  reason?: string;
};

const ANDROID_CHANNEL_ID = 'saathi-reminders';

type NotificationsModule = typeof import('expo-notifications');

let cached: NotificationsModule | null | undefined;

function loadModule(): NotificationsModule | null {
  if (cached !== undefined) return cached;
  if (Platform.OS === 'web') {
    cached = null;
    return cached;
  }
  try {
    // Required lazily so web builds and tests never touch the native module.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    cached = require('expo-notifications') as NotificationsModule;
  } catch {
    cached = null;
  }
  return cached;
}

async function ensureAndroidChannel(mod: NotificationsModule): Promise<void> {
  if (Platform.OS !== 'android') return;
  await mod.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
    name: 'Scheme reminders',
    importance: mod.AndroidImportance.DEFAULT,
    description: 'Deadline, renewal and document reminders you asked for in Scheme Saathi.',
  });
}

/** Ask once for permission; returns the resolved state without prompting when settled. */
export async function ensurePermission(): Promise<SyncResult['permission']> {
  const mod = loadModule();
  if (!mod) return 'unsupported';
  try {
    const current = await mod.getPermissionsAsync();
    if (current.granted) return 'granted';
    if (!current.canAskAgain) return 'denied';
    const requested = await mod.requestPermissionsAsync();
    return requested.granted ? 'granted' : 'denied';
  } catch {
    return 'unsupported';
  }
}

/**
 * Replace our pending notifications with the current plan.
 *
 * Safe to call on every Notifications-screen focus: identifiers are derived from reminder
 * ids and stale ones are cancelled first, so nothing duplicates. Never throws.
 */
export async function syncReminderNotifications(reminders: ReminderItem[]): Promise<SyncResult> {
  const mod = loadModule();
  if (!mod) {
    return {
      supported: false,
      permission: 'unsupported',
      scheduled: 0,
      cancelled: 0,
      reason: 'Device notifications are not available here; reminders stay in the app inbox.',
    };
  }

  const plan = planReminderNotifications(reminders);
  if (plan.length === 0) {
    return { supported: true, permission: 'granted', scheduled: 0, cancelled: 0 };
  }

  const permission = await ensurePermission();
  if (permission !== 'granted') {
    return {
      supported: permission !== 'unsupported',
      permission,
      scheduled: 0,
      cancelled: 0,
      reason: 'Notification permission was not granted; reminders stay in the app inbox.',
    };
  }

  try {
    await ensureAndroidChannel(mod);

    const existing = await mod.getAllScheduledNotificationsAsync();
    const toCancel = staleIdentifiers(
      plan,
      existing.map((item) => ({
        identifier: item.identifier,
        body: (item.content?.body as string | undefined) ?? undefined,
      })),
    );
    await Promise.all(toCancel.map((id) => mod.cancelScheduledNotificationAsync(id)));

    const remaining = new Set(
      existing.map((item) => item.identifier).filter((id) => !toCancel.includes(id)),
    );

    let scheduled = 0;
    for (const item of plan) {
      if (remaining.has(item.identifier)) continue; // unchanged and still pending
      await mod.scheduleNotificationAsync({
        identifier: item.identifier,
        content: {
          title: item.title,
          body: item.body,
          data: { reminderId: item.reminderId, actionRoute: item.actionRoute, kind: item.kind },
          // Android shows the channel name in settings; iOS ignores it.
          ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : null),
        } as Parameters<NotificationsModule['scheduleNotificationAsync']>[0]['content'],
        trigger: {
          type: mod.SchedulableTriggerInputTypes.DATE,
          date: new Date(item.fireAt),
          ...(Platform.OS === 'android' ? { channelId: ANDROID_CHANNEL_ID } : null),
        } as Parameters<NotificationsModule['scheduleNotificationAsync']>[0]['trigger'],
      });
      scheduled += 1;
    }

    return {
      supported: true,
      permission,
      scheduled,
      cancelled: toCancel.length,
    };
  } catch {
    return {
      supported: true,
      permission,
      scheduled: 0,
      cancelled: 0,
      reason: 'Could not schedule device notifications; reminders stay in the app inbox.',
    };
  }
}

/** Remove every notification this app scheduled (used on sign-out). */
export async function clearReminderNotifications(): Promise<void> {
  const mod = loadModule();
  if (!mod) return;
  try {
    const existing = await mod.getAllScheduledNotificationsAsync();
    await Promise.all(
      existing
        .filter((item) => isSaathiIdentifier(item.identifier))
        .map((item) => mod.cancelScheduledNotificationAsync(item.identifier)),
    );
  } catch {
    // Best effort only.
  }
}

export const REMINDER_NOTIFICATION_PREFIX = NOTIFICATION_PREFIX;
