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
import { CheckboxRow } from '../../components/ui/CheckboxRow';
import { InputField } from '../../components/ui/InputField';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { Dialog } from '../../components/ui/Dialog';
import { LoadingState } from '../../components/ui/States';
import { autofillApi, type AutofillDraft, type AutofillField } from '../../services/autofillApi';
import { schemeApi } from '../../services/schemeApi';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

function sourceBadge(field: AutofillField): { label: string; tone: BadgeTone; icon: keyof typeof Ionicons.glyphMap } {
  if (field.confidence === 'attention') {
    return { label: 'Check document', tone: 'warning', icon: 'alert-circle-outline' };
  }
  if (field.source === 'portfolio') {
    return { label: 'My Portfolio', tone: 'primary', icon: 'person-outline' };
  }
  if (field.source === 'document') {
    return {
      label: field.source_detail ? `Doc · ${field.source_detail}` : 'Verified document',
      tone: 'gold',
      icon: 'document-text-outline',
    };
  }
  if (field.source === 'user') {
    return { label: 'You entered', tone: 'navy', icon: 'create-outline' };
  }
  return { label: 'Needs input', tone: 'saffron', icon: 'add-circle-outline' };
}

function computeOverrides(draft: AutofillDraft, values: Record<string, string>): Record<string, string> {
  const overrides: Record<string, string> = {};
  for (const field of draft.fields) {
    const value = (values[field.key] ?? '').trim();
    if (value !== field.value) overrides[field.key] = value;
  }
  return overrides;
}

