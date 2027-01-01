import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { ProfileCard } from '../../components/domain/ProfileCard';
import { SchemeCard } from '../../components/domain/SchemeCard';
import { NotificationCard } from '../../components/domain/NotificationCard';
import { toProfileCard } from '../../utils/portfolioView';
import { usePortfolio } from '../../hooks/usePortfolio';
import { useSchemeRecommendations, useUpcomingDeadlines, errorMessage } from '../../hooks/useSchemes';
import { useSchemeChanges } from '../../hooks/useSchemeChanges';
import { schemeApi } from '../../services/schemeApi';
import { reminderApi, type ReminderItem } from '../../services/reminderApi';
import { trackingApi, type TrackedApplication } from '../../services/trackingApi';
import { useAuth } from '../../hooks/useAuth';
import type { Scheme, SchemeRecommendationItem } from '../../types/models';
import { findScheme } from '../../data/schemes';
import { DISCLAIMER_SHORT, formatDeadlineDate, deadlineBadgeText, firstName, greetingFor } from '../../utils/schemeView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const quickActions = [
  { key: 'discover', title: 'Discover', icon: 'compass-outline' as const, tint: colors.primary, screen: 'Discover' },
  { key: 'vault', title: 'Documents', icon: 'folder-outline' as const, tint: colors.accentDark, screen: 'DocumentVault' },
  { key: 'assistant', title: 'AI Assistant', icon: 'sparkles-outline' as const, tint: colors.secondary, screen: 'AIAssistant' },
  { key: 'applications', title: 'Applications', icon: 'document-text-outline' as const, tint: colors.saffronDark, screen: 'Applications' },
] as const;

function withSchemes(items: SchemeRecommendationItem[]): { rec: SchemeRecommendationItem; scheme: Scheme }[] {
  return items
    .map((rec) => ({ rec, scheme: findScheme(rec.schemeId) }))
    .filter((entry): entry is { rec: SchemeRecommendationItem; scheme: Scheme } => entry.scheme !== undefined);
}

