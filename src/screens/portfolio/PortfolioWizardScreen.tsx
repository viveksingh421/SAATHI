import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AuthLayout } from '../../components/ui/AuthLayout';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { StatusBanner } from '../../components/ui/StatusBanner';
import { AppText } from '../../components/ui/Text';
import { PortfolioField } from '../../components/portfolio/PortfolioField';
import { StepProgress } from '../../components/portfolio/StepProgress';
import { FamilyMembersEditor, MAX_MEMBERS, type MemberDraft } from '../../components/portfolio/FamilyMembersEditor';
import {
  SECTION_FIELDS,
  SECTION_META,
  SECTION_ORDER,
  toFormValues,
  toPayload,
  validateSection,
  type FormValues,
  type SectionKey,
} from '../../data/portfolioSchema';
import { portfolioApi, type FamilyPayload, type PortfolioView } from '../../services/portfolioApi';
import { ApiError } from '../../services/apiClient';
import { errorMessage } from '../../hooks/usePortfolio';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';
import { radii } from '../../theme/radii';
import { Ionicons } from '@expo/vector-icons';

type Drafts = Record<SectionKey, FormValues>;

const emptyDrafts = (): Drafts => ({ personal: {}, education: {}, financial: {}, family: {}, additional: {} });

/**
 * Five-step portfolio form. Each step saves on "Save & continue"; "Skip for now" moves on without saving.
 * Drafts are kept while moving between steps. Sensitive details stay locked until consent is given.
 */
