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
import { Dialog } from '../../components/ui/Dialog';
import { sampleDocuments } from '../../data/documents';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const toneFor = {
  Verified: 'success',
  'Expiring Soon': 'warning',
  'Action Needed': 'danger',
  'Pending Review': 'primary',
} as const;

/** Document detail: metadata, preview placeholder and verification actions. */
export default function DocumentDetailScreen({ route }: { route: RouteProp<RootStackParamList, 'DocumentDetail'> }) {
  const navigation = useNavigation<any>();
  const document = sampleDocuments.find((item) => item.id === route.params.documentId) ?? sampleDocuments[0];
  const [dialogOpen, setDialogOpen] = useState(false);

  const requiresAction = document.status === 'Action Needed' || document.status === 'Expiring Soon';

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Document" subtitle={document.title} />

      <Card style={styles.previewCard}>
        <View style={styles.preview}>
          <Ionicons name="document-text-outline" size={34} color={colors.primary} />
          <AppText variant="caption" style={styles.previewLabel}>
            Document preview
          </AppText>
          <AppText variant="caption" style={styles.previewHint}>
            Preview rendering and OCR verification connect in a later phase.
          </AppText>
        </View>
        <View style={styles.previewFooter}>
          <Badge label={document.status} tone={toneFor[document.status]} />
          <Badge label={document.sizeLabel} tone="neutral" icon="document-outline" />
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          DOCUMENT DETAILS
        </AppText>
        <View style={styles.rows}>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Document type
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {document.documentType}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Number
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {document.number}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Issuer
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {document.issuer}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Expiry
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {document.expiresOn ?? 'Not specified'}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Last updated
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {document.updatedAt}
            </AppText>
          </View>
        </View>
      </Card>

      {document.note ? (
        <Card style={styles.noteCard}>
          <Ionicons name="information-circle-outline" size={16} color={colors.textMuted} />
          <AppText variant="caption" style={styles.noteText}>
            {document.note}
          </AppText>
        </Card>
      ) : null}

      <View style={styles.actionBlock}>
        <Button
          title={requiresAction ? 'Re-upload document' : 'Request verification'}
          onPress={() => setDialogOpen(true)}
          size="large"
          fullWidth
          variant={requiresAction ? 'primary' : 'secondary'}
          icon={requiresAction ? 'cloud-upload-outline' : 'shield-checkmark-outline'}
        />
        <TextButton title="Delete document" icon="trash-outline" onPress={() => setDialogOpen(true)} />
      </View>

      <Dialog
        visible={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={requiresAction ? 'Re-upload document?' : 'Confirm action'}
        description={
          requiresAction
            ? 'Upload a clear, recent copy of this document. Verification checks expiry, legibility and signature completeness.'
            : 'This action is not connected to a live backend in the current build.'
        }
        confirmLabel="Continue"
        cancelLabel="Cancel"
        tone={requiresAction ? 'primary' : 'primary'}
        onConfirm={() => {
          setDialogOpen(false);
          if (requiresAction) {
            navigation.navigate('DocumentVault');
          }
        }}
        icon={requiresAction ? 'cloud-upload-outline' : 'trash-outline'}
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
  previewCard: {
    gap: spacing.md,
    padding: spacing.lg,
  },
  preview: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.lg,
    gap: spacing.sm,
  },
  previewLabel: {
    color: colors.textMuted,
    marginTop: spacing.sm,
  },
  previewHint: {
    color: colors.textMuted,
    textAlign: 'center',
  },
  previewFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  bodyCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardLabel: {
    color: colors.textMuted,
  },
  rows: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  rowLabel: {
    color: colors.textMuted,
  },
  rowValue: {
    color: colors.text,
    textAlign: 'right',
    flex: 1,
    marginLeft: spacing.md,
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.lg,
    backgroundColor: colors.surfaceAlt,
  },
  noteText: {
    color: colors.textSecondary,
    flex: 1,
  },
  actionBlock: {
    gap: spacing.md,
    alignItems: 'center',
  },
});
