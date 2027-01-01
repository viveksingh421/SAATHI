import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';

import { Screen } from '../../components/ui/Screen';
import { Card } from '../../components/ui/Card';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { ProgressIndicator, CircleProgress } from '../../components/ui/ProgressIndicator';
import { SectionHeader } from '../../components/ui/SectionHeader';
import { ExpandablePanel } from '../../components/ui/ExpandablePanel';
import { HeritageScene } from '../../components/visuals/HeritageScene';
import { Columns } from '../../components/ui/Columns';
import { useResponsive } from '../../hooks/useResponsive';
import { ProfileCard } from '../../components/domain/ProfileCard';
import { useAuth } from '../../hooks/useAuth';
import { INCOME_CERTIFICATE_OPTIONS } from '../../data/portfolioSchema';
import { formatINR, toProfileCard } from '../../utils/portfolioView';
import { usePortfolio } from '../../hooks/usePortfolio';
import type { PortfolioView } from '../../services/portfolioApi';
import { useDocuments } from '../../hooks/useDocuments';
import { attentionCount } from '../../utils/documentView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { shadows } from '../../theme/shadows';
import { spacing } from '../../theme/spacing';

/** Real portfolio values; anything not entered yet shows as "Not added". */
function fieldGroupsFor(view: PortfolioView) {
  const v = (value: string | number | null | undefined) =>
    value === null || value === undefined || value === '' ? 'Not added' : String(value);
  return [
    {
      key: 'personal',
      label: 'Personal details',
      icon: 'person-outline' as const,
      fields: [
        ['Date of birth', v(view.personal.date_of_birth)],
        ['Gender', v(view.personal.gender)],
        ['Phone', view.personal.mobile],
        ['Email', view.personal.email],
      ],
    },
    {
      key: 'address',
      label: 'Address',
      icon: 'location-outline' as const,
      fields: [
        ['State', view.personal.state],
        ['District', view.personal.district],
        ['Address', v(view.personal.address)],
      ],
    },
    {
      key: 'education',
      label: 'Education & income',
      icon: 'school-outline' as const,
      fields: [
        ['Education', v(view.education.education_level)],
        ['Course', v(view.education.course)],
        [
          'Annual family income',
          view.financial.annual_family_income == null ? 'Not added' : formatINR(view.financial.annual_family_income),
        ],
        [
          'Income certificate',
          v(INCOME_CERTIFICATE_OPTIONS.find((o) => o.value === view.financial.income_certificate_status)?.label),
        ],
      ],
    },
  ];
}

const menuItems = [
  { key: 'portfolio', title: 'Manage portfolio & consent', caption: 'Details, consent and data use', icon: 'person-circle-outline' as const, screen: 'Portfolio' },
  { key: 'notifications', title: 'Notifications', caption: 'Deadlines, documents and updates', icon: 'notifications-outline' as const, screen: 'Notifications' },
  { key: 'changes', title: 'Scheme change alerts', caption: 'What changed and what to do next', icon: 'refresh-circle-outline' as const, screen: 'SchemeChanges' },
  { key: 'vault', title: 'Document vault', caption: 'Uploads, verification and expiry', icon: 'folder-open-outline' as const, screen: 'DocumentVault' },
  { key: 'help', title: 'Help & support', caption: 'FAQs and official channels', icon: 'help-circle-outline' as const, screen: 'HelpAndSupport' },
  { key: 'settings', title: 'Settings', caption: 'Language, speech and privacy', icon: 'settings-outline' as const, screen: 'Settings' },
];

function initials(name: string | null | undefined): string {
  if (!name) return 'SS';
  const parts = name.trim().split(/\s+/).slice(0, 2);
  return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'SS';
}