export default function PortfolioWizardScreen({
  initialSection,
  onDone,
  onBack,
  onReviewConsent,
}: {
  initialSection?: SectionKey;
  onDone: () => void;
  onBack: () => void;
  onReviewConsent: (purpose?: string) => void;
}) {
  const [view, setView] = useState<PortfolioView | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [step, setStep] = useState(Math.max(0, SECTION_ORDER.indexOf(initialSection ?? 'personal')));
  const [drafts, setDrafts] = useState<Drafts>(emptyDrafts);
  const [members, setMembers] = useState<MemberDraft[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [consentNeeded, setConsentNeeded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);

  const section = SECTION_ORDER[step];

  const initialise = useCallback((data: PortfolioView) => {
    setDrafts({
      personal: toFormValues('personal', data.personal),
      education: toFormValues('education', data.education),
      financial: toFormValues('financial', data.financial),
      family: toFormValues('family', data.family),
      additional: toFormValues('additional', data.additional),
    });
    setMembers(
      data.family.members.map((m) => ({ relation: m.relation, age: m.age == null ? '' : String(m.age), is_dependent: m.is_dependent })),
    );
  }, []);

  const load = useCallback(async () => {
    try {
      const data = await portfolioApi.get();
      setView(data);
      setLoadError(null);
      return data;
    } catch (e) {
      setLoadError(errorMessage(e, 'Could not load your portfolio. Check your connection and try again.'));
      return null;
    }
  }, []);

  // First load fills the drafts. Coming back from the consent screen only refreshes the locks and consents.
  useEffect(() => {
    void load().then((data) => data && initialise(data));
  }, [load, initialise]);

  // Coming back from the consent screen: refresh locks and consents. Unlocking loads the draft.
  const wasLocked = useRef(false);
  // Deliberately no dependencies: depending on `view` would refetch on every update and loop.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      portfolioApi.get().then((data) => active && setView(data)).catch(() => {});
      return () => {
        active = false;
      };
    }, []),
  );
  useEffect(() => {
    if (!view) return;
    if (wasLocked.current && !view.additional_locked) {
      setDrafts((d) => ({ ...d, additional: toFormValues('additional', view.additional) }));
    }
    wasLocked.current = view.additional_locked;
  }, [view]);

  const setValue = (key: string, value: string) => {
    setDrafts((d) => ({ ...d, [section]: { ...d[section], [key]: value } }));
    setErrors((e) => {
      const { [key]: _removed, ...rest } = e;
      return rest;
    });
    setServerError(null);
    setSaved(null);
  };

  const validateCurrent = (): boolean => {
    const next: Record<string, string> = { ...validateSection(section, drafts[section]) };
    if (section === 'family') {
      members.forEach((m, i) => {
        if (!m.relation) next[`members.${i}.relation`] = 'Select the relation.';
        if (m.age && (Number(m.age) < 0 || Number(m.age) > 120)) next[`members.${i}.age`] = 'Age must be between 0 and 120.';
      });
      if (members.length > MAX_MEMBERS) next.members = `You can list up to ${MAX_MEMBERS} members.`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const familyPayload = (): FamilyPayload => ({
    parents_occupation: toPayload('family', drafts.family).parents_occupation as string | null,
    other_dependents_count: toPayload('family', drafts.family).other_dependents_count as number | null,
    members: members.map((m) => ({
      relation: m.relation,
      age: m.age ? Number(m.age) : null,
      is_dependent: m.is_dependent,
    })),
  });

  const saveSection = async (): Promise<PortfolioView> => {
    const body = toPayload(section, drafts[section]);
    switch (section) {
      case 'personal':
        return portfolioApi.savePersonal(body);
      case 'education':
        return portfolioApi.saveEducation(body);
      case 'financial':
        return portfolioApi.saveFinancial(body);
      case 'family':
        return portfolioApi.saveFamily(familyPayload());
      case 'additional':
        return portfolioApi.saveAdditional(body);
    }
  };

  const goNext = () => {
    if (step === SECTION_ORDER.length - 1) onDone();
    else setStep(step + 1);
  };

  const handleSave = async () => {
    setServerError(null);
    setConsentNeeded(false);
    const isLocked = section === 'additional' && Boolean(view?.additional_locked);
    if (!isLocked && !validateCurrent()) {
      setServerError('Please fix the highlighted fields.');
      return;
    }
    setSaving(true);
    try {
      const updated = await saveSection();
      setView(updated);
      setSaved(`${SECTION_META[section].label} saved.`);
      goNext();
    } catch (e) {
      if (e instanceof ApiError && e.code === 'CONSENT_REQUIRED') {
        setConsentNeeded(true);
        setServerError(e.message);
      } else if (e instanceof ApiError && e.details) {
        setErrors((prev) => ({ ...prev, ...e.details }));
        setServerError(e.message);
      } else {
        setServerError(errorMessage(e, 'Could not save. Please try again.'));
      }
    } finally {
      setSaving(false);
    }
  };

  if (!view) {
    return (
      <AuthLayout title="Your portfolio" subtitle="One profile. Many opportunities." onBack={onBack}>
        {loadError ? (
          <>
            <StatusBanner tone="error" message={loadError} />
            <Button title="Try again" onPress={() => load().then((d) => d && initialise(d))} fullWidth />
          </>
        ) : (
          <View style={styles.loading}>
            <ActivityIndicator color={colors.primary} />
            <AppText variant="caption" style={styles.muted}>
              Loading your portfolio…
            </AppText>
          </View>
        )}
      </AuthLayout>
    );
  }

  const additionalFilled = Object.values(view.additional).some((v) => v !== null && v !== '');
  const completed = Object.fromEntries(
    view.completion.sections.map((s) => [
      s.key,
      s.key === 'additional' ? !view.additional_locked && additionalFilled : s.percent === 100,
    ]),
  ) as Partial<Record<SectionKey, boolean>>;
  const fields = SECTION_FIELDS[section];
  const values = drafts[section];
  const isLastStep = step === SECTION_ORDER.length - 1;
  const locked = section === 'additional' && view.additional_locked;

  return (
    <AuthLayout title="Your portfolio" subtitle={SECTION_META[section].label} onBack={onBack}>
      <StepProgress current={step} completed={completed} onSelect={(i) => setStep(i)} />

      <AppText variant="small" style={styles.blurb}>
        {SECTION_META[section].blurb} Required fields are marked. Everything else is optional.
      </AppText>

      {view.consents.find((c) => c.purpose === 'portfolio_storage')?.granted === false ? (
        <Card style={styles.notice}>
          <Ionicons name="shield-checkmark-outline" size={18} color={colors.primary} />
          <AppText variant="small" style={styles.noticeText}>
            Saving needs your consent to store your portfolio. Review it before you save.
          </AppText>
          <Button title="Review consent" variant="secondary" size="medium" onPress={() => onReviewConsent('portfolio_storage')} />
        </Card>
      ) : null}

      {serverError ? <StatusBanner tone="error" message={serverError} /> : null}
      {saved && !serverError ? <StatusBanner tone="success" message={saved} /> : null}
      {consentNeeded ? (
        <Button title="Review consent" variant="gold" onPress={() => onReviewConsent('portfolio_storage')} fullWidth />
      ) : null}

      {locked ? (
        <Card style={styles.lockCard}>
          <Ionicons name="lock-closed-outline" size={22} color={colors.accentDark} />
          <AppText variant="bodyBold" style={styles.lockTitle}>
            Sensitive details are off
          </AppText>
          <AppText variant="small" style={styles.muted}>
            Category, disability, occupation and special beneficiary status are optional. We store them only if you agree,
            and only use them for schemes that ask. You can withdraw consent at any time, which deletes them.
          </AppText>
          <Button title="Review sensitive-data consent" variant="secondary" onPress={() => onReviewConsent('sensitive_data')} fullWidth />
        </Card>
      ) : (
        <View style={styles.form}>
          {fields.map((spec, index) => {
            if (spec.showIf && !spec.showIf(values)) return null;
            return (
              <PortfolioField
                key={spec.key}
                spec={spec}
                value={values[spec.key] ?? ''}
                error={errors[spec.key]}
                onChange={(v) => setValue(spec.key, v)}
              />
            );
          })}
          {section === 'family' ? (
            <FamilyMembersEditor
              members={members}
              errors={errors}
              onChange={(next) => {
                setMembers(next);
                setErrors({});
              }}
            />
          ) : null}
        </View>
      )}

      <View style={styles.footer}>
        <View style={styles.footerRow}>
          <Button
            title="Back"
            variant="secondary"
            onPress={() => (step === 0 ? onBack() : setStep(step - 1))}
            style={styles.flexBtn}
          />
          <Button
            title="Skip for now"
            variant="ghost"
            onPress={goNext}
            style={styles.flexBtn}
            disabled={saving}
          />
        </View>
        <Button
          title={isLastStep ? 'Save & finish' : 'Save & continue'}
          onPress={locked ? goNext : handleSave}
          size="large"
          fullWidth
          loading={saving}
          icon={isLastStep ? 'checkmark-done-outline' : 'arrow-forward'}
        />
        <AppText variant="caption" style={styles.muted}>
          You can change any of this later from your Portfolio. Skipping never blocks the app.
        </AppText>
      </View>
    </AuthLayout>
  );
}

const styles = StyleSheet.create({
  loading: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxxl },
  muted: { color: colors.textMuted, textAlign: 'center' },
  blurb: { color: colors.textSecondary },
  notice: { gap: spacing.sm, padding: spacing.md },
  noticeText: { color: colors.textSecondary },
  lockCard: { gap: spacing.md, padding: spacing.lg, backgroundColor: colors.accentSoft, borderRadius: radii.lg },
  lockTitle: { color: colors.text },
  form: { gap: spacing.xl },
  footer: { gap: spacing.md, marginTop: spacing.sm },
  footerRow: { flexDirection: 'row', gap: spacing.md },
  flexBtn: { flex: 1, alignSelf: 'stretch' },
});