/** Home dashboard: greeting, profile completion, recommendations, deadlines, alerts, shortcuts and payments. */
export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const { view } = usePortfolio({ reloadOnFocus: true });
  const recommendations = useSchemeRecommendations({ reloadOnFocus: true });
  const deadlines = useUpcomingDeadlines();
  const schemeChanges = useSchemeChanges({ reloadOnFocus: true });
  const [showAllNotifications, setShowAllNotifications] = useState(false);
  const [paymentEvents, setPaymentEvents] = React.useState<{ loaded: boolean; count: number; notice: string | null }>({
    loaded: false,
    count: 0,
    notice: null,
  });
  const [reminders, setReminders] = React.useState<ReminderItem[]>([]);
  const [tracked, setTracked] = React.useState<TrackedApplication[]>([]);

  React.useEffect(() => {
    let cancelled = false;
    schemeApi
      .paymentEvents()
      .then((response) => {
        if (cancelled) return;
        setPaymentEvents({ loaded: true, count: response.events.length, notice: response.notice });
      })
      .catch(() => {
        if (!cancelled) setPaymentEvents({ loaded: true, count: 0, notice: null });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      Promise.allSettled([reminderApi.list(), trackingApi.listApplications()]).then(([rem, apps]) => {
        if (cancelled) return;
        if (rem.status === 'fulfilled') setReminders(rem.value.items);
        if (apps.status === 'fulfilled') setTracked(apps.value.items);
      });
      return () => { cancelled = true; };
    }, []),
  );

  const hour = new Date().getHours();
  const name = firstName(user?.fullName);
  const completion = view?.completion.percent ?? null;

  const topPicks = withSchemes(recommendations.data?.items.slice(0, 3) ?? []);
  const scholarshipPicks = withSchemes(
    (recommendations.data?.items ?? []).filter((item) => findScheme(item.schemeId)?.isScholarship).slice(0, 2),
  );
  const reminderCards = reminders.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    time: r.dueDate ? `Due ${r.dueDate}` : 'Reminder',
    category: (r.kind === 'deadline' ? 'Deadline' : r.kind === 'document_expiry' || r.kind === 'missing_document' ? 'Document' : 'Scheme Update') as 'Deadline' | 'Document' | 'Scheme Update',
    read: r.read,
  }));
  const previewNotifications = showAllNotifications ? reminderCards : reminderCards.slice(0, 2);
  const activeApplication = tracked[0] ?? null;
  const deadlineItems = deadlines.items.slice(0, 3);
  const matchingEnabled = recommendations.data?.matchingEnabled ?? false;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="overline" style={styles.greetingLabel}>
            {greetingFor(hour).toUpperCase()}
          </AppText>
          <AppText variant="title" style={styles.greetingTitle}>
            {name ? name : user ? 'Welcome' : 'Welcome to Scheme Saathi'}
          </AppText>
          <AppText variant="caption" style={styles.greetingSub}>
            {matchingEnabled
              ? 'Fresh scheme suggestions based on your portfolio'
              : 'Explore verified government schemes and scholarships'}
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="notifications-outline" size={22} color={colors.secondary} />
          {reminders.some((r) => !r.read) ? <View style={styles.bellDot} /> : null}
        </Pressable>
      </View>

      {view ? (
        <ProfileCard
          profile={toProfileCard(view)}
          onPress={() => navigation.navigate('Profile')}
          onEdit={() => navigation.navigate('Portfolio')}
        />
      ) : null}

      {completion !== null && completion < 100 ? (
        <Card style={styles.completionCard} onPress={() => navigation.navigate('Portfolio')}>
          <View style={styles.completionRow}>
            <View style={styles.completionText}>
              <AppText variant="smallBold" style={styles.completionTitle}>
                Complete your profile for better matches
              </AppText>
              <AppText variant="caption" style={styles.completionSub}>
                {view?.completion.missing.slice(0, 2).map((m) => m.label).join(', ') ?? 'Add your details'} — it takes a
                minute.
              </AppText>
            </View>
            <AppText variant="number" style={styles.completionPercent}>
              {completion}%
            </AppText>
          </View>
          <ProgressIndicator value={completion} height={7} label="Profile completion" />
        </Card>
      ) : null}

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          QUICK ACTIONS
        </AppText>
        <View style={styles.actionsRow}>
          {quickActions.map((action) => (
            <Pressable
              key={action.key}
              onPress={() => navigation.navigate(action.screen)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.actionCard, pressed && { opacity: 0.85 }]}
            >
              <View style={[styles.actionIcon, { backgroundColor: `${action.tint}1A` }]}>
                <Ionicons name={action.icon} size={22} color={action.tint} />
              </View>
              <AppText variant="smallMedium" style={styles.actionLabel}>
                {action.title}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <AppText variant="overline" style={styles.sectionLabel}>
            RECOMMENDED FOR YOU
          </AppText>
          <TextButton title="See all" icon="arrow-forward" onPress={() => navigation.navigate('Discover')} />
        </View>
        {recommendations.loading ? (
          <LoadingState label="Checking your portfolio against schemes" />
        ) : recommendations.error ? (
          <EmptyState
            icon="cloud-offline-outline"
            title="Recommendations unavailable"
            description={recommendations.error}
            actionLabel="Retry"
            onAction={() => void recommendations.reload()}
          />
        ) : matchingEnabled && topPicks.length > 0 ? (
          <View style={styles.schemes}>
            {topPicks.map(({ rec, scheme }) => (
              <SchemeCard
                key={scheme.id}
                scheme={scheme}
                matchPercent={rec.score}
                matchLabel={rec.label}
                onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
              />
            ))}
            {recommendations.data?.notice ? (
              <AppText variant="caption" style={styles.disclaimer}>
                {recommendations.data.notice}
              </AppText>
            ) : (
              <AppText variant="caption" style={styles.disclaimer}>
                {recommendations.data?.disclaimer}
              </AppText>
            )}
          </View>
        ) : (
          <Card style={styles.matchingOffCard}>
            <Ionicons name="shield-checkmark-outline" size={20} color={colors.primary} />
            <View style={styles.matchingOffText}>
              <AppText variant="smallBold" style={styles.matchingOffTitle}>
                Personalised suggestions need your portfolio
              </AppText>
              <AppText variant="caption" style={styles.matchingOffBody}>
                {recommendations.data?.notice ?? 'Add your details and enable scheme matching in Portfolio consent.'}
              </AppText>
            </View>
            <TextButton
              title="Set up"
              icon="arrow-forward"
              onPress={() => navigation.navigate('PortfolioConsent', { purpose: 'scheme_matching' })}
            />
          </Card>
        )}
      </View>

      {matchingEnabled && scholarshipPicks.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <AppText variant="overline" style={styles.sectionLabel}>
              SCHOLARSHIPS FOR YOU
            </AppText>
          </View>
          <View style={styles.schemes}>
            {scholarshipPicks.map(({ rec, scheme }) => (
              <SchemeCard
                key={scheme.id}
                scheme={scheme}
                compact
                matchPercent={rec.score}
                matchLabel={rec.label}
                onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
              />
            ))}
          </View>
        </View>
      ) : null}

      {deadlineItems.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <AppText variant="overline" style={styles.sectionLabel}>
              UPCOMING DEADLINES
            </AppText>
            <TextButton title="All schemes" icon="arrow-forward" onPress={() => navigation.navigate('Discover')} />
          </View>
          <View style={styles.deadlines}>
            {deadlineItems.map((scheme) => {
              const countdown = deadlineBadgeText(scheme);
              return (
                <Card key={scheme.id} style={styles.deadlineCard} onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}>
                  <View style={styles.deadlineIcon}>
                    <Ionicons name="calendar-clear-outline" size={18} color={colors.warning} />
                  </View>
                  <View style={styles.deadlineBody}>
                    <AppText variant="smallBold" style={styles.deadlineTitle} numberOfLines={1}>
                      {scheme.shortTitle}
                    </AppText>
                    <AppText variant="caption" style={styles.deadlineSub} numberOfLines={1}>
                      {scheme.deadlineDate ? formatDeadlineDate(scheme.deadlineDate) : scheme.applicationDeadline}
                    </AppText>
                  </View>
                  {countdown ? <Badge label={countdown} tone="warning" /> : null}
                </Card>
              );
            })}
            <AppText variant="caption" style={styles.disclaimer}>
              Dates marked indicative can change each cycle — always confirm on the official portal.
            </AppText>
          </View>
        </View>
      ) : null}

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <AppText variant="overline" style={styles.sectionLabel}>
            APPLICATION PROGRESS
          </AppText>
          <TextButton
            title="View all"
            icon="arrow-forward"
            onPress={() => navigation.navigate('Applications')}
          />
        </View>
        {activeApplication ? (
          <Card style={styles.trackerCard}>
            <View style={styles.trackerHead}>
              <View style={styles.trackerIcon}>
                <Ionicons name="pulse-outline" size={20} color={colors.primary} />
              </View>
              <View style={styles.trackerText}>
                <AppText variant="heading" style={styles.trackerTitle} numberOfLines={1}>
                  {activeApplication.schemeTitle}
                </AppText>
                <AppText variant="caption" style={styles.trackerRef}>
                  {activeApplication.applicationReference}
                </AppText>
              </View>
              <Badge label={activeApplication.stageLabel} tone="warning" />
            </View>
            <ProgressIndicator
              value={activeApplication.progress}
              label="Tracked progress"
              display={`${activeApplication.progress}%`}
              height={8}
            />
            <AppText variant="caption" style={styles.simulationNote}>
              Citizen-entered SIMULATED tracker — not a live government portal status.
            </AppText>
            <TextButton
              title="View application timeline"
              icon="chevron-forward"
              onPress={() => navigation.navigate('ApplicationDetail', { applicationId: activeApplication.id })}
            />
          </Card>
        ) : (
          <Card style={styles.trackerCard}>
            <AppText variant="smallBold" style={styles.trackerTitle}>No applications tracked yet</AppText>
            <AppText variant="caption" style={styles.simulationNote}>
              Add your own application details or load illustrative demo entries from My Applications.
            </AppText>
            <TextButton
              title="Open My Applications"
              icon="chevron-forward"
              onPress={() => navigation.navigate('Applications')}
            />
          </Card>
        )}
      </View>

      {paymentEvents.loaded && paymentEvents.count === 0 ? (
        <View style={styles.section}>
          <AppText variant="overline" style={styles.sectionLabel}>
            RECENT PAYMENTS
          </AppText>
          <Card style={styles.paymentsCard}>
            <Ionicons name="wallet-outline" size={18} color={colors.textMuted} />
            <AppText variant="caption" style={styles.paymentsText}>
              {paymentEvents.notice ??
                'No verified payment events yet. DBT and payment integrations are not connected in this build.'}
            </AppText>
            <TextButton
              title="Open payment history demo"
              icon="link-outline"
              onPress={() => navigation.navigate('PaymentLedger')}
            />
          </Card>
        </View>
      ) : null}

      <Card style={styles.changeCard} onPress={() => navigation.navigate('SchemeChanges')}>
        <View style={styles.changeCardIcon}>
          <Ionicons name="refresh-circle-outline" size={20} color={colors.accentDark} />
        </View>
        <View style={styles.changeCardText}>
          <View style={styles.changeCardHead}>
            <AppText variant="smallBold" style={styles.changeCardTitle}>
              Scheme change alerts
            </AppText>
            <Badge label="SIMULATED" tone="gold" />
          </View>
          <AppText variant="caption" style={styles.changeCardBody}>
            {schemeChanges.unreadCount > 0
              ? `${schemeChanges.unreadCount} update${schemeChanges.unreadCount === 1 ? '' : 's'} may affect you — see what changed and what to do next.`
              : 'See sample rule changes, before/after comparisons and next steps.'}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <AppText variant="overline" style={styles.sectionLabel}>
            LATEST ALERTS
          </AppText>
          <TextButton
            title={showAllNotifications ? 'Hide' : 'See all'}
            icon="arrow-forward"
            onPress={() => setShowAllNotifications((next) => !next)}
          />
        </View>
        <View style={styles.notifications}>
          {previewNotifications.map((item) => (
            <NotificationCard key={item.id} item={item} onPress={() => navigation.navigate('Notifications')} />
          ))}
        </View>
      </View>

      <View style={styles.section}>
        <Button
          title="Ask the AI Assistant"
          onPress={() => navigation.navigate('AIAssistant')}
          variant="gold"
          size="large"
          fullWidth
          icon="sparkles-outline"
        />
        <AppText variant="caption" style={styles.disclaimer}>
          {DISCLAIMER_SHORT}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.xxl,
  },
  changeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    gap: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.accent,
  },
  changeCardIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeCardText: { flex: 1, gap: 4 },
  changeCardHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  changeCardTitle: { color: colors.text },
  changeCardBody: { color: colors.textMuted },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  headerText: {
    flex: 1,
  },
  greetingLabel: {
    color: colors.accent,
  },
  greetingTitle: {
    color: colors.secondary,
  },
  greetingSub: {
    color: colors.textMuted,
    marginTop: 2,
  },
  bell: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bellDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.saffron,
  },
  completionCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  completionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  completionText: {
    flex: 1,
  },
  completionTitle: {
    color: colors.text,
  },
  completionSub: {
    color: colors.textMuted,
    marginTop: 2,
  },
  completionPercent: {
    color: colors.primary,
  },
  section: {
    gap: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    letterSpacing: 1.2,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  actionsRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  actionLabel: {
    color: colors.text,
  },
  schemes: {
    gap: spacing.md,
  },
  matchingOffCard: {
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  matchingOffText: {
    flex: 1,
  },
  matchingOffTitle: {
    color: colors.text,
  },
  matchingOffBody: {
    color: colors.textMuted,
    marginTop: 2,
  },
  deadlines: {
    gap: spacing.sm,
  },
  deadlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  deadlineIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.warningSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deadlineBody: {
    flex: 1,
  },
  deadlineTitle: {
    color: colors.text,
  },
  deadlineSub: {
    color: colors.textMuted,
    marginTop: 2,
  },
  trackerCard: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  trackerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  trackerIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackerText: {
    flex: 1,
  },
  trackerTitle: {
    color: colors.text,
    flex: 1,
  },
  trackerRef: {
    color: colors.textMuted,
    marginTop: 2,
  },
  simulationNote: {
    color: colors.textMuted,
  },
  paymentsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
  },
  paymentsText: {
    color: colors.textMuted,
    flex: 1,
  },
  notifications: {
    gap: spacing.sm,
  },
  disclaimer: {
    color: colors.textMuted,
  },
});