/** Feature 8: consent-based smart autofill for a reviewable sample application draft. */
export default function ApplicationAutofillScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const presetSchemeId: string | undefined = route.params?.schemeId;

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [schemeId, setSchemeId] = useState(presetSchemeId ?? '');
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [draft, setDraft] = useState<AutofillDraft | null>(null);
  const [values, setValues] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let alive = true;
    schemeApi
      .list({})
      .then((res) => {
        if (alive) setSchemes(res.items);
      })
      .catch(() => {
        if (alive) setError('Could not load the scheme list. Check your connection.');
      });
    return () => {
      alive = false;
    };
  }, []);

  const loadExisting = useCallback(async (id: string) => {
    setLoading(true);
    setError(null);
    setBanner(null);
    try {
      const existing = await autofillApi.get(id);
      setDraft(existing);
      setConsent(true);
      setValues(Object.fromEntries(existing.fields.map((f) => [f.key, f.value])));
    } catch {
      setDraft(null);
      setValues({});
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (presetSchemeId) void loadExisting(presetSchemeId);
  }, [presetSchemeId, loadExisting]);

  const applyDraft = (next: AutofillDraft) => {
    setDraft(next);
    setValues(Object.fromEntries(next.fields.map((f) => [f.key, f.value])));
  };

  const prepare = async () => {
    if (!schemeId) return;
    if (!consent) {
      setConsentError('Please agree before reusing your details for a draft.');
      return;
    }
    setConsentError(null);
    setBusy(true);
    setError(null);
    setBanner(null);
    try {
      const next = await autofillApi.prepare(schemeId, true);
      applyDraft(next);
    } catch (e) {
      setError(errorMessage(e, 'Could not prepare the autofilled draft.'));
    } finally {
      setBusy(false);
    }
  };

  const saveChanges = async () => {
    if (!draft) return;
    const overrides = computeOverrides(draft, values);
    setBusy(true);
    setError(null);
    try {
      const next = Object.keys(overrides).length
        ? await autofillApi.saveOverrides(draft.scheme_id, overrides)
        : await autofillApi.get(draft.scheme_id);
      applyDraft(next);
      setBanner('Your edits are saved in this sample draft. Nothing has been submitted.');
    } catch (e) {
      setError(errorMessage(e, 'Could not save your edits.'));
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!draft) return;
    setConfirmApprove(false);
    setBusy(true);
    setError(null);
    try {
      const overrides = computeOverrides(draft, values);
      if (Object.keys(overrides).length) {
        await autofillApi.saveOverrides(draft.scheme_id, overrides);
      }
      const next = await autofillApi.approve(draft.scheme_id, true);
      applyDraft(next);
      setBanner(
        'Sample draft approved for your review. Copy these verified details into the official portal — ' +
        'Scheme Saathi does not submit applications for you.',
      );
    } catch (e) {
      setError(errorMessage(e, 'Could not approve this draft.'));
    } finally {
      setBusy(false);
    }
  };

  const removeDraft = async () => {
    if (!draft) return;
    setConfirmDelete(false);
    setBusy(true);
    try {
      await autofillApi.remove(draft.scheme_id);
      setDraft(null);
      setValues({});
      setBanner('Sample draft deleted.');
    } catch (e) {
      setError(errorMessage(e, 'Could not delete this draft.'));
    } finally {
      setBusy(false);
    }
  };

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );
  const selectedScheme = schemes.find((s) => s.id === schemeId);
  const hasEdits = draft ? Object.keys(computeOverrides(draft, values)).length > 0 : false;
  const docSummary = draft?.documents.summary;

  return (
    <Screen scroll maxWidth={820} contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Prepare application"
        subtitle="Smart autofill from your portfolio & verified vault"
      />

      <StatusBanner
        tone="info"
        message="SIMULATED SAMPLE DRAFT — built from your consented portfolio and verified documents. Nothing is submitted to a government portal."
      />

      <Card style={styles.card}>
        <AppText variant="overline" style={styles.label}>
          SCHEME
        </AppText>
        {schemeOptions.length > 0 ? (
          <SelectField
            label="Choose a scheme"
            value={schemeId}
            options={schemeOptions}
            onChange={(value) => {
              setSchemeId(value);
              setBanner(null);
              setError(null);
              void loadExisting(value);
            }}
            placeholder="Select a scheme"
          />
        ) : (
          <LoadingState label="Loading schemes" />
        )}
        {selectedScheme && !draft ? (
          <AppText variant="caption" style={styles.hint}>
            {selectedScheme.officialSourceLabel} · Confirm current rules on the official portal.
          </AppText>
        ) : null}
        {!draft ? (
          <View style={styles.consentBlock}>
            <CheckboxRow checked={consent} onChange={(next) => { setConsent(next); if (next) setConsentError(null); }} error={consentError ?? undefined}>
              I agree to reuse my saved portfolio details and details read from my verified documents
              to prepare a sample application draft for review. I will review every field before using it.
            </CheckboxRow>
            <Button
              title="Prepare sample draft"
              icon="sparkles-outline"
              onPress={() => void prepare()}
              loading={busy}
              disabled={!schemeId}
              fullWidth
            />
          </View>
        ) : null}
      </Card>

      {loading ? <LoadingState label="Loading your sample draft" /> : null}
      {error ? <StatusBanner tone="error" message={error} /> : null}
      {banner ? <StatusBanner tone="success" message={banner} /> : null}

      {draft && !loading ? (
        <>
          <Card style={styles.card}>
            <View style={styles.draftHead}>
              <AppText variant="heading" style={styles.draftTitle}>
                {draft.scheme_title}
              </AppText>
              <Badge
                label={draft.status === 'approved' ? 'Reviewed & approved' : 'Draft'}
                tone={draft.status === 'approved' ? 'success' : 'gold'}
                icon={draft.status === 'approved' ? 'checkmark-circle' : 'create-outline'}
              />
            </View>
            <View style={styles.summaryRow}>
              <Badge label={`${draft.summary.filled} of ${draft.summary.total} filled`} tone="primary" icon="checkbox-outline" />
              <Badge label={`${draft.summary.needs_review} to check`} tone="warning" />
              <Badge label={`${draft.summary.required_missing} required missing`} tone={draft.summary.required_missing ? 'danger' : 'success'} />
            </View>
            <AppText variant="caption" style={styles.hint}>
              {draft.notice}
            </AppText>
          </Card>

          <Card style={styles.card}>
            <View style={styles.sectionHead}>
              <AppText variant="overline" style={styles.label}>
                PREFILLED FIELDS — REVIEW & EDIT
              </AppText>
              <Badge label="SIMULATED" tone="gold" />
            </View>
            <View style={styles.fields}>
              {draft.fields.map((field) => {
                const badge = sourceBadge(field);
                return (
                  <View key={field.key} style={styles.fieldBlock}>
                    <View style={styles.fieldHead}>
                      <AppText variant="smallMedium" style={styles.fieldLabel}>
                        {field.label}
                        {field.required ? <AppText variant="smallBold" style={styles.required}> *</AppText> : null}
                      </AppText>
                      <Badge label={badge.label} tone={badge.tone} icon={badge.icon} />
                    </View>
                    <InputField
                      value={values[field.key] ?? ''}
                      onChangeText={(text) => setValues((prev) => ({ ...prev, [field.key]: text }))}
                      placeholder={field.required ? 'Enter this detail' : 'Optional'}
                      editable={field.editable && !busy}
                    />
                    {field.reason ? (
                      <AppText variant="caption" style={styles.reason}>
                        {field.reason}
                      </AppText>
                    ) : null}
                  </View>
                );
              })}
            </View>
            <View style={styles.fieldActions}>
              <Button
                title="Save my edits"
                icon="save-outline"
                variant="secondary"
                onPress={() => void saveChanges()}
                loading={busy}
                disabled={!hasEdits}
              />
              <TextButton
                title="Refresh from sources"
                icon="refresh-outline"
                onPress={() => void prepare()}
              />
            </View>
          </Card>

          <Card style={styles.card}>
            <AppText variant="overline" style={styles.label}>
              DOCUMENT READINESS
            </AppText>
            <View style={styles.summaryRow}>
              <Badge label={`${docSummary?.satisfied ?? 0} ready`} tone="success" />
              <Badge label={`${docSummary?.needs_attention ?? 0} need attention`} tone="warning" />
              <Badge label={`${docSummary?.missing ?? 0} missing`} tone="danger" />
              {docSummary && docSummary.manual_review > 0 ? (
                <Badge label={`${docSummary.manual_review} manual`} tone="primary" />
              ) : null}
            </View>
            <TextButton
              title="Review document checklist"
              icon="clipboard-outline"
              onPress={() => navigation.navigate('DocumentChecker', { schemeId: draft.scheme_id })}
            />
          </Card>

          {draft.official_url ? (
            <Button
              title="Open official scheme portal"
              icon="open-outline"
              variant="gold"
              fullWidth
              size="large"
              onPress={() => void Linking.openURL(draft.official_url as string)}
            />
          ) : null}

          {draft.status !== 'approved' ? (
            <Button
              title="Approve my reviewed draft"
              icon="checkmark-circle-outline"
              fullWidth
              size="large"
              loading={busy}
              onPress={() => setConfirmApprove(true)}
            />
          ) : (
            <View style={styles.approvedBox}>
              <Ionicons name="shield-checkmark-outline" size={18} color={colors.success} />
              <AppText variant="smallMedium" style={styles.approvedText}>
                You approved this sample draft. Use it as a checklist when filling the official portal.
              </AppText>
            </View>
          )}

          <AppText variant="caption" style={styles.disclaimer}>
            {draft.disclaimer} Autofill marks every field's source and never autofills from expired
            or mismatched documents. No OTPs, portal passwords or banking PINs are requested.
          </AppText>

          <Pressable
            onPress={() => setConfirmDelete(true)}
            accessibilityRole="button"
            style={styles.deleteRow}
          >
            <Ionicons name="trash-outline" size={16} color={colors.saffronDark} />
            <AppText variant="smallBold" style={styles.deleteText}>
              Delete this sample draft
            </AppText>
          </Pressable>
        </>
      ) : null}

      <Dialog
        visible={confirmApprove}
        onClose={() => setConfirmApprove(false)}
        title="Approve your reviewed draft?"
        description="Confirm that you have checked every field. This only marks the sample draft as reviewed on your device — Scheme Saathi will NOT submit anything to a government portal."
        confirmLabel="I have reviewed it"
        icon="shield-checkmark-outline"
        onConfirm={() => void approve()}
      />
      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this sample draft?"
        description="Your portfolio and vault documents are not affected. You can prepare a new draft anytime."
        confirmLabel="Delete draft"
        tone="danger"
        onConfirm={() => void removeDraft()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  card: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  label: { color: colors.textMuted },
  hint: { color: colors.textMuted },
  consentBlock: { gap: spacing.md },
  draftHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  draftTitle: { color: colors.text, flex: 1 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  fields: { gap: spacing.md },
  fieldBlock: { gap: 6 },
  fieldHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  fieldLabel: { color: colors.text, flex: 1 },
  required: { color: colors.danger },
  reason: { color: colors.warning },
  fieldActions: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.md },
  approvedBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.successSoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  approvedText: { color: colors.success, flex: 1 },
  disclaimer: { color: colors.textMuted },
  deleteRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: spacing.sm },
  deleteText: { color: colors.saffronDark },
});
