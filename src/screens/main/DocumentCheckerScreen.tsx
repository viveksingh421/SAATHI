import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { schemeApi } from '../../services/schemeApi';
import { documentApi, type ChecklistDto, type ChecklistItemDto } from '../../services/documentApi';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

const STATUS_ORDER: ChecklistItemDto['status'][] = ['missing', 'needs_attention', 'manual_review', 'satisfied'];

const STATUS_META: Record<ChecklistItemDto['status'], { heading: string; tone: 'success' | 'warning' | 'danger' | 'primary'; icon: keyof typeof Ionicons.glyphMap }> = {
  missing: { heading: 'Missing — upload before applying', tone: 'danger', icon: 'alert-circle-outline' },
  needs_attention: { heading: 'In your vault, but needs attention', tone: 'warning', icon: 'alert-circle-outline' },
  manual_review: { heading: 'Check manually', tone: 'primary', icon: 'information-circle-outline' },
  satisfied: { heading: 'Ready in your vault', tone: 'success', icon: 'checkmark-circle-outline' },
};

/** Pre-submission checker: compares a scheme's document list with the vault and explains every gap. */
export default function DocumentCheckerScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const presetSchemeId: string | undefined = route.params?.schemeId;

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [schemesError, setSchemesError] = useState<string | null>(null);
  const [schemeId, setSchemeId] = useState(presetSchemeId ?? '');
  const [result, setResult] = useState<ChecklistDto | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    schemeApi
      .list({})
      .then((res) => {
        if (alive) setSchemes(res.items);
      })
      .catch(() => {
        if (alive) setSchemesError('Could not load the scheme list. Check your connection and try again.');
      });
    return () => {
      alive = false;
    };
  }, []);

  const runCheck = useCallback(async (id: string) => {
    if (!id) return;
    setChecking(true);
    setError(null);
    try {
      setResult(await documentApi.checklist(id));
    } catch (e) {
      setResult(null);
      setError(errorMessage(e, 'Could not run the document check. Please try again.'));
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (presetSchemeId) void runCheck(presetSchemeId);
  }, [presetSchemeId, runCheck]);

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );

  const grouped = useMemo(() => {
    if (!result) return [];
    return STATUS_ORDER.map((status) => ({
      status,
      meta: STATUS_META[status],
      items: result.items.filter((item) => item.status === status),
    })).filter((group) => group.items.length > 0);
  }, [result]);

  const openUploadFor = (item: ChecklistItemDto) =>
    navigation.navigate('DocumentUpload', { category: item.category === 'other' ? undefined : item.category });

  return (
    <Screen scroll maxWidth={860} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Document checker"
        subtitle="Compare a scheme's list with your vault before you apply"
      />

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          SCHEME
        </AppText>
        {schemesError ? (
          <AppText variant="small" style={styles.errorText}>
            {schemesError}
          </AppText>
        ) : schemeOptions.length > 0 ? (
          <SelectField
            label="Choose a scheme"
            value={schemeId}
            options={schemeOptions}
            onChange={(value) => {
              setSchemeId(value);
              void runCheck(value);
            }}
            placeholder="Select a scheme"
          />
        ) : (
          <LoadingState label="Loading schemes" />
        )}
        {checking ? <AppText variant="caption" style={styles.hintText}>Checking your vault…</AppText> : null}
        {error ? <AppText variant="small" style={styles.errorText}>{error}</AppText> : null}
      </Card>

      {!result && !checking && !error ? (
        <EmptyState
          icon="clipboard-outline"
          title="Pick a scheme to check"
          description="We will match every required document against your vault and explain anything missing or risky."
        />
      ) : null}

      {result ? (
        <>
          <Card style={styles.bodyCard}>
            <AppText variant="heading">{result.scheme_title}</AppText>
            <View style={styles.summaryRow}>
              <Badge label={`${result.summary.satisfied} ready`} tone="success" />
              <Badge label={`${result.summary.needs_attention} need attention`} tone="warning" />
              <Badge label={`${result.summary.missing} missing`} tone="danger" />
              {result.summary.manual_review > 0 ? (
                <Badge label={`${result.summary.manual_review} manual`} tone="primary" />
              ) : null}
            </View>
            <AppText variant="caption" style={styles.hintText}>
              {result.vault_total} document{result.vault_total === 1 ? '' : 's'} in your vault ·{' '}
              {result.summary.total} required by this scheme
              {result.summary.optional > 0 ? ` (${result.summary.optional} optional)` : ''}
            </AppText>
            {result.summary.missing === 0 && result.summary.needs_attention === 0 ? (
              <AppText variant="smallMedium" style={styles.readyText}>
                Everything required is in your vault and readable. Download copies when the official
                portal asks for them.
              </AppText>
            ) : null}
          </Card>

          {grouped.map((group) => (
            <View key={group.status} style={styles.group}>
              <View style={styles.groupHeader}>
                <Ionicons name={group.meta.icon} size={17} color={group.meta.tone === 'danger' ? colors.danger : group.meta.tone === 'success' ? colors.success : group.meta.tone === 'warning' ? colors.warning : colors.info} />
                <AppText variant="smallBold">{group.meta.heading}</AppText>
              </View>
              {group.items.map((item) => (
                <Card key={item.required_document} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <AppText variant="smallMedium" style={styles.itemTitle}>
                      {item.required_document}
                    </AppText>
                    {item.optional ? <Badge label="Optional" tone="neutral" /> : null}
                  </View>
                  <AppText variant="caption" style={styles.itemCategory}>
                    Vault category: {item.category_label}
                  </AppText>
                  {item.matched_document ? (
                    <Pressable
                      onPress={() => navigation.navigate('DocumentDetail', { documentId: item.matched_document!.id })}
                      accessibilityRole="button"
                      style={({ pressed }) => [styles.matchedRow, pressed && { opacity: 0.6 }]}
                    >
                      <Ionicons name="document-outline" size={15} color={colors.primary} />
                      <AppText variant="small" style={styles.matchedText}>
                        {item.matched_document.title} · {item.matched_document.status_label}
                      </AppText>
                    </Pressable>
                  ) : null}
                  {item.reasons.map((reason) => (
                    <AppText key={reason} variant="small" style={styles.reasonText}>
                      {reason}
                    </AppText>
                  ))}
                  {item.status === 'missing' ? (
                    <Button
                      title="Upload this document"
                      icon="cloud-upload-outline"
                      variant="secondary"
                      size="medium"
                      onPress={() => openUploadFor(item)}
                    />
                  ) : null}
                  {item.status === 'needs_attention' && item.matched_document ? (
                    <Button
                      title="Review matched document"
                      icon="eye-outline"
                      variant="ghost"
                      size="medium"
                      onPress={() => navigation.navigate('DocumentDetail', { documentId: item.matched_document!.id })}
                    />
                  ) : null}
                </Card>
              ))}
            </View>
          ))}

          <Button
            title="Prepare sample application with autofill"
            icon="sparkles-outline"
            fullWidth
            onPress={() => navigation.navigate('ApplicationAutofill', { schemeId: result.scheme_id })}
          />

          {result.official_url ? (
            <Button
              title="Open the official scheme page"
              icon="open-outline"
              variant="secondary"
              fullWidth
              onPress={() => Linking.openURL(result.official_url as string)}
            />
          ) : null}

          <Card style={styles.noteCard}>
            <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
            <AppText variant="caption" style={styles.noteText}>
              {result.disclaimer} Scheme Saathi never submits applications for you — always confirm the
              current list on the official portal.
            </AppText>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  bodyCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardLabel: {
    color: colors.textMuted,
  },
  hintText: {
    color: colors.textSecondary,
  },
  errorText: {
    color: colors.danger,
  },
  readyText: {
    color: colors.success,
  },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  group: {
    gap: spacing.md,
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  itemCard: {
    padding: spacing.lg,
    gap: spacing.sm,
  },
  itemHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  itemTitle: {
    flex: 1,
  },
  itemCategory: {
    color: colors.textMuted,
  },
  matchedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  matchedText: {
    color: colors.primaryDeep,
    flex: 1,
  },
  reasonText: {
    color: colors.textSecondary,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surfaceAlt,
  },
  noteText: {
    color: colors.textSecondary,
    flex: 1,
  },
});
