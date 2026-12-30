import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { ProfileCard } from '../../components/domain/ProfileCard';
import { SchemeCard } from '../../components/domain/SchemeCard';
import { NotificationCard } from '../../components/domain/NotificationCard';
import { toProfileCard } from '../../utils/portfolioView';
import { usePortfolio } from '../../hooks/usePortfolio';
import { sampleSchemes } from '../../data/schemes';
import { sampleNotifications } from '../../data/notifications';
import { sampleApplications } from '../../data/applications';
import { useAuth } from '../../hooks/useAuth';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const quickActions = [
  { key: 'discover', title: 'Discover', icon: 'compass-outline' as const, tint: colors.primary, screen: 'Discover' },
  { key: 'vault', title: 'Documents', icon: 'folder-outline' as const, tint: colors.accentDark, screen: 'DocumentVault' },
  { key: 'assistant', title: 'AI Assistant', icon: 'sparkles-outline' as const, tint: colors.secondary, screen: 'AIAssistant' },
  { key: 'applications', title: 'Applications', icon: 'document-text-outline' as const, tint: colors.saffronDark, screen: 'Applications' },
] as const;

/** Home dashboard: greeting, profile, quick actions, live tracker and highlights. */
export default function HomeScreen() {
  const navigation = useNavigation<any>();
  const { user } = useAuth();
  const [showAllNotifications, setShowAllNotifications] = useState(false);
  const { view } = usePortfolio({ reloadOnFocus: true });

  const topSchemes = sampleSchemes.slice(0, 2);
  const previewNotifications = showAllNotifications
    ? sampleNotifications
    : sampleNotifications.slice(0, 2);
  const activeApplication = sampleApplications[0];

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <View style={styles.header}>
        <View style={styles.headerText}>
          <AppText variant="overline" style={styles.greetingLabel}>
            GOOD MORNING
          </AppText>
          <AppText variant="title" style={styles.greetingTitle}>
            {user?.fullName ?? 'Welcome'}
          </AppText>
          <AppText variant="caption" style={styles.greetingSub}>
            {user ? `${user.mobile} · Profile verified` : 'Let’s find your next opportunity'}
          </AppText>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Notifications')}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="notifications-outline" size={22} color={colors.secondary} />
          <View style={styles.bellDot} />
        </Pressable>
      </View>

      {view ? (
        <ProfileCard
          profile={toProfileCard(view)}
          onPress={() => navigation.navigate('Profile')}
          onEdit={() => navigation.navigate('Portfolio')}
        />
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
            IN FOCUS
          </AppText>
          <TextButton title="See all" icon="arrow-forward" onPress={() => navigation.navigate('Discover')} />
        </View>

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
                {activeApplication.reference}
              </AppText>
            </View>
            <Badge label={activeApplication.status} tone="warning" />
          </View>
          <ProgressIndicator
            value={activeApplication.progress}
            label="Application progress"
            display={`${activeApplication.progress}%`}
            height={8}
          />
          <TextButton
            title="View application timeline"
            icon="chevron-forward"
            onPress={() => navigation.navigate('ApplicationDetail', { applicationId: activeApplication.id })}
          />
        </Card>
      </View>

      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <AppText variant="overline" style={styles.sectionLabel}>
            SUGGESTED FOR YOU
          </AppText>
          <TextButton title="Explore all" icon="arrow-forward" onPress={() => navigation.navigate('Discover')} />
        </View>
        <View style={styles.schemes}>
          {topSchemes.map((scheme) => (
            <SchemeCard
              key={scheme.id}
              scheme={scheme}
              compact
              onPress={() => navigation.navigate('SchemeDetail', { schemeId: scheme.id })}
            />
        ))}
        </View>
      </View>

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
            <NotificationCard
              key={item.id}
              item={item}
              onPress={() => navigation.navigate('Notifications')}
            />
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
  schemes: {
    gap: spacing.md,
  },
  notifications: {
    gap: spacing.sm,
  },
});
