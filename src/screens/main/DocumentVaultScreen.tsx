import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button, TextButton } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { Badge } from '../../components/ui/Badge';
import { FilterChip } from '../../components/ui/FilterChip';
import { DocumentCard } from '../../components/domain/DocumentCard';
import { EmptyState } from '../../components/ui/States';
import { Dialog } from '../../components/ui/Dialog';
import { documentTypes, sampleDocuments } from '../../data/documents';
import type { VaultDocument } from '../../types/models';
import { colors } from '../../theme/colors';
import { spacing } from '../../theme/spacing';

/** Document vault: filtering, verification status, upload placeholder and detail navigation. */
export default function DocumentVaultScreen() {
  const navigation = useNavigation<any>();
  const [filter, setFilter] = useState<string>('All');
  const [dialogOpen, setDialogOpen] = useState(false);

  const filtered = filter === 'All' ? sampleDocuments : sampleDocuments.filter((doc) => doc.documentType === filter);
  const actionCount = sampleDocuments.filter((doc) => doc.status === 'Action Needed' || doc.status === 'Expiring Soon').length;

  const handleAction = (document: VaultDocument) => {
    if (document.status === 'Action Needed' || document.status === 'Expiring Soon') {
      setDialogOpen(true);
    } else {
      navigation.navigate('DocumentDetail', { documentId: document.id });
    }
  };

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Document Vault" subtitle="Securely stored and verified" />

      <View style={styles.summaryRow}>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>
            {sampleDocuments.length}
          </AppText>
          <AppText variant="caption" style={styles.summaryLabel}>
            Documents
          </AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>
            {sampleDocuments.filter((d) => d.status === 'Verified').length}
          </AppText>
          <AppText variant="caption" style={styles.summaryLabel}>
            Verified
          </AppText>
        </View>
        <View style={styles.summaryCard}>
          <AppText variant="number" style={styles.summaryValue}>
            {actionCount}
          </AppText>
          <AppText variant="caption" style={styles.summaryLabel}>
            Need attention
          </AppText>
        </View>
      </View>

      <View style={styles.filterRow}>
        {documentTypes.map((item) => (
          <FilterChip key={item} label={item} selected={filter === item} onPress={() => setFilter(item)} />
        ))}
      </View>

      {actionCount > 0 ? (
        <Card style={styles.attentionCard}>
          <Badge label={`${actionCount} need attention`} tone="warning" icon="alert-circle-outline" />
          <AppText variant="caption" style={styles.attentionText}>
            Some documents are expired, unreadable or missing a signature. Fix these to avoid application rejections.
          </AppText>
        </Card>
      ) : null}

      {filtered.length === 0 ? (
        <EmptyState
          title="No documents in this category"
          description="Upload or re-upload a document to see it here."
          icon="folder-outline"
          actionLabel="Upload document"
          onAction={() => setDialogOpen(true)}
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((document) => (
            <DocumentCard
              key={document.id}
              document={document}
              onPress={() => navigation.navigate('DocumentDetail', { documentId: document.id })}
              onAction={handleAction}
            />
          ))}
        </View>
      )}

      <Button
        title="Upload new document"
        onPress={() => setDialogOpen(true)}
        variant="secondary"
        fullWidth
        icon="cloud-upload-outline"
      />
      <TextButton title="Learn how documents are verified" icon="information-circle-outline" onPress={() => navigation.navigate('HelpAndSupport')} />

      <Dialog
        visible={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title="Upload document"
        description="Document upload, OCR and verification are not connected in this build. They are designed for the verified document vault in a later phase."
        confirmLabel="Got it"
        cancelLabel="Cancel"
        onConfirm={() => setDialogOpen(false)}
        icon="cloud-upload-outline"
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
  summaryRow: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 18,
    paddingVertical: spacing.md,
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    color: colors.primary,
  },
  summaryLabel: {
    color: colors.textMuted,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  attentionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.warningSoft,
  },
  attentionText: {
    color: colors.textSecondary,
    flex: 1,
  },
  list: {
    gap: spacing.md,
  },
});
