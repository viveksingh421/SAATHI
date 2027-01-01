import React, { useEffect, useRef } from 'react';
import { Animated, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

/** Lightweight shimmer block used while data loads (no external animation dependency). */
export function Skeleton({
  width = '100%',
  height = 14,
  radius = radii.xs,
  style,
}: {
  width?: number | `${number}%`;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const pulse = useRef(new Animated.Value(0.55)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <Animated.View
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.surfaceAlt, opacity: pulse }, style]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Placeholder for a card-shaped block (lists, dashboards). */
export function SkeletonCard({ lines = 3, height = 96 }: { lines?: number; height?: number }) {
  return (
    <View style={[styles.card, { minHeight: height }]}>
      <Skeleton width="45%" height={16} />
      {Array.from({ length: Math.max(1, lines - 1) }).map((_, index) => (
        <Skeleton key={index} width={index === lines - 2 ? '65%' : '100%'} height={12} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    justifyContent: 'center',
  },
});