/** Profile screen: identity, completion checklist, expandable portfolio groups and the app menu. */
export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { isMobile, panelColumns } = useResponsive();
  const { signOut, user } = useAuth();

  const { view, loading, error, reload } = usePortfolio({ reloadOnFocus: true });
  const { summary: docSummary } = useDocuments({}, { reloadOnFocus: true });
  const verifiedCount = docSummary?.verified ?? 0;
  const documentAttention = attentionCount(docSummary);

  if (!view) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        <AppText variant="title" style={styles.pageTitle}>
          Profile
        </AppText>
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
  const completion = view.completion;
  const missing = completion.missing;
  const displayName = user?.fullName ?? view.personal.full_name ?? 'Scheme Saathi user';

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <Columns columns={panelColumns} gap={spacing.lg}>
      <View style={styles.column}>
      {/* Identity hero with heritage pattern */}
      <HeritageScene variant="sansad" aspect={isMobile ? 1.9 : 1.8} maxHeight={isMobile ? 210 : 260} scrim>
        <View style={styles.heroContent}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <AppText variant="heading" style={styles.avatarText}>
                {initials(displayName)}
              </AppText>
            </View>
            <View style={styles.identityText}>
              <AppText variant="title" style={styles.name} numberOfLines={2}>
                {displayName}
              </AppText>
              <AppText variant="caption" style={styles.email} numberOfLines={1}>
                {user?.email ?? view.personal.email}
              </AppText>
              <View style={styles.identityBadges}>
                <Badge label={`${completion.percent}% complete`} tone="primary" icon="checkmark-circle-outline" />
                <Badge label={`${verifiedCount} docs verified`} tone="gold" icon="shield-checkmark-outline" />
              </View>
            </View>
          </View>

          <Pressable
            onPress={() => navigation.navigate('Portfolio')}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            style={({ pressed }) => [styles.editButton, pressed && styles.pressed]}
          >
            <Ionicons name="create-outline" size={16} color={colors.primary} />
            <AppText variant="smallBold" style={styles.editLabel}>
              Edit profile
            </AppText>
          </Pressable>
        </View>
      </HeritageScene>

      {/* Completion checklist */}
      <Card style={styles.completionCard}>
        <View style={styles.completionTop}>
          <CircleProgress value={completion.percent} size={64} stroke={7} />
          <View style={styles.completionText}>
            <AppText variant="cardTitle" style={styles.completionTitle}>
              {missing.length === 0 ? 'Profile complete' : 'Finish these to unlock better matches'}
            </AppText>
            <AppText variant="caption" style={styles.completionHint}>
              {completion.required_filled} of {completion.required_total} required details added
            </AppText>
            <Pressable
              onPress={() => navigation.navigate('Portfolio')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.linkRow, pressed && styles.pressed]}
            >
              <AppText variant="smallBold" style={styles.linkText}>
                {missing.length === 0 ? 'Review your details' : 'Add missing details'}
              </AppText>
              <Ionicons name="arrow-forward" size={13} color={colors.primary} />
            </Pressable>
          </View>
        </View>

        <View style={styles.checklist}>
          {missing.length === 0 ? (
            <View style={styles.checkRow}>
              <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
              <AppText variant="small" style={styles.checkText}>
                Every required detail is added — keep them current so reminders stay accurate.
              </AppText>
            </View>
          ) : (
            missing.map((item) => (
              <Pressable
                key={item.field}
                onPress={() => navigation.navigate('Portfolio')}
                accessibilityRole="button"
                style={({ pressed }) => [styles.checkRow, pressed && styles.pressed]}
              >
                <Ionicons name="ellipse-outline" size={16} color={colors.saffron} />
                <AppText variant="small" style={styles.checkText} numberOfLines={2}>
                  Add {item.label.toLowerCase()}
                </AppText>
                <Ionicons name="chevron-forward" size={13} color={colors.textMuted} />
              </Pressable>
            ))
          )}
        </View>
      </Card>

      <ProfileCard
        profile={toProfileCard(view)}
        onPress={() => navigation.navigate('Portfolio')}
        onEdit={() => navigation.navigate('Portfolio')}
      />
      </View>

      <View style={styles.column}>

      {/* Expandable portfolio groups */}
      <View style={styles.section}>
        <SectionHeader
          title="Your details"
          hint="Expand to review what schemes can see"
          actionLabel="Edit"
          onAction={() => navigation.navigate('Portfolio')}
          icon="id-card-outline"
        />
        {groups.map((group, index) => (
          <ExpandablePanel
            key={group.key}
            title={group.label}
            subtitle={`${group.fields.length} fields`}
            icon={group.icon}
            defaultOpen={index === 0}
          >
            {group.fields.map(([label, value]) => (
              <View key={label} style={styles.fieldRow}>
                <AppText variant="small" style={styles.fieldLabel} numberOfLines={2}>
                  {label}
                </AppText>
                <AppText
                  variant={value === 'Not added' ? 'small' : 'smallMedium'}
                  style={[styles.fieldValue, value === 'Not added' && styles.fieldValueEmpty]}
                >
                  {value}
                </AppText>
              </View>
            ))}
          </ExpandablePanel>
        ))}
      </View>

      {/* Document vault summary */}
      <View style={styles.section}>
        <SectionHeader
          title="Document vault"
          hint={docSummary ? `${docSummary.total} stored · ${documentAttention} need attention` : 'Loading summary…'}
          actionLabel="Review"
          onAction={() => navigation.navigate('DocumentVault')}
          icon="folder-open-outline"
        />
        <Card style={styles.vaultCard}>
          <View style={styles.vaultStats}>
            <View style={styles.vaultStat}>
              <AppText variant="numberSmall" style={styles.vaultValue}>
                {verifiedCount}
              </AppText>
              <AppText variant="caption" style={styles.vaultLabel}>
                Verified
              </AppText>
            </View>
            <View style={styles.vaultDivider} />
            <View style={styles.vaultStat}>
              <AppText variant="numberSmall" style={styles.vaultValue}>
                {docSummary?.needs_attention ?? 0}
              </AppText>
              <AppText variant="caption" style={styles.vaultLabel}>
                To fix
              </AppText>
            </View>
            <View style={styles.vaultDivider} />
            <View style={styles.vaultStat}>
              <AppText variant="numberSmall" style={[styles.vaultValue, documentAttention > 0 && styles.vaultWarn]}>
                {documentAttention}
              </AppText>
              <AppText variant="caption" style={styles.vaultLabel}>
                Attention
              </AppText>
            </View>
          </View>
          <ProgressIndicator
            value={docSummary && docSummary.total > 0 ? Math.round((verifiedCount / docSummary.total) * 100) : 0}
            label="Vault verification"
            display={`${docSummary && docSummary.total > 0 ? Math.round((verifiedCount / docSummary.total) * 100) : 0}%`}
            height={7}
          />
        </Card>
      </View>

      {/* Menu */}
      <View style={styles.section}>
        <SectionHeader title="Account & tools" icon="grid-outline" />
        <Card style={styles.menuCard}>
          {menuItems.map((item, index) => (
            <Pressable
              key={item.key}
              onPress={() => navigation.navigate(item.screen)}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              style={({ pressed }) => [
                styles.menuItem,
                index < menuItems.length - 1 && styles.menuDivider,
                pressed && styles.menuPressed,
              ]}
            >
              <View style={styles.menuIcon}>
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </View>
              <View style={styles.menuText}>
                <AppText variant="smallBold" style={styles.menuLabel} numberOfLines={1}>
                  {item.title}
                </AppText>
                <AppText variant="caption" style={styles.menuCaption} numberOfLines={1}>
                  {item.caption}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
      </View>

      <Pressable
        onPress={signOut}
        accessibilityRole="button"
        style={({ pressed }) => [styles.signOut, pressed && styles.pressed]}
      >
        <Ionicons name="log-out-outline" size={16} color={colors.danger} />
        <AppText variant="smallBold" style={styles.signOutText} numberOfLines={1}>
          Sign out{user?.email ? ` · ${user.email}` : ''}
        </AppText>
      </Pressable>

      <AppText variant="caption" style={styles.footnote}>
        One profile. Many opportunities. Your details are shared with a scheme only when you consent.
      </AppText>
      </View>
      </Columns>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  pageTitle: { color: colors.primaryDeep },
  column: { gap: spacing.lg, minWidth: 0 },
  pressed: { opacity: 0.65 },
  section: { gap: spacing.sm },

  heroContent: {
    flex: 1,
    justifyContent: 'space-between',
    padding: spacing.lg,
    gap: spacing.sm,
  },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.9)',
    ...shadows.sm,
    flexShrink: 0,
  },
  avatarText: { color: colors.textOnDark },
  identityText: { flex: 1, minWidth: 0, gap: 2 },
  name: { color: colors.primaryDeep },
  email: { color: colors.textSecondary },
  identityBadges: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.primaryBorder,
  },
  editLabel: { color: colors.primary },

  completionCard: { padding: spacing.lg, gap: spacing.md },
  completionTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  completionText: { flex: 1, minWidth: 0, gap: 2 },
  completionTitle: { color: colors.text },
  completionHint: { color: colors.textMuted },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  linkText: { color: colors.primary },
  checklist: {
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: 6,
  },
  checkText: { flex: 1, minWidth: 0, color: colors.textSecondary },

  fieldRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  fieldLabel: { color: colors.textMuted, flexShrink: 0, maxWidth: '50%' },
  fieldValue: { color: colors.text, flex: 1, minWidth: 0, textAlign: 'right' },
  fieldValueEmpty: { color: colors.textMuted, fontStyle: 'italic' },

  vaultCard: { padding: spacing.lg, gap: spacing.md },
  vaultStats: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  vaultStat: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2 },
  vaultValue: { color: colors.primary },
  vaultWarn: { color: colors.saffronDark },
  vaultLabel: { color: colors.textMuted },
  vaultDivider: { width: StyleSheet.hairlineWidth, height: 28, backgroundColor: colors.border },

  menuCard: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: spacing.md,
  },
  menuDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  menuPressed: { opacity: 0.6 },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  menuText: { flex: 1, minWidth: 0, gap: 1 },
  menuLabel: { color: colors.text },
  menuCaption: { color: colors.textMuted },

  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.lg,
    backgroundColor: colors.dangerSoft,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.dangerSoft,
  },
  signOutText: { color: colors.danger, flexShrink: 1 },
  footnote: { color: colors.textMuted, textAlign: 'center' },
});
