import React from 'react';
import { StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { typography } from '../../theme/typography';

export interface LogoProps {
  size?: number;
  variant?: 'mark' | 'badge';
  style?: StyleProp<ViewStyle>;
}

/** Emerald shield mark with a royal gold chevron — the Scheme Saathi brand glyph. */
export function Logo({ size = 44, variant = 'mark', style }: LogoProps) {
  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: variant === 'badge' ? size / 2 : radii.lg,
        },
        style,
      ]}
    >
      <View style={styles.shield}>
        <View style={styles.chevron} />
        <View style={styles.dotRow}>
          <View style={[styles.dot, { backgroundColor: colors.accentBright }]} />
          <View style={[styles.dot, { backgroundColor: colors.saffron }]} />
        </View>
      </View>
    </View>
  );
}

/** Inline brand lockup: glyph + wordmark. */
export function BrandLockup({ size = 40, showText = true }: { size?: number; showText?: boolean }) {
  return (
    <View style={styles.lockup}>
      <Logo size={size} />
      {showText ? (
        <View style={styles.lockupText}>
          <Text style={[typography.display, styles.lockupTitle]}>Scheme Saathi</Text>
          <Text style={[typography.overline, styles.lockupTagline]}>ONE PROFILE · MANY OPPORTUNITIES</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  shield: {
    flex: 1,
    width: '70%',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: '12%',
  },
  chevron: {
    width: '55%',
    height: '16%',
    backgroundColor: colors.accentBright,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  dotRow: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: '16%',
    aspectRatio: 1,
    borderRadius: 8,
  },
  lockup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  lockupText: {
    marginLeft: 10,
  },
  lockupTitle: {
    color: colors.secondary,
  },
  lockupTagline: {
    color: colors.textMuted,
    marginTop: 2,
  },
});
