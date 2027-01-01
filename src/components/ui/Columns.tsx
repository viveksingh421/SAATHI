import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

import { spacing } from '../../theme/spacing';

/**
 * Responsive column group.
 *
 * On phones the children stack (one per line). From tablet up they sit side by side and wrap,
 * using percentage flex bases so the group survives any container width without measuring.
 * Each child is wrapped in a zero-min-width box, which keeps long text and rupee amounts from
 * forcing a horizontal overflow.
 */
export function Columns({
  children,
  columns = 1,
  gap = spacing.lg,
  style,
}: {
  children: React.ReactNode;
  /** Columns to use when there is room; 1 keeps the stack. */
  columns?: 1 | 2 | 3;
  gap?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const items = React.Children.toArray(children).filter(Boolean);

  if (columns <= 1 || items.length === 0) {
    return <View style={[{ gap }, style]}>{items}</View>;
  }

  // Leave room for the gaps: 2 columns → 48.5%, 3 columns → 31.5%
  const basis = columns === 2 ? '48.5%' : '31.5%';

  return (
    <View style={[styles.grid, { gap }, style]}>
      {items.map((child, index) => (
        <View key={index} style={[styles.cell, { flexBasis: basis }]}>
          {child}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-start',
  },
  cell: {
    flexGrow: 1,
    minWidth: 0,
  },
});
