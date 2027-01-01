import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRoute } from '@react-navigation/native';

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
import { EmptyState, LoadingState } from '../../components/ui/States';
import { schemeApi } from '../../services/schemeApi';
import {
  grievanceApi,
  type DelayAssessment,
  type DraftType,
  type GrievanceCase,
  type GrievanceDraft,
  type GrievanceDraftSummary,
  type GrievanceStage,
  type OfficialChannel,
  type SampleTimeline,
} from '../../services/grievanceApi';
import { errorMessage } from '../../hooks/usePortfolio';
import type { Scheme } from '../../types/models';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const stageOptions: SelectOption[] = [
  { value: 'submitted', label: 'Submitted' },
  { value: 'under_review', label: 'Under review' },
  { value: 'documents_required', label: 'Additional documents required' },
  { value: 'payment_processing', label: 'Payment processing' },
  { value: 'approved', label: 'Approved' },
  { value: 'payment_completed', label: 'Payment completed' },
  { value: 'rejected', label: 'Rejected' },
];

const statusMeta: Record<DelayAssessment['status'], { label: string; tone: BadgeTone }> = {
  closed: { label: 'Case closed', tone: 'neutral' },
  no_timeline: { label: 'No indicative timeline', tone: 'neutral' },
  within_expected: { label: 'Within indicative window', tone: 'success' },
  may_be_delayed: { label: 'May be delayed (indicative)', tone: 'warning' },
  delayed_against_timeline: { label: 'Beyond indicative timeline', tone: 'danger' },
};

