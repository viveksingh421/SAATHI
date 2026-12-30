import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';

export interface CardProps {
  children: React.ReactNode;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  surface?: boolean;
}

/** Premium rounded surface used across every screen. */
export function Card({ children, onPress, style, surface = true }: CardProps) {
  const content = (
    <View style={[styles.base, styles.fill, surface && styles.surface, style]}>{children}</View>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [styles.pressable, pressed && styles.pressed]}
      >
        {content}
      </Pressable>
    );
  }
  return content;
}

export function CardSection({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.section, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  surface: {
    shadowColor: colors.secondary,
    ...shadows.sm,
  },
  section: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  fill: {
    overflow: 'hidden',
  },
  pressable: {
    borderRadius: radii.xl,
  },
  pressed: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
});
