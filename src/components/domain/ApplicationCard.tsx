import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { ProgressIndicator } from '../ui/ProgressIndicator';
import { Card } from '../ui/Card';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { ApplicationItem } from '../../types/models';

const toneFor = {
  Submitted: 'primary',
  'Under Review': 'warning',
  'Documents Required': 'danger',
  Approved: 'success',
  'Payment Initiated': 'gold',
} as const;

export interface ApplicationCardProps {
  application: ApplicationItem;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Application tracker card with stage progress and status. */
export function ApplicationCard({ application, onPress, style }: ApplicationCardProps) {
  const currentStage = application.stages.find((stage) => stage.current);

  return (
    <Card onPress={onPress} style={style}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name="document-text-outline" size={18} color={colors.primary} />
        </View>
        <View style={styles.titleWrap}>
          <AppText variant="heading" style={styles.title} numberOfLines={1}>
            {application.schemeTitle}
          </AppText>
          <AppText variant="caption" style={styles.reference}>
            {application.reference}
          </AppText>
        </View>
        <Badge label={application.status} tone={toneFor[application.status]} />
      </View>

      <View style={styles.rows}>
        <View style={styles.row}>
          <AppText variant="caption" style={styles.label}>
            Progress
          </AppText>
          <ProgressIndicator
            value={application.progress}
            display={`${application.progress}%`}
            height={6}
          />
        </View>
        {currentStage ? (
          <View style={styles.row}>
            <AppText variant="caption" style={styles.label}>
              Current stage
            </AppText>
            <AppText variant="smallMedium" style={styles.value} numberOfLines={1}>
              {currentStage.label}
            </AppText>
          </View>
        ) : null}
        <View style={styles.row}>
          <AppText variant="caption" style={styles.label}>
            Updated
          </AppText>
          <AppText variant="smallMedium" style={styles.value}>
            {application.lastUpdated}
          </AppText>
        </View>
      </View>

      {application.simulationNotice ? (
        <View style={styles.notice}>
          <Ionicons name="information-circle-outline" size={13} color={colors.textMuted} />
          <AppText variant="caption" style={styles.noticeText}>
            {application.simulationNotice}
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    color: colors.text,
    flex: 1,
  },
  reference: {
    color: colors.textMuted,
    marginTop: 2,
    fontFamily: 'DMSans_500Medium',
  },
  rows: {
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  row: {
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: colors.textMuted,
    flexShrink: 1,
    marginRight: spacing.sm,
  },
  value: {
    color: colors.text,
    flex: 1,
    textAlign: 'right',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
  },
  noticeText: {
    color: colors.textMuted,
    flex: 1,
  },
});
