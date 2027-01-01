import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { env } from '../../config/env';
import { useAuth } from '../../hooks/useAuth';
import { reminderApi, type PreferenceKey } from '../../services/reminderApi';
import { errorMessage } from '../../hooks/usePortfolio';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

type ToggleKey = PreferenceKey;

const toggleGroups: { key: ToggleKey; title: string; description: string }[] = [
  { key: 'deadlines', title: 'Deadline alerts', description: 'Remind me before scheme and scholarship deadlines close.' },
  { key: 'documents', title: 'Document reminders', description: 'Alert me when documents expire or need re-uploading.' },
  { key: 'eligibility', title: 'Eligibility changes', description: 'Notify me when my scheme match changes.' },
  { key: 'scheme_updates', title: 'Scheme updates', description: 'Alert me about benefit, requirement or deadline changes.' },
];

const menuItems = [
  { key: 'help', title: 'Help & support', icon: 'help-circle-outline', screen: 'HelpAndSupport' },
  { key: 'notifications', title: 'Notifications', icon: 'notifications-outline', screen: 'Notifications' },
  { key: 'vault', title: 'Document vault', icon: 'folder-outline', screen: 'DocumentVault' },
] as const;

/** Settings screen with notification toggles, backend status and app info. */
export default function SettingsScreen() {
  const navigation = useNavigation<any>();
  const { signOut } = useAuth();
  const [toggles, setToggles] = useState<Record<ToggleKey, boolean>>({
    deadlines: true,
    documents: true,
    eligibility: true,
    scheme_updates: true,
  });
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<ToggleKey | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    reminderApi.preferences()
      .then((res) => { if (active) setToggles(res.items); })
      .catch((e) => { if (active) setError(errorMessage(e, 'Could not load notification preferences.')); });
    return () => { active = false; };
  }, []));

  const toggle = async (key: PreferenceKey, value: boolean) => {
    setToggles((prev) => ({ ...prev, [key]: value }));
    setSavingKey(key);
    setError(null);
    try {
      const res = await reminderApi.setPreference(key, value);
      setToggles(res.items);
    } catch (e) {
      setError(errorMessage(e, 'Could not save this preference.'));
    } finally {
      setSavingKey(null);
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content} maxWidth={860}>
      <ScreenHeader title="Settings" />

      <Card style={styles.notice}>
        <Ionicons name={env.isBackendConfigured ? 'cloud-done' : 'cloud-offline'} size={18} color={env.isBackendConfigured ? colors.success : colors.warning} />
        <View style={styles.noticeText}>
          <AppText variant="smallBold" style={styles.noticeTitle}>
            {env.isBackendConfigured ? 'Backend connected' : 'Backend not configured'}
          </AppText>
          <AppText variant="caption" style={styles.noticeBody}>
            {env.isBackendConfigured
              ? `Using ${env.apiBaseUrl} — ${env.apiBaseUrlNote} (${env.environment}).`
              : `No API base URL could be determined. Set EXPO_PUBLIC_API_BASE_URL to your backend, e.g. http://192.168.1.50:8000, then restart with npx expo start -c.`}
          </AppText>
        </View>
        <Badge label={env.environment} tone="neutral" />
      </Card>

      {error ? <StatusBanner tone="error" message={error} /> : null}

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          NOTIFICATIONS
        </AppText>
        <Card style={styles.card}>
          {toggleGroups.map((group, index) => (
            <View
              key={group.key}
              style={[
                styles.toggleRow,
                index < toggleGroups.length - 1 && styles.divider,
              ]}
            >
              <View style={styles.toggleText}>
                <AppText variant="smallMedium" style={styles.toggleTitle}>
                  {group.title}
                </AppText>
                <AppText variant="caption" style={styles.toggleDescription}>
                  {group.description}
                </AppText>
              </View>
              <Switch
                value={toggles[group.key]}
                disabled={savingKey === group.key}
                onValueChange={(value) => void toggle(group.key, value)}
                trackColor={{ false: colors.borderStrong, true: colors.primary }}
                thumbColor={colors.surface}
                ios_backgroundColor={colors.borderStrong}
                accessibilityLabel={group.title}
              />
            </View>
          ))}
        </Card>
        <AppText variant="caption" style={styles.toggleDescription}>
          These choices are saved on your account and control what the app shows everywhere.
          Device alerts are scheduled on this phone when you open Notifications; if you deny the
          notification permission, every reminder still appears in your inbox.
        </AppText>
      </View>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          ACCOUNT & APP
        </AppText>
        <Card style={styles.card}>
          {menuItems.map((item, index) => (
            <Pressable
              key={item.key}
              onPress={() => navigation.navigate(item.screen)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.menuRow, index < menuItems.length - 1 && styles.divider, pressed && { opacity: 0.6 }]}
            >
              <View style={styles.menuIcon}>
                <Ionicons name={item.icon} size={18} color={colors.primary} />
              </View>
              <AppText variant="smallMedium" style={styles.menuLabel}>
                {item.title}
              </AppText>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))}
        </Card>
      </View>

      <View style={styles.section}>
        <AppText variant="overline" style={styles.sectionLabel}>
          ABOUT
        </AppText>
        <Card style={styles.card}>
          <View style={styles.infoRow}>
            <AppText variant="caption" style={styles.infoLabel}>
              Version
            </AppText>
            <AppText variant="smallMedium" style={styles.infoValue}>
              1.0.0 (All 10 features)
            </AppText>
          </View>
          <View style={[styles.infoRow, styles.divider]}>
            <AppText variant="caption" style={styles.infoLabel}>
              Environment
            </AppText>
            <AppText variant="smallMedium" style={styles.infoValue}>
              {env.environment}
            </AppText>
          </View>
          <View style={styles.infoRow}>
            <AppText variant="caption" style={styles.infoLabel}>
              Support
            </AppText>
            <AppText variant="smallMedium" style={styles.infoValue}>
              {env.supportEmail}
            </AppText>
          </View>
        </Card>
      </View>

      <Button title="Sign out" onPress={signOut} variant="secondary" fullWidth icon="log-out-outline" />
      <AppText variant="caption" style={styles.footer}>
        Scheme Saathi · One profile, many opportunities.
      </AppText>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.primarySoft,
  },
  noticeText: {
    flex: 1,
  },
  noticeTitle: {
    color: colors.text,
  },
  noticeBody: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  section: {
    gap: spacing.md,
  },
  sectionLabel: {
    color: colors.textMuted,
    letterSpacing: 1.2,
    marginLeft: 2,
  },
  card: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: spacing.md,
  },
  divider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  toggleText: {
    flex: 1,
  },
  toggleTitle: {
    color: colors.text,
  },
  toggleDescription: {
    color: colors.textMuted,
    marginTop: 2,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: spacing.md,
  },
  menuIcon: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    color: colors.text,
    flex: 1,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  infoLabel: {
    color: colors.textMuted,
  },
  infoValue: {
    color: colors.text,
  },
  footer: {
    color: colors.textMuted,
    textAlign: 'center',
  },
});
