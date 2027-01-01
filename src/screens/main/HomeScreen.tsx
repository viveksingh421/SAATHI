import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';

import { Screen } from '../../components/ui/Screen';
import { Columns } from '../../components/ui/Columns';
import { useResponsive } from '../../hooks/useResponsive';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { CircleProgress, ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { HeritageScene } from '../../components/visuals/HeritageScene';
import { ProfileCard } from '../../components/domain/ProfileCard';
import { SchemeCard } from '../../components/domain/SchemeCard';
import { NotificationCard } from '../../components/domain/NotificationCard';
import { toProfileCard } from '../../utils/portfolioView';
import { usePortfolio } from '../../hooks/usePortfolio';
import { useSchemeRecommendations, useUpcomingDeadlines } from '../../hooks/useSchemes';
import { useSchemeChanges } from '../../hooks/useSchemeChanges';
import { schemeApi } from '../../services/schemeApi';
import { reminderApi, type ReminderItem } from '../../services/reminderApi';
import { trackingApi, type TrackedApplication } from '../../services/trackingApi';
import { useAuth } from '../../hooks/useAuth';
import type { Scheme, SchemeRecommendationItem } from '../../types/models';
import { findScheme } from '../../data/schemes';
import {
  DISCLAIMER_SHORT,
  formatDeadlineDate,
  deadlineBadgeText,
  firstName,
  greetingFor,
} from '../../utils/schemeView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

const quickActions = [
  { key: 'discover', title: 'Discover', icon: 'compass-outline' as const, tint: colors.primary, screen: 'Discover' },
  { key: 'vault', title: 'Documents', icon: 'folder-open-outline' as const, tint: colors.accentDark, screen: 'DocumentVault' },
  { key: 'assistant', title: 'Assistant', icon: 'sparkles-outline' as const, tint: colors.secondaryGreen, screen: 'AIAssistant' },
  { key: 'applications', title: 'Tracker', icon: 'git-branch-outline' as const, tint: colors.saffronDark, screen: 'Applications' },
] as const;

function withSchemes(items: SchemeRecommendationItem[]): { rec: SchemeRecommendationItem; scheme: Scheme }[] {
  return items
    .map((rec) => ({ rec, scheme: findScheme(rec.schemeId) }))
    .filter((entry): entry is { rec: SchemeRecommendationItem; scheme: Scheme } => entry.scheme !== undefined);
}

/** Home dashboard: heritage greeting, profile completion, shortcuts, matches, deadlines, tracker and alerts. */
export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { isMobile, panelColumns } = useResponsive();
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
      return () => {
        cancelled = true;
      };
    }, []),
  );

  const hour = new Date().getHours();
  const name = firstName(user?.fullName);
  const completion = view?.completion.percent ?? null;
  const unread = reminders.filter((reminder) => !reminder.read).length;

  const topPicks = withSchemes(recommendations.data?.items.slice(0, 3) ?? []);
  const scholarshipPicks = withSchemes(
    (recommendations.data?.items ?? []).filter((item) => findScheme(item.schemeId)?.isScholarship).slice(0, 2),
  );
  const reminderCards = reminders.map((r) => ({
    id: r.id,
    title: r.title,
    body: r.body,
    time: r.dueDate ? `Due ${r.dueDate}` : 'Reminder',
    category: (r.kind === 'deadline'
      ? 'Deadline'
      : r.kind === 'document_expiry' || r.kind === 'missing_document'
        ? 'Document'
        : 'Scheme Update') as 'Deadline' | 'Document' | 'Scheme Update',
    read: r.read,
  }));
  const previewNotifications = showAllNotifications ? reminderCards : reminderCards.slice(0, 2);
  const activeApplication = tracked[0] ?? null;
  const deadlineItems = deadlines.items.slice(0, 3);
  const matchingEnabled = recommendations.data?.matchingEnabled ?? false;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={[styles.topGroup, !isMobile && styles.topGroupWide]}>
        {/* Heritage greeting */}
        <View style={!isMobile ? styles.topHero : undefined}>
          <HeritageScene variant="parliament" aspect={isMobile ? 1.85 : 1.7} maxHeight={isMobile ? 200 : 300} scrim>
        <View style={styles.heroContent}>
          <View style={styles.heroTop}>
            <View style={styles.heroText}>
              <AppText variant="overline" style={styles.greetingLabel}>
                {greetingFor(hour).toUpperCase()}
              </AppText>
              <AppText variant="title" style={styles.greetingTitle} numberOfLines={1}>
                {name ? name : user ? 'Welcome' : 'Welcome to Scheme Saathi'}
              </AppText>
              <AppText variant="caption" style={styles.greetingSub} numberOfLines={2}>
                {matchingEnabled
                  ? 'Fresh scheme suggestions based on your portfolio'
                  : 'Explore verified government schemes and scholarships'}
              </AppText>
            </View>

            <Pressable
              onPress={() => navigation.navigate('Notifications')}
              accessibilityRole="button"
              accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
              style={({ pressed }) => [styles.bell, pressed && styles.pressed]}
            >
              <Ionicons name="notifications-outline" size={21} color={colors.secondary} />
              {unread > 0 ? (
                <View style={styles.bellBadge}>
                  <AppText variant="caption" style={styles.bellBadgeText}>
                    {unread > 9 ? '9+' : unread}
                  </AppText>
                </View>
              ) : null}
            </Pressable>
          </View>

          <View style={styles.heroBottom}>
            {completion !== null ? (
              <View style={styles.ringWrap}>
                <CircleProgress value={completion} size={58} stroke={6} />
              </View>
            ) : null}
            <View style={styles.heroBottomText}>
              <AppText variant="smallBold" style={styles.heroBottomTitle} numberOfLines={1}>
                {completion === 100
                  ? 'Profile complete — you are all set'
                  : completion !== null
                    ? 'Finish your profile for sharper matches'
                    : 'Complete your profile to get started'}
              </AppText>
              <AppText variant="caption" style={styles.heroBottomSub} numberOfLines={2}>
                {completion === 100
                  ? 'Keep it current so reminders stay accurate.'
                  : view?.completion.missing.slice(0, 2).map((item) => item.label).join(' · ') ||
                    'Takes about a minute.'}
              </AppText>
            </View>
            <TextButton
              title={completion === 100 ? 'Review' : 'Finish'}
              icon="chevron-forward"
              onPress={() => navigation.navigate(completion === 100 ? 'Profile' : 'Portfolio')}
            />
          </View>
        </View>
          </HeritageScene>
        </View>

        <View style={[styles.topSide, !isMobile && styles.topSideWide]}>
          {/* Quick actions */}
          <Card style={styles.actionsCard}>
            {quickActions.map((action) => (
              <Pressable
                key={action.key}
                onPress={() => navigation.navigate(action.screen)}
                accessibilityRole="button"
                accessibilityLabel={action.title}
                style={({ pressed }) => [styles.actionTile, pressed && styles.actionTilePressed]}
              >
                <View style={[styles.actionIcon, { backgroundColor: `${action.tint}14` }]}>
                  <Ionicons name={action.icon} size={21} color={action.tint} />
                </View>
                <AppText variant="caption" style={styles.actionLabel} numberOfLines={1}>
                  {action.title}
                </AppText>
              </Pressable>
            ))}
          </Card>

          {view ? (
            <ProfileCard
              profile={toProfileCard(view)}
              onPress={() => navigation.navigate('Profile')}
              onEdit={() => navigation.navigate('Portfolio')}
            />
          ) : null}
        </View>
      </View>

      <Columns columns={panelColumns} gap={spacing.lg}>
        <View style={styles.col}>
          {/* Recommendations */}
          <View style={styles.section}>
        <SectionHeader
          title="Recommended for you"
          hint={matchingEnabled ? 'Matched against your portfolio' : 'Based on the curated scheme directory'}
          actionLabel="See all"
          onAction={() => navigation.navigate('Discover')}
          icon="sparkles-outline"
        />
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
          <View style={styles.stack}>
            {topPicks.map(({ rec, scheme }) => (
              <SchemeCard
                key={scheme.id}
                scheme={scheme}
                matchPercent={rec.score}
                matchLabel={rec.label}
                onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
              />
            ))}
            <AppText variant="caption" style={styles.disclaimer}>
              {recommendations.data?.notice ?? recommendations.data?.disclaimer}
            </AppText>
          </View>
        ) : (
          <Card style={styles.matchingOffCard}>
            <View style={styles.matchingOffIcon}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
            </View>
            <View style={styles.matchingOffText}>
              <AppText variant="smallBold" style={styles.matchingOffTitle}>
                Personalised suggestions need your portfolio
              </AppText>
              <AppText variant="caption" style={styles.matchingOffBody}>
                {recommendations.data?.notice ??
                  'Add your details and enable scheme matching in Portfolio consent.'}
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
          <SectionHeader title="Scholarships for you" icon="school-outline" />
          <View style={styles.stack}>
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

        </View>

        <View style={styles.col}>
          {deadlineItems.length > 0 ? (
        <View style={styles.section}>
          <SectionHeader
            title="Upcoming deadlines"
            hint="Always confirm on the official portal"
            actionLabel="All schemes"
            onAction={() => navigation.navigate('Discover')}
            icon="calendar-clear-outline"
          />
          <View style={styles.stack}>
            {deadlineItems.map((scheme) => {
              const countdown = deadlineBadgeText(scheme);
              return (
                <Card
                  key={scheme.id}
                  style={styles.deadlineCard}
                  onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
                >
                  <View style={styles.deadlineIcon}>
                    <Ionicons name="calendar-clear-outline" size={17} color={colors.warning} />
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
          </View>
        </View>
      ) : null}

      {/* Tracker */}
      <View style={styles.section}>
        <SectionHeader
          title="Application progress"
          hint="SIMULATED · entered by you"
          actionLabel="View all"
          onAction={() => navigation.navigate('Applications')}
          icon="git-branch-outline"
        />
        <Card style={styles.trackerCard}>
          {activeApplication ? (
            <>
              <View style={styles.trackerHead}>
                <View style={styles.trackerIcon}>
                  <Ionicons name="pulse-outline" size={18} color={colors.primary} />
                </View>
                <View style={styles.trackerText}>
                  <AppText variant="cardTitle" style={styles.trackerTitle} numberOfLines={1}>
                    {activeApplication.schemeTitle}
                  </AppText>
                  <AppText variant="caption" style={styles.trackerRef} numberOfLines={1}>
                    {activeApplication.applicationReference}
                  </AppText>
                </View>
                <Badge label={activeApplication.stageLabel} tone="warning" />
              </View>
              <ProgressIndicator
                value={activeApplication.progress}
                display={`${activeApplication.progress}%`}
                height={8}
              />
              <TextButton
                title="View application timeline"
                icon="chevron-forward"
                onPress={() => navigation.navigate('ApplicationDetail', { applicationId: activeApplication.id })}
              />
            </>
          ) : (
            <>
              <AppText variant="smallBold" style={styles.trackerTitle}>
                No applications tracked yet
              </AppText>
              <AppText variant="caption" style={styles.simulationNote}>
                Add your own application details or load illustrative demo entries from My Applications.
              </AppText>
              <TextButton
                title="Open My Applications"
                icon="chevron-forward"
                onPress={() => navigation.navigate('Applications')}
              />
            </>
          )}
        </Card>
      </View>

      {/* Payments */}
      {paymentEvents.loaded && paymentEvents.count === 0 ? (
        <View style={styles.section}>
          <SectionHeader title="Payments" hint="No verified DBT feed connected" icon="wallet-outline" />
          <Card style={styles.paymentsCard}>
            <View style={styles.paymentsRow}>
              <Ionicons name="wallet-outline" size={18} color={colors.textMuted} />
              <AppText variant="caption" style={styles.paymentsText}>
                {paymentEvents.notice ??
                  'No verified payment events yet. DBT and payment integrations are not connected in this build.'}
              </AppText>
            </View>
            <TextButton
              title="Open payment history demo"
              icon="chevron-forward"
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
          <AppText variant="caption" style={styles.changeCardBody} numberOfLines={3}>
            {schemeChanges.unreadCount > 0
              ? `${schemeChanges.unreadCount} update${schemeChanges.unreadCount === 1 ? '' : 's'} may affect you — see what changed.`
              : 'See sample rule changes, before/after comparisons and next steps.'}
          </AppText>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Card>

      <View style={styles.section}>
        <SectionHeader
          title="Latest alerts"
          actionLabel={showAllNotifications ? 'Show less' : 'See all'}
          onAction={() => setShowAllNotifications((next) => !next)}
          icon="notifications-outline"
        />
        {previewNotifications.length > 0 ? (
          <View style={styles.stack}>
            {previewNotifications.map((item) => (
              <NotificationCard key={item.id} item={item} onPress={() => navigation.navigate('Notifications')} />
            ))}
          </View>
        ) : (
          <Card style={styles.paymentsCard}>
            <AppText variant="caption" style={styles.paymentsText}>
              No reminders yet. Save a scheme or add an application, then refresh reminders in
              Notifications.
            </AppText>
            <TextButton
              title="Open notifications"
              icon="chevron-forward"
              onPress={() => navigation.navigate('Notifications')}
            />
          </Card>
        )}
      </View>

        </View>
      </Columns>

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
    gap: spacing.xl,
  },
  pressed: { opacity: 0.6 },

  /* Heritage greeting */
  heroContent: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  heroText: { flex: 1, minWidth: 0, gap: 2 },
  greetingLabel: { color: colors.accentDark },
  greetingTitle: { color: colors.primaryDeep },
  greetingSub: { color: colors.textSecondary },
  bell: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadows.sm,
  },
  bellBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    borderRadius: 8,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: { color: colors.textOnDark, fontSize: 9, lineHeight: 12 },
  heroBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: 'rgba(255, 255, 255, 0.86)',
    borderRadius: radii.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    ...shadows.sm,
  },
  ringWrap: { flexShrink: 0 },
  heroBottomText: { flex: 1, minWidth: 0, gap: 1 },
  heroBottomTitle: { color: colors.text },
  heroBottomSub: { color: colors.textMuted },

  /* Quick actions */
  actionsCard: {
    flexDirection: 'row',
    alignItems: 'stretch',
    padding: spacing.sm,
    gap: spacing.xs,
  },
  actionTile: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    gap: 6,
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
  },
  actionTilePressed: { backgroundColor: colors.surfaceAlt },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: { color: colors.textSecondary, textAlign: 'center' },

  section: { gap: spacing.sm },
  stack: { gap: spacing.sm },
  col: { gap: spacing.lg, minWidth: 0 },
  topGroup: { gap: spacing.lg },
  topGroupWide: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.lg },
  topHero: { flex: 1.45, minWidth: 0 },
  topSide: { gap: spacing.lg },
  topSideWide: { flex: 1, minWidth: 0 },
  disclaimer: { color: colors.textMuted },

  matchingOffCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
  },
  matchingOffIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
  },
  matchingOffText: { flex: 1, minWidth: 0, gap: 2 },
  matchingOffTitle: { color: colors.text },
  matchingOffBody: { color: colors.textMuted },

  deadlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
  },
  deadlineIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warningSoft,
    flexShrink: 0,
  },
  deadlineBody: { flex: 1, minWidth: 0, gap: 1 },
  deadlineTitle: { color: colors.text },
  deadlineSub: { color: colors.textMuted },

  trackerCard: { padding: spacing.lg, gap: spacing.sm },
  trackerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  trackerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primarySoft,
    flexShrink: 0,
  },
  trackerText: { flex: 1, minWidth: 0, gap: 1 },
  trackerTitle: { color: colors.text },
  trackerRef: { color: colors.textMuted },
  simulationNote: { color: colors.textMuted },

  paymentsCard: { padding: spacing.lg, gap: spacing.sm },
  paymentsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  paymentsText: { flex: 1, minWidth: 0, color: colors.textSecondary },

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
    flexShrink: 0,
  },
  changeCardText: { flex: 1, minWidth: 0, gap: 4 },
  changeCardHead: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  changeCardTitle: { color: colors.text },
  changeCardBody: { color: colors.textMuted },
});
