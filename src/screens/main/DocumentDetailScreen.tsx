import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Image, Linking, StyleSheet, View } from 'react-native';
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
import { InputField } from '../../components/ui/InputField';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { EmptyState, LoadingState } from '../../components/ui/States';
import { useDocument } from '../../hooks/useDocuments';
import { errorMessage } from '../../hooks/usePortfolio';
import {
  documentApi,
  type CategoriesResponse,
  type DocumentDto,
} from '../../services/documentApi';
import {
  downloadDocumentFile,
  pickDocumentFile,
  resolvePreviewUri,
  type PickedFile,
} from '../../services/documentFiles';
import { DOCUMENT_STATUS_META, formatDocumentDate, formatFileSize, formatIncome } from '../../utils/documentView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const ENGINE_LABELS: Record<string, string> = {
  'pdf-text': 'PDF text layer',
  tesseract: 'OCR reader',
  'gemini-vision': 'AI reader',
  none: 'OCR unavailable',
};

function severityIcon(severity: string): { name: keyof typeof Ionicons.glyphMap; color: string } {
  if (severity === 'error') return { name: 'alert-circle', color: colors.danger };
  if (severity === 'warning') return { name: 'alert-circle-outline', color: colors.warning };
  return { name: 'information-circle-outline', color: colors.info };
}

function extractedRows(dto: DocumentDto): [string, string][] {
  const x = dto.extracted;
  const rows: [string, string][] = [];
  const add = (label: string, value?: string | null) => {
    if (value) rows.push([label, value]);
  };
  add('Name', x.name);
  add('Document / certificate number', dto.document_number_masked ?? x.document_number_masked);
  add('Issuer', dto.issuer ?? x.issuer);
  add('Institution', x.institution);
  if (x.income_amount != null) add('Income (as read)', formatIncome(x.income_amount));
  add('Date of birth', formatDocumentDate(x.date_of_birth));
  add('Issue date', formatDocumentDate(x.issue_date));
  add('Expiry / valid till', formatDocumentDate(dto.effective_expiry));
  add('Account number', x.account_number_masked);
  add('Address', x.address);
  add('Category', x.caste_category);
  if (x.image_width && x.image_height) add('Image size', `${x.image_width} × ${x.image_height}px`);
  return rows;
}

