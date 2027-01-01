import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Dialog } from '../../components/ui/Dialog';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { AppText } from '../../components/ui/Text';
import { LoadingState, EmptyState } from '../../components/ui/States';
import { SECTION_META, SECTION_ORDER, type SectionKey } from '../../data/portfolioSchema';
import { usePortfolio, errorMessage } from '../../hooks/usePortfolio';
import { portfolioApi, type PortfolioView } from '../../services/portfolioApi';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

/** Portfolio hub: completion, missing details, section shortcuts, consent summary and deletion. */
export default function PortfolioScreen({
  onOpenSection,
  onManageConsent,
  onBack,
}: {
  onOpenSection: (section?: SectionKey) => void;
  onManageConsent: (purpose?: string) => void;
  onBack: () => void;
}) {
  const { view, setView, loading, error, reload } = usePortfolio({ reloadOnFocus: true });
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [deleting, setDeleting] = useState(false);

  if (loading && !view) {
    return (
      <Screen scroll contentContainerStyle={styles.content} maxWidth={940}>
        <ScreenHeader title="My Portfolio" subtitle="One profile. Many opportunities." onBack={onBack} />
        <LoadingState label="Loading your portfolio" />
      </Screen>
    );
  }

  if (!view) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        <ScreenHeader title="My Portfolio" subtitle="One profile. Many opportunities." onBack={onBack} />
        <EmptyState
          icon="cloud-offline-outline"
          title="Portfolio unavailable"
          description={error ?? 'Could not load your portfolio.'}
          actionLabel="Try again"
          onAction={reload}
        />
      </Screen>
    );
  }

  const storageOn = view.consents.find((c) => c.purpose === 'portfolio_storage')?.granted ?? false;
  const matchingOn = view.consents.find((c) => c.purpose === 'scheme_matching')?.granted ?? false;
  const sensitiveOn = view.consents.find((c) => c.purpose === 'sensitive_data')?.granted ?? false;

  const runDelete = async () => {
    setDeleting(true);
    setActionError(null);
    try {
      const updated: PortfolioView = await portfolioApi.deleteAll();
      setView(updated);
      setConfirmDelete(false);
      setDeleted(true);
    } catch (e) {
      setActionError(errorMessage(e, 'Could not delete your portfolio. Please try again.'));
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="My Portfolio" subtitle="One profile. Many opportunities." onBack={onBack} />

      <Card style={styles.card}>
        <AppText variant="small" style={styles.muted}>
          Your details are entered once and reused across schemes and applications. Only you can see them.
        </AppText>
      </Card>

      {!storageOn ? (
        <StatusBanner tone="info" message="Turn on portfolio storage to save your details. Nothing is saved until you agree." />
      ) : null}
      {view.status.recommendations_stale ? (
        <StatusBanner tone="info" message="Your details changed. Scheme suggestions need to be recalculated before they are used." />
      ) : null}
      {actionError ? <StatusBanner tone="error" message={actionError} /> : null}
      {deleted ? <StatusBanner tone="success" message="Your portfolio details have been deleted. Your sign-in account is unchanged." /> : null}

      <Card style={styles.card}>
        <View style={styles.rowBetween}>
          <AppText variant="overline" style={styles.label}>
            PROFILE COMPLETION
          </AppText>
          <Badge label={`${view.completion.required_filled} of ${view.completion.required_total}`} tone="primary" />
        </View>
        <ProgressIndicator value={view.completion.percent} label="Profile completion" display={`${view.completion.percent}% complete`} height={10} />
        {view.completion.missing.length === 0 ? (
          <View style={styles.doneRow}>
            <Ionicons name="checkmark-circle" size={18} color={colors.success} />
            <AppText variant="small" style={styles.muted}>
              All required details are added. Optional details can be added any time.
            </AppText>
          </View>
        ) : (
          <>
            <AppText variant="small" style={styles.muted}>
              Still needed:
            </AppText>
            {view.completion.missing.map((m) => (
              <Pressable
                key={m.field}
                onPress={() => onOpenSection(m.section as SectionKey)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${m.label}`}
                style={({ pressed }) => [styles.missingRow, pressed && { opacity: 0.6 }]}
              >
                <Ionicons name="ellipse-outline" size={14} color={colors.accentDark} />
                <AppText variant="smallMedium" style={styles.missingText}>
                  {m.label}
                </AppText>
                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
              </Pressable>
            ))}
          </>
        )}
      </Card>

      <View style={styles.sections}>
        <AppText variant="overline" style={styles.label}>
          SECTIONS
        </AppText>
        {SECTION_ORDER.map((key) => {
          const progress = view.completion.sections.find((s) => s.key === key);
          const detail =
            key === 'additional'
              ? view.additional_locked ? 'Locked · needs consent' : 'Optional'
              : progress?.percent == null ? 'Optional' : `${progress.percent}% complete`;
          return (
            <Pressable
              key={key}
              onPress={() => onOpenSection(key)}
              accessibilityRole="button"
              accessibilityLabel={`${SECTION_META[key].label}, ${detail}`}
              style={({ pressed }) => [styles.sectionRow, pressed && { opacity: 0.7 }]}
            >
              <View style={styles.sectionIcon}>
                <Ionicons name={key === 'additional' && view.additional_locked ? 'lock-closed-outline' : 'document-text-outline'} size={18} color={colors.primary} />
              </View>
              <View style={styles.flex}>
                <AppText variant="bodyBold" style={styles.sectionTitle}>
                  {SECTION_META[key].label}
                </AppText>
                <AppText variant="caption" style={styles.muted}>
                  {detail}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          );
        })}
        <Button title="Open the full form" onPress={() => onOpenSection()} fullWidth icon="create-outline" />
      </View>

      <Card style={styles.card}>
        <AppText variant="overline" style={styles.label}>
          CONSENT
        </AppText>
        <View style={styles.consentLine}>
          <AppText variant="small" style={styles.muted}>Portfolio storage</AppText>
          <Badge label={storageOn ? 'On' : 'Off'} tone={storageOn ? 'success' : 'neutral'} />
        </View>
        <View style={styles.consentLine}>
          <AppText variant="small" style={styles.muted}>Scheme matching</AppText>
          <Badge label={matchingOn ? 'On' : 'Off'} tone={matchingOn ? 'success' : 'neutral'} />
        </View>
        <View style={styles.consentLine}>
          <AppText variant="small" style={styles.muted}>Sensitive details</AppText>
          <Badge label={sensitiveOn ? 'On' : 'Off'} tone={sensitiveOn ? 'success' : 'neutral'} />
        </View>
        <Button title="Manage consent" variant="secondary" onPress={() => onManageConsent()} fullWidth icon="shield-checkmark-outline" />
      </Card>

      <Card style={styles.card}>
        <AppText variant="overline" style={styles.label}>
          DELETE
        </AppText>
        <AppText variant="small" style={styles.muted}>
          Deletes every portfolio detail, family record and consent. Your sign-in account stays, so you can start again.
        </AppText>
        <Button title="Delete portfolio details" variant="danger" onPress={() => setConfirmDelete(true)} fullWidth icon="trash-outline" loading={deleting} />
      </Card>

      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete your portfolio?"
        description="All personal, education, financial, family and sensitive details will be deleted, and every consent withdrawn. This cannot be undone."
        confirmLabel="Delete"
        tone="danger"
        onConfirm={runDelete}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxxl, gap: spacing.lg },
  card: { padding: spacing.lg, gap: spacing.md },
  flex: { flex: 1 },
  label: { color: colors.accent },
  muted: { color: colors.textSecondary },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  doneRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  missingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  missingText: { color: colors.text, flex: 1 },
  sections: { gap: spacing.md },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  sectionIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: { color: colors.text },
  consentLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
