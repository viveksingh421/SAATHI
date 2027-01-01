import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from './Text';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

export type TimelineState = 'done' | 'current' | 'pending' | 'blocked';

export type TimelineStep = {
  key: string;
  label: string;
  caption?: string;
  state: TimelineState;
};

const STATE_STYLE: Record<TimelineState, { dot: string; ring: string; icon: keyof typeof Ionicons.glyphMap; iconColor: string; title: string }> = {
  done: { dot: colors.primary, ring: colors.primarySoft, icon: 'checkmark', iconColor: colors.surface, title: colors.text },
  current: { dot: colors.saffron, ring: colors.saffronSoft, icon: 'ellipse', iconColor: colors.saffronDark, title: colors.text },
  pending: { dot: colors.surface, ring: colors.surfaceAlt, icon: 'ellipse-outline', iconColor: colors.textMuted, title: colors.textSecondary },
  blocked: { dot: colors.danger, ring: colors.dangerSoft, icon: 'close', iconColor: colors.surface, title: colors.danger },
};

/**
 * Vertical application timeline. Dots are absolutely centred in a fixed rail so the connector
 * never shifts, and each label wraps inside a flexible column (no clipped or vertical text).
 */
export function Timeline({ steps, compact = false }: { steps: TimelineStep[]; compact?: boolean }) {
  return (
    <View style={styles.wrap}>
      {steps.map((step, index) => {
        const palette = STATE_STYLE[step.state];
        const isLast = index === steps.length - 1;
        return (
          <View key={step.key} style={styles.row}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: palette.dot, borderColor: palette.ring }]}>
                <Ionicons name={palette.icon} size={step.state === 'pending' ? 6 : 11} color={palette.iconColor} />
              </View>
              {!isLast ? (
                <View
                  style={[
                    styles.connector,
                    { backgroundColor: step.state === 'done' ? colors.primaryBorder : colors.border },
                  ]}
                />
              ) : null}
            </View>

            <View style={[styles.body, isLast && styles.bodyLast, compact && styles.bodyCompact]}>
              <AppText
                variant={step.state === 'current' ? 'smallBold' : 'small'}
                style={[styles.label, { color: palette.title }]}
                numberOfLines={2}
              >
                {step.label}
              </AppText>
              {step.caption ? (
                <AppText variant="caption" style={styles.caption} numberOfLines={2}>
                  {step.caption}
                </AppText>
              ) : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Maps a tracker stage onto the six-stage journey shown to citizens. */
export function trackerSteps(input: {
  stage: string;
  stageLabel: string;
  submittedOn?: string | null;
  progress?: number;
  applicationReference?: string | null;
  benefitAmount?: string | null;
}): TimelineStep[] {
  const order = ['submitted', 'under_review', 'documents_required', 'approved', 'payment_processing', 'payment_completed'];
  const index = Math.max(0, order.indexOf(input.stage));
  const rejected = input.stage === 'rejected';

  const labels: { key: string; label: string; caption?: string }[] = [
    { key: 'submitted', label: 'Application submitted', caption: input.submittedOn ? `On ${input.submittedOn}` : undefined },
    { key: 'under_review', label: 'Under review', caption: 'Department scrutiny of your details' },
    { key: 'documents', label: 'Documents verified', caption: 'Checklist matched against the scheme rules' },
    { key: 'approved', label: 'Approved', caption: input.benefitAmount ? `Sanctioned benefit: ${input.benefitAmount}` : undefined },
    { key: 'payment_processing', label: 'Payment initiated', caption: 'Sanction order sent to the paying authority' },
    { key: 'payment_completed', label: 'Amount credited', caption: 'Confirm with your bank before relying on it' },
  ];

  const stageToStep: Record<string, number> = {
    submitted: 0,
    under_review: 1,
    documents_required: 1,
    approved: 3,
    payment_processing: 4,
    payment_completed: 5,
  };
  const current = stageToStep[input.stage] ?? index;

  return labels.map((step, stepIndex) => {
    if (rejected) {
      if (stepIndex < current) return { ...step, state: 'done' };
      if (stepIndex === current) return { ...step, label: 'Rejected', caption: 'See rejection analysis for next steps', state: 'blocked' };
      return { ...step, state: 'pending' };
    }
    if (stepIndex < current) return { ...step, state: 'done' };
    if (stepIndex === current) return { ...step, label: input.stageLabel || step.label, state: 'current' };
    return { ...step, state: 'pending' };
  });
}

const styles = StyleSheet.create({
  wrap: { gap: 0 },
  row: { flexDirection: 'row', gap: spacing.md },
  rail: { alignItems: 'center', width: 22, paddingTop: 2 },
  dot: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  connector: {
    flex: 1,
    width: 2,
    marginVertical: 2,
    borderRadius: 1,
  },
  body: {
    flex: 1,
    minWidth: 0,
    paddingBottom: spacing.md,
    gap: 1,
  },
  bodyCompact: { paddingBottom: spacing.sm },
  bodyLast: { paddingBottom: 0 },
  label: {},
  caption: { color: colors.textMuted },
  card: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
  },
});
