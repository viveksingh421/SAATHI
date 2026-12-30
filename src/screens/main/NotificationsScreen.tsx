import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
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

/** Notifications hub with category filters and read/mark actions. */
export default function NotificationsScreen() {
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<NotificationItem['category'] | 'All'>('All');
  const [items, setItems] = useState<NotificationItem[]>(sampleNotifications);

  const filtered = filter === 'All' ? items : items.filter((item) => item.category === filter);
  const unreadCount = items.filter((item) => !item.read).length;

  const markAllRead = () => {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })));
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
                setItems((prev) => prev.map((prev) => (prev.id === item.id ? { ...prev, read: true } : prev)));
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
