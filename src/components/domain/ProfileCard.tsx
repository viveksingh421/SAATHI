import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { CircleProgress } from '../ui/ProgressIndicator';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { UserProfile } from '../../types/models';

export interface ProfileCardProps {
  profile: UserProfile;
  onPress: () => void;
  onEdit?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Compact profile summary with completion gauge. */
export function ProfileCard({ profile, onPress, onEdit, style }: ProfileCardProps) {
  const initials = profile.fullName
    .split(' ')
    .map((part) => part[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <Card onPress={onPress} style={style}>
      <View style={styles.top}>
        <View style={styles.avatar}>
          <AppText variant="display" style={styles.initials}>
            {initials}
          </AppText>
        </View>
        <View style={styles.identity}>
          <AppText variant="heading" style={styles.name} numberOfLines={1}>
            {profile.fullName}
          </AppText>
          <AppText variant="caption" style={styles.detail} numberOfLines={1}>
            {profile.state} · {profile.district}
          </AppText>
          <View style={styles.badges}>
            <Badge label={profile.category} tone="gold" icon="ribbon-outline" />
            <Badge label={profile.education} tone="primary" icon="book-outline" />
          </View>
        </View>
        <View style={styles.gauge}>
          <CircleProgress value={profile.completionPercent} size={68} stroke={7} label="Verified" />
        </View>
      </View>

      <View style={styles.statsRow}>
        <View style={styles.stat}>
          <AppText variant="number" style={styles.statValue}>
            {profile.verifiedFields}
          </AppText>
          <AppText variant="caption" style={styles.statLabel}>
            Fields verified
          </AppText>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <AppText variant="number" style={styles.statValue}>
            {profile.annualIncome}
          </AppText>
          <AppText variant="caption" style={styles.statLabel}>
            Annual income
          </AppText>
        </View>
        <View style={styles.statDivider} />
        <View style={styles.stat}>
          <AppText variant="number" style={[styles.statValue, { fontSize: 18 }]} numberOfLines={1}>
            {profile.phone}
          </AppText>
          <AppText variant="caption" style={styles.statLabel}>
            Contact
          </AppText>
        </View>
      </View>

      {onEdit ? (
        <Pressable
          onPress={onEdit}
          accessibilityRole="button"
          style={({ pressed }) => [styles.editRow, pressed && { opacity: 0.6 }]}
        >
          <Ionicons name="create-outline" size={14} color={colors.primary} />
          <AppText variant="bodyBold" style={styles.editLabel}>
            Edit profile details
          </AppText>
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: radii.lg,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  initials: {
    color: colors.textOnDark,
  },
  identity: {
    flex: 1,
  },
  name: {
    color: colors.text,
    flex: 1,
  },
  detail: {
    color: colors.textMuted,
    marginTop: 2,
  },
  badges: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 8,
    flexWrap: 'wrap',
  },
  gauge: {
    marginLeft: spacing.xs,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.lg,
    marginHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: colors.primary,
  },
  statLabel: {
    color: colors.textMuted,
    marginTop: 2,
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 34,
    backgroundColor: colors.border,
  },
  editRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
  },
  editLabel: {
    color: colors.primary,
    marginLeft: 6,
  },
});
