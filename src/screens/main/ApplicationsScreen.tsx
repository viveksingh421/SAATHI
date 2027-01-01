import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { AppText } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { sampleApplications } from '../../data/applications';
import { trackingApi, type TrackedApplication } from '../../services/trackingApi';
import { ledgerApi } from '../../services/ledgerApi';
import type { GrievanceStage } from '../../services/grievanceApi';
import { errorMessage } from '../../hooks/usePortfolio';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const demoStatusToStage: Record<string, GrievanceStage> = {
  Submitted: 'submitted',
  'Under Review': 'under_review',
  'Documents Required': 'documents_required',
  Approved: 'approved',
  'Payment Initiated': 'payment_processing',
};

function toIsoDate(value: string): string {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return new Date().toISOString().slice(0, 10);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

const filters = ['All', 'Active', 'Approved'] as const;

/** Backend-backed SIMULATED application tracker with filtering and demo seeding. */
export default function ApplicationsScreen() {
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const [items, setItems] = useState<TrackedApplication[]>([]);
  const [chainLength, setChainLength] = useState(0);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [res, ledger] = await Promise.all([trackingApi.listApplications(), ledgerApi.list()]);
      setItems(res.items);
      setChainLength(ledger.chainLength);
      setError(null);
    } catch (e) {
      setError(errorMessage(e, 'Could not load your tracked applications.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const seedDemo = async () => {
    setSeeding(true);
    setError(null);
    try {
      for (const sample of sampleApplications) {
        await trackingApi.createApplication({
          scheme_id: sample.schemeId,
          application_reference: sample.reference,
          submitted_on: toIsoDate(sample.submittedOn),
          stage: demoStatusToStage[sample.status] ?? 'under_review',
          benefit_amount: sample.benefitAmount,
          notes: 'Illustrative demo record — not a live government portal status.',
        });
      }
      await load();
    } catch (e) {
      setError(errorMessage(e, 'Could not load the demo applications.'));
    } finally {
      setSeeding(false);
    }
  };

  const activeCount = items.filter((i) => !['approved', 'payment_completed', 'rejected'].includes(i.stage)).length;
  const approvedCount = items.filter((i) => ['approved', 'payment_completed'].includes(i.stage)).length;
  const filtered = filter === 'All'
    ? items
    : filter === 'Active'
      ? items.filter((i) => !['approved', 'payment_completed', 'rejected'].includes(i.stage))
      : items.filter((i) => ['approved', 'payment_completed'].includes(i.stage));

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="My Applications" subtitle="Citizen-entered demo tracker" back={false} />

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>{activeCount}</AppText>
          <AppText variant="caption" style={styles.summaryLabel}>Active</AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>{approvedCount}</AppText>
          <AppText variant="caption" style={styles.summaryLabel}>Approved</AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>{chainLength}</AppText>
          <AppText variant="caption" style={styles.summaryLabel}>Chain events</AppText>
        </View>
      </View>

      <Card style={styles.notice}>
        <Badge label="SIMULATED" tone="warning" icon="time-outline" />
        <AppText variant="caption" style={styles.noticeText}>
          These records are entered by you, not fetched from government portals. Live tracking needs authorised API integration.
        </AppText>
        <TextButton
          title="Check delay & prepare a draft"
          icon="time-outline"
          onPress={() => navigation.navigate('GrievanceAssistance')}
        />
        <TextButton
          title="Analyse a rejection notice"
          icon="alert-circle-outline"
          onPress={() => navigation.navigate('RejectionAnalysis')}
        />
      </Card>

      <View style={styles.actionRow}>
        <Button
          title="Add application"
          icon="add-circle-outline"
          onPress={() => navigation.navigate('TrackedApplicationForm')}
          style={styles.action}
        />
        <Button
          title="Load 3 demo entries"
          icon="sparkles-outline"
          variant="secondary"
          onPress={() => void seedDemo()}
          loading={seeding}
          style={styles.action}
        />
      </View>

      {error ? <StatusBanner tone="error" message={error} /> : null}

      <View style={styles.filterRow}>
        {filters.map((item) => (
          <FilterChip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
        ))}
      </View>

      {loading ? (
        <LoadingState label="Loading your applications" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? 'No applications tracked' : 'No applications in this view'}
          description={items.length === 0
            ? 'Add your own application details, or load three clearly-labelled illustrative demo entries to explore the tracker.'
            : `Nothing matches the “${filter}” filter right now.`}
          icon="document-text-outline"
          actionLabel={items.length === 0 ? 'Load demo entries' : 'Add application'}
          onAction={items.length === 0 ? () => void seedDemo() : () => navigation.navigate('TrackedApplicationForm')}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => navigation.navigate('ApplicationDetail', { applicationId: item.id })}
              accessibilityRole="button"
              style={({ pressed }) => [pressed && { opacity: 0.8 }]}
            >
              <Card style={styles.appCard}>
                <View style={styles.appHead}>
                  <View style={styles.appIcon}>
                    <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={styles.appText}>
                    <AppText variant="smallBold" style={styles.appTitle} numberOfLines={1}>
                      {item.schemeTitle}
                    </AppText>
                    <AppText variant="caption" style={styles.appRef} numberOfLines={1}>
                      {item.applicationReference} · Submitted {item.submittedOn}
                    </AppText>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
                </View>
                <View style={styles.appMeta}>
                  <Badge label={item.stageLabel} tone="warning" icon="time-outline" />
                  <Badge label="SIMULATED" tone="neutral" />
                </View>
                <ProgressIndicator value={item.progress} label="Tracked progress" height={6} />
              </Card>
            </Pressable>
          ))}
        </View>
      )}

      <Card style={styles.paymentCard}>
        <View style={styles.paymentHead}>
          <View style={styles.paymentIcon}>
            <Ionicons name="wallet-outline" size={20} color={colors.primary} />
          </View>
          <View style={styles.paymentText}>
            <AppText variant="heading" style={styles.paymentTitle}>
              Payment history demo
            </AppText>
            <AppText variant="caption" style={styles.paymentSub}>
              Local hash-chained ledger and self-reported entries — not a public blockchain or verified bank credit.
            </AppText>
          </View>
          <Badge label="LOCAL DEMO" tone="gold" />
        </View>
        <Button
          title="Open payment history"
          icon="link-outline"
          variant="secondary"
          onPress={() => navigation.navigate('PaymentLedger')}
          fullWidth
        />
      </Card>

      <Button
        title="Discover new schemes"
        onPress={() => navigation.navigate('Discover')}
        variant="ghost"
        fullWidth
        icon="compass-outline"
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
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.lg,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: { color: colors.primary },
  summaryLabel: { color: colors.textMuted },
  notice: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  noticeText: {
    color: colors.textSecondary,
  },
  actionRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  list: { gap: spacing.md },
  appCard: { padding: spacing.md, gap: spacing.sm },
  appHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  appIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appText: { flex: 1, gap: 2 },
  appTitle: { color: colors.text },
  appRef: { color: colors.textMuted },
  appMeta: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  paymentCard: { padding: spacing.lg, gap: spacing.md },
  paymentHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  paymentIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentText: { flex: 1 },
  paymentTitle: { color: colors.text },
  paymentSub: { color: colors.textMuted, marginTop: 2 },
});
