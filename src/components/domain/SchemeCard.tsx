import React from 'react';
import { StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { ProgressIndicator } from '../ui/ProgressIndicator';
import { Card } from '../ui/Card';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { Scheme } from '../../types/models';

const accentMap = {
  emerald: { fg: colors.primary, bg: colors.primarySoft, ring: colors.primaryBorder },
  gold: { fg: colors.accentDark, bg: colors.accentSoft, ring: colors.accentBorder },
  navy: { fg: colors.secondary, bg: colors.secondarySoft, ring: colors.border },
  saffron: { fg: colors.saffronDark, bg: colors.saffronSoft, ring: colors.border },
};

export interface SchemeCardProps {
  scheme: Scheme;
  onPress: () => void;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Scheme listing card: match score, benefit and deadline at a glance. */
export function SchemeCard({ scheme, onPress, compact = false, style }: SchemeCardProps) {
  const accent = accentMap[scheme.accent];

  return (
    <Card onPress={onPress} style={style}>
      <View style={styles.header}>
        <View
          style={[styles.iconWrap, { backgroundColor: accent.bg, borderColor: accent.ring }]}
        >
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
        <Badge label={scheme.level} tone="neutral" />
      </View>

      <AppText variant="caption" style={styles.tagline} numberOfLines={2}>
        {scheme.tagline}
      </AppText>

      <View style={styles.benefitRow}>
        <View style={styles.benefit}>
          <AppText variant="caption" style={styles.benefitLabel}>
            Benefit
          </AppText>
          <AppText variant="smallBold" style={styles.benefitValue}>
            {scheme.benefitAmount}
          </AppText>
        </View>
        <View style={styles.match}>
          <AppText variant="caption" style={styles.matchLabel}>
            Profile match
          </AppText>
          <ProgressIndicator value={scheme.matchPercent} height={6} />
        </View>
      </View>

      {!compact ? (
        <View style={styles.footer}>
          <Badge label={scheme.category} tone="primary" icon="pricetag-outline" />
          {scheme.deadline ? (
            <Badge label={scheme.deadline} tone="warning" icon="time-outline" />
          ) : (
            <Badge label="No current deadline" tone="neutral" icon="calendar-outline" />
          )}
        </View>
      ) : null}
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
