import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

/**
 * Section heading with an optional "See all" action.
 * Keeps one rhythm for every list on every screen (title + hint + trailing action).
 */
export function SectionHeader({
  title,
  hint,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  hint?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.titleWrap}>
        <View style={styles.titleRow}>
          {icon ? <Ionicons name={icon} size={16} color={colors.primary} /> : null}
          <AppText variant="heading" style={styles.title} numberOfLines={2}>
            {title}
          </AppText>
        </View>
        {hint ? (
          <AppText variant="caption" style={styles.hint} numberOfLines={2}>
            {hint}
          </AppText>
        ) : null}
      </View>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          hitSlop={8}
          style={({ pressed }) => [styles.action, pressed && styles.actionPressed]}
        >
          <AppText variant="smallBold" style={styles.actionLabel}>
            {actionLabel}
          </AppText>
          <Ionicons name="chevron-forward" size={14} color={colors.primary} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  titleWrap: {
    flex: 1,
    gap: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    color: colors.text,
    flexShrink: 1,
  },
  hint: {
    color: colors.textMuted,
  },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
    paddingLeft: spacing.sm,
    flexShrink: 0,
  },
  actionPressed: {
    opacity: 0.6,
  },
  actionLabel: {
    color: colors.primary,
  },
});
