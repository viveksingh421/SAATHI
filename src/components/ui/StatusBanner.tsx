import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

type Tone = 'success' | 'error' | 'info';

const tones: Record<Tone, { bg: string; fg: string; icon: keyof typeof Ionicons.glyphMap }> = {
  success: { bg: colors.successSoft, fg: colors.success, icon: 'checkmark-circle-outline' },
  error: { bg: colors.dangerSoft, fg: colors.danger, icon: 'alert-circle-outline' },
  info: { bg: colors.infoSoft, fg: colors.info, icon: 'information-circle-outline' },
};

/** Inline success / failure / info message, announced to assistive tech. */
export function StatusBanner({ tone, message }: { tone: Tone; message: string }) {
  const t = tones[tone];
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.wrap, { backgroundColor: t.bg }]}
    >
      <Ionicons name={t.icon} size={18} color={t.fg} />
      <AppText variant="small" style={[styles.text, { color: t.fg }]}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  text: {
    flex: 1,
  },
});
