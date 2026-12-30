import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';

export type BadgeTone = 'primary' | 'gold' | 'saffron' | 'navy' | 'success' | 'warning' | 'danger' | 'neutral';

const toneMap: Record<BadgeTone, { bg: string; fg: string }> = {
  primary: { bg: colors.primarySoft, fg: colors.primary },
  gold: { bg: colors.accentSoft, fg: colors.accentDark },
  saffron: { bg: colors.saffronSoft, fg: colors.saffronDark },
  navy: { bg: colors.secondarySoft, fg: colors.secondary },
  success: { bg: colors.successSoft, fg: colors.success },
  warning: { bg: colors.warningSoft, fg: colors.warning },
  danger: { bg: colors.dangerSoft, fg: colors.danger },
  neutral: { bg: colors.surfaceAlt, fg: colors.textSecondary },
};

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: StyleProp<ViewStyle>;
}

/** Small rounded status pill with a tone that maps to the brand palette. */
export function Badge({ label, tone = 'neutral', icon, style }: BadgeProps) {
  const palette = toneMap[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }, style]}>
      {icon ? <Ionicons name={icon} size={12} color={palette.fg} style={styles.icon} /> : null}
      <AppText variant="caption" style={{ color: palette.fg }}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radii.pill,
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  icon: {
    marginRight: 5,
  },
});
