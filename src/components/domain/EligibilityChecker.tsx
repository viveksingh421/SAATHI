/**
 * Smart eligibility checker: pick a scheme, evaluate against the consent-gated portfolio,
 * show each individual condition and explain exactly which requirement failed.
 * The result is explicitly labelled as an indicative prediction, never an official decision.
 */
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Button } from '../ui/Button';
import { Badge, type BadgeTone } from '../ui/Badge';
import { SelectField } from '../ui/SelectField';
import { AppText } from '../ui/Text';
import { AssistantSourceList } from './AssistantSourceList';
import { checkEligibility } from '../../services/assistantApi';
import { schemeCatalogue } from '../../data/schemes';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { EligibilityCondition, EligibilityResult } from '../../types/models';

const options = schemeCatalogue.map((s) => ({ value: s.id, label: s.shortTitle }));

const verdictTone: Record<EligibilityResult['verdict'], BadgeTone> = {
  potentially_eligible: 'success',
  not_eligible: 'danger',
  more_information_required: 'warning',
};

const conditionMeta: Record<EligibilityCondition['status'], { icon: keyof typeof Ionicons.glyphMap; color: string; bg: string }> = {
  satisfied: { icon: 'checkmark-circle', color: colors.success, bg: colors.successSoft },
  not_satisfied: { icon: 'close-circle', color: colors.danger, bg: colors.dangerSoft },
  unknown: { icon: 'help-circle', color: colors.warning, bg: colors.warningSoft },
};

