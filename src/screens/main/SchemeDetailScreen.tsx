import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation, useRoute } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { RootStackParamList } from '../../navigation/types';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { ProgressIndicator } from '../../components/ui/ProgressIndicator';
import { Dialog } from '../../components/ui/Dialog';
import { sampleSchemes } from '../../data/schemes';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const accentColor = {
  emerald: colors.primary,
  gold: colors.accentDark,
  navy: colors.secondary,
  saffron: colors.saffronDark,
} as const;

/** Scheme detail: eligibility, documents, official source and apply flow. */
export default function SchemeDetailScreen({ route }: { route: RouteProp<RootStackParamList, 'SchemeDetail'> }) {
  const navigation = useNavigation<any>();
  const scheme = sampleSchemes.find((item) => item.id === route.params.schemeId) ?? sampleSchemes[0];
  const accent = accentColor[scheme.accent];
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Scheme Details" />

      <View style={[styles.hero, { backgroundColor: accent }]}>
        <View style={styles.heroBadges}>
          <Badge label={scheme.level} tone={scheme.accent === 'gold' ? 'gold' : 'neutral'} />
          <Badge label={scheme.category} tone={scheme.accent === 'saffron' ? 'saffron' : 'neutral'} />
        </View>
        <AppText variant="display" style={styles.heroTitle} numberOfLines={2}>
          {scheme.title}
        </AppText>
        <AppText variant="body" style={styles.heroTagline}>
          {scheme.tagline}
        </AppText>
        <View style={styles.heroMeta}>
          <View style={styles.heroMetaItem}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Ministry
            </AppText>
            <AppText variant="smallMedium" style={styles.heroMetaValue}>
              {scheme.ministry}
            </AppText>
          </View>
          <View style={styles.heroMetaItem}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Benefit
            </AppText>
            <AppText variant="smallBold" style={styles.heroMetaValue}>
              {scheme.benefitAmount}
            </AppText>
          </View>
          <View style={styles.heroMetaItem}>
            <AppText variant="caption" style={styles.heroMetaLabel}>
              Verified on
            </AppText>
            <AppText variant="smallMedium" style={styles.heroMetaValue}>
              {scheme.verifiedOn}
            </AppText>
          </View>
        </View>
      </View>

      <View style={styles.matchCard}>
        <View style={styles.matchText}>
          <AppText variant="overline" style={styles.matchLabel}>
            PROFILE MATCH
          </AppText>
          <AppText variant="number" style={styles.matchPercent}>
            {scheme.matchPercent}%
          </AppText>
          <AppText variant="caption" style={styles.matchSub}>
            {scheme.matchLabel}
          </AppText>
        </View>
        <View style={styles.matchDetail}>
          <ProgressIndicator value={scheme.matchPercent} height={10} />
          <AppText variant="caption" style={styles.matchHint}>
            Based on your verified profile fields.
          </AppText>
        </View>
      </View>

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

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          DOCUMENTS REQUIRED
        </AppText>
        <View style={styles.docGrid}>
          {scheme.documents.map((doc) => (
            <View key={doc} style={styles.docItem}>
              <Ionicons name="document-attach-outline" size={16} color={colors.primary} />
              <AppText variant="smallMedium" style={styles.docText} numberOfLines={1}>
                {doc}
              </AppText>
            </View>
          ))}
        </View>
        <TextButton
          title="Check these in your document vault"
          icon="folder-outline"
          onPress={() => navigation.navigate('DocumentVault')}
        />
      </Card>

      {scheme.deadline ? (
        <Card style={styles.deadlineCard}>
          <Ionicons name="time-outline" size={18} color={colors.warning} />
          <View style={styles.deadlineText}>
            <AppText variant="smallBold" style={styles.deadlineTitle}>
              Timeline reminder
            </AppText>
            <AppText variant="caption" style={styles.deadlineBody}>
              {scheme.deadline}
            </AppText>
          </View>
        </Card>
      ) : null}

      <View style={styles.actionBlock}>
        <Button title="Start Application" onPress={() => setDialogOpen(true)} size="large" fullWidth icon="create-outline" />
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
        <TextButton title="Open official scheme page" icon="globe-outline" onPress={() => {}} />
      </View>

      <Dialog
        visible={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Start application?"
        description="Your profile details will be pre-filled and reviewed by you before any submission. This build is not connected to a live backend yet."
        confirmLabel="Begin"
        cancelLabel="Cancel"
        onConfirm={() => {
          setDialogOpen(false);
          navigation.navigate('Applications');
        }}
        icon="ribbon-outline"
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
    flexDirection: 'row',
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,255,255,0.25)',
    gap: spacing.lg,
  },
  heroMetaItem: {
    flex: 1,
  },
  heroMetaLabel: {
    color: colors.textOnDarkMuted,
  },
  heroMetaValue: {
    color: colors.textOnDark,
    marginTop: 2,
  },
  matchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.xl,
    padding: spacing.lg,
    gap: spacing.lg,
  },
  matchText: {
    flexShrink: 1,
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
  },
  matchDetail: {
    flex: 1,
  },
  matchHint: {
    color: colors.textMuted,
    marginTop: spacing.sm,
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
  deadlineCard: {
    flexDirection: 'row',
    alignItems: 'center',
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
});
