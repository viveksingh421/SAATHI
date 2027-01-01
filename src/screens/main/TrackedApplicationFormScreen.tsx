import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';

import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { InputField } from '../../components/ui/InputField';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { LoadingState } from '../../components/ui/States';
import { schemeApi } from '../../services/schemeApi';
import { trackingApi } from '../../services/trackingApi';
import type { GrievanceStage } from '../../services/grievanceApi';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

const stageOptions: SelectOption[] = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'documents_required', label: 'Documents required' },
  { value: 'payment_processing', label: 'Payment processing' },
  { value: 'approved', label: 'Approved' },
  { value: 'payment_completed', label: 'Payment completed' },
  { value: 'rejected', label: 'Rejected' },
];

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Create or edit a citizen-entered SIMULATED application tracker record. */
export default function TrackedApplicationFormScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const applicationId: string | undefined = route.params?.applicationId;

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [schemeId, setSchemeId] = useState('');
  const [reference, setReference] = useState('');
  const [submittedOn, setSubmittedOn] = useState(new Date().toISOString().slice(0, 10));
  const [stage, setStage] = useState<GrievanceStage>('submitted');
  const [benefitAmount, setBenefitAmount] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [catalogue, existing] = await Promise.all([
          schemeApi.list({}),
          applicationId ? trackingApi.getApplication(applicationId) : Promise.resolve(null),
        ]);
        if (!active) return;
        setSchemes(catalogue.items);
        if (existing) {
          setSchemeId(existing.schemeId);
          setReference(existing.applicationReference);
          setSubmittedOn(existing.submittedOn);
          setStage(existing.stage);
          setBenefitAmount(existing.benefitAmount ?? '');
          setNotes(existing.notes ?? '');
        }
      } catch (e) {
        if (active) setError(errorMessage(e, 'Could not load the form.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [applicationId]);

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );

  const save = async () => {
    if (!schemeId) { setError('Choose a scheme first.'); return; }
    if (reference.trim().length < 3) { setError('Enter the application reference from your acknowledgement.'); return; }
    if (!ISO_DATE.test(submittedOn)) { setError('Enter the submission date as YYYY-MM-DD.'); return; }
    const today = new Date().toISOString().slice(0, 10);
    if (submittedOn > today) { setError('Submission date cannot be in the future.'); return; }
    setSaving(true);
    setError(null);
    try {
      const payload = {
        scheme_id: schemeId,
        application_reference: reference.trim(),
        submitted_on: submittedOn,
        stage,
        benefit_amount: benefitAmount.trim() || null,
        notes: notes.trim() || null,
      };
      if (applicationId) await trackingApi.updateApplication(applicationId, payload);
      else await trackingApi.createApplication(payload);
      navigation.goBack();
    } catch (e) {
      setError(errorMessage(e, 'Could not save this record.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen scroll maxWidth={760} contentContainerStyle={styles.content}>
      <ScreenHeader
        title={applicationId ? 'Update application' : 'Add application'}
        subtitle="Citizen-entered demo tracker"
      />

      <StatusBanner
        tone="info"
        message="SIMULATED TRACKER: you enter the reference, date and stage you see on your own acknowledgement or portal. Nothing is fetched from a government database, and only you can see this record."
      />
      {error ? <StatusBanner tone="error" message={error} /> : null}

      {loading ? (
        <LoadingState label="Loading form" />
      ) : (
        <Card style={styles.card}>
          <SelectField
            label="Scheme"
            value={schemeId}
            options={schemeOptions}
            onChange={setSchemeId}
            placeholder="Choose the scheme you applied for"
          />
          <InputField
            label="Application reference"
            value={reference}
            onChangeText={setReference}
            placeholder="Example: NSP-2026-MH-12345"
            autoCapitalize="characters"
          />
          <InputField
            label="Submission date (YYYY-MM-DD)"
            value={submittedOn}
            onChangeText={setSubmittedOn}
            placeholder="2026-12-02"
            keyboardType="numbers-and-punctuation"
            autoCapitalize="none"
          />
          <SelectField
            label="Stage shown on your portal"
            value={stage}
            options={stageOptions}
            onChange={(value) => setStage(value as GrievanceStage)}
          />
          <InputField
            label="Expected benefit (optional)"
            value={benefitAmount}
            onChangeText={setBenefitAmount}
            placeholder="Example: Up to ₹50,000"
            maxLength={80}
          />
          <InputField
            label="Personal notes (optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="Example: Institution verification pending"
            multiline
            numberOfLines={3}
            inputStyle={styles.multiline}
            maxLength={600}
          />
          <AppText variant="caption" style={styles.hint}>
            Never enter OTPs, portal passwords, banking PINs or Aadhaar numbers.
          </AppText>
          <Button
            title={applicationId ? 'Save changes' : 'Add to tracker'}
            icon="checkmark-outline"
            onPress={() => void save()}
            loading={saving}
            fullWidth
          />
        </Card>
      )}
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
  hint: {
    color: colors.textMuted,
  },
  multiline: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
});
