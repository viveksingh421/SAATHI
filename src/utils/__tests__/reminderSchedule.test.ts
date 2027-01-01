import type { ReminderItem } from '../../services/reminderApi';
import {
  NOTIFICATION_PREFIX,
  isSaathiIdentifier,
  planReminderNotifications,
  staleIdentifiers,
} from '../reminderSchedule';

const NOW = new Date(2027, 0, 1, 8, 0, 0); // 1 Jan 2027, 08:00 local

function reminder(overrides: Partial<ReminderItem> = {}): ReminderItem {
  return {
    id: 'r1',
    kind: 'deadline',
    schemeId: 'nsp-post-matric',
    documentId: null,
    severity: 'high',
    title: 'Deadline approaching',
    body: 'Post-Matric Scholarship closes soon.',
    dueDate: '2027-01-10',
    actionRoute: 'SchemeDetail',
    actionLabel: 'View scheme',
    indicative: true,
    read: false,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

describe('planReminderNotifications', () => {
  it('schedules a dated, unread reminder at 09:00 on its due date', () => {
    const [planned] = planReminderNotifications([reminder()], { now: NOW });

    expect(planned.identifier).toBe(`${NOTIFICATION_PREFIX}r1`);
    expect(new Date(planned.fireAt).getHours()).toBe(9);
    expect(planned.fireAt).toBe(new Date(2027, 0, 10, 9, 0, 0).toISOString());
    expect(planned.actionRoute).toBe('SchemeDetail');
  });

  it('honours a custom hour', () => {
    const [planned] = planReminderNotifications([reminder()], { now: NOW, hour: 18 });
    expect(new Date(planned.fireAt).getHours()).toBe(18);
  });

  it('skips read reminders, undated reminders and already-passed due dates', () => {
    const planned = planReminderNotifications(
      [
        reminder({ id: 'read', read: true }),
        reminder({ id: 'undated', dueDate: null }),
        reminder({ id: 'past', dueDate: '2026-12-20' }),
        reminder({ id: 'bad-date', dueDate: 'not-a-date' }),
        reminder({ id: 'ok', dueDate: '2027-02-01' }),
      ],
      { now: NOW },
    );

    expect(planned.map((p) => p.reminderId)).toEqual(['ok']);
  });

  it('sorts nearest first, de-duplicates and caps the schedule', () => {
    const items = [
      reminder({ id: 'far', dueDate: '2027-03-01' }),
      reminder({ id: 'near', dueDate: '2027-01-05' }),
      reminder({ id: 'near', dueDate: '2027-01-05' }),
      reminder({ id: 'mid', dueDate: '2027-02-01' }),
    ];

    const planned = planReminderNotifications(items, { now: NOW });
    expect(planned.map((p) => p.reminderId)).toEqual(['near', 'mid', 'far']);

    const capped = planReminderNotifications(items, { now: NOW, max: 2 });
    expect(capped.map((p) => p.reminderId)).toEqual(['near', 'mid']);
  });

  it('returns nothing for an empty inbox', () => {
    expect(planReminderNotifications([], { now: NOW })).toEqual([]);
  });
});

describe('identifier helpers', () => {
  it('only claims its own notifications', () => {
    expect(isSaathiIdentifier(`${NOTIFICATION_PREFIX}abc`)).toBe(true);
    expect(isSaathiIdentifier('expo-other-app-123')).toBe(false);
  });

  it('cancels removed or changed alerts only', () => {
    const plan = planReminderNotifications([reminder({ id: 'keep' })], { now: NOW });
    const stale = staleIdentifiers(plan, [
      { identifier: `${NOTIFICATION_PREFIX}keep`, body: plan[0].body }, // unchanged
      { identifier: `${NOTIFICATION_PREFIX}gone`, body: 'old' }, // reminder resolved
      { identifier: `${NOTIFICATION_PREFIX}keep`, body: 'outdated copy' }, // body changed
      { identifier: 'unrelated-app' }, // not ours
    ]);

    // Cancellation follows the order of the existing OS notifications.
    expect(stale).toEqual([`${NOTIFICATION_PREFIX}gone`, `${NOTIFICATION_PREFIX}keep`]);
  });
});
