import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { ProgressIndicator } from '../ui/ProgressIndicator';
import { Card } from '../ui/Card';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { Scheme } from '../../types/models';
import { availabilityMeta, deadlineBadgeText, formatDeadlineDate, verificationBadge } from '../../utils/schemeView';

const accentMap = {
  emerald: { fg: colors.primary, bg: colors.primarySoft, ring: colors.primaryBorder },
  gold: { fg: colors.accentDark, bg: colors.accentSoft, ring: colors.accentBorder },
  navy: { fg: colors.secondary, bg: colors.secondarySoft, ring: colors.border },
  saffron: { fg: colors.saffronDark, bg: colors.saffronSoft, ring: colors.border },
};

export interface SchemeCardProps {
  scheme: Scheme;
  onPress: () => void;
  /** Personalised match (from the recommendation engine); omitted for neutral listings. */
  matchPercent?: number;
  matchLabel?: string;
  /** Bookmark state, when the parent screen supports saving. */
  saved?: boolean;
  onToggleSave?: () => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/**
 * Scheme listing card: department, benefit, eligibility signal, deadline, verification and a clear
 * "View details" affordance. Long values wrap instead of squeezing into narrow columns.
 */
export function SchemeCard({
  scheme,
  onPress,
  matchPercent,
  matchLabel,
  saved,
  onToggleSave,
  compact = false,
  style,
}: SchemeCardProps) {
  const accent = accentMap[scheme.accent];
  const verification = verificationBadge[scheme.verificationStatus];
  const availability = availabilityMeta[scheme.applicationAvailability];
  const countdown = deadlineBadgeText(scheme);
  const deadlineText = scheme.deadlineDate
    ? formatDeadlineDate(scheme.deadlineDate)
    : scheme.applicationDeadline;
  const eligibilityLine = scheme.eligibility[0];

  return (
    <Card onPress={onPress} style={[styles.card, style]}>
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: accent.bg, borderColor: accent.ring }]}>
          <Ionicons name={scheme.isScholarship ? 'school-outline' : 'ribbon-outline'} size={18} color={accent.fg} />
        </View>
        <View style={styles.headline}>
          <AppText variant="cardTitle" style={styles.title} numberOfLines={2}>
            {scheme.title}
          </AppText>
          <View style={styles.departmentRow}>
            <Ionicons name="business-outline" size={11} color={colors.textMuted} />
            <AppText variant="caption" style={styles.ministry} numberOfLines={1}>
              {scheme.department || scheme.ministry}
            </AppText>
          </View>
        </View>
        {onToggleSave ? (
          <Pressable
            onPress={onToggleSave}
            accessibilityRole="button"
            accessibilityLabel={saved ? `Remove ${scheme.shortTitle} from saved` : `Save ${scheme.shortTitle}`}
            hitSlop={10}
            style={({ pressed }) => [styles.saveButton, pressed && styles.pressed]}
          >
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={saved ? colors.accentDark : colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>

      {!compact ? (
        <AppText variant="caption" style={styles.tagline} numberOfLines={2}>
          {scheme.tagline}
        </AppText>
      ) : null}

      <View style={styles.benefitRow}>
        <View style={styles.benefit}>
          <AppText variant="caption" style={styles.benefitLabel}>
            {scheme.benefitLabel || 'Benefit'}
          </AppText>
          <AppText variant="smallBold" style={styles.benefitValue} numberOfLines={2}>
            {scheme.benefitAmount}
          </AppText>
        </View>
        <View style={styles.match}>
          {typeof matchPercent === 'number' ? (
            <>
              <View style={styles.matchHead}>
                <AppText variant="caption" style={styles.matchLabel} numberOfLines={1}>
                  {matchLabel ?? 'Profile match'}
                </AppText>
                <AppText variant="caption" style={styles.matchValue}>
                  {matchPercent}%
                </AppText>
              </View>
              <ProgressIndicator value={matchPercent} height={6} />
            </>
          ) : (
            <>
              <AppText variant="caption" style={styles.matchLabel}>
                Application
              </AppText>
              <AppText variant="smallBold" style={styles.availabilityValue} numberOfLines={1}>
                {availability.label}
              </AppText>
            </>
          )}
        </View>
      </View>

      <View style={styles.metaRow}>
        <View style={styles.metaItem}>
          <Ionicons name="calendar-clear-outline" size={13} color={colors.saffronDark} />
          <AppText variant="caption" style={styles.metaText} numberOfLines={1}>
            {deadlineText}
          </AppText>
        </View>
        {countdown ? <Badge label={countdown} tone="warning" /> : null}
      </View>

      {!compact && eligibilityLine ? (
        <View style={styles.eligibility}>
          <Ionicons name="shield-checkmark-outline" size={13} color={colors.primary} />
          <AppText variant="caption" style={styles.eligibilityText} numberOfLines={2}>
            {eligibilityLine}
          </AppText>
        </View>
      ) : null}

      <View style={styles.footer}>
        <View style={styles.badges}>
          {!compact ? <Badge label={scheme.category} tone="primary" icon="pricetag-outline" /> : null}
          <Badge label={scheme.level} tone="neutral" icon="flag-outline" />
          <Badge
            label={verification.label}
            tone={verification.tone}
            icon={scheme.verificationStatus === 'official' ? 'checkmark-circle-outline' : 'alert-circle-outline'}
          />
        </View>
        <View style={styles.viewRow}>
          <AppText variant="caption" style={styles.viewText}>
            View details
          </AppText>
          <Ionicons name="arrow-forward" size={13} color={colors.primary} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  headline: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  title: {
    color: colors.text,
  },
  departmentRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ministry: {
    color: colors.textMuted,
    flexShrink: 1,
  },
  saveButton: {
    padding: 2,
    flexShrink: 0,
  },
  pressed: { opacity: 0.6 },
  tagline: {
    color: colors.textSecondary,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  benefit: {
    flex: 1,
    minWidth: 0,
  },
  benefitLabel: {
    color: colors.textMuted,
  },
  benefitValue: {
    color: colors.primary,
    marginTop: 2,
  },
  match: {
    flex: 1,
    minWidth: 0,
    maxWidth: '46%',
  },
  matchHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 },
  matchLabel: {
    color: colors.textMuted,
    marginBottom: 2,
    flexShrink: 1,
  },
  matchValue: { color: colors.primary },
  availabilityValue: {
    color: colors.text,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, flex: 1, minWidth: 0 },
  metaText: { color: colors.textSecondary, flexShrink: 1 },
  eligibility: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 5,
  },
  eligibilityText: { color: colors.textSecondary, flex: 1, minWidth: 0 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    flex: 1,
    minWidth: 0,
  },
  viewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.primarySoft,
    flexShrink: 0,
  },
  viewText: { color: colors.primary, fontFamily: 'DMSans-SemiBold' },
});
