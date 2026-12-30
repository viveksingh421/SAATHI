import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { ProfileCard } from '../../components/domain/ProfileCard';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { useAuth } from '../../hooks/useAuth';
import { sampleProfile } from '../../data/notifications';
import { sampleDocuments } from '../../data/documents';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const fieldGroups = [
  {
    label: 'PERSONAL',
    fields: [
      ['Date of birth', sampleProfile.dateOfBirth],
      ['Gender', sampleProfile.gender],
      ['Phone', sampleProfile.phone],
      ['Email', sampleProfile.email],
    ],
  },
  {
    label: 'ADDRESS',
    fields: [
      ['State', sampleProfile.state],
      ['District', sampleProfile.district],
      ['Category', sampleProfile.category],
    ],
  },
  {
    label: 'ELIGIBILITY',
    fields: [
      ['Annual income', sampleProfile.annualIncome],
      ['Education', sampleProfile.education],
      ['Occupation', sampleProfile.occupation],
    ],
  },
] as const;

const menuItems = [
  { key: 'notifications', title: 'Notifications', icon: 'notifications-outline', screen: 'Notifications' },
  { key: 'vault', title: 'Document vault', icon: 'folder-outline', screen: 'DocumentVault' },
  { key: 'help', title: 'Help & support', icon: 'help-circle-outline', screen: 'HelpAndSupport' },
  { key: 'settings', title: 'Settings', icon: 'settings-outline', screen: 'Settings' },
] as const;

/** Profile screen: verified details, profile completion and app menu. */
export default function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { signOut, user } = useAuth();

  const verifiedCount = sampleDocuments.filter((doc) => doc.status === 'Verified').length;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Profile" subtitle="Your one verified profile" back={false} />

      <ProfileCard
        profile={sampleProfile}
        onPress={() => navigation.navigate('ProfileEdit')}
        onEdit={() => navigation.navigate('ProfileEdit')}
      />

      <Card style={styles.completionCard}>
        <View style={styles.completionHead}>
          <AppText variant="overline" style={styles.cardLabel}>
            PROFILE COMPLETION
          </AppText>
          <Badge label={`${sampleProfile.verifiedFields} verified`} tone="success" icon="checkmark-circle" />
        </View>
        <ProgressIndicator
          value={sampleProfile.completionPercent}
          label="Verified fields"
          display={`${sampleProfile.completionPercent}% of ${sampleProfile.totalFields} fields`}
          height={10}
        />
        <AppText variant="caption" style={styles.completionHint}>
          Higher completion improves scheme matching accuracy and reduces document requests later.
        </AppText>
      </Card>

      <View style={styles.groups}>
        {fieldGroups.map((group) => (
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
          {sampleDocuments.length} documents stored · {sampleDocuments.filter((d) => d.status === 'Action Needed').length} need attention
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
            Sign out{user ? ` · ${user.phone}` : ''}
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
