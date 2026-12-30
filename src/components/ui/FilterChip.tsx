import React from 'react';
import { Pressable, StyleProp, StyleSheet, ViewStyle } from 'react-native';
import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';

export interface FilterChipProps {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: string;
  style?: StyleProp<ViewStyle>;
}

/** Compact, touch-friendly filter pill for scrollable filter rows. */
export function FilterChip({ label, selected = false, onPress, icon, style }: FilterChipProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        selected ? styles.selected : styles.unselected,
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {icon ? <AppText variant="smallMedium" style={styles.iconText}>{icon}</AppText> : null}
      <AppText variant="smallMedium" style={selected ? styles.selectedLabel : styles.unselectedLabel}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    minHeight: 36,
  },
  unselected: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1.5,
  },
  selected: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  selectedLabel: {
    color: colors.textOnDark,
    fontWeight: '600',
  },
  unselectedLabel: {
    color: colors.textSecondary,
    fontWeight: '500',
  },
  iconText: {
    marginRight: 6,
    fontSize: 14,
  },
});
