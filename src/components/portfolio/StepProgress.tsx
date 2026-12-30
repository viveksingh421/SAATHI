import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../ui/Text';
import { ProgressIndicator } from '../ui/ProgressIndicator';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { SECTION_META, SECTION_ORDER, type SectionKey } from '../../data/portfolioSchema';

/** Multi-step progress: an overall bar, and one tappable chip per section. */
export function StepProgress({
  current,
  completed,
  onSelect,
}: {
  current: number;
  completed: Partial<Record<SectionKey, boolean>>;
  onSelect: (index: number) => void;
}) {
  const total = SECTION_ORDER.length;
  return (
    <View style={styles.wrap}>
      <ProgressIndicator
        value={((current + 1) / total) * 100}
        label="Portfolio progress"
        display={`Step ${current + 1} of ${total}`}
        height={8}
      />
      <View style={styles.chips}>
        {SECTION_ORDER.map((key, index) => {
          const active = index === current;
          const done = Boolean(completed[key]);
          return (
            <Pressable
              key={key}
              onPress={() => onSelect(index)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${SECTION_META[key].label}${done ? ', complete' : ''}`}
              style={[styles.chip, active && styles.chipActive, done && !active && styles.chipDone]}
            >
              <AppText variant="caption" style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
                {done && !active ? '✓ ' : ''}
                {index + 1}. {SECTION_META[key].label.split(' ')[0]}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipDone: { backgroundColor: colors.successSoft, borderColor: colors.success },
  chipText: { color: colors.textSecondary },
  chipTextActive: { color: colors.textOnDark },
});
