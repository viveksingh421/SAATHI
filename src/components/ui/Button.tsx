import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold';
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
  loading?: boolean;
  size?: 'medium' | 'large';
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  labelColor?: string;
}

const tone = {
  primary: { bg: colors.primary, label: colors.textOnDark, border: colors.primary },
  gold: { bg: colors.accent, label: colors.primaryDeep, border: colors.accent },
  secondary: { bg: colors.surface, label: colors.primary, border: colors.primaryBorder },
  ghost: { bg: colors.primarySoft, label: colors.primary, border: colors.transparent },
  danger: { bg: colors.danger, label: colors.textOnDark, border: colors.danger },
};

/** Touch-friendly primary/secondary/ghost/danger button set. */
export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  size = 'medium',
  fullWidth = false,
  style,
  labelColor,
}: ButtonProps) {
  const palette = tone[variant];
  const height = size === 'large' ? 56 : 48;

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: height,
          paddingHorizontal: size === 'large' ? spacing.lg : spacing.md,
          borderColor: palette.border,
          backgroundColor: disabled ? colors.borderStrong : palette.bg,
          borderRadius: radii.lg,
          opacity: pressed && !disabled ? 0.88 : 1,
        },
        fullWidth && { alignSelf: 'stretch' },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={palette.label} size="small" />
      ) : (
        <View style={styles.content}>
          {icon ? <Ionicons name={icon} size={18} color={palette.label} style={styles.icon} /> : null}
          <AppText variant="button" style={{ color: labelColor ?? palette.label }}>
            {title}
          </AppText>
        </View>
      )}
    </Pressable>
  );
}

/** Small, low-emphasis text button used in cards and headers. */
export function TextButton({
  title,
  onPress,
  icon,
  color,
}: {
  title: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  color?: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.textButton, pressed && styles.textButtonPressed]}
      accessibilityRole="button"
    >
      {icon ? <Ionicons name={icon} size={14} color={color ?? colors.primary} style={styles.icon} /> : null}
      <AppText variant="bodyBold" style={{ color: color ?? colors.primary }}>
        {title}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
    alignSelf: 'flex-start',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    marginRight: 8,
  },
  textButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  textButtonPressed: {
    opacity: 0.7,
  },
});
