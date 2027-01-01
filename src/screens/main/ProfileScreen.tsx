import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/States';
import { ProfileCard } from '../../components/domain/ProfileCard';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { useAuth } from '../../hooks/useAuth';
import { INCOME_CERTIFICATE_OPTIONS } from '../../data/portfolioSchema';
import { formatINR, toProfileCard } from '../../utils/portfolioView';
import { usePortfolio } from '../../hooks/usePortfolio';
import type { PortfolioView } from '../../services/portfolioApi';
import { LoadingState } from '../../components/ui/States';
import { useDocuments } from '../../hooks/useDocuments';
import { attentionCount } from '../../utils/documentView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

/** Real portfolio values; anything not entered yet shows as "Not added". */
function fieldGroupsFor(view: PortfolioView) {
  const v = (value: string | number | null | undefined) => (value === null || value === undefined || value === '' ? 'Not added' : String(value));
  return [
    {
      label: 'PERSONAL',
      fields: [
        ['Date of birth', v(view.personal.date_of_birth)],
        ['Gender', v(view.personal.gender)],
        ['Phone', view.personal.mobile],
        ['Email', view.personal.email],
      ],
    },
    {
      label: 'ADDRESS',
      fields: [
        ['State', view.personal.state],
        ['District', view.personal.district],
        ['Address', v(view.personal.address)],
      ],
    },
    {
      label: 'EDUCATION & INCOME',
      fields: [
        ['Education', v(view.education.education_level)],
        ['Course', v(view.education.course)],
        ['Annual family income', view.financial.annual_family_income == null ? 'Not added' : formatINR(view.financial.annual_family_income)],
        ['Income certificate', v(INCOME_CERTIFICATE_OPTIONS.find((o) => o.value === view.financial.income_certificate_status)?.label)],
      ],
    },
  ] as const;
}

const menuItems = [
  { key: 'portfolio', title: 'Manage portfolio & consent', icon: 'person-circle-outline', screen: 'Portfolio' },
  { key: 'notifications', title: 'Notifications', icon: 'notifications-outline', screen: 'Notifications' },
  { key: 'changes', title: 'Scheme change alerts', icon: 'refresh-circle-outline', screen: 'SchemeChanges' },
  { key: 'vault', title: 'Document vault', icon: 'folder-outline', screen: 'DocumentVault' },
  { key: 'help', title: 'Help & support', icon: 'help-circle-outline', screen: 'HelpAndSupport' },
  { key: 'settings', title: 'Settings', icon: 'settings-outline', screen: 'Settings' },
] as const;

/** Profile screen: verified details, profile completion and app menu. */
export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { signOut, user } = useAuth();

  const { view, loading, error, reload } = usePortfolio({ reloadOnFocus: true });
  const { summary: docSummary } = useDocuments({}, { reloadOnFocus: true });
  const verifiedCount = docSummary?.verified ?? 0;
  const documentAttention = attentionCount(docSummary);

  if (!view) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        <ScreenHeader title="Profile" subtitle="Your one profile" back={false} />
        {loading ? (
          <LoadingState label="Loading your profile" />
        ) : (
          <EmptyState
            icon="cloud-offline-outline"
            title="Profile unavailable"
            description={error ?? 'Could not load your profile.'}
            actionLabel="Try again"
            onAction={reload}
          />
        )}
      </Screen>
    );
  }

  const groups = fieldGroupsFor(view);

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Profile" subtitle="One profile. Many opportunities." back={false} />

      <ProfileCard
        profile={toProfileCard(view)}
        onPress={() => navigation.navigate('Portfolio')}
        onEdit={() => navigation.navigate('Portfolio')}
      />

      <Card style={styles.completionCard}>
        <View style={styles.completionHead}>
          <AppText variant="overline" style={styles.cardLabel}>
            PROFILE COMPLETION
          </AppText>
          <Badge label={`${view.completion.required_filled} of ${view.completion.required_total}`} tone="success" icon="checkmark-circle" />
        </View>
        <ProgressIndicator
          value={view.completion.percent}
          label="Profile completion"
          display={`${view.completion.percent}% complete`}
          height={10}
        />
        <AppText variant="caption" style={styles.completionHint}>
          {view.completion.missing.length === 0
            ? 'All required details are added.'
            : `${view.completion.missing.length} required detail${view.completion.missing.length === 1 ? '' : 's'} still needed. Add them in My Portfolio.`}
        </AppText>
      </Card>

      <View style={styles.groups}>
        {groups.map((group) => (
          <Card key={group.label} style={styles.groupCard}>
            <AppText variant="overline" style={styles.cardLabel}>
              {group.label}
            </AppText>
            <View style={styles.rows}>
              {group.fields.map(([label, value]) => (
                <View key={label} style={styles.row}>
                  <AppText variant="small" style={styles.rowLabel}>
                    {label}
                  </AppText>
                  <AppText variant="smallMedium" style={styles.rowValue}>
                    {value}
                  </AppText>
                </View>
              ))}
            </View>
          </Card>
        ))}
      </View>

      <Card style={styles.menuCard}>
        {menuItems.map((item, index) => (
          <Pressable
            key={item.key}
            onPress={() => navigation.navigate(item.screen)}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.menuItem,
              index < menuItems.length - 1 && styles.menuDivider,
              pressed && { opacity: 0.6 },
            ]}
          >
            <View style={styles.menuIcon}>
              <Ionicons name={item.icon} size={18} color={colors.primary} />
            </View>
            <AppText variant="bodyMedium" style={styles.menuLabel}>
              {item.title}
            </AppText>
            <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </Card>

      <Card style={styles.docSummary}>
        <View style={styles.docSummaryHead}>
          <Ionicons name="folder-outline" size={18} color={colors.primary} />
          <AppText variant="heading" style={styles.docSummaryTitle}>
            Document vault
          </AppText>
          <Badge label={`${verifiedCount} verified`} tone="primary" />
        </View>
        <AppText variant="caption" style={styles.docSummaryHint}>
          {docSummary ? `${docSummary.total} documents stored · ${documentAttention} need attention` : 'Loading vault summary…'}
        </AppText>
        <Pressable
          onPress={() => navigation.navigate('DocumentVault')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.docAction, pressed && { opacity: 0.7 }]}
        >
          <AppText variant="bodyBold" style={styles.docActionText}>
            Review documents
          </AppText>
        </Pressable>
      </Card>

      <View style={styles.signOutRow}>
        <Pressable
          onPress={signOut}
          accessibilityRole="button"
          style={({ pressed }) => [styles.signOut, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="log-out-outline" size={16} color={colors.saffronDark} />
          <AppText variant="bodyBold" style={styles.signOutText}>
            Sign out{user ? ` · ${user.email}` : ''}
          </AppText>
        </Pressable>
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
  completionCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  completionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardLabel: {
    color: colors.textMuted,
  },
  completionHint: {
    color: colors.textMuted,
  },
  groups: {
    gap: spacing.md,
  },
  groupCard: {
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
  menuCard: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: spacing.md,
  },
  menuDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    color: colors.text,
    flex: 1,
  },
  docSummary: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  docSummaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  docSummaryTitle: {
    color: colors.text,
    flex: 1,
  },
  docSummaryHint: {
    color: colors.textMuted,
  },
  docAction: {
    alignSelf: 'flex-start',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  docActionText: {
    color: colors.primary,
  },
  signOutRow: {
    alignItems: 'center',
  },
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radii.lg,
    backgroundColor: colors.saffronSoft,
    borderWidth: 1.5,
    borderColor: colors.saffronSoft,
  },
  signOutText: {
    color: colors.saffronDark,
  },
});