function formatDate(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(`${iso}T00:00:00`);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Feature 10: indicative delay check, official channels and user-approved grievance drafts. */
export default function GrievanceAssistanceScreen() {
  const route = useRoute<any>();
  const presetSchemeId: string | undefined = route.params?.schemeId;
  const presetReference: string | undefined = route.params?.applicationReference;
  const presetSubmittedOn: string | undefined = route.params?.submittedOn;
  const presetStage: string | undefined = route.params?.stage;

  const [schemes, setSchemes] = useState<Scheme[]>([]);
  const [timelines, setTimelines] = useState<SampleTimeline[]>([]);
  const [schemeId, setSchemeId] = useState<string>(presetSchemeId ?? '');
  const [reference, setReference] = useState<string>(presetReference ?? '');
  const [submittedOn, setSubmittedOn] = useState<string>(presetSubmittedOn ?? '');
  const [stage, setStage] = useState<string>(presetStage ?? 'under_review');
  const [officialDays, setOfficialDays] = useState<string>('');
  const [officialNote, setOfficialNote] = useState<string>('');
  const [extraDetails, setExtraDetails] = useState<string>('');
  const [citizenName, setCitizenName] = useState<string>('');

  const [assessment, setAssessment] = useState<DelayAssessment | null>(null);
  const [draft, setDraft] = useState<GrievanceDraft | null>(null);
  const [draftSubject, setDraftSubject] = useState<string>('');
  const [draftBody, setDraftBody] = useState<string>('');
  const [acknowledged, setAcknowledged] = useState<boolean>(false);
  const [draftsList, setDraftsList] = useState<GrievanceDraftSummary[]>([]);

  const [busy, setBusy] = useState<'check' | 'follow_up' | 'grievance' | 'save' | 'approve' | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const loadDrafts = useCallback(async () => {
    try {
      const res = await grievanceApi.listDrafts();
      setDraftsList(res.items);
    } catch {
      setDraftsList([]);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const [schemeRes, timelineRes] = await Promise.all([
          schemeApi.list({}),
          grievanceApi.timelines(),
        ]);
        if (!active) return;
        setSchemes(schemeRes.items);
        setTimelines(timelineRes.items);
        setNotice(timelineRes.notice);
      } catch (e) {
        if (active) setError(errorMessage(e, 'Could not load scheme timelines.'));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    void loadDrafts();
    return () => { active = false; };
  }, [loadDrafts]);

  const schemeOptions: SelectOption[] = useMemo(
    () => schemes.map((s) => ({ value: s.id, label: s.shortTitle || s.title })),
    [schemes],
  );

  const selectedSample = useMemo(
    () => timelines.find((t) => t.schemeId === schemeId) ?? null,
    [timelines, schemeId],
  );

  const buildCase = (): GrievanceCase | string => {
    if (!schemeId) return 'Choose the scheme you applied for.';
    if (!ISO_DATE.test(submittedOn)) return 'Enter your submission date as YYYY-MM-DD.';
    const parsed = new Date(`${submittedOn}T00:00:00`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== submittedOn) {
      return 'Enter a valid submission date.';
    }
    const today = new Date().toISOString().slice(0, 10);
    if (submittedOn > today) return 'Submission date cannot be in the future.';
    const trimmedDays = officialDays.trim();
    let days: number | null = null;
    if (trimmedDays) {
      days = Number(trimmedDays);
      if (!Number.isInteger(days) || days < 1 || days > 730) {
        return 'Official expected days must be a whole number from 1 to 730.';
      }
    }
    return {
      scheme_id: schemeId,
      application_reference: reference.trim() || null,
      submitted_on: submittedOn,
      stage: stage as GrievanceStage,
      official_expected_days: days,
      official_source_note: officialNote.trim() || null,
    };
  };

  const applyDraft = (loaded: GrievanceDraft) => {
    setDraft(loaded);
    setDraftSubject(loaded.subject);
    setDraftBody(loaded.body);
    setAcknowledged(false);
    setAssessment(loaded.assessment);
    setNotice(loaded.notice);
  };

  const runCheck = async () => {
    const caseData = buildCase();
    if (typeof caseData === 'string') {
      setError(caseData);
      return;
    }
    setBusy('check');
    setError(null);
    try {
      setAssessment(await grievanceApi.checkDelay(caseData));
    } catch (e) {
      setError(errorMessage(e, 'Could not check the timeline. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const makeDraft = async (draftType: DraftType) => {
    const caseData = buildCase();
    if (typeof caseData === 'string') {
      setError(caseData);
      return;
    }
    setBusy(draftType);
    setError(null);
    try {
      const created = await grievanceApi.generateDraft({
        case: caseData,
        draft_type: draftType,
        citizen_name: citizenName.trim() || null,
        extra_details: extraDetails.trim() || null,
      });
      applyDraft(created);
      void loadDrafts();
    } catch (e) {
      setError(errorMessage(e, 'Could not prepare the draft. Please try again.'));
    } finally {
      setBusy(null);
    }
  };

  const saveDraft = async () => {
    if (!draft) return;
    setBusy('save');
    setError(null);
    try {
      applyDraft(await grievanceApi.updateDraft(draft.id, {
        subject: draftSubject.trim(),
        body: draftBody.trim(),
      }));
      void loadDrafts();
    } catch (e) {
      setError(errorMessage(e, 'Could not save your edits.'));
    } finally {
      setBusy(null);
    }
  };

  const approveDraft = async () => {
    if (!draft) return;
    if (!acknowledged) {
      setError('Please confirm you have reviewed the draft before approving it.');
      return;
    }
    setBusy('approve');
    setError(null);
    try {
      applyDraft(await grievanceApi.approveDraft(draft.id, true));
      void loadDrafts();
    } catch (e) {
      setError(errorMessage(e, 'Could not record your approval.'));
    } finally {
      setBusy(null);
    }
  };

  const openDraft = async (id: string) => {
    setError(null);
    try {
      applyDraft(await grievanceApi.getDraft(id));
    } catch (e) {
      setError(errorMessage(e, 'Could not open this draft.'));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget;
    setDeleteTarget(null);
    try {
      await grievanceApi.deleteDraft(id);
      if (draft?.id === id) setDraft(null);
      void loadDrafts();
    } catch (e) {
      setError(errorMessage(e, 'Could not delete this draft.'));
    }
  };

  const openChannel = async (url: string | null) => {
    if (!url || !url.startsWith('https://')) return;
    try {
      await Linking.openURL(url);
    } catch {
      setError('Could not open the official link on this device.');
    }
  };

  const channels: OfficialChannel[] = draft?.channels ?? assessment?.channels ?? [];
  const statusInfo = assessment ? statusMeta[assessment.status] : null;

  return (
    <Screen scroll contentContainerStyle={styles.content} maxWidth={940}>
      <ScreenHeader
        title="Delay & grievance"
        subtitle="Indicative timeline check and draft preparation"
      />

      <StatusBanner
        tone="info"
        message="SIMULATED DEMO: sample timelines are indicators, not official service levels. Enter the expected period from your own acknowledgement to check against that source. Nothing is submitted automatically — only the scheme authority decides."
      />

      <Card style={styles.card}>
        <AppText variant="overline" style={styles.label}>
          YOUR CASE DETAILS
        </AppText>
        <AppText variant="caption" style={styles.hint}>
          Enter only details you have already confirmed. Never enter OTPs, portal passwords or banking PINs.
        </AppText>

        {loading ? (
          <LoadingState label="Loading schemes" />
        ) : schemeOptions.length > 0 ? (
          <SelectField
            label="Scheme"
            value={schemeId}
            options={schemeOptions}
            onChange={(value) => { setSchemeId(value); setAssessment(null); }}
            placeholder="Choose your scheme"
          />
        ) : (
          <EmptyState
            title="No schemes available"
            description="Scheme details could not be loaded right now."
          />
        )}

        {selectedSample ? (
          <View style={styles.sampleBox}>
            <Badge label="SIMULATED SAMPLE" tone="gold" icon="time-outline" />
            <AppText variant="small" style={styles.sampleText}>
              Indicative {selectedSample.sampleExpectedDays} days · {selectedSample.sampleNote}. Not an official SLA.
            </AppText>
          </View>
        ) : null}

        <InputField
          label="Application reference (optional)"
          value={reference}
          onChangeText={setReference}
          placeholder="Example: NSP-2026-MH-12345"
          autoCapitalize="characters"
        />
        <InputField
          label="Submission date (YYYY-MM-DD)"
          value={submittedOn}
          onChangeText={setSubmittedOn}
          placeholder="2026-10-13"
          keyboardType="numbers-and-punctuation"
          autoCapitalize="none"
        />
        <SelectField
          label="Current stage shown"
          value={stage}
          options={stageOptions}
          onChange={(value) => { setStage(value); setAssessment(null); }}
        />
        <InputField
          label="Official expected days (optional)"
          value={officialDays}
          onChangeText={setOfficialDays}
          placeholder="From your acknowledgement slip or portal"
          keyboardType="number-pad"
          hint="If provided, your value replaces the simulated sample for this check."
        />
        <InputField
          label="Source of that timeline (optional)"
          value={officialNote}
          onChangeText={setOfficialNote}
          placeholder="Example: Acknowledgement slip says 90 days"
          maxLength={200}
        />
        <InputField
          label="Your name for the draft (optional)"
          value={citizenName}
          onChangeText={setCitizenName}
          placeholder="Full name as on your application"
          maxLength={100}
        />
        <InputField
          label="Extra details to include (optional)"
          value={extraDetails}
          onChangeText={setExtraDetails}
          placeholder="Example: Institution verification has not moved since December."
          multiline
          numberOfLines={3}
          inputStyle={styles.multilineShort}
          maxLength={600}
        />

        <Button
          title="Check for possible delay"
          icon="time-outline"
          onPress={() => void runCheck()}
          loading={busy === 'check'}
          fullWidth
        />
      </Card>

      {error ? <StatusBanner tone="error" message={error} /> : null}

      {assessment ? (
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="heading" style={styles.sectionTitle}>
              Timeline check
            </AppText>
            {statusInfo ? <Badge label={statusInfo.label} tone={statusInfo.tone} /> : null}
          </View>
          <View style={styles.badgeRow}>
            {assessment.basis === 'user_supplied_official' ? (
              <Badge label="YOUR OFFICIAL TIMELINE" tone="success" icon="document-text-outline" />
            ) : assessment.simulated ? (
              <Badge label="SIMULATED INDICATOR" tone="warning" icon="flask-outline" />
            ) : null}
            <Badge label="NOT AN OFFICIAL FINDING" tone="neutral" />
          </View>
          <AppText variant="small" style={styles.bodyText}>
            {assessment.explanation}
          </AppText>
          <View style={styles.facts}>
            <AppText variant="caption" style={styles.hint}>
              {assessment.daysElapsed} day(s) elapsed
            </AppText>
            <AppText variant="caption" style={styles.hint}>
              {assessment.expectedDays ? `Indicative: ${assessment.expectedDays} day(s)` : 'No expected period'}
            </AppText>
            <AppText variant="caption" style={styles.hint}>
              Expected by: {formatDate(assessment.expectedBy)}
            </AppText>
            {assessment.daysOverdue > 0 ? (
              <AppText variant="caption" style={styles.hint}>
                Past indicative date: {assessment.daysOverdue} day(s)
              </AppText>
            ) : null}
          </View>
          {assessment.notice ? <StatusBanner tone="info" message={assessment.notice} /> : null}
          <AppText variant="smallMedium" style={styles.bodyText}>
            Suggested next step: {assessment.suggestedAction}
          </AppText>

          <View style={styles.divider} />
          <AppText variant="overline" style={styles.label}>
            PREPARE A DRAFT FOR YOUR REVIEW
          </AppText>
          <AppText variant="caption" style={styles.hint}>
            Drafts use only the case facts you entered and official directory details. You must review and submit them yourself.
          </AppText>
          <View style={styles.actions}>
            <Button
              title="Follow-up draft"
              icon="chatbubble-outline"
              variant="secondary"
              onPress={() => void makeDraft('follow_up')}
              loading={busy === 'follow_up'}
              disabled={Boolean(busy)}
              style={styles.action}
            />
            <Button
              title="Grievance draft"
              icon="mail-unread-outline"
              onPress={() => void makeDraft('grievance')}
              loading={busy === 'grievance'}
              disabled={Boolean(busy)}
              style={styles.action}
            />
          </View>
        </Card>
      ) : null}

      {draft ? (
        <Card style={styles.card}>
          <View style={styles.rowBetween}>
            <AppText variant="heading" style={styles.sectionTitle}>
              {draft.draftType === 'follow_up' ? 'Follow-up draft' : 'Grievance draft'}
            </AppText>
            <Badge
              label={draft.status === 'approved' ? 'Approved (not submitted)' : 'Draft'}
              tone={draft.status === 'approved' ? 'success' : 'warning'}
            />
          </View>
          <StatusBanner
            tone="info"
            message="This is a draft for you to edit and approve. Scheme Saathi never submits it to a government portal."
          />

          <InputField
            label="Subject"
            value={draftSubject}
            onChangeText={setDraftSubject}
            maxLength={300}
          />
          <InputField
            label="Message body"
            value={draftBody}
            onChangeText={setDraftBody}
            multiline
            numberOfLines={10}
            inputStyle={styles.multiline}
            maxLength={8000}
          />
          <Button
            title="Save edits"
            icon="save-outline"
            variant="secondary"
            onPress={() => void saveDraft()}
            loading={busy === 'save'}
            fullWidth
          />

          <View style={styles.divider} />
          <CheckboxRow
            checked={acknowledged}
            onChange={setAcknowledged}
            error={undefined}
          >
            I have reviewed this draft, the facts are mine, and I will submit it myself through the official channel.
          </CheckboxRow>
          <Button
            title="Record my approval"
            icon="checkmark-circle-outline"
            onPress={() => void approveDraft()}
            loading={busy === 'approve'}
            disabled={!acknowledged || draft.status === 'approved'}
            fullWidth
          />
          {draft.approvedAt ? (
            <AppText variant="caption" style={styles.hint}>
              Approval recorded {new Date(draft.approvedAt).toLocaleString('en-IN')}. Still not submitted.
            </AppText>
          ) : null}
          <TextButton
            title="Delete this draft"
            icon="trash-outline"
            color={colors.danger}
            onPress={() => setDeleteTarget(draft.id)}
          />
        </Card>
      ) : null}

      {channels.length > 0 ? (
        <Card style={styles.card}>
          <AppText variant="overline" style={styles.label}>
            OFFICIAL CHANNELS FROM THE SCHEME DIRECTORY
          </AppText>
          <AppText variant="caption" style={styles.hint}>
            Only official sources listed in our curated directory. Never share OTPs, passwords or PINs.
          </AppText>
          {channels.map((channel) => (
            <View key={channel.label} style={styles.channel}>
              <View style={styles.channelHead}>
                <Ionicons name="shield-checkmark-outline" size={16} color={colors.primary} />
                <AppText variant="smallBold" style={styles.channelTitle} numberOfLines={2}>
                  {channel.label}
                </AppText>
              </View>
              <AppText variant="caption" style={styles.hint}>
                {channel.detail}
              </AppText>
              {channel.url ? (
                <TextButton
                  title="Open official portal"
                  icon="open-outline"
                  onPress={() => void openChannel(channel.url)}
                />
              ) : null}
            </View>
          ))}
          {(assessment?.disclaimer ?? draft?.disclaimer) ? (
            <StatusBanner tone="info" message={assessment?.disclaimer ?? draft?.disclaimer ?? ''} />
          ) : null}
        </Card>
      ) : null}

      <View style={styles.section}>
        <AppText variant="overline" style={styles.label}>
          SAVED DRAFTS ({draftsList.length})
        </AppText>
        {draftsList.length === 0 ? (
          <Card style={styles.card}>
            <EmptyState
              icon="document-text-outline"
              title="No saved drafts"
              description="Check a timeline above, then prepare a follow-up or grievance draft for your review."
            />
          </Card>
        ) : (
          draftsList.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => void openDraft(item.id)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.draftRow, pressed && { opacity: 0.8 }]}
            >
              <View style={styles.draftIcon}>
                <Ionicons
                  name={item.draftType === 'follow_up' ? 'chatbubble-outline' : 'mail-unread-outline'}
                  size={18}
                  color={colors.primary}
                />
              </View>
              <View style={styles.draftText}>
                <AppText variant="smallBold" style={styles.draftTitle} numberOfLines={1}>
                  {item.subject}
                </AppText>
                <AppText variant="caption" style={styles.hint} numberOfLines={1}>
                  {item.schemeTitle ?? item.schemeId} · {item.status === 'approved' ? 'Approved (not submitted)' : 'Draft'}
                </AppText>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </Pressable>
          ))
        )}
      </View>

      <Dialog
        visible={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete this draft?"
        description="This removes the saved draft from your device account. It does not affect any application on the official portal."
        confirmLabel="Delete"
        tone="danger"
        icon="trash-outline"
        onConfirm={() => void confirmDelete()}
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
  label: {
    color: colors.textMuted,
    letterSpacing: 1.2,
  },
  sectionTitle: {
    color: colors.text,
    flexShrink: 1,
  },
  hint: {
    color: colors.textMuted,
  },
  bodyText: {
    color: colors.textSecondary,
  },
  sampleBox: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.md,
    padding: spacing.md,
    gap: spacing.xs,
    alignItems: 'flex-start',
  },
  sampleText: {
    color: colors.accentDark,
  },
  multiline: {
    minHeight: 240,
    textAlignVertical: 'top',
  },
  multilineShort: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  action: {
    flex: 1,
  },
  channel: {
    gap: spacing.xs,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    alignItems: 'flex-start',
  },
  channelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  channelTitle: {
    color: colors.text,
    flexShrink: 1,
  },
  section: {
    gap: spacing.sm,
  },
  draftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  draftIcon: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftText: {
    flex: 1,
    gap: 2,
  },
  draftTitle: {
    color: colors.text,
  },
});
