import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { NotificationItem } from '../../types/models';

const iconFor: Record<NotificationItem['category'], keyof typeof Ionicons.glyphMap> = {
  Deadline: 'time-outline',
  Eligibility: 'checkmark-circle-outline',
  Document: 'document-text-outline',
  Application: 'pulse-outline',
  'Scheme Update': 'refresh-outline',
};

const toneFor = {
  Deadline: 'warning',
  Eligibility: 'primary',
  Document: 'danger',
  Application: 'navy',
  'Scheme Update': 'gold',
} as const;

export interface NotificationCardProps {
  item: NotificationItem;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Notification card with category icon and unread affordance. */
export function NotificationCard({ item, onPress, style }: NotificationCardProps) {
  const icon = iconFor[item.category];
  const tone = toneFor[item.category];

  return (
    <Card onPress={onPress} style={[styles.base, style]}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={18} color={colors.primary} />
        </View>
        <View style={styles.titleWrap}>
          <AppText variant="bodyBold" style={styles.title} numberOfLines={1}>
            {item.title}
          </AppText>
          <AppText variant="caption" style={styles.time}>
            {item.time}
          </AppText>
        </View>
        {!item.read ? <View style={styles.unread} /> : null}
      </View>

      <AppText variant="small" style={styles.body}>
        {item.body}
      </AppText>

      <View style={styles.footer}>
        <Badge label={item.category} tone={tone} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    color: colors.text,
    flex: 1,
  },
  time: {
    color: colors.textMuted,
    marginTop: 2,
  },
  unread: {
    width: 9,
    height: 9,
    borderRadius: 9 / 2,
    backgroundColor: colors.accent,
    marginRight: spacing.xs,
    flexShrink: 0,
  },
  body: {
    color: colors.textSecondary,
    flex: 1,
    marginTop: spacing.xs,
  },
  footer: {
    alignItems: 'flex-start',
    marginTop: spacing.sm,
  },
});
