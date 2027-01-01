import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';

import { RootStackParamList } from '../../navigation/types';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { Dialog } from '../../components/ui/Dialog';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { trackingApi, type TrackedApplication } from '../../services/trackingApi';
import { errorMessage } from '../../hooks/usePortfolio';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const stageIcons = ['checkmark-circle', 'document-text', 'shield-checkmark', 'cash-outline', 'checkmark-done', 'wallet'] as const;

/** Backend-backed detail for one citizen-entered SIMULATED tracked application. */
export default function ApplicationDetailScreen({ route }: { route: RouteProp<RootStackParamList, 'ApplicationDetail'> }) {
  const navigation = useNavigation<any>();
  const applicationId = route.params.applicationId;
  const [application, setApplication] = useState<TrackedApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setApplication(await trackingApi.getApplication(applicationId));
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load this tracked application.'));
    } finally {
      setLoading(false);
    }
  }, [applicationId]);

  useEffect(() => { void load(); }, [load]);

  const remove = async () => {
    setConfirmDelete(false);
    try {
      await trackingApi.deleteApplication(applicationId);
      navigation.goBack();
    } catch (e) {
      setError(errorMessage(e, 'Could not delete this record.'));
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Tracked application" subtitle={application?.applicationReference} />
      {error ? <StatusBanner tone="error" message={error} /> : null}
      {loading ? (
        <LoadingState label="Loading application" />
      ) : application ? (
        <>
          <StatusBanner tone="info" message={application.notice} />

          <Card style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.headText}>
                <AppText variant="heading" style={styles.title} numberOfLines={2}>
                  {application.schemeTitle}
                </AppText>
                <Badge label={application.stageLabel} tone="warning" icon="time-outline" />
              </View>
              <AppText variant="number" style={styles.percent}>{application.progress}%</AppText>
            </View>
            <ProgressIndicator value={application.progress} label="Tracked progress" height={8} />
            <AppText variant="caption" style={styles.hint}>
              Submitted {application.submittedOn} · Ref {application.applicationReference}
            </AppText>
          </Card>

          <Card style={styles.card}>
            <AppText variant="overline" style={styles.label}>STAGE TIMELINE (CITIZEN-ENTERED)</AppText>
            {application.stageTrace.map((stage, index) => {
              const icon = stageIcons[index] ?? 'checkmark-circle';
              return (
                <View key={stage.key} style={styles.stageRow}>
                  <Ionicons
                    name={stage.completed ? 'checkmark-circle' : icon}
                    size={18}
                    color={stage.completed ? colors.primary : colors.textMuted}
                  />
                  <AppText
                    variant={stage.current ? 'smallBold' : 'small'}
                    style={[styles.stageLabel, !stage.completed && styles.stagePending]}
                  >
                    {stage.label}
                  </AppText>
                </View>
              );
            })}
          </Card>

          <Card style={styles.card}>
            <AppText variant="overline" style={styles.label}>APPLICATION SUMMARY</AppText>
            <View style={styles.row}>
              <AppText variant="caption" style={styles.rowLabel}>Reference</AppText>
              <AppText variant="smallMedium" style={styles.rowValue}>{application.applicationReference}</AppText>
            </View>
            {application.benefitAmount ? (
              <View style={styles.row}>
                <AppText variant="caption" style={styles.rowLabel}>Expected benefit</AppText>
                <AppText variant="smallBold" style={styles.rowValue}>{application.benefitAmount}</AppText>
              </View>
            ) : null}
            {application.officialSourceLabel ? (
              <View style={styles.row}>
                <AppText variant="caption" style={styles.rowLabel}>Official source</AppText>
                <AppText variant="smallMedium" style={styles.rowValue} numberOfLines={2}>
                  {application.officialSourceLabel}
                </AppText>
              </View>
            ) : null}
            {application.notes ? (
              <View style={styles.noteBox}>
                <AppText variant="caption" style={styles.label}>YOUR NOTES</AppText>
                <AppText variant="small" style={styles.rowValue}>{application.notes}</AppText>
              </View>
            ) : null}
            {application.officialUrl ? (
              <TextButton
                title="Open official scheme portal"
                icon="open-outline"
                onPress={() => void Linking.openURL(application.officialUrl as string)}
              />
            ) : null}
          </Card>

          <View style={styles.actions}>
            <Button
              title="Update stage"
              icon="create-outline"
              variant="secondary"
              fullWidth
              onPress={() => navigation.navigate('TrackedApplicationForm', { applicationId })}
            />
            <Button
              title="Check delay & prepare a draft"
              icon="chatbubble-ellipses-outline"
              fullWidth
              onPress={() => navigation.navigate('GrievanceAssistance', {
                schemeId: application.schemeId,
                applicationReference: application.applicationReference,
                submittedOn: application.submittedOn,
                stage: application.stage,
              })}
            />
            <TextButton
              title="Analyse a rejection reason"
              icon="alert-circle-outline"
              onPress={() => navigation.navigate('RejectionAnalysis', { schemeId: application.schemeId })}
            />
            <TextButton
              title="Open payment history demo"
              icon="link-outline"
              onPress={() => navigation.navigate('PaymentLedger', { schemeId: application.schemeId })}
            />
            <TextButton
              title="View related scheme"
              icon="ribbon-outline"
              onPress={() => navigation.navigate('SchemeDetail', { schemeId: application.schemeId })}
            />
            <TextButton
              title="Delete this tracker record"
              icon="trash-outline"
              color={colors.danger}
              onPress={() => setConfirmDelete(true)}
            />
          </View>
        </>
      ) : (
        <EmptyState
          icon="alert-circle-outline"
          title="Application not found"
          description="This record may have been deleted."
          actionLabel="Back to applications"
          onAction={() => navigation.goBack()}
        />
      )}

      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Remove this tracker record?"
        description="This deletes the record from your SIMULATED tracker only. It does not affect any application on the official portal."
        confirmLabel="Delete"
        tone="danger"
        icon="trash-outline"
        onConfirm={() => void remove()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  label: { color: colors.textMuted, letterSpacing: 1.2 },
  hint: { color: colors.textMuted },
  title: { color: colors.text, flexShrink: 1 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headText: { flex: 1, gap: spacing.xs },
  percent: { color: colors.primary },
  stageRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 },
  stageLabel: { color: colors.text, flex: 1 },
  stagePending: { color: colors.textMuted },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md },
  rowLabel: { color: colors.textMuted },
  rowValue: { color: colors.text, flex: 1, textAlign: 'right' },
  noteBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    padding: spacing.md,
    gap: 4,
  },
  actions: { gap: spacing.md },
});