/** Document detail: preview, extracted details, verification reasons, and vault actions. */
export default function DocumentDetailScreen({ route }: { route: RouteProp<RootStackParamList, 'DocumentDetail'> }) {
  const navigation = useNavigation<any>();
  const navRoute = useRoute<any>();
  const documentId: string = route.params?.documentId ?? navRoute.params?.documentId ?? '';
  const { document, setDocument, loading, error, reload } = useDocument(documentId);

  const [categories, setCategories] = useState<CategoriesResponse | null>(null);
  const [previewUri, setPreviewUri] = useState<string | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editExpiry, setEditExpiry] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [replaceFile, setReplaceFile] = useState<PickedFile | null>(null);

  useEffect(() => {
    documentApi.categories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    if (document) {
      setEditTitle(document.title);
      setEditCategory(document.category);
      setEditExpiry(document.user_declared_expiry ?? '');
    }
  }, [document]);

  const isImage = document?.content_type.startsWith('image/') ?? false;

  useEffect(() => {
    if (!document || !isImage) return;
    let alive = true;
    let createdUrl: string | null = null;
    setPreviewBusy(true);
    resolvePreviewUri(document.id, document.file_extension)
      .then((uri) => {
        if (!alive) return;
        createdUrl = uri;
        setPreviewUri(uri);
      })
      .catch(() => {
        if (alive) setPreviewError('Preview could not be loaded. Use Download to view the file.');
      })
      .finally(() => {
        if (alive) setPreviewBusy(false);
      });
    return () => {
      alive = false;
      if (createdUrl && createdUrl.startsWith('blob:')) URL.revokeObjectURL(createdUrl);
    };
  }, [document, isImage]);

  const categoryOptions: SelectOption[] = useMemo(
    () => (categories?.categories ?? []).map((c) => ({ value: c.key, label: c.label })),
    [categories],
  );

  if (loading && !document) {
    return (
      <Screen scroll contentContainerStyle={styles.content} maxWidth={900}>
        <ScreenHeader title="Document" subtitle="Loading…" />
        <LoadingState label="Loading document" />
      </Screen>
    );
  }

  if (!document) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        <ScreenHeader title="Document" subtitle="Not available" />
        <EmptyState
          icon="cloud-offline-outline"
          title="Document unavailable"
          description={error ?? 'This document could not be loaded.'}
          actionLabel="Try again"
          onAction={reload}
        />
      </Screen>
    );
  }

  const meta = DOCUMENT_STATUS_META[document.verification.status] ?? DOCUMENT_STATUS_META.unable_to_verify;
  const rows = extractedRows(document);
  const checkedAt = formatDocumentDate(document.verification.checked_at);
  const criticalWarnings = document.verification.warnings.filter((w) => w.severity !== 'info');
  const infoWarnings = document.verification.warnings.filter((w) => w.severity === 'info');

  const runAction = async (name: string, action: () => Promise<void>) => {
    setBusyAction(name);
    setActionError(null);
    setNotice(null);
    try {
      await action();
    } catch (e) {
      setActionError(errorMessage(e, 'Something went wrong. Please try again.'));
    } finally {
      setBusyAction(null);
    }
  };

  const onDownload = () =>
    runAction('download', async () => {
      const message = await downloadDocumentFile({
        id: document.id,
        title: document.title,
        fileExtension: document.file_extension,
        contentType: document.content_type,
      });
      setNotice(message);
    });

  const onOpenPreview = () =>
    runAction('preview', async () => {
      const uri = previewUri ?? (await resolvePreviewUri(document.id, document.file_extension));
      setPreviewUri(uri);
      await Linking.openURL(uri);
    });

  const onVerify = () =>
    runAction('verify', async () => {
      const updated = await documentApi.verify(document.id);
      setDocument(updated);
      setNotice(`Re-checked: ${updated.verification.status_label}.`);
    });

  const onSaveEdits = () => {
    if (editExpiry.trim() && !(DATE_RE.test(editExpiry.trim()) && !Number.isNaN(Date.parse(editExpiry.trim())))) {
      setActionError('Expiry date must be in YYYY-MM-DD format, or blank.');
      return;
    }
    void runAction('save', async () => {
      const body: { title?: string; category?: string; user_declared_expiry?: string | null } = {};
      if (editTitle.trim() && editTitle.trim() !== document.title) body.title = editTitle.trim();
      if (editCategory && editCategory !== document.category) body.category = editCategory;
      const expiryValue = editExpiry.trim() || null;
      if (expiryValue !== (document.user_declared_expiry ?? null)) body.user_declared_expiry = expiryValue;
      if (Object.keys(body).length === 0) {
        setNotice('No changes to save.');
        return;
      }
      const updated = await documentApi.patch(document.id, body);
      setDocument(updated);
      setPreviewUri(null);
      setNotice('Changes saved and verification re-run.');
    });
  };

  const onPickReplacement = async () => {
    try {
      const picked = await pickDocumentFile();
      if (picked) setReplaceFile(picked);
    } catch {
      setActionError('Could not open the file picker. Please try again.');
    }
  };

  const onConfirmReplace = () => {
    const picked = replaceFile;
    setReplaceFile(null);
    if (!picked) return;
    void runAction('replace', async () => {
      const updated = await documentApi.replace(document.id, picked);
      setDocument(updated);
      setPreviewUri(null);
      setNotice('Document replaced and re-checked.');
    });
  };

  const onConfirmDelete = () =>
    runAction('delete', async () => {
      await documentApi.remove(document.id);
      navigation.goBack();
    });

  const busy = busyAction !== null;
  const needsAttention = document.verification.status !== 'verified';

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader title="Document" subtitle={document.title} />

      {actionError ? (
        <Card style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <AppText variant="small" style={styles.errorText}>
            {actionError}
          </AppText>
        </Card>
      ) : null}
      {notice ? (
        <Card style={styles.noticeCard}>
          <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
          <AppText variant="small" style={styles.noticeText}>
            {notice}
          </AppText>
        </Card>
      ) : null}

      <Card style={styles.previewCard}>
        {isImage ? (
          previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.previewImage} resizeMode="contain" accessibilityLabel={`Preview of ${document.title}`} />
          ) : (
            <View style={styles.preview}>
              {previewBusy ? (
                <ActivityIndicator size="large" color={colors.primary} />
              ) : (
                <Ionicons name="image-outline" size={34} color={colors.primary} />
              )}
              <AppText variant="caption" style={styles.previewLabel}>
                {previewError ?? 'Loading preview…'}
              </AppText>
            </View>
          )
        ) : (
          <View style={styles.preview}>
            <Ionicons name="document-text-outline" size={34} color={colors.primary} />
            <AppText variant="caption" style={styles.previewLabel}>
              PDF document
            </AppText>
            <AppText variant="caption" style={styles.previewHint}>
              Open it with your PDF viewer — the stored copy is private to your vault.
            </AppText>
            <Button
              title="Open preview"
              icon="open-outline"
              variant="secondary"
              size="medium"
              loading={busyAction === 'preview'}
              disabled={busy}
              onPress={onOpenPreview}
            />
          </View>
        )}
        <View style={styles.previewFooter}>
          <Badge label={document.verification.status_label} tone={meta.tone} />
          <Badge label={document.category_label} tone="neutral" icon="folder-outline" />
          <Badge label={formatFileSize(document.size_bytes)} tone="neutral" icon="document-outline" />
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          VERIFICATION — {document.verification.status_label.toUpperCase()}
        </AppText>
        <AppText variant="body" style={styles.summaryText}>
          {document.verification.summary}
        </AppText>
        <AppText variant="caption" style={styles.metaLine}>
          Read with {ENGINE_LABELS[document.ocr.engine] ?? document.ocr.engine}
          {document.ocr.word_count > 0 ? ` · ${document.ocr.word_count} words` : ''}
          {document.ocr.confidence != null ? ` · ${Math.round(document.ocr.confidence)}% confidence` : ''}
          {checkedAt ? ` · checked ${checkedAt}` : ''}
        </AppText>

        {criticalWarnings.length > 0 ? (
          <View style={styles.warnings}>
            {criticalWarnings.map((warning) => {
              const icon = severityIcon(warning.severity);
              return (
                <View key={warning.code} style={styles.warningRow}>
                  <Ionicons name={icon.name} size={17} color={icon.color} style={styles.warningIcon} />
                  <AppText variant="small" style={styles.warningText}>
                    {warning.message}
                  </AppText>
                </View>
              );
            })}
          </View>
        ) : null}
        {infoWarnings.map((warning) => (
          <View key={warning.code} style={styles.warningRow}>
            <Ionicons name="information-circle-outline" size={17} color={colors.info} style={styles.warningIcon} />
            <AppText variant="small" style={styles.warningText}>
              {warning.message}
            </AppText>
          </View>
        ))}

        <View style={styles.disclaimerRow}>
          <Ionicons name="shield-outline" size={15} color={colors.textMuted} />
          <AppText variant="caption" style={styles.disclaimerText}>
            {document.verification.disclaimer}
          </AppText>
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          DETAILS READ FROM THE DOCUMENT
        </AppText>
        {rows.length > 0 ? (
          <View style={styles.rows}>
            {rows.map(([label, value]) => (
              <View key={label} style={styles.row}>
                <AppText variant="caption" style={styles.rowLabel}>
                  {label}
                </AppText>
                <AppText variant="smallMedium" style={styles.rowValue}>
                  {value}
                </AppText>
              </View>
            ))}
          </View>
        ) : (
          <AppText variant="small" style={styles.hintText}>
            No details could be read automatically from this file. The preview above still works — check it
            yourself, or replace it with a clearer scan.
          </AppText>
        )}
        <View style={styles.rows}>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              File name
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue} numberOfLines={1}>
              {document.original_filename}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Added
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {formatDocumentDate(document.created_at) ?? '—'}
            </AppText>
          </View>
          <View style={styles.row}>
            <AppText variant="caption" style={styles.rowLabel}>
              Storage consent
            </AppText>
            <AppText variant="smallMedium" style={styles.rowValue}>
              {formatDocumentDate(document.consent.storage_at) ?? '—'}
              {document.consent.ai_ocr ? ' · AI reader allowed' : ''}
            </AppText>
          </View>
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          EDIT DETAILS
        </AppText>
        <InputField label="Title" value={editTitle} onChangeText={setEditTitle} editable={!busy} />
        {categories ? (
          <SelectField
            label="Category"
            value={editCategory}
            options={categoryOptions}
            onChange={setEditCategory}
            placeholder="Select a category"
          />
        ) : null}
        <InputField
          label="Expiry date (optional)"
          value={editExpiry}
          onChangeText={setEditExpiry}
          placeholder="YYYY-MM-DD"
          hint="Blank clears a date you added yourself. Dates printed on the document are still used."
          autoCapitalize="none"
          editable={!busy}
        />
        <Button
          title="Save changes"
          icon="checkmark-outline"
          variant="secondary"
          loading={busyAction === 'save'}
          disabled={busy}
          onPress={onSaveEdits}
        />
      </Card>

      <View style={styles.actionBlock}>
        <Button
          title="Download document"
          icon="download-outline"
          size="large"
          fullWidth
          variant="primary"
          loading={busyAction === 'download'}
          disabled={busy}
          onPress={onDownload}
        />
        <View style={styles.twoButtons}>
          <Button
            title="Re-run verification"
            icon="shield-checkmark-outline"
            variant="secondary"
            loading={busyAction === 'verify'}
            disabled={busy}
            onPress={onVerify}
            style={styles.flexButton}
          />
          <Button
            title={needsAttention ? 'Replace file' : 'Replace file'}
            icon="cloud-upload-outline"
            variant="secondary"
            loading={busyAction === 'replace'}
            disabled={busy}
            onPress={onPickReplacement}
            style={styles.flexButton}
          />
        </View>
        <TextButton title="Delete document permanently" icon="trash-outline" onPress={() => setConfirmDelete(true)} />
        <AppText variant="caption" style={styles.deleteHint}>
          Deletion overwrites the stored file and removes it from your vault. This cannot be undone.
        </AppText>
      </View>

      <Dialog
        visible={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete this document?"
        description={`“${document.title}” will be permanently deleted from your vault (the stored file is overwritten first). Applications already submitted outside the app are not affected.`}
        confirmLabel={busyAction === 'delete' ? 'Deleting…' : 'Delete forever'}
        cancelLabel="Keep it"
        tone="danger"
        icon="trash-outline"
        onConfirm={() => {
          setConfirmDelete(false);
          void onConfirmDelete();
        }}
      />
      <Dialog
        visible={replaceFile !== null}
        onClose={() => setReplaceFile(null)}
        title="Replace stored file?"
        description={
          replaceFile
            ? `Replace the vault copy with “${replaceFile.name}”? Title and category stay the same; OCR and verification run again on the new file.`
            : ''
        }
        confirmLabel="Replace file"
        cancelLabel="Cancel"
        icon="cloud-upload-outline"
        onConfirm={onConfirmReplace}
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
    paddingHorizontal: spacing.lg,
  },
  previewImage: {
    width: '100%',
    height: 280,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.lg,
  },
  previewLabel: {
    color: colors.textMuted,
    marginTop: spacing.sm,
    textAlign: 'center',
  },
  previewHint: {
    color: colors.textMuted,
    textAlign: 'center',
  },
  previewFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  bodyCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardLabel: {
    color: colors.textMuted,
  },
  summaryText: {
    color: colors.text,
  },
  metaLine: {
    color: colors.textMuted,
  },
  warnings: {
    gap: spacing.sm,
  },
  warningRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  warningIcon: {
    marginTop: 2,
  },
  warningText: {
    color: colors.textSecondary,
    flex: 1,
  },
  disclaimerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: spacing.md,
  },
  disclaimerText: {
    color: colors.textMuted,
    flex: 1,
  },
  rows: {
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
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
  hintText: {
    color: colors.textSecondary,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.dangerSoft,
  },
  errorText: {
    color: colors.danger,
    flex: 1,
  },
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.primarySoft,
  },
  noticeText: {
    color: colors.primaryDeep,
    flex: 1,
  },
  actionBlock: {
    gap: spacing.md,
  },
  twoButtons: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  flexButton: {
    flex: 1,
  },
  deleteHint: {
    color: colors.textMuted,
    textAlign: 'center',
  },
});
