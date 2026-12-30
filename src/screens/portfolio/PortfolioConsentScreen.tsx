import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AuthLayout } from '../../components/ui/AuthLayout';
import { Card } from '../../components/ui/Card';
import { Dialog } from '../../components/ui/Dialog';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { AppText } from '../../components/ui/Text';
import { LoadingState } from '../../components/ui/States';
import { usePortfolio, errorMessage } from '../../hooks/usePortfolio';
import { portfolioApi, type ConsentPurpose, type PortfolioView } from '../../services/portfolioApi';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const WARNINGS: Partial<Record<ConsentPurpose, { title: string; description: string }>> = {
  portfolio_storage: {
    title: 'Withdraw portfolio storage?',
    description: 'All portfolio details, family records and dependent consents will be deleted. Your sign-in account stays.',
  },
  sensitive_data: {
    title: 'Withdraw sensitive-data consent?',
    description: 'Your category, disability status, occupation and special beneficiary status will be deleted.',
  },
};

/** Lists each consent with its plain-language text. Withdrawing consent takes effect immediately. */
export default function PortfolioConsentScreen({ onBack }: { onBack: () => void; initialPurpose?: string }) {
  const { view, setView, loading, error } = usePortfolio();
  const [pending, setPending] = useState<ConsentPurpose | null>(null);
  const [busy, setBusy] = useState<ConsentPurpose | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const change = async (purpose: ConsentPurpose, granted: boolean) => {
    setBusy(purpose);
    setActionError(null);
    try {
      const updated: PortfolioView = await portfolioApi.setConsent(purpose, granted);
      setView(updated);
    } catch (e) {
      setActionError(errorMessage(e, 'Could not update your consent. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const toggle = (purpose: ConsentPurpose, granted: boolean) => {
    if (!granted && WARNINGS[purpose]) setPending(purpose);
    else void change(purpose, granted);
  };

  return (
    <AuthLayout title="Consent" subtitle="You decide what we keep" onBack={onBack}>
      {actionError ? <StatusBanner tone="error" message={actionError} /> : null}
      {error && !view ? <StatusBanner tone="error" message={error} /> : null}
      {loading && !view ? <LoadingState label="Loading consent" /> : null}

      {view?.consents.map((c) => {
        const isBusy = busy === c.purpose;
        return (
          <Card key={c.purpose} style={styles.card}>
            <View style={styles.head}>
              <AppText variant="bodyBold" style={styles.title}>
                {c.title}
              </AppText>
              <Pressable
                onPress={() => toggle(c.purpose, !c.granted)}
                disabled={isBusy}
                accessibilityRole="switch"
                accessibilityState={{ checked: c.granted, busy: isBusy }}
                accessibilityLabel={`${c.title}: ${c.granted ? 'on' : 'off'}`}
                style={({ pressed }) => [styles.toggle, c.granted && styles.toggleOn, pressed && { opacity: 0.7 }]}
              >
                <Ionicons name={c.granted ? 'checkmark' : 'close'} size={16} color={c.granted ? colors.textOnDark : colors.textSecondary} />
                <AppText variant="smallBold" style={[styles.toggleText, c.granted && styles.toggleTextOn]}>
                  {isBusy ? '…' : c.granted ? 'On' : 'Off'}
                </AppText>
              </Pressable>
            </View>
            <AppText variant="small" style={styles.body}>
              {c.description}
            </AppText>
            <AppText variant="caption" style={styles.meta}>
              {c.updated_at ? `Last changed ${new Date(c.updated_at).toLocaleDateString('en-IN')}` : 'Not yet set'} · Policy {c.policy_version}
            </AppText>
          </Card>
        );
      })}

      <AppText variant="caption" style={styles.footer}>
        Scheme suggestions are never treated as eligibility decisions. Only you can see your portfolio, and no one else is
        given access to it.
      </AppText>

      {pending ? (
        <Dialog
          visible
          onClose={() => setPending(null)}
          title={WARNINGS[pending]!.title}
          description={WARNINGS[pending]!.description}
          confirmLabel="Withdraw"
          tone="danger"
          onConfirm={() => {
            const purpose = pending;
            setPending(null);
            void change(purpose, false);
          }}
        />
      ) : null}
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  title: { color: colors.text, flex: 1 },
  body: { color: colors.textSecondary, lineHeight: 19 },
  meta: { color: colors.textMuted },
  toggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  toggleOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  toggleText: { color: colors.textSecondary },
  toggleTextOn: { color: colors.textOnDark },
  footer: { color: colors.textMuted, textAlign: 'center' },
});
