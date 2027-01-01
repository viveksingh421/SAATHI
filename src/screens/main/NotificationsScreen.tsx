import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { NotificationCard } from '../../components/domain/NotificationCard';
import { Columns } from '../../components/ui/Columns';
import { useResponsive } from '../../hooks/useResponsive';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { useSchemeChanges } from '../../hooks/useSchemeChanges';
import { reminderApi, type ReminderItem } from '../../services/reminderApi';
import { syncReminderNotifications } from '../../services/localNotifications';
import { errorMessage } from '../../hooks/usePortfolio';
import type { NotificationItem } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

const filters = ['All', 'Deadline', 'Renewal', 'Documents', 'Scheme Update'] as const;

function categoryFor(kind: ReminderItem['kind']): NotificationItem['category'] {
  if (kind === 'deadline') return 'Deadline';
  if (kind === 'document_expiry' || kind === 'missing_document') return 'Document';
  return 'Scheme Update';
}

function toneForSeverity(severity: ReminderItem['severity']) {
  return severity === 'high' ? 'danger' : severity === 'medium' ? 'warning' : 'neutral';
}

/** Notifications hub: backend-generated reminders + scheme-change alerts. */
export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const { cardColumns } = useResponsive();
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deviceNote, setDeviceNote] = useState<string | null>(null);
  const changes = useSchemeChanges({ reloadOnFocus: true });

  const syncDeviceAlerts = useCallback(async (items: ReminderItem[]) => {
    const result = await syncReminderNotifications(items);
    if (!result.supported || result.permission !== 'granted') {
      setDeviceNote(result.reason ?? 'Device alerts are off; your inbox still shows every reminder.');
      return;
    }
    setDeviceNote(
      result.scheduled > 0
        ? `${result.scheduled} reminder${result.scheduled === 1 ? '' : 's'} scheduled as device alerts.`
        : null,
    );
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reminderApi.list();
      setReminders(res.items);
      setNotice(res.notice);
      setError(null);
      void syncDeviceAlerts(res.items);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your reminders.'));
    } finally {
      setLoading(false);
    }
  }, [syncDeviceAlerts]);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const refresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await reminderApi.refresh();
      setReminders(res.items);
      setNotice(res.notice);
      void syncDeviceAlerts(res.items);
    } catch (e) {
      setError(errorMessage(e, 'Could not refresh reminders.'));
    } finally {
      setRefreshing(false);
    }
  };

  const markAllRead = async () => {
    try {
      await reminderApi.markAllRead();
      setReminders((prev) => prev.map((item) => ({ ...item, read: true })));
    } catch (e) {
      setError(errorMessage(e, 'Could not mark reminders as read.'));
    }
    if (changes.unreadCount > 0) void changes.markAllRead();
  };

  const openReminder = async (item: ReminderItem) => {
    try {
      await reminderApi.markRead(item.id);
    } catch {
      // Navigation still works even if read-state sync fails.
    }
    setReminders((prev) => prev.map((r) => (r.id === item.id ? { ...r, read: true } : r)));
    if (item.actionRoute === 'SchemeDetail' && item.schemeId) {
      navigation.navigate('SchemeDetail', { schemeId: item.schemeId });
    } else if (item.actionRoute === 'DocumentChecker') {
      navigation.navigate('DocumentChecker', item.schemeId ? { schemeId: item.schemeId } : undefined);
    } else if (item.actionRoute === 'DocumentDetail' && item.documentId) {
      navigation.navigate('DocumentDetail', { documentId: item.documentId });
    }
  };

  const dismiss = async (id: string) => {
    try {
      await reminderApi.dismiss(id);
      setReminders((prev) => prev.filter((r) => r.id !== id));
    } catch (e) {
      setError(errorMessage(e, 'Could not dismiss this reminder.'));
    }
  };

  const changeAlerts: NotificationItem[] = changes.items.map((item) => ({
    id: item.id,
    title: `${item.schemeTitle}: ${item.title}`,
    body: item.summary,
    time: item.publishedAt,
    category: 'Scheme Update',
    read: item.status !== 'unread',
    relatedSchemeId: item.schemeId,
  }));

  const filteredReminders = reminders.filter((item) => {
    if (filter === 'All') return true;
    if (filter === 'Deadline') return item.kind === 'deadline';
    if (filter === 'Renewal') return item.kind === 'renewal';
    if (filter === 'Documents') return item.kind === 'document_expiry' || item.kind === 'missing_document';
    return false;
  });
  const shownChanges = filter === 'All' || filter === 'Scheme Update' ? changeAlerts : [];
  const unreadCount = reminders.filter((r) => !r.read).length + changes.unreadCount;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Notifications"
        subtitle={`${unreadCount} unread`}
        rightAccessory={<TextButton title="Mark all read" icon="checkmark-done" onPress={() => void markAllRead()} />}
      />

      {notice ? <StatusBanner tone="info" message={notice} /> : null}
      {error ? <StatusBanner tone="error" message={error} /> : null}
      {deviceNote ? <StatusBanner tone="info" message={deviceNote} /> : null}

      <Button
        title="Refresh reminders"
        icon="refresh-outline"
        variant="secondary"
        onPress={() => void refresh()}
        loading={refreshing}
        fullWidth
      />

      <Card style={styles.changeHub} onPress={() => navigation.navigate('SchemeChanges')}>
        <View style={styles.changeHubIcon}>
          <Ionicons name="refresh-circle-outline" size={22} color={colors.primary} />
        </View>
        <View style={styles.changeHubText}>
          <AppText variant="smallBold" style={styles.changeHubTitle}>
            Scheme change detector
          </AppText>
          <AppText variant="caption" style={styles.changeHubBody}>
            {changes.highCount > 0
              ? `${changes.highCount} high-impact change${changes.highCount === 1 ? '' : 's'} · see before/after rules`
              : changes.unreadCount > 0
                ? `${changes.unreadCount} new change alert${changes.unreadCount === 1 ? '' : 's'} · see what changed`
                : 'See sample rule changes and who they affect'}
          </AppText>
        </View>
        <Badge label={changes.unreadCount > 0 ? `${changes.unreadCount} new` : 'SIMULATED'} tone={changes.unreadCount > 0 ? 'saffron' : 'gold'} />
      </Card>

      <View style={styles.filterRow}>
        {filters.map((item) => (
          <FilterChip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
        ))}
      </View>

      {loading ? (
        <LoadingState label="Loading reminders" />
      ) : filteredReminders.length === 0 && shownChanges.length === 0 ? (
        <EmptyState
          title="No notifications here"
          description="Save schemes or add applications to get deadline and document reminders. Tap Refresh reminders to scan your profile now."
          icon="notifications-outline"
          actionLabel="Browse schemes"
          onAction={() => navigation.navigate('Discover')}
        />
      ) : (
        <Columns columns={cardColumns > 2 ? 2 : cardColumns} gap={spacing.sm}>
          {filteredReminders.map((item) => (
            <Card key={item.id} style={styles.reminderCard}>
              <View style={styles.rowBetween}>
                <AppText variant="smallBold" style={styles.reminderTitle} numberOfLines={2}>
                  {item.title}
                </AppText>
                {!item.read ? <View style={styles.unread} /> : null}
              </View>
              <AppText variant="small" style={styles.reminderBody}>{item.body}</AppText>
              <View style={styles.badgeRow}>
                <Badge label={categoryFor(item.kind)} tone={toneForSeverity(item.severity)} />
                {item.indicative ? <Badge label="INDICATIVE" tone="gold" /> : null}
                {item.dueDate ? <Badge label={`Due ${item.dueDate}`} tone="neutral" /> : null}
              </View>
              <View style={styles.reminderActions}>
                <TextButton
                  title={item.actionLabel}
                  icon="arrow-forward"
                  onPress={() => void openReminder(item)}
                />
                <TextButton
                  title="Dismiss"
                  icon="close-outline"
                  color={colors.textMuted}
                  onPress={() => void dismiss(item.id)}
                />
              </View>
            </Card>
          ))}
          {shownChanges.map((item) => (
            <NotificationCard
              key={item.id}
              item={item}
              onPress={() => {
                void changes.markRead(item.id);
                navigation.navigate('SchemeChanges');
              }}
            />
          ))}
        </Columns>
      )}

      <Card style={styles.settingsCard}>
        <View style={styles.settingsHead}>
          <AppText variant="heading" style={styles.settingsTitle}>
            Notification preferences
          </AppText>
          <Badge label="Saved" tone="neutral" icon="notifications-outline" />
        </View>
        <AppText variant="caption" style={styles.settingsText}>
          Control deadlines, document reminders, eligibility and scheme-change alerts from Settings.
        </AppText>
        <Button title="Open settings" onPress={() => navigation.navigate('Settings')} variant="secondary" fullWidth icon="settings-outline" />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  changeHub: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  changeHubIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeHubText: { flex: 1, gap: 2 },
  changeHubTitle: { color: colors.text },
  changeHubBody: { color: colors.textMuted },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.sm },
  reminderCard: { padding: spacing.md, gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  reminderTitle: { color: colors.text, flex: 1 },
  reminderBody: { color: colors.textSecondary },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  reminderActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  unread: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.accent },
  settingsCard: { padding: spacing.lg, gap: spacing.md },
  settingsHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  settingsTitle: { color: colors.text, flex: 1 },
  settingsText: { color: colors.textMuted },
});