export function EligibilityChecker({
  language,
  initialSchemeId,
}: {
  language: string;
  initialSchemeId?: string | null;
}) {
  const [schemeId, setSchemeId] = useState(initialSchemeId ?? schemeCatalogue[0]?.id ?? '');
  const [result, setResult] = useState<EligibilityResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialSchemeId) setSchemeId(initialSchemeId);
  }, [initialSchemeId]);

  const run = useCallback(async () => {
    if (!schemeId) return;
    setLoading(true);
    setError(null);
    try {
      const response = await checkEligibility(schemeId, language);
      setResult(response.eligibility);
    } catch {
      setError('Could not check eligibility. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [schemeId, language]);

  // Re-evaluate when the user switches language so labels/explanations stay in that language.
  useEffect(() => {
    if (result) void run();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.intro}>
        <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
        <AppText variant="small" style={styles.introText}>
          Select a scheme and check it against the information in your portfolio. Each verified condition is shown
          separately so you can see exactly why a result appeared.
        </AppText>
      </View>

      <SelectField label="Scheme" value={schemeId} options={options} onChange={(value) => { setSchemeId(value); setResult(null); }} />
      <Button
        title={loading ? 'Checking…' : 'Check my eligibility'}
        onPress={() => void run()}
        loading={loading}
        disabled={!schemeId}
        icon="sparkles-outline"
        fullWidth
        style={styles.button}
      />
      {error ? (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle-outline" size={15} color={colors.danger} />
          <AppText variant="small" style={styles.errorText}>{error}</AppText>
        </View>
      ) : null}
      {loading ? <ActivityIndicator color={colors.primary} style={styles.loader} /> : null}

      {result ? (
        <View style={styles.result}>
          <View style={styles.resultHeader}>
            <AppText variant="heading" style={styles.resultTitle}>{result.schemeTitle}</AppText>
            <Badge label={result.verdictLabel} tone={verdictTone[result.verdict]} icon="information-circle-outline" />
          </View>

          <View style={styles.disclaimerBox}>
            <Ionicons name="information-circle-outline" size={16} color={colors.warning} />
            <AppText variant="caption" style={styles.disclaimerText}>{result.disclaimer}</AppText>
          </View>

          {!result.matchingEnabled ? (
            <View style={styles.notice}>
              <Ionicons name="lock-closed-outline" size={15} color={colors.primary} />
              <AppText variant="caption" style={styles.noticeText}>
                Scheme matching consent is off. Enable it and complete your portfolio to check all conditions.
              </AppText>
            </View>
          ) : null}

          {result.failedConditions.length ? (
            <View style={styles.failedBox}>
              <AppText variant="smallBold" style={styles.failedTitle}>Requirements not satisfied</AppText>
              <AppText variant="caption" style={styles.failedBody}>{result.failedConditions.join(' · ')}</AppText>
            </View>
          ) : null}

          <AppText variant="smallBold" style={styles.sectionTitle}>
            Individual eligibility conditions ({result.conditions.length})
          </AppText>
          {result.conditions.map((condition) => {
            const meta = conditionMeta[condition.status];
            return (
              <View key={condition.key} style={[styles.condition, { backgroundColor: meta.bg }]}>
                <Ionicons name={meta.icon} size={18} color={meta.color} style={styles.conditionIcon} />
                <View style={styles.conditionBody}>
                  <View style={styles.conditionHead}>
                    <AppText variant="smallBold" style={styles.conditionLabel}>{condition.label}</AppText>
                    <Badge label={condition.statusLabel} tone={condition.status === 'not_satisfied' ? 'danger' : condition.status === 'unknown' ? 'warning' : 'success'} />
                  </View>
                  <AppText variant="caption" style={styles.conditionReq}>Requirement: {condition.requirement}</AppText>
                  <AppText variant="caption" style={styles.conditionReq}>Your information: {condition.userValue}</AppText>
                  <AppText variant="caption" style={styles.conditionExplain}>{condition.explanation}</AppText>
                </View>
              </View>
            );
          })}

          {result.missingInformation.length ? (
            <View style={styles.missingBox}>
              <AppText variant="smallBold" style={styles.sectionTitle}>Information still needed</AppText>
              <AppText variant="caption" style={styles.missingText}>{result.missingInformation.join(' · ')}</AppText>
            </View>
          ) : null}

          {result.cautions.length ? (
            <View style={styles.cautions}>
              {result.cautions.map((caution, index) => (
                <View key={`${index}`} style={styles.cautionRow}>
                  <Ionicons name="warning-outline" size={13} color={colors.warning} />
                  <AppText variant="caption" style={styles.cautionText}>{caution}</AppText>
                </View>
              ))}
            </View>
          ) : null}

          <AppText variant="smallBold" style={styles.sectionTitle}>Documents in the verified record</AppText>
          <View style={styles.documents}>
            {result.documentsRequired.map((doc) => (
              <View key={doc} style={styles.documentRow}>
                <Ionicons name="document-outline" size={13} color={colors.textSecondary} />
                <AppText variant="caption" style={styles.documentText}>{doc}</AppText>
              </View>
            ))}
          </View>

          <AssistantSourceList sources={result.sources} />
          {result.officialUrl ? (
            <Pressable onPress={() => Linking.openURL(result.officialUrl)} style={({ pressed }) => [styles.official, pressed && { opacity: 0.7 }]}>
              <Ionicons name="open-outline" size={15} color={colors.primary} />
              <AppText variant="smallMedium" style={styles.officialText}>Open official portal for the final decision</AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.md },
  intro: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  introText: { color: colors.textSecondary, flex: 1 },
  button: { marginTop: spacing.xs },
  loader: { paddingVertical: spacing.md },
  errorRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  errorText: { color: colors.danger, flex: 1 },
  result: { gap: spacing.md },
  resultHeader: { gap: spacing.sm },
  resultTitle: { color: colors.secondary },
  disclaimerBox: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: colors.warningSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  disclaimerText: { color: colors.textSecondary, flex: 1 },
  notice: { flexDirection: 'row', gap: 8, alignItems: 'center', backgroundColor: colors.infoSoft, padding: spacing.md, borderRadius: radii.md },
  noticeText: { color: colors.textSecondary, flex: 1 },
  failedBox: { backgroundColor: colors.dangerSoft, borderRadius: radii.md, padding: spacing.md, gap: 4 },
  failedTitle: { color: colors.danger },
  failedBody: { color: colors.textSecondary },
  sectionTitle: { color: colors.secondary, marginTop: spacing.xs },
  condition: { flexDirection: 'row', gap: spacing.sm, padding: spacing.md, borderRadius: radii.md },
  conditionIcon: { marginTop: 2 },
  conditionBody: { flex: 1, gap: 3 },
  conditionHead: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  conditionLabel: { color: colors.text },
  conditionReq: { color: colors.textSecondary },
  conditionExplain: { color: colors.text },
  missingBox: { gap: 4 },
  missingText: { color: colors.textSecondary },
  cautions: { gap: 6 },
  cautionRow: { flexDirection: 'row', gap: 6, alignItems: 'flex-start' },
  cautionText: { color: colors.textSecondary, flex: 1 },
  documents: { gap: 5 },
  documentRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  documentText: { color: colors.textSecondary, flex: 1 },
  official: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  officialText: { color: colors.primary, flex: 1 },
});
