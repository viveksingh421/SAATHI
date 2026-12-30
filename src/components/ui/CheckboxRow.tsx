import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

/** Accessible checkbox with a label, used for consent. */
export function CheckboxRow({
  checked,
  onChange,
  children,
  error,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  children: React.ReactNode;
  error?: string;
}) {
  return (
    <>
      <Pressable
        onPress={() => onChange(!checked)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        style={({ pressed }) => [styles.row, error ? styles.rowError : null, pressed && { opacity: 0.7 }]}
      >
        <Ionicons name={checked ? 'checkbox' : 'square-outline'} size={20} color={colors.primary} />
        <AppText variant="small" style={styles.text}>
          {children}
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="caption" style={styles.error}>
          {error}
        </AppText>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.surfaceAlt,
    borderRadius: 14,
    padding: spacing.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  rowError: {
    borderColor: colors.danger,
  },
  text: {
    color: colors.textSecondary,
    flex: 1,
  },
  error: {
    color: colors.danger,
    marginLeft: 4,
    marginTop: -spacing.sm,
  },
});
