import React, { useCallback, useEffect, useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../navigation/types';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { Dialog } from '../../components/ui/Dialog';
import { schemeApi } from '../../services/schemeApi';
import { findScheme } from '../../data/schemes';
import { useSchemeRecommendations, useSavedSchemes } from '../../hooks/useSchemes';
import type { Scheme, SchemeRecommendationItem } from '../../types/models';
import {
  DISCLAIMER_SHORT,
  availabilityMeta,
  deadlineBadgeText,
  educationText,
  formatDeadlineDate,
  formatVerifiedOn,
  incomeText,
  locationText,
  verificationBadge,
} from '../../utils/schemeView';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const accentGradient = {
  emerald: gradients.emeraldDusk,
  gold: ['#8A6A16', '#C6A24A'] as const,
  navy: ['#172B3A', '#2C4A5E'] as const,
  saffron: ['#B4741F', '#E9A64B'] as const,
} as const;

/** Scheme detail: structured criteria, documents, process, official link, bookmark, share and match breakdown. */
export default function SchemeDetailScreen({ route }: { route: RouteProp<RootStackParamList, 'SchemeDetail'> }) {
  const navigation = useNavigation<any>();
  const schemeId = route.params.schemeId;
  const [scheme, setScheme] = useState<Scheme | null>(findScheme(schemeId) ?? null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [pendingSave, setPendingSave] = useState(false);

  const saved = useSavedSchemes();
  const recommendations = useSchemeRecommendations();
  const recItem: SchemeRecommendationItem | undefined = recommendations.data?.items.find(
    (item) => item.schemeId === schemeId,
  );
  const isSaved = saved.schemeIds.includes(schemeId);

  useEffect(() => {
    let cancelled = false;
    schemeApi
      .detail(schemeId)
      .then((fresh) => {
        if (cancelled) return;
        setScheme(fresh);
        setLoadError(null);
      })
      .catch(() => {
        if (!cancelled && !scheme) setLoadError('Could not load this scheme. Check your connection and try again.');
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [schemeId]);

  // Record the visit so the scheme shows up in "Recently viewed".
  useEffect(() => {
    schemeApi.recordView(schemeId).catch(() => undefined);
  }, [schemeId]);

  const toggleSave = useCallback(async () => {
    if (!scheme || pendingSave) return;
    setPendingSave(true);
    try {
      if (isSaved) {
        await schemeApi.unsave(schemeId);
      } else {
        await schemeApi.save(schemeId);
      }
      await saved.reload();
    } catch {
      // Best effort; the next reload reconciles the bookmark state.
    } finally {
      setPendingSave(false);
    }
  }, [scheme, pendingSave, isSaved, schemeId, saved]);

  const shareScheme = useCallback(async () => {
    if (!scheme) return;
    const message = [
      `${scheme.title}`,
      scheme.tagline,
      '',
      `Benefit: ${scheme.benefitAmount} (${scheme.benefitLabel})`,
      `Eligibility & process: ${scheme.officialUrl}`,
      '',
      'Shared from Scheme Saathi. Please verify details on the official portal before applying.',
    ].join('\n');
    try {
      await Share.share({ title: scheme.shortTitle, message });
    } catch {
      // Sharing is optional; ignore dismissals and unsupported targets.
    }
  }, [scheme]);

  useFocusEffect(
    useCallback(() => {
      // Refresh saved state when returning from other screens.
      void saved.reload();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [schemeId]),
  );

  if (loadError && !scheme) {
    return (
      <Screen scroll contentContainerStyle={styles.content} maxWidth={940}>
        <ScreenHeader title="Scheme Details" />
        <EmptyState
          icon="cloud-offline-outline"
          title="Scheme unavailable"
          description={loadError}
          actionLabel="Go back"
          onAction={() => navigation.goBack()}
        />
      </Screen>
    );
  }

  if (!scheme) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        <ScreenHeader title="Scheme Details" />
        <LoadingState label="Loading scheme" />
      </Screen>
    );
  }

  const verification = verificationBadge[scheme.verificationStatus];
  const availability = availabilityMeta[scheme.applicationAvailability];
  const countdown = deadlineBadgeText(scheme);
  const matchPercent = recItem?.score;
  const matchLabel = recItem?.label;

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader
        title="Scheme Details"
        rightAccessory={
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => void toggleSave()}
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove from saved schemes' : 'Save this scheme'}
              hitSlop={10}
              style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}
            >
              <Ionicons
                name={pendingSave ? 'hourglass-outline' : isSaved ? 'bookmark' : 'bookmark-outline'}
                size={20}
                color={isSaved ? colors.accentDark : colors.secondary}
              />
            </Pressable>
            <Pressable
              onPress={() => void shareScheme()}
              accessibilityRole="button"
              accessibilityLabel="Share scheme details"
              hitSlop={10}
              style={({ pressed }) => [styles.headerButton, pressed && { opacity: 0.6 }]}
            >
              <Ionicons name="share-social-outline" size={20} color={colors.secondary} />
            </Pressable>
          </View>
        }
      />

      <LinearGradient
        colors={accentGradient[scheme.accent]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        <View style={styles.heroBadges}>
          <Badge label={scheme.level} tone="neutral" />
          <Badge label={scheme.category} tone="neutral" />
          <Badge label={availability.label} tone="neutral" />
        </View>
        <AppText variant="display" style={styles.heroTitle} numberOfLines={3}>
          {scheme.title}
        </AppText>
        <AppText variant="body" style={styles.heroTagline}>
          {scheme.tagline}
        </AppText>
        <View style={styles.heroMeta}>
          <View style={styles.heroMetaRow}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Department
            </AppText>
            <AppText variant="smallMedium" style={styles.heroMetaValue} numberOfLines={2}>
              {scheme.department || scheme.ministry}
            </AppText>
          </View>
          <View style={styles.heroMetaRow}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Benefit
            </AppText>
            <View style={styles.heroMetaValueWrap}>
              <AppText variant="smallBold" style={styles.heroMetaValue} numberOfLines={2}>
                {scheme.benefitAmount}
              </AppText>
              <AppText variant="caption" style={styles.heroMetaSub} numberOfLines={1}>
                {scheme.benefitLabel}
              </AppText>
            </View>
          </View>
          <View style={styles.heroMetaRow}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Applies to
            </AppText>
            <AppText variant="smallMedium" style={styles.heroMetaValue} numberOfLines={2}>
              {locationText(scheme)}
            </AppText>
          </View>
          <View style={styles.heroMetaRow}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Deadline
            </AppText>
            <AppText variant="smallMedium" style={styles.heroMetaValue} numberOfLines={2}>
              {scheme.deadlineDate ? formatDeadlineDate(scheme.deadlineDate) : scheme.applicationDeadline}
            </AppText>
          </View>
        </View>
      </LinearGradient>

      {scheme.verificationStatus !== 'official' ? (
        <Card style={styles.cautionCard}>
          <Ionicons
            name={scheme.verificationStatus === 'unverified' ? 'alert-circle-outline' : 'flask-outline'}
            size={18}
            color={scheme.verificationStatus === 'unverified' ? colors.warning : colors.textMuted}
          />
          <View style={styles.cautionText}>
            <AppText variant="smallBold" style={styles.cautionTitle}>
              {scheme.verificationStatus === 'unverified'
                ? 'Unverified record — confirm before applying'
                : 'Demo record — not a real scheme'}
            </AppText>
            <AppText variant="caption" style={styles.cautionBody}>
              {scheme.verificationNote}
            </AppText>
          </View>
        </Card>
      ) : null}

      {typeof matchPercent === 'number' ? (
        <Card style={styles.matchCard}>
          <View style={styles.matchHead}>
            <View style={styles.matchText}>
              <AppText variant="overline" style={styles.matchLabel}>
                {matchLabel?.toUpperCase() ?? 'PROFILE MATCH'}
              </AppText>
              <AppText variant="number" style={styles.matchPercent}>
                {matchPercent}%
              </AppText>
              <AppText variant="caption" style={styles.matchSub}>
                Indicative score from your portfolio — not an eligibility decision.
              </AppText>
            </View>
            <Badge label={availability.label} tone={availability.tone} />
          </View>
          {recItem && recItem.reasons.length > 0 ? (
            <View style={styles.reasonList}>
              <AppText variant="smallBold" style={styles.reasonTitle}>
                Why this may match
              </AppText>
              {recItem.reasons.map((reason) => (
                <View key={reason} style={styles.reasonRow}>
                  <Ionicons name="checkmark-circle" size={14} color={colors.primary} />
                  <AppText variant="small" style={styles.reasonText}>
                    {reason}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
          {recItem && recItem.cautions.length > 0 ? (
            <View style={styles.reasonList}>
              <AppText variant="smallBold" style={styles.reasonCautionTitle}>
                Please check
              </AppText>
              {recItem.cautions.map((caution) => (
                <View key={caution} style={styles.reasonRow}>
                  <Ionicons name="warning-outline" size={14} color={colors.warning} />
                  <AppText variant="small" style={styles.reasonText}>
                    {caution}
                  </AppText>
                </View>
              ))}
            </View>
          ) : null}
          {recItem && recItem.missingInformation.length > 0 ? (
            <View style={styles.reasonList}>
              <AppText variant="smallBold" style={styles.reasonTitle}>
                Missing information in your portfolio
              </AppText>
              {recItem.missingInformation.map((missing) => (
                <View key={missing} style={styles.reasonRow}>
                  <Ionicons name="add-circle-outline" size={14} color={colors.info} />
                  <AppText variant="small" style={styles.reasonText}>
                    {missing}
                  </AppText>
                </View>
              ))}
              <TextButton
                title="Complete your portfolio"
                icon="arrow-forward"
                onPress={() => navigation.navigate('Portfolio')}
              />
            </View>
          ) : null}
          {recItem ? (
            <View style={styles.nextAction}>
              <Ionicons name="navigate-outline" size={14} color={colors.primary} />
              <AppText variant="small" style={styles.nextActionText}>
                {recItem.nextAction}
              </AppText>
            </View>
          ) : null}
        </Card>
      ) : (
        <Card style={styles.matchCard}>
          <View style={styles.matchText}>
            <AppText variant="overline" style={styles.matchLabel}>
              PROFILE MATCH
            </AppText>
            <AppText variant="caption" style={styles.matchSub}>
              Add your portfolio details and enable scheme matching to see why this scheme may fit you.
            </AppText>
          </View>
          <TextButton
            title="Set up"
            icon="arrow-forward"
            onPress={() => navigation.navigate('PortfolioConsent', { purpose: 'scheme_matching' })}
          />
        </Card>
      )}

      <View style={styles.highlights}>
        {scheme.highlights.map((highlight) => (
          <View key={highlight} style={styles.highlight}>
            <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
            <AppText variant="smallMedium" style={styles.highlightText}>
              {highlight}
            </AppText>
          </View>
        ))}
      </View>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          ABOUT THIS SCHEME
        </AppText>
        <AppText variant="body" style={styles.bodyText}>
          {scheme.description}
        </AppText>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          BENEFITS
        </AppText>
        <View style={styles.list}>
          {scheme.benefits.map((benefit) => (
            <View key={benefit} style={styles.listItem}>
              <View style={styles.bullet}>
                <Ionicons name="gift-outline" size={14} color={colors.accentDark} />
              </View>
              <AppText variant="small" style={styles.listText}>
                {benefit}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          TARGET BENEFICIARIES
        </AppText>
        <View style={styles.list}>
          {scheme.targetBeneficiaries.map((beneficiary) => (
            <View key={beneficiary} style={styles.listItem}>
              <View style={styles.bullet}>
                <Ionicons name="people-outline" size={14} color={colors.primary} />
              </View>
              <AppText variant="small" style={styles.listText}>
                {beneficiary}
              </AppText>
            </View>
          ))}
        </View>
        <View style={styles.tagRow}>
          {scheme.beneficiaryTags.map((tag) => (
            <Badge key={tag} label={tag} tone="primary" />
          ))}
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          ELIGIBILITY CRITERIA
        </AppText>
        <View style={styles.list}>
          {scheme.eligibility.map((item) => (
            <View key={item} style={styles.listItem}>
              <View style={styles.bullet}>
                <Ionicons name="ellipse" size={14} color={colors.accent} />
              </View>
              <AppText variant="small" style={styles.listText}>
                {item}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.criteriaCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          KEY REQUIREMENTS
        </AppText>
        <View style={styles.criteriaRow}>
          <Ionicons name="cash-outline" size={16} color={colors.primary} />
          <View style={styles.criteriaText}>
            <AppText variant="smallBold" style={styles.criteriaTitle}>
              Income requirement
            </AppText>
            <AppText variant="small" style={styles.criteriaBody}>
              {incomeText(scheme)}
              {scheme.incomeRequirement.notes ? ` — ${scheme.incomeRequirement.notes}` : ''}
            </AppText>
          </View>
        </View>
        <View style={styles.criteriaRow}>
          <Ionicons name="school-outline" size={16} color={colors.primary} />
          <View style={styles.criteriaText}>
            <AppText variant="smallBold" style={styles.criteriaTitle}>
              Education requirement
            </AppText>
            <AppText variant="small" style={styles.criteriaBody}>
              {scheme.educationRequirement} ({educationText(scheme)})
            </AppText>
          </View>
        </View>
        {scheme.ageRange ? (
          <View style={styles.criteriaRow}>
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <View style={styles.criteriaText}>
              <AppText variant="smallBold" style={styles.criteriaTitle}>
                Age requirement
              </AppText>
              <AppText variant="small" style={styles.criteriaBody}>
                {scheme.ageRange.label}
              </AppText>
            </View>
          </View>
        ) : null}
        {scheme.genderRequirement !== 'Any' ? (
          <View style={styles.criteriaRow}>
            <Ionicons name="person-outline" size={16} color={colors.primary} />
            <View style={styles.criteriaText}>
              <AppText variant="smallBold" style={styles.criteriaTitle}>
                Who can apply
              </AppText>
              <AppText variant="small" style={styles.criteriaBody}>
                {scheme.genderRequirement === 'Female' ? 'Women / girl applicants' : scheme.genderRequirement}
              </AppText>
            </View>
          </View>
        ) : null}
        {scheme.categoryRequirement.length > 0 ? (
          <View style={styles.criteriaRow}>
            <Ionicons name="layers-outline" size={16} color={colors.primary} />
            <View style={styles.criteriaText}>
              <AppText variant="smallBold" style={styles.criteriaTitle}>
                Category requirement
              </AppText>
              <AppText variant="small" style={styles.criteriaBody}>
                {scheme.categoryRequirement.join(', ')}
              </AppText>
            </View>
          </View>
        ) : null}
        {scheme.disabilityRequirement ? (
          <View style={styles.criteriaRow}>
            <Ionicons name="accessibility-outline" size={16} color={colors.primary} />
            <View style={styles.criteriaText}>
              <AppText variant="smallBold" style={styles.criteriaTitle}>
                Disability requirement
              </AppText>
              <AppText variant="small" style={styles.criteriaBody}>
                {scheme.disabilityRequirement}
              </AppText>
            </View>
          </View>
        ) : null}
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          DOCUMENTS REQUIRED
        </AppText>
        <View style={styles.docGrid}>
          {scheme.documents.map((doc) => (
            <View key={doc} style={styles.docItem}>
              <Ionicons name="document-attach-outline" size={16} color={colors.primary} />
              <AppText variant="smallMedium" style={styles.docText} numberOfLines={2}>
                {doc}
              </AppText>
            </View>
          ))}
        </View>
        <TextButton
          title="Check my documents for this scheme"
          icon="clipboard-outline"
          onPress={() => navigation.navigate('DocumentChecker', { schemeId: scheme.id })}
        />
        <TextButton
          title="Prepare application with smart autofill"
          icon="sparkles-outline"
          onPress={() => navigation.navigate('ApplicationAutofill', { schemeId: scheme.id })}
        />
        <TextButton
          title="Open my document vault"
          icon="folder-outline"
          onPress={() => navigation.navigate('DocumentVault')}
        />
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          HOW TO APPLY
        </AppText>
        <View style={styles.steps}>
          {scheme.applicationProcess.map((step, index) => (
            <View key={step} style={styles.stepRow}>
              <View style={styles.stepNumber}>
                <AppText variant="smallBold" style={styles.stepNumberText}>
                  {index + 1}
                </AppText>
              </View>
              <AppText variant="small" style={styles.listText}>
                {step}
              </AppText>
            </View>
          ))}
        </View>
      </Card>

      <Card style={styles.deadlineCard}>
        <Ionicons name="time-outline" size={18} color={colors.warning} />
        <View style={styles.deadlineText}>
          <AppText variant="smallBold" style={styles.deadlineTitle}>
            Application deadline
          </AppText>
          <AppText variant="caption" style={styles.deadlineBody}>
            {scheme.deadlineDate
              ? `${formatDeadlineDate(scheme.deadlineDate)} · ${scheme.applicationDeadline}`
              : scheme.applicationDeadline}
          </AppText>
          {countdown ? (
            <View style={styles.deadlineBadgeRow}>
              <Badge label={countdown} tone="warning" />
              {scheme.deadlineIsIndicative ? <Badge label="Indicative — confirm on portal" tone="neutral" /> : null}
            </View>
          ) : null}
        </View>
      </Card>

      <Card style={styles.sourceCard}>
        <View style={styles.sourceRow}>
          <Ionicons
            name={scheme.verificationStatus === 'official' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
            size={16}
            color={scheme.verificationStatus === 'official' ? colors.success : colors.warning}
          />
          <View style={styles.sourceText}>
            <AppText variant="smallBold" style={styles.sourceTitle}>
              {verification.label}
            </AppText>
            <AppText variant="caption" style={styles.sourceBody}>
              Last verified {formatVerifiedOn(scheme.lastVerified)} · {scheme.verificationNote}
            </AppText>
          </View>
        </View>
        <View style={styles.sourceRow}>
          <Ionicons name="globe-outline" size={16} color={colors.primary} />
          <View style={styles.sourceText}>
            <AppText variant="smallBold" style={styles.sourceTitle}>
              Official portal
            </AppText>
            <AppText variant="caption" style={styles.sourceBody}>
              {scheme.officialSourceLabel}
            </AppText>
          </View>
        </View>
      </Card>

      <View style={styles.actionBlock}>
        <Button
          title={scheme.officialUrl ? 'Open official application portal' : 'Check application portal'}
          onPress={() => setLinkDialogOpen(true)}
          size="large"
          fullWidth
          icon="open-outline"
        />
        <Pressable
          onPress={() => navigation.navigate('AIAssistant')}
          accessibilityRole="button"
          style={({ pressed }) => [styles.askRow, pressed && { opacity: 0.7 }]}
        >
          <Ionicons name="sparkles-outline" size={15} color={colors.primary} />
          <AppText variant="smallMedium" style={styles.askText}>
            Ask the AI Assistant to explain the process
          </AppText>
        </Pressable>
        <AppText variant="caption" style={styles.disclaimer}>
          {DISCLAIMER_SHORT} Eligibility and approval are always decided by the government authority running the scheme.
        </AppText>
      </View>

      <Dialog
        visible={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Start application?"
        description="Scheme Saathi guides you to the official portal with your documents ready. Applications are submitted on the government portal, not inside this app."
        confirmLabel="Got it"
        cancelLabel="Close"
        onConfirm={() => {
          setDialogOpen(false);
          setLinkDialogOpen(true);
        }}
        icon="ribbon-outline"
      />

      <Dialog
        visible={linkDialogOpen}
        onClose={() => setLinkDialogOpen(false)}
        title="Open the official portal?"
        description={`This will open ${scheme.officialSourceLabel} outside Scheme Saathi. Check the latest eligibility, dates and process there before applying.`}
        confirmLabel="Open portal"
        cancelLabel="Cancel"
        onConfirm={() => {
          setLinkDialogOpen(false);
          void Linking.openURL(scheme.officialUrl).catch(() => undefined);
        }}
        icon="globe-outline"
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
  headerActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  headerButton: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hero: {
    borderRadius: radii.xxl,
    padding: spacing.xl,
    shadowColor: colors.secondary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 22,
    elevation: 5,
  },
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  heroTitle: {
    color: colors.textOnDark,
  },
  heroTagline: {
    color: colors.textOnDarkMuted,
    marginTop: spacing.sm,
  },
  heroMeta: {
    marginTop: spacing.lg,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.25)',
    gap: 2,
  },
  heroMetaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingVertical: 5,
  },
  heroMetaValueWrap: { flex: 1, minWidth: 0, alignItems: 'flex-end' },
  heroMetaLabel: {
    color: colors.textOnDarkMuted,
    flexShrink: 0,
  },
  heroMetaValue: {
    color: colors.textOnDark,
    flex: 1,
    minWidth: 0,
    textAlign: 'right',
  },
  heroMetaSub: {
    color: colors.textOnDarkMuted,
    marginTop: 2,
  },
  cautionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.warningSoft,
  },
  cautionText: {
    flex: 1,
  },
  cautionTitle: {
    color: colors.warning,
  },
  cautionBody: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  matchCard: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  matchHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  matchText: {
    flex: 1,
  },
  matchLabel: {
    color: colors.textMuted,
  },
  matchPercent: {
    color: colors.primary,
    marginTop: 2,
  },
  matchSub: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  reasonList: {
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  reasonTitle: {
    color: colors.text,
  },
  reasonCautionTitle: {
    color: colors.warning,
  },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  reasonText: {
    color: colors.textSecondary,
    flex: 1,
  },
  nextAction: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  nextActionText: {
    color: colors.primary,
    flex: 1,
  },
  highlights: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  highlight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primarySoft,
    borderRadius: radii.pill,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  highlightText: {
    color: colors.primary,
  },
  bodyCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardLabel: {
    color: colors.textMuted,
  },
  bodyText: {
    color: colors.textSecondary,
  },
  list: {
    gap: spacing.md,
  },
  listItem: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bullet: {
    marginTop: 4,
  },
  listText: {
    color: colors.text,
    flex: 1,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  criteriaCard: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  criteriaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  criteriaText: {
    flex: 1,
  },
  criteriaTitle: {
    color: colors.text,
  },
  criteriaBody: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  docGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    paddingVertical: 8,
    paddingHorizontal: 12,
    maxWidth: '100%',
  },
  docText: {
    color: colors.text,
    flexShrink: 1,
  },
  steps: {
    gap: spacing.md,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  stepNumberText: {
    color: colors.primary,
  },
  deadlineCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    padding: spacing.lg,
    backgroundColor: colors.warningSoft,
    borderColor: colors.accentBorder,
  },
  deadlineText: {
    flex: 1,
  },
  deadlineTitle: {
    color: colors.warning,
  },
  deadlineBody: {
    color: colors.textSecondary,
    marginTop: 2,
  },
  deadlineBadgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  sourceCard: {
    padding: spacing.lg,
    gap: spacing.lg,
  },
  sourceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
  },
  sourceText: {
    flex: 1,
  },
  sourceTitle: {
    color: colors.text,
  },
  sourceBody: {
    color: colors.textMuted,
    marginTop: 2,
  },
  actionBlock: {
    gap: spacing.md,
  },
  askRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 10,
    borderRadius: radii.md,
    backgroundColor: colors.primarySoft,
  },
  askText: {
    color: colors.primary,
  },
  disclaimer: {
    color: colors.textMuted,
    textAlign: 'center',
  },
});
