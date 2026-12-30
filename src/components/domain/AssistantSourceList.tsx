/** Verified RAG source references: official link, source label, verification date and status. */
import React from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AppText } from '../ui/Text';
import { Badge } from '../ui/Badge';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';
import type { AssistantSource } from '../../types/models';

export function AssistantSourceList({
  sources,
  compact = false,
}: {
  sources: AssistantSource[];
  compact?: boolean;
}) {
  const usable = sources.filter((s) => s.url || s.title);
  if (!usable.length) return null;

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Ionicons name="library-outline" size={13} color={colors.primary} />
        <AppText variant="caption" style={styles.headingText}>
          Verified sources
        </AppText>
      </View>
      {usable.slice(0, compact ? 3 : 8).map((source) => (
        <Pressable
          key={source.docId}
          onPress={() => source.url && Linking.openURL(source.url)}
          disabled={!source.url}
          accessibilityRole={source.url ? 'link' : undefined}
          style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
        >
          <Ionicons
            name={source.url ? 'link-outline' : 'document-text-outline'}
            size={14}
            color={colors.primary}
            style={styles.icon}
          />
          <View style={styles.body}>
            <AppText variant="caption" style={styles.title} numberOfLines={2}>
              {source.title}
            </AppText>
            <AppText variant="caption" style={styles.meta} numberOfLines={2}>
              {source.sourceLabel} · Verified on {source.lastVerified} · {source.verificationStatus}
              {source.indicative ? ' · indicative deadline' : ''}
            </AppText>
            {source.url ? (
              <AppText variant="caption" style={styles.url} numberOfLines={1}>
                {source.url}
              </AppText>
            ) : null}
          </View>
        </Pressable>
      ))}
      {usable.some((s) => s.verificationStatus !== 'official' && s.verificationStatus !== 'glossary') ? (
        <Badge label="Unverified record — confirm on the official portal" tone="warning" icon="warning-outline" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
    marginTop: spacing.sm,
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headingText: {
    color: colors.primary,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  icon: {
    marginTop: 2,
    marginRight: 8,
  },
  body: {
    flex: 1,
    gap: 2,
  },
  title: {
    color: colors.text,
  },
  meta: {
    color: colors.textSecondary,
  },
  url: {
    color: colors.primary,
  },
});
