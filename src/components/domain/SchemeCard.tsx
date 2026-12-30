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
import { availabilityMeta, deadlineBadgeText, verificationBadge } from '../../utils/schemeView';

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

/** Scheme listing card: benefit, verification, availability and optional profile match at a glance. */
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

  return (
    <Card onPress={onPress} style={style}>
      <View style={styles.header}>
        <View style={[styles.iconWrap, { backgroundColor: accent.bg, borderColor: accent.ring }]}>
          <Ionicons name="ribbon-outline" size={18} color={accent.fg} />
        </View>
        <View style={styles.headline}>
          <AppText variant="heading" style={styles.title} numberOfLines={2}>
            {scheme.title}
          </AppText>
          <AppText variant="caption" style={styles.ministry} numberOfLines={1}>
            {scheme.ministry}
          </AppText>
        </View>
        {onToggleSave ? (
          <Pressable
            onPress={onToggleSave}
            accessibilityRole="button"
            accessibilityLabel={saved ? `Remove ${scheme.shortTitle} from saved` : `Save ${scheme.shortTitle}`}
            hitSlop={10}
            style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.6 }]}
          >
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={saved ? colors.accentDark : colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>

      <AppText variant="caption" style={styles.tagline} numberOfLines={2}>
        {scheme.tagline}
      </AppText>

      <View style={styles.benefitRow}>
        <View style={styles.benefit}>
          <AppText variant="caption" style={styles.benefitLabel}>
            Benefit
          </AppText>
          <AppText variant="smallBold" style={styles.benefitValue} numberOfLines={1}>
            {scheme.benefitAmount}
          </AppText>
        </View>
        {typeof matchPercent === 'number' ? (
          <View style={styles.match}>
            <AppText variant="caption" style={styles.matchLabel}>
              {matchLabel ?? 'Profile match'}
            </AppText>
            <ProgressIndicator value={matchPercent} height={6} />
          </View>
        ) : (
          <View style={styles.match}>
            <AppText variant="caption" style={styles.matchLabel}>
              Availability
            </AppText>
            <AppText variant="smallBold" style={styles.availabilityValue} numberOfLines={1}>
              {availability.label}
            </AppText>
          </View>
        )}
      </View>

      {!compact ? (
        <View style={styles.footer}>
          <Badge label={scheme.category} tone="primary" icon="pricetag-outline" />
          <Badge label={scheme.level} tone="neutral" icon="flag-outline" />
          <Badge label={verification.label} tone={verification.tone} icon={scheme.verificationStatus === 'official' ? 'checkmark-circle-outline' : 'alert-circle-outline'} />
          {countdown ? <Badge label={countdown} tone="warning" icon="time-outline" /> : null}
        </View>
      ) : (
        <View style={styles.footer}>
          <Badge label={scheme.level} tone="neutral" icon="flag-outline" />
          <Badge label={verification.label} tone={verification.tone} icon={scheme.verificationStatus === 'official' ? 'checkmark-circle-outline' : 'alert-circle-outline'} />
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    marginRight: spacing.md,
    flexShrink: 0,
  },
  headline: {
    flex: 1,
  },
  title: {
    color: colors.text,
    flex: 1,
  },
  ministry: {
    color: colors.textMuted,
    marginTop: 2,
  },
  saveButton: {
    marginLeft: spacing.sm,
    padding: spacing.xs,
  },
  tagline: {
    color: colors.textSecondary,
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    gap: spacing.lg,
  },
  benefit: {
    flex: 1,
  },
  benefitLabel: {
    color: colors.textMuted,
  },
  benefitValue: {
    color: colors.primary,
    marginTop: 2,
    fontSize: 14,
  },
  match: {
    width: '44%',
  },
  matchLabel: {
    color: colors.textMuted,
    marginBottom: 4,
  },
  availabilityValue: {
    color: colors.text,
    marginTop: 2,
    fontSize: 13,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginHorizontal: spacing.lg,
    paddingTop: spacing.md,
    marginBottom: spacing.sm,
  },
});
