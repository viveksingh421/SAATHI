import React from 'react';
import { Pressable, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { VaultDocument } from '../../types/models';

const iconFor: Record<VaultDocument['icon'], keyof typeof Ionicons.glyphMap> = {
  id: 'card-outline',
  income: 'cash-outline',
  education: 'book-outline',
  bank: 'wallet-outline',
  caste: 'ribbon-outline',
  address: 'location-outline',
  photo: 'person-outline',
  institution: 'school-outline',
  calendar: 'calendar-outline',
  other: 'folder-outline',
};

const toneFor = {
  verified: 'success',
  needs_attention: 'warning',
  expired: 'danger',
  unable_to_verify: 'primary',
} as const;

export interface DocumentCardProps {
  document: VaultDocument;
  onPress: () => void;
  onAction?: (document: VaultDocument) => void;
  style?: StyleProp<ViewStyle>;
}

/** Document vault card with verification status and a contextual action. */
export function DocumentCard({ document, onPress, onAction, style }: DocumentCardProps) {
  const icon = iconFor[document.icon];

  return (
    <Card onPress={onPress} style={style}>
      <View style={styles.header}>
        <View style={styles.iconWrap}>
          <Ionicons name={icon} size={20} color={colors.primary} />
        </View>
        <View style={styles.titleWrap}>
          <AppText variant="heading" style={styles.title} numberOfLines={1}>
            {document.title}
          </AppText>
          <AppText variant="caption" style={styles.subtitle} numberOfLines={1}>
            {document.documentType}
          </AppText>
        </View>
        <Badge label={document.statusLabel} tone={toneFor[document.status]} />
      </View>

      <View style={styles.metaRow}>
        <View style={styles.meta}>
          <AppText variant="caption" style={styles.metaLabel}>
            Number
          </AppText>
          <AppText variant="smallMedium" style={styles.metaValue} numberOfLines={1}>
            {document.number}
          </AppText>
        </View>
        <View style={styles.meta}>
          <AppText variant="caption" style={styles.metaLabel}>
            Issuer
          </AppText>
          <AppText variant="smallMedium" style={styles.metaValue} numberOfLines={1}>
            {document.issuer}
          </AppText>
        </View>
      </View>

      {document.note ? (
        <AppText variant="caption" style={styles.note} numberOfLines={3}>
          {document.note}
        </AppText>
      ) : null}

      <View style={styles.footer}>
        <AppText variant="caption" style={styles.updated}>
          Updated {document.updatedAt} · {document.sizeLabel}
        </AppText>
        {onAction ? (
          <Pressable
            onPress={() => onAction(document)}
            accessibilityRole="button"
            hitSlop={8}
            style={({ pressed }) => [styles.action, pressed && { opacity: 0.6 }]}
          >
            <AppText variant="bodyBold" style={styles.actionLabel}>
              Action
            </AppText>
          </Pressable>
        ) : null}
      </View>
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
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  titleWrap: {
    flex: 1,
  },
  title: {
    color: colors.text,
    flex: 1,
  },
  subtitle: {
    color: colors.textMuted,
    marginTop: 2,
  },
  metaRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    gap: spacing.xl,
  },
  meta: {
    flex: 1,
  },
  metaLabel: {
    color: colors.textMuted,
  },
  metaValue: {
    color: colors.text,
    marginTop: 2,
  },
  note: {
    color: colors.textSecondary,
    marginTop: spacing.sm,
    marginHorizontal: spacing.lg,
    fontStyle: 'italic',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    marginHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },
  updated: {
    color: colors.textMuted,
  },
  action: {
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
  },
  actionLabel: {
    color: colors.primary,
  },
});
