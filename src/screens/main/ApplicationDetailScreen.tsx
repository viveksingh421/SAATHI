import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';

import { RootStackParamList } from '../../navigation/types';
import type { GrievanceStage } from '../../services/grievanceApi';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { sampleApplications } from '../../data/applications';
import { schemeCatalogue as schemes } from '../../data/schemes';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const stageIcons = ['checkmark-circle', 'document-text', 'shield-checkmark', 'cash-outline'] as const;

const statusToStage: Record<string, GrievanceStage> = {
  Submitted: 'submitted',
  'Under Review': 'under_review',
  'Documents Required': 'documents_required',
  Approved: 'approved',
  'Payment Initiated': 'payment_processing',
};

/** DD MMM YYYY (used by the illustrative applications list) -> YYYY-MM-DD. */
function toIsoDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

/** Application detail: stage timeline, reference details and follow-up actions. */
export default function ApplicationDetailScreen({ route }: { route: RouteProp<RootStackParamList, 'ApplicationDetail'> }) {
  const navigation = useNavigation<any>();
  const application = sampleApplications.find((item) => item.id === route.params.applicationId) ?? sampleApplications[0];
  const scheme = schemes.find((item) => item.id === application.schemeId) ?? schemes[0];

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Application" subtitle={application.reference} />

      <Card style={styles.statusCard}>
        <View style={styles.statusHead}>
          <View style={styles.statusIcon}>
            <Ionicons name="pulse-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.statusText}>
            <AppText variant="heading" style={styles.schemeTitle} numberOfLines={2}>
              {application.schemeTitle}
            </AppText>
            <Badge label={application.status} tone="warning" icon="time-outline" />
          </View>
          <AppText variant="number" style={styles.percent}>
            {application.progress}%
          </AppText>
        </View>
        <ProgressIndicator value={application.progress} label="Overall progress" height={8} />
        <AppText variant="caption" style={styles.updated}>
          Last updated {application.lastUpdated} · Submitted {application.submittedOn}
        </AppText>
      </Card>

      <Card style={styles.timelineCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          APPLICATION TIMELINE
        </AppText>
        <View style={styles.timeline}>
          {application.stages.map((stage, index) => {
            const icon = stageIcons[index] ?? 'checkmark-circle';
            return (
              <View key={stage.label} style={styles.stage}>
                <View style={styles.stageRail}>
                  <View
                    style={[
                      styles.stageIcon,
                      stage.completed && styles.stageIconComplete,
                      stage.current && styles.stageIconCurrent,
                    ]}
                  >
                    <Ionicons
                      name={stage.completed ? 'checkmark' : icon}
                      size={15}
                      color={stage.completed ? colors.primary : colors.textMuted}
                    />
                  </View>
                  {index < application.stages.length - 1 ? (
                    <View style={[styles.stageLine, stage.completed && styles.stageLineDone]} />
                  ) : null}
                </View>
                <View style={styles.stageText}>
                  <AppText
                    variant="smallBold"
                    style={[styles.stageLabel, stage.current && styles.stageLabelCurrent]}
                  >
                    {stage.label}
                  </AppText>
                  <AppText variant="caption" style={styles.stageDate}>
                    {stage.date}
                  </AppText>
                </View>
              </View>
            );
          })}
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          APPLICATION SUMMARY
        </AppText>
        <View style={styles.rows}>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Reference
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {application.reference}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Benefit
            </AppText>
            <AppText variant="smallBold" style={styles.rowValue}>
              {application.benefitAmount}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Scheme level
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {scheme.level}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Ministry
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {scheme.ministry}
            </AppText>
          </View>
        </View>
      </Card>

      {application.simulationNotice ? (
        <Card style={styles.noticeCard}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <AppText variant="caption" style={styles.noticeText}>
            {application.simulationNotice}
          </AppText>
        </Card>
      ) : null}

      <View style={styles.actionBlock}>
        <Button
          title="Check delay & prepare a draft"
          onPress={() => navigation.navigate('GrievanceAssistance', {
            schemeId: application.schemeId,
            applicationReference: application.reference,
            submittedOn: toIsoDate(application.submittedOn),
            stage: statusToStage[application.status] ?? 'under_review',
          })}
          variant="secondary"
          fullWidth
          icon="chatbubble-ellipses-outline"
        />
        <TextButton title="Analyse a rejection reason" icon="alert-circle-outline" onPress={() => navigation.navigate('RejectionAnalysis', { schemeId: application.schemeId })} />
        <TextButton title="View related scheme" icon="ribbon-outline" onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })} />
        <TextButton title="Ask the AI Assistant" icon="sparkles-outline" onPress={() => navigation.navigate('AIAssistant')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  statusCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  statusHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  statusIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    flex: 1,
  },
  schemeTitle: {
    color: colors.text,
    flex: 1,
    marginBottom: 6,
  },
  percent: {
    color: colors.primary,
  },
  updated: {
    color: colors.textMuted,
  },
  timelineCard: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  cardLabel: {
    color: colors.textMuted,
  },
  timeline: {
    gap: spacing.sm,
  },
  stage: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  stageRail: {
    alignItems: 'center',
    width: 28,
  },
  stageIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageIconComplete: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  stageIconCurrent: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  stageLine: {
    flex: 1,
    height: 2,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  stageLineDone: {
    backgroundColor: colors.primary,
  },
  stageText: {
    flex: 1,
    paddingBottom: spacing.xs,
  },
  stageLabel: {
    color: colors.text,
  },
  stageLabelCurrent: {
    color: colors.primary,
  },
  stageDate: {
    color: colors.textMuted,
    marginTop: 2,
  },
  bodyCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  rows: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    color: colors.textMuted,
  },
  rowValue: {
    color: colors.text,
    textAlign: 'right',
    flex: 1,
    marginLeft: spacing.md,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surfaceAlt,
  },
  noticeText: {
    color: colors.textSecondary,
    flex: 1,
  },
  actionBlock: {
    gap: spacing.md,
    alignItems: 'center',
  },
});
