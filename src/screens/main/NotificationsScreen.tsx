import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { NotificationCard } from '../../components/domain/NotificationCard';
import { EmptyState } from '../../components/ui/States';
import { sampleNotifications } from '../../data/notifications';
import { useSchemeChanges } from '../../hooks/useSchemeChanges';
import type { NotificationItem } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

const categories: (NotificationItem['category'] | 'All')[] = [
  'All',
  'Deadline',
  'Eligibility',
  'Document',
  'Application',
  'Scheme Update',
];

/** Notifications hub with category filters, real scheme-change alerts and read/mark actions. */
export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<NotificationItem['category'] | 'All'>('All');
  const [samples, setSamples] = useState<NotificationItem[]>(
    sampleNotifications.filter((item) => item.category !== 'Scheme Update'),
  );
  const changes = useSchemeChanges({ reloadOnFocus: true });

  // Backend change alerts replace the old static "Scheme Update" sample notification.
  const changeAlerts: NotificationItem[] = changes.items.map((item) => ({
    id: item.id,
    title: `${item.schemeTitle}: ${item.title}`,
    body: item.summary,
    time: item.publishedAt,
    category: 'Scheme Update',
    read: item.status !== 'unread',
    relatedSchemeId: item.schemeId,
  }));
  const items: NotificationItem[] = [...changeAlerts, ...samples];

  const filtered = filter === 'All' ? items : items.filter((item) => item.category === filter);
  const unreadCount = items.filter((item) => !item.read).length;
  const changeIds = new Set(changes.items.map((item) => item.id));

  const markAllRead = () => {
    setSamples((prev) => prev.map((item) => ({ ...item, read: true })));
    if (changes.unreadCount > 0) void changes.markAllRead();
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Notifications"
        subtitle={`${unreadCount} unread`}
        rightAccessory={
          <TextButton title="Mark all read" icon="checkmark-done" onPress={markAllRead} />
        }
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
        {categories.map((item) => (
          <FilterChip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
        ))}
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          title="No notifications here"
          description={`Nothing matches the “${filter}” category right now.`}
          icon="notifications-outline"
          actionLabel="Browse schemes"
          onAction={() => navigation.navigate('Discover')}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((item) => (
            <NotificationCard
              key={item.id}
              item={item}
              onPress={() => {
                if (changeIds.has(item.id)) {
                  setSamples((prev) => prev.map((p) => (p.id === item.id ? { ...p, read: true } : p)));
                  void changes.markRead(item.id);
                  navigation.navigate('SchemeChanges');
                  return;
                }
                setSamples((prev) => prev.map((p) => (p.id === item.id ? { ...p, read: true } : p)));
                if (item.relatedSchemeId) {
                  navigation.navigate('SchemeDetail', { schemeId: item.relatedSchemeId });
                }
              }}
            />
          ))}
        </View>
      )}

      <Card style={styles.settingsCard}>
        <View style={styles.settingsHead}>
          <AppText variant="heading" style={styles.settingsTitle}>
            Notification preferences
          </AppText>
          <Badge label="Configure" tone="neutral" icon="notifications-outline" />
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
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  list: {
    gap: spacing.sm,
  },
  settingsCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  settingsHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingsTitle: {
    color: colors.text,
    flex: 1,
  },
  settingsText: {
    color: colors.textMuted,
  },
});
