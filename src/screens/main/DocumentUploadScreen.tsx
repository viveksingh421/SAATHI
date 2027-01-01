import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

import { Screen } from '../../components/ui/Screen';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { AppText } from '../../components/ui/Text';
import { InputField } from '../../components/ui/InputField';
import { SelectField, type SelectOption } from '../../components/ui/SelectField';
import { CheckboxRow } from '../../components/ui/CheckboxRow';
import { LoadingState } from '../../components/ui/States';
import {
  ALLOWED_MIME_TYPES,
  pickDocumentFile,
  pickPhotoFromCamera,
  pickPhotoFromGallery,
  type PickedFile,
} from '../../services/documentFiles';
import { documentApi, type CategoriesResponse } from '../../services/documentApi';
import { errorMessage } from '../../hooks/usePortfolio';
import { formatFileSize } from '../../utils/documentView';
import { colors } from '../../theme/colors';
import { radii } from '../../theme/radii';
import { spacing } from '../../theme/spacing';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Upload flow: pick a PDF/photo, categorise it, capture consent, then OCR + verification run on the server. */
export default function DocumentUploadScreen() {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const presetCategory: string | undefined = route.params?.category;

  const [categories, setCategories] = useState<CategoriesResponse | null>(null);
  const [file, setFile] = useState<PickedFile | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(presetCategory ?? '');
  const [expiry, setExpiry] = useState('');
  const [consentStorage, setConsentStorage] = useState(false);
  const [consentStorageError, setConsentStorageError] = useState<string | undefined>(undefined);
  const [consentAi, setConsentAi] = useState(false);
  const [picking, setPicking] = useState<'device' | 'camera' | 'gallery' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    documentApi
      .categories()
      .then((cats) => {
        if (!alive) return;
        setCategories(cats);
        if (!presetCategory && cats.categories.length > 0) {
          setCategory((current) => current || cats.categories.find((c) => c.key === 'other')?.key || cats.categories[0].key);
        }
      })
      .catch(() => {
        if (alive) setError('Could not load document categories. You can still try uploading.');
      });
    return () => {
      alive = false;
    };
  }, [presetCategory]);

  const categoryOptions: SelectOption[] = useMemo(
    () =>
      (categories?.categories ?? []).map((c) => ({
        value: c.key,
        label: c.expiry_applicable ? `${c.label} (expires)` : c.label,
      })),
    [categories],
  );
  const selectedCategory = categories?.categories.find((c) => c.key === category);
  const maxBytes = (categories?.max_file_mb ?? 10) * 1024 * 1024;

  const acceptFile = (picked: PickedFile | null) => {
    if (!picked) return;
    setError(null);
    if (!(ALLOWED_MIME_TYPES as readonly string[]).includes(picked.mimeType)) {
      setError('Only PDF, JPG and PNG files can be uploaded.');
      return;
    }
    if (picked.size && picked.size > maxBytes) {
      setError(`This file is ${formatFileSize(picked.size)} — larger than the ${categories?.max_file_mb ?? 10} MB limit. Please use a smaller scan.`);
      return;
    }
    setFile(picked);
    if (!title.trim()) {
      setTitle(picked.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim());
    }
  };

  const onPickDevice = async () => {
    setPicking('device');
    try {
      acceptFile(await pickDocumentFile());
    } catch {
      setError('Could not open the file picker. Please try again.');
    } finally {
      setPicking(null);
    }
  };

  const onPickCamera = async () => {
    setPicking('camera');
    try {
      const result = await pickPhotoFromCamera();
      if ('permissionDenied' in result) {
        setError('Camera permission is needed to photograph a document. You can allow it in Settings, or choose the file instead.');
      } else if ('file' in result) {
        acceptFile(result.file);
      }
    } catch {
      setError('Could not open the camera. Please try again or choose a file.');
    } finally {
      setPicking(null);
    }
  };

  const onPickGallery = async () => {
    setPicking('gallery');
    try {
      acceptFile(await pickPhotoFromGallery());
    } catch {
      setError('Could not open your photo library. Please try again.');
    } finally {
      setPicking(null);
    }
  };

  const expiryValid = !expiry.trim() || (DATE_RE.test(expiry.trim()) && !Number.isNaN(Date.parse(expiry.trim())));

  const onSubmit = async () => {
    setError(null);
    if (!file) {
      setError('Please choose a PDF or photo first.');
      return;
    }
    if (!category) {
      setError('Please select a document category.');
      return;
    }
    if (!expiryValid) {
      setError('Expiry date must be in YYYY-MM-DD format (for example 2027-06-30), or left blank.');
      return;
    }
    if (!consentStorage) {
      setConsentStorageError('Please confirm storage consent to upload.');
      return;
    }
    setSubmitting(true);
    try {
      const dto = await documentApi.upload(file, {
        category,
        title: title.trim() || undefined,
        userDeclaredExpiry: expiry.trim() || undefined,
        consentAiOcr: consentAi && Boolean(categories?.ai_ocr_available),
      });
      navigation.replace('DocumentDetail', { documentId: dto.id });
    } catch (e) {
      setError(errorMessage(e, 'Upload failed. Please try again.'));
      setSubmitting(false);
    }
  };

  const busy = picking !== null || submitting;

  return (
    <Screen scroll maxWidth={720} contentContainerStyle={styles.content}>
      <ScreenHeader title="Upload document" subtitle="PDF, JPG or PNG · encrypted in your vault" />

      {error ? (
        <Card style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
          <AppText variant="small" style={styles.errorText}>
            {error}
          </AppText>
        </Card>
      ) : null}

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          CHOOSE FILE
        </AppText>
        {file ? (
          <View style={styles.fileRow}>
            <View style={styles.fileIconWrap}>
              <Ionicons
                name={file.mimeType === 'application/pdf' ? 'document-text-outline' : 'image-outline'}
                size={22}
                color={colors.primary}
              />
            </View>
            <View style={styles.fileTextWrap}>
              <AppText variant="smallMedium" numberOfLines={1}>
                {file.name}
              </AppText>
              <AppText variant="caption" style={styles.fileMeta}>
                {file.mimeType.replace('image/', '').toUpperCase()}
                {file.size ? ` · ${formatFileSize(file.size)}` : ''}
              </AppText>
            </View>
            <Pressable onPress={() => setFile(null)} hitSlop={8} accessibilityLabel="Remove chosen file" disabled={busy}>
              <Ionicons name="close-circle-outline" size={22} color={colors.textMuted} />
            </Pressable>
          </View>
        ) : (
          <AppText variant="small" style={styles.hintText}>
            Pick a clear copy — all four corners visible, no glare. Blurry scans fail the readability check.
          </AppText>
        )}
        <View style={styles.pickRow}>
          <Button
            title="Files"
            icon="folder-open-outline"
            variant="secondary"
            loading={picking === 'device'}
            disabled={busy}
            onPress={onPickDevice}
            style={styles.pickButton}
          />
          <Button
            title="Camera"
            icon="camera-outline"
            variant="secondary"
            loading={picking === 'camera'}
            disabled={busy}
            onPress={onPickCamera}
            style={styles.pickButton}
          />
          <Button
            title="Gallery"
            icon="images-outline"
            variant="secondary"
            loading={picking === 'gallery'}
            disabled={busy}
            onPress={onPickGallery}
            style={styles.pickButton}
          />
        </View>
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          DOCUMENT DETAILS
        </AppText>
        <InputField
          label="Title"
          value={title}
          onChangeText={setTitle}
          placeholder="e.g. Income Certificate 2026"
          editable={!busy}
        />
        {categories ? (
          <SelectField
            label="Category"
            value={category}
            options={categoryOptions}
            onChange={setCategory}
            placeholder="Select a category"
          />
        ) : (
          <LoadingState label="Loading categories" />
        )}
        {selectedCategory ? (
          <AppText variant="caption" style={styles.hintText}>
            {selectedCategory.description}
            {selectedCategory.expected_fields.length > 0
              ? ` We will look for: ${selectedCategory.expected_fields.join(', ')}.`
              : ''}
          </AppText>
        ) : null}
        <InputField
          label="Expiry date (optional)"
          value={expiry}
          onChangeText={setExpiry}
          placeholder="YYYY-MM-DD"
          hint="Leave blank if this document does not expire. You can also rely on the date printed on it."
          autoCapitalize="none"
          editable={!busy}
        />
      </Card>

      <Card style={styles.bodyCard}>
        <AppText variant="overline" style={styles.cardLabel}>
          YOUR CONSENT
        </AppText>
        <CheckboxRow
          checked={consentStorage}
          onChange={(next) => {
            setConsentStorage(next);
            if (next) setConsentStorageError(undefined);
          }}
          error={consentStorageError}
        >
          I agree to store this document encrypted in my Scheme Saathi vault so I can reuse it for
          scheme applications. I can delete it any time.
        </CheckboxRow>
        {categories?.ai_ocr_available ? (
          <CheckboxRow checked={consentAi} onChange={setConsentAi}>
            Optional: also let the AI reader OCR this image if the built-in reader cannot read it.
            The image is sent to the AI provider only for this reading.
          </CheckboxRow>
        ) : null}
        <AppText variant="caption" style={styles.hintText}>
          {categories?.consent_notice ??
            'Your document is encrypted on the server and only visible to you. It is never posted publicly.'}
        </AppText>
      </Card>

      <Button
        title={submitting ? 'Uploading and checking…' : 'Upload securely'}
        icon="cloud-upload-outline"
        size="large"
        fullWidth
        loading={submitting}
        disabled={busy || !categories}
        onPress={onSubmit}
      />
      <Pressable onPress={() => navigation.goBack()} disabled={busy} accessibilityRole="button" style={styles.cancelRow}>
        <AppText variant="bodyBold" style={styles.cancelText}>
          Cancel
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxxxl,
    gap: spacing.lg,
  },
  bodyCard: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardLabel: {
    color: colors.textMuted,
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
  hintText: {
    color: colors.textSecondary,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  fileIconWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileTextWrap: {
    flex: 1,
  },
  fileMeta: {
    color: colors.textMuted,
    marginTop: 2,
  },
  pickRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  pickButton: {
    flex: 1,
  },
  cancelRow: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  cancelText: {
    color: colors.primary,
  },
});
