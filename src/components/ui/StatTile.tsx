import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

import { AppText } from './Text';
import { colors, gradients } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

type Tone = 'emerald' | 'gold' | 'mint' | 'plain';

const TONES: Record<Tone, { bg: readonly [string, string]; border: string; value: string; label: string; icon: string }> = {
  emerald: { bg: gradients.emeraldDusk, border: 'transparent', value: colors.textOnDark, label: colors.textOnDarkMuted, icon: colors.accentBright },
  gold: { bg: gradients.gold, border: 'transparent', value: colors.primaryDeep, label: 'rgba(4, 64, 47, 0.72)', icon: colors.primaryDeep },
  mint: { bg: gradients.mint, border: colors.primaryBorder, value: colors.primaryDark, label: colors.textSecondary, icon: colors.primary },
  plain: { bg: [colors.surface, colors.surface] as const, border: colors.border, value: colors.text, label: colors.textMuted, icon: colors.primary },
};

/**
 * Compact statistic card (payment summary, deadlines, counts).
 * The value sits on its own line so long rupee amounts can never squeeze into a narrow column.
 */
export function StatTile({
  label,
  value,
  caption,
  icon,
  tone = 'plain',
  style,
}: {
  label: string;
  value: string;
  caption?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: Tone;
  style?: StyleProp<ViewStyle>;
}) {
  const palette = TONES[tone];

  return (
    <View style={[styles.wrap, { borderColor: palette.border }, style]}>
      <LinearGradient colors={palette.bg} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.fill}>
        <View style={styles.head}>
          <AppText variant="overline" style={[styles.label, { color: palette.label }]} numberOfLines={2}>
            {label}
          </AppText>
          {icon ? <Ionicons name={icon} size={16} color={palette.icon} /> : null}
        </View>
        <AppText variant="numberSmall" style={[styles.value, { color: palette.value }]} numberOfLines={1} adjustsFontSizeToFit>
          {value}
        </AppText>
        {caption ? (
          <AppText variant="caption" style={[styles.caption, { color: palette.label }]} numberOfLines={2}>
            {caption}
          </AppText>
        ) : null}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexGrow: 1,
    flexBasis: 0,
    minWidth: 0,
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    ...shadows.sm,
  },
  fill: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    gap: 4,
    minHeight: 92,
    justifyContent: 'space-between',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  label: {
    flexShrink: 1,
  },
  value: {},
  caption: {},
});
