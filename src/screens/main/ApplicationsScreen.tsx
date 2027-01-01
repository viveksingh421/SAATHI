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
import { Timeline, trackerSteps } from '../../components/ui/Timeline';
import { Columns } from '../../components/ui/Columns';
import { useResponsive } from '../../hooks/useResponsive';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { StatTile } from '../../components/ui/StatTile';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { trackingApi, type TrackedApplication } from '../../services/trackingApi';
import { ledgerApi } from '../../services/ledgerApi';
import { errorMessage } from '../../hooks/usePortfolio';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const filters = ['All', 'Active', 'Approved'] as const;

/** Backend-backed SIMULATED application tracker with filtering and demo seeding. */
export default function ApplicationsScreen() {
  const navigation = useNavigation<any>();
  const { cardColumns } = useResponsive();
  const [filter, setFilter] = useState<(typeof filters)[number]>('All');
  const [items, setItems] = useState<TrackedApplication[]>([]);
  const [chainLength, setChainLength] = useState(0);
  const [loading, setLoading] = useState(true);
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

      {/* Summary */}
      <View style={styles.summaryRow}>
        <StatTile label="Active" value={String(activeCount)} tone="emerald" icon="pulse-outline" caption="In progress" />
        <StatTile label="Approved" value={String(approvedCount)} tone="mint" icon="checkmark-done-outline" caption="Sanctioned" />
        <StatTile label="Ledger events" value={String(chainLength)} tone="plain" icon="link-outline" caption="Simulated chain" />
      </View>

      <Card style={styles.notice}>
        <View style={styles.noticeHead}>
          <Badge label="SIMULATED" tone="warning" icon="time-outline" />
          <AppText variant="caption" style={styles.noticeText}>
            These records are entered by you, not fetched from government portals. Live tracking needs
            authorised API integration.
          </AppText>
        </View>
        <View style={styles.noticeLinks}>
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
        </View>
      </Card>

      <Button
        title="Add application"
        icon="add-circle-outline"
        onPress={() => navigation.navigate('TrackedApplicationForm')}
        fullWidth
        size="large"
      />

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
          description={
            items.length === 0
              ? 'Add your own application details — reference number, submission date and current stage — to follow it here.'
              : `Nothing matches the “${filter}” filter right now.`
          }
          icon="document-text-outline"
          actionLabel={items.length === 0 ? 'Add application' : 'Show all'}
          onAction={
            items.length === 0 ? () => navigation.navigate('TrackedApplicationForm') : () => setFilter('All')
          }
        />
      ) : (
        <Columns columns={cardColumns} gap={spacing.md}>
          {filtered.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => navigation.navigate('ApplicationDetail', { applicationId: item.id })}
              accessibilityRole="button"
              accessibilityLabel={`${item.schemeTitle}, ${item.stageLabel}`}
              style={({ pressed }) => [pressed && styles.cardPressed]}
            >
              <Card style={styles.appCard}>
                <View style={styles.appHead}>
                  <View style={styles.appIcon}>
                    <Ionicons name="document-text-outline" size={18} color={colors.primary} />
                  </View>
                  <View style={styles.appText}>
                    <AppText variant="cardTitle" style={styles.appTitle} numberOfLines={2}>
                      {item.schemeTitle}
                    </AppText>
                    <AppText variant="caption" style={styles.appRef} numberOfLines={1}>
                      {item.applicationReference}
                    </AppText>
                  </View>
                  <Badge label={item.stageLabel} tone="warning" icon="time-outline" />
                </View>

                <View style={styles.appMetaRow}>
                  <AppText variant="caption" style={styles.appMeta}>
                    Submitted {item.submittedOn}
                  </AppText>
                  <AppText variant="caption" style={styles.appMeta}>
                    {item.progress}% tracked
                  </AppText>
                </View>

                <View style={styles.appProgressTrack}>
                  <View style={[styles.appProgressFill, { width: `${Math.max(2, Math.min(100, item.progress))}%` }]} />
                </View>

                <Timeline
                  compact
                  steps={trackerSteps({
                    stage: item.stage,
                    stageLabel: item.stageLabel,
                    submittedOn: item.submittedOn,
                    progress: item.progress,
                    applicationReference: item.applicationReference,
                    benefitAmount: null,
                  })}
                />

                <View style={styles.appFooter}>
                  <Badge label="SIMULATED" tone="neutral" />
                  <TextButton
                    title="Open timeline"
                    icon="chevron-forward"
                    onPress={() => navigation.navigate('ApplicationDetail', { applicationId: item.id })}
                  />
                </View>
              </Card>
            </Pressable>
          ))}
        </Columns>
      )}

      <View style={styles.section}>
        <SectionHeader title="Payments" hint="Simulated ledger & self-reported entries" icon="wallet-outline" />
        <Card style={styles.paymentCard}>
          <View style={styles.paymentHead}>
            <View style={styles.paymentIcon}>
              <Ionicons name="wallet-outline" size={19} color={colors.accentDark} />
            </View>
            <View style={styles.paymentText}>
              <AppText variant="cardTitle" style={styles.paymentTitle}>
                Payment history
              </AppText>
              <AppText variant="caption" style={styles.paymentSub} numberOfLines={3}>
                Local hash-chained ledger and self-reported entries — not a public blockchain or
                verified bank credit.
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
      </View>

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
  section: { gap: spacing.sm },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  notice: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  noticeHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  noticeText: {
    flex: 1,
    minWidth: 0,
    color: colors.textSecondary,
  },
  noticeLinks: { gap: 2 },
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
  cardPressed: { opacity: 0.9 },
  appCard: { padding: spacing.md, gap: spacing.sm },
  appHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  appIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  appText: { flex: 1, minWidth: 0, gap: 1 },
  appTitle: { color: colors.text },
  appRef: { color: colors.textMuted },
  appMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  appMeta: { color: colors.textMuted, flexShrink: 1 },
  appProgressTrack: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surfaceAlt,
    overflow: 'hidden',
  },
  appProgressFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  appFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  paymentCard: { padding: spacing.lg, gap: spacing.md },
  paymentHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  paymentIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  paymentText: { flex: 1, minWidth: 0 },
  paymentTitle: { color: colors.text },
  paymentSub: { color: colors.textMuted, marginTop: 2 },
});
