import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';

import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge, type BadgeTone } from '../../components/ui/Badge';
import { InputField } from '../../components/ui/InputField';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { LoadingState } from '../../components/ui/States';
import { schemeApi } from '../../services/schemeApi';
import { rejectionApi, type RejectionAnalysisResult, type RejectionAnalysisSummary } from '../../services/rejectionApi';
import { pickDocumentFile, type PickedFile } from '../../services/documentFiles';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const basisMeta: Record<string, { label: string; tone: BadgeTone }> = {
  portfolio_check: { label: 'Portfolio check', tone: 'navy' },
  document_check: { label: 'Vault document check', tone: 'gold' },
  ai_possibility: { label: 'AI possibility', tone: 'primary' },
  manual_review: { label: 'Manual check', tone: 'neutral' },
};

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

/** Feature 9: explain a rejection notice, separating confirmed reasons from possibilities. */
export default function RejectionAnalysisScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const presetSchemeId: string | undefined = route.params?.schemeId;

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [schemeId, setSchemeId] = useState<string>(presetSchemeId ?? '');
  const [text, setText] = useState('');
  const [picked, setPicked] = useState<PickedFile | null>(null);
  const [result, setResult] = useState<RejectionAnalysisResult | null>(null);
  const [history, setHistory] = useState<RejectionAnalysisSummary[]>([]);
  const [busy, setBusy] = useState<'text' | 'notice' | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await rejectionApi.list();
      setHistory(res.items);
    } catch {
      setHistory([]);
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
    schemeApi.list({}).then((res) => setSchemes(res.items)).catch(() => undefined);
  }, [loadHistory]);

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );

  const run = async (mode: 'text' | 'notice') => {
    setBusy(mode);
    setError(null);
    setResult(null);
    try {
      const response = mode === 'text'
        ? await rejectionApi.analyzeText(text.trim(), schemeId || null)
        : await rejectionApi.analyzeNotice(picked as PickedFile, schemeId || null);
      setResult(response);
      void loadHistory();
    } catch (e) {
      setError(errorMessage(e, 'Could not analyse this rejection. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const openHistory = async (id: string) => {
    setBusy(null);
    setError(null);
    try {
      setResult(await rejectionApi.get(id));
    } catch (e) {
      setError(errorMessage(e, 'Could not load this analysis.'));
    }
  };

  const removeHistory = async (id: string) => {
    try {
      await rejectionApi.remove(id);
      if (result?.id === id) setResult(null);
      void loadHistory();
    } catch (e) {
      setError(errorMessage(e, 'Could not delete this analysis.'));
    }
  };

  const chooseFile = async () => {
    setError(null);
    const file = await pickDocumentFile();
    if (file) setPicked(file);
  };

  const docSummary = result?.documentChecklist?.summary;

  return (
    <Screen scroll contentContainerStyle={styles.content} maxWidth={900}>
      <ScreenHeader title="Rejection analysis" subtitle="Understand the reason and plan your correction" />

      <StatusBanner
        tone="info"
        message="Confirmed reasons are quoted from the text or notice you provide. All other explanations are labelled possibilities — only the scheme authority decides."
      />

      <Card style={styles.card}>
        <AppText variant="overline" style={styles.label}>
          SCHEME (OPTIONAL)
        </AppText>
        {schemeOptions.length > 0 ? (
          <SelectField
            label="Select the scheme you applied for"
            value={schemeId}
            options={schemeOptions}
            onChange={setSchemeId}
            placeholder="Let us detect it from your text"
          />
        ) : (
          <LoadingState label="Loading schemes" />
        )}

        <AppText variant="overline" style={styles.label}>
          REJECTION DETAILS
        </AppText>
        <InputField
          label="Paste the exact reason shown on the portal or notice"
          value={text}
          onChangeText={setText}
          placeholder="Example: Application rejected — income certificate expired and bank account not Aadhaar seeded."
          multiline
          numberOfLines={4}
          inputStyle={styles.multiline}
        />
        <Button
          title="Explain this rejection"
          icon="sparkles-outline"
          onPress={() => void run('text')}
          loading={busy === 'text'}
          disabled={text.trim().length < 10}
          fullWidth
        />

        <View style={styles.divider} />
        <AppText variant="overline" style={styles.label}>
          OR UPLOAD A REJECTION NOTICE
        </AppText>
        <AppText variant="caption" style={styles.hint}>
          PDF, JPG or PNG. Read in memory only — the notice is not saved to your document vault.
        </AppText>
        <Button
          title="Choose rejection notice"
          icon="document-attach-outline"
          variant="secondary"
          onPress={() => void chooseFile()}
          fullWidth
        />
        {picked ? (
          <View style={styles.pickedRow}>
            <Ionicons name="document-text-outline" size={16} color={colors.primary} />
            <AppText variant="smallMedium" style={styles.pickedName} numberOfLines={1}>
              {picked.name}
            </AppText>
            <TextButton title="Change" onPress={() => void chooseFile()} />
          </View>
        ) : null}
        <Button
          title="Analyse uploaded notice"
          icon="eye-outline"
          variant="ghost"
          onPress={() => void run('notice')}
          loading={busy === 'notice'}
          disabled={!picked}
          fullWidth
        />
      </Card>

      {error ? <StatusBanner tone="error" message={error} /> : null}

      {result ? (
        <>
          {result.notice ? <StatusBanner tone="info" message={result.notice} /> : null}
          {result.status === 'unable_to_read' ? (
            <Card style={styles.card}>
              <AppText variant="heading" style={styles.sectionTitle}>
                Could not read the notice
              </AppText>
              <AppText variant="small" style={styles.bodyText}>
                {result.plainLanguageSummary}
              </AppText>
            </Card>
          ) : (
            <>
              <Card style={styles.card}>
                <View style={styles.rowBetween}>
                  <AppText variant="heading" style={styles.sectionTitle}>
                    {result.schemeTitle ?? 'Rejection analysis'}
                  </AppText>
                  <Badge label="INDICATIVE" tone="gold" />
                </View>
                <AppText variant="smallMedium" style={styles.bodyText}>
                  {result.plainLanguageSummary}
                </AppText>
                {result.ocr ? (
                  <AppText variant="caption" style={styles.hint}>
                    Read from notice with {result.ocr.engine} · {result.sourceType === 'notice' ? 'file not stored' : 'text entered by you'}
                  </AppText>
                ) : null}
              </Card>

              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <Ionicons name="checkmark-circle-outline" size={18} color={colors.danger} />
                  <AppText variant="subtitle" style={styles.sectionTitle}>
                    Confirmed from your text ({result.confirmedReasons.length})
                  </AppText>
                </View>
                {result.confirmedReasons.length === 0 ? (
                  <Card style={styles.card}>
                    <AppText variant="small" style={styles.bodyText}>
                      No explicit rejection reason was detected. Anything below is a possibility, not a
                      confirmed reason.
                    </AppText>
                  </Card>
                ) : (
                  result.confirmedReasons.map((reason) => (
                    <Card key={reason.code} style={styles.card}>
                      <View style={styles.rowBetween}>
                        <AppText variant="smallBold" style={styles.sectionTitle}>
                          {reason.title}
                        </AppText>
                        <Badge label="Confirmed from notice" tone="danger" icon="document-text-outline" />
                      </View>
                      <View style={styles.quote}>
                        <AppText variant="caption" style={styles.hint}>QUOTED WORDING</AppText>
                        <AppText variant="small" style={styles.quoteText}>“{reason.quote}”</AppText>
                      </View>
                      <AppText variant="small" style={styles.bodyText}>{reason.simpleExplanation}</AppText>
                      <View style={styles.actionRow}>
                        <Ionicons name="arrow-forward-circle-outline" size={16} color={colors.primary} />
                        <AppText variant="smallMedium" style={styles.actionText}>{reason.correctiveAction}</AppText>
                      </View>
                    </Card>
                  ))
                )}
              </View>

              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <Ionicons name="help-circle-outline" size={18} color={colors.warning} />
                  <AppText variant="subtitle" style={styles.sectionTitle}>
                    Possible causes — not confirmed ({result.possibleCauses.length})
                  </AppText>
                </View>
                {result.possibleCauses.map((cause, index) => {
                  const meta = basisMeta[cause.basis] ?? basisMeta.manual_review;
                  return (
                    <Card key={`${cause.code}-${index}`} style={styles.card}>
                      <View style={styles.rowBetween}>
                        <AppText variant="smallBold" style={styles.sectionTitle}>{cause.title}</AppText>
                        <Badge label={meta.label} tone={meta.tone} />
                      </View>
                      <AppText variant="small" style={styles.bodyText}>{cause.explanation}</AppText>
                      <AppText variant="caption" style={styles.suggested}>{cause.suggestedAction}</AppText>
                    </Card>
                  );
                })}
              </View>

              {result.correctiveActions.length > 0 ? (
                <Card style={styles.card}>
                  <AppText variant="overline" style={styles.label}>
                    WHAT TO DO NEXT
                  </AppText>
                  {result.correctiveActions.map((action, index) => (
                    <View key={index} style={styles.stepRow}>
                      <View style={styles.stepNumber}><AppText variant="caption" style={styles.stepNumberText}>{index + 1}</AppText></View>
                      <AppText variant="small" style={styles.stepText}>{action}</AppText>
                    </View>
                  ))}
                </Card>
              ) : null}

              {docSummary ? (
                <Card style={styles.card}>
                  <AppText variant="overline" style={styles.label}>
                    DOCUMENT CHECKLIST
                  </AppText>
                  <View style={styles.badgeRow}>
                    <Badge label={`${docSummary.satisfied} ready`} tone="success" />
                    <Badge label={`${docSummary.needs_attention} need attention`} tone="warning" />
                    <Badge label={`${docSummary.missing} missing`} tone="danger" />
                    {docSummary.manual_review > 0 ? <Badge label={`${docSummary.manual_review} manual`} tone="primary" /> : null}
                  </View>
                  <TextButton
                    title="Review full scheme checklist"
                    icon="clipboard-outline"
                    onPress={() => navigation.navigate('DocumentChecker', { schemeId: result.schemeId as string })}
                  />
                </Card>
              ) : null}

              <Card style={styles.card}>
                <AppText variant="overline" style={styles.label}>
                  WHERE TO SEEK OFFICIAL ASSISTANCE
                </AppText>
                {result.officialAssistance.map((channel, index) => (
                  <Pressable
                    key={index}
                    onPress={() => { if (channel.url) void Linking.openURL(channel.url as string); }}
                    accessibilityRole={channel.url ? 'button' : undefined}
                    style={[styles.channelRow, channel.url && styles.channelLink]}
                  >
                    <Ionicons name="shield-checkmark-outline" size={17} color={colors.primary} />
                    <View style={styles.channelText}>
                      <AppText variant="smallBold" style={styles.bodyText}>{channel.label}</AppText>
                      <AppText variant="caption" style={styles.hint}>{channel.detail}</AppText>
                    </View>
                    {channel.url ? <Ionicons name="open-outline" size={15} color={colors.primary} /> : null}
                  </Pressable>
                ))}
              </Card>

              <AppText variant="caption" style={styles.disclaimer}>{result.disclaimer}</AppText>
            </>
          )}
        </>
      ) : null}

      <Card style={styles.card}>
        <AppText variant="overline" style={styles.label}>
          PAST ANALYSES
        </AppText>
        {loadingHistory ? (
          <LoadingState label="Loading your analyses" />
        ) : history.length === 0 ? (
          <AppText variant="small" style={styles.hint}>
            No analyses yet. Paste a rejection reason or upload a notice above.
          </AppText>
        ) : (
          history.map((item) => (
            <View key={item.id} style={styles.historyRow}>
              <Pressable onPress={() => void openHistory(item.id)} style={styles.historyMain}>
                <AppText variant="smallBold" style={styles.bodyText}>
                  {item.schemeTitle ?? 'Rejection analysis'} · {formatDate(item.createdAt)}
                </AppText>
                <AppText variant="caption" style={styles.hint} numberOfLines={2}>
                  {item.confirmedCount} confirmed · {item.possibleCount} possible — {item.summary}
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => void removeHistory(item.id)}
                accessibilityRole="button"
                accessibilityLabel="Delete analysis"
                hitSlop={8}
                style={styles.historyDelete}
              >
                <Ionicons name="trash-outline" size={17} color={colors.saffronDark} />
              </Pressable>
            </View>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  card: { padding: spacing.lg, gap: spacing.md },
  label: { color: colors.textMuted },
  hint: { color: colors.textMuted },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginVertical: spacing.xs },
  pickedRow: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: colors.surfaceAlt, borderRadius: radii.md, padding: spacing.sm },
  pickedName: { color: colors.text, flex: 1 },
  section: { gap: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { color: colors.text, flex: 1 },
  bodyText: { color: colors.textSecondary },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  quote: { backgroundColor: colors.surfaceAlt, borderRadius: radii.md, padding: spacing.sm, gap: 4 },
  quoteText: { color: colors.text, fontStyle: 'italic' },
  actionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: colors.primarySoft, borderRadius: radii.md, padding: spacing.sm },
  actionText: { color: colors.primaryDark, flex: 1 },
  suggested: { color: colors.warning },
  stepRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  stepNumber: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  stepNumberText: { color: colors.primary },
  stepText: { color: colors.text, flex: 1 },
  channelRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, paddingVertical: 6 },
  channelLink: { opacity: 1 },
  channelText: { flex: 1, gap: 2 },
  disclaimer: { color: colors.textMuted },
  historyRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: spacing.sm },
  historyMain: { flex: 1, gap: 2 },
  historyDelete: { padding: 6 },
});
