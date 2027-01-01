import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { AppText } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { ApplicationCard } from '../../components/domain/ApplicationCard';
import { EmptyState } from '../../components/ui/States';
import { sampleApplications } from '../../data/applications';
import type { ApplicationStatus } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

const statusFilters: (ApplicationStatus | 'All')[] = [
  'All',
  'Submitted',
  'Under Review',
  'Documents Required',
  'Approved',
  'Payment Initiated',
];

/** Applications tracker with status filtering and a summary header. */
export default function ApplicationsScreen() {
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<ApplicationStatus | 'All'>('All');

  const filtered =
    filter === 'All' ? sampleApplications : sampleApplications.filter((item) => item.status === filter);

  const activeCount = sampleApplications.filter((item) => item.status !== 'Approved').length;
  const approvedCount = sampleApplications.filter((item) => item.status === 'Approved').length;
  const paymentCount = sampleApplications.filter((item) => item.status === 'Payment Initiated').length;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="My Applications" subtitle="Track progress and payments" back={false} />

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>
            {activeCount}
          </AppText>
          <AppText variant="caption" style={styles.summaryLabel}>
            Active
          </AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>
            {approvedCount}
          </AppText>
          <AppText variant="caption" style={styles.summaryLabel}>
            Approved
          </AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>
            {paymentCount}
          </AppText>
          <AppText variant="caption" style={styles.summaryLabel}>
            In payment
          </AppText>
        </View>
      </View>

      <Card style={styles.notice}>
        <Badge label="Simulated" tone="warning" icon="time-outline" />
        <AppText variant="caption" style={styles.noticeText}>
          Application statuses in this build are illustrative. Live tracking requires authorised government API integration.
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

      <View style={styles.filterRow}>
        {statusFilters.map((item) => (
          <FilterChip
            key={item}
            label={item}
            selected={filter === item}
            onPress={() => setFilter(item)}
          />
        ))}
      </View>

      {filtered.length === 0 ? (
        <EmptyState
          title="No applications here"
          description={`No applications match the “${filter}” filter right now.`}
          icon="document-text-outline"
          actionLabel="Browse schemes"
          onAction={() => navigation.navigate('Discover')}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              onPress={() => navigation.navigate('ApplicationDetail', { applicationId: application.id })}
            />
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
              Verified payment updates
            </AppText>
            <AppText variant="caption" style={styles.paymentSub}>
              Tamper-evident event references are planned for later phases.
            </AppText>
          </View>
          <Badge label="Pending" tone="neutral" icon="wallet-outline" />
        </View>
        <ProgressIndicator value={0} label="Blockchain payment history" display="0 events" height={8} />
        <TextButton title="Learn how payments are tracked" icon="information-circle-outline" onPress={() => navigation.navigate('HelpAndSupport')} />
      </Card>

      <Button
        title="Discover new schemes"
        onPress={() => navigation.navigate('Discover')}
        variant="secondary"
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
    borderRadius: 18,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    color: colors.primary,
  },
  summaryLabel: {
    color: colors.textMuted,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  noticeText: {
    color: colors.textSecondary,
    flex: 1,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  list: {
    gap: spacing.md,
  },
  paymentCard: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  paymentHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  paymentIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentText: {
    flex: 1,
  },
  paymentTitle: {
    color: colors.text,
  },
  paymentSub: {
    color: colors.textMuted,
    marginTop: 2,
  },
});
