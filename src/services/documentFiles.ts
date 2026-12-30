import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { File as FsFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { env } from '../config/env';
import { fetchBlob, getFreshAccessToken } from './apiClient';
import { endpoints } from './endpoints';

/** A picked file, normalised across the document picker, camera and photo library. */
export type PickedFile = {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  /** Browser File object (web only); native platforms send `{ uri, name, type }`. */
  webFile?: File;
};

export const ALLOWED_MIME_TYPES = ['application/pdf', 'image/jpeg', 'image/png'] as const;

function fromDocumentAsset(asset: DocumentPicker.DocumentPickerAsset): PickedFile {
  return {
    uri: asset.uri,
    name: asset.name || 'document',
    mimeType: asset.mimeType || 'application/pdf',
    size: asset.size,
    webFile: asset.file,
  };
}

function fromImageAsset(asset: ImagePicker.ImagePickerAsset): PickedFile {
  const uri = asset.uri;
  const fallbackName = uri.split('/').pop()?.split('?')[0] || 'photo.jpg';
  return {
    uri,
    name: asset.fileName || fallbackName,
    mimeType: asset.mimeType || 'image/jpeg',
    size: asset.fileSize,
    webFile: asset.file,
  };
}

/** PDF/JPG/PNG picker for stored scans and downloads on the device. */
export async function pickDocumentFile(): Promise<PickedFile | null> {
  const result = await DocumentPicker.getDocumentAsync({
    type: [...ALLOWED_MIME_TYPES],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  return fromDocumentAsset(result.assets[0]);
}

export type CameraPickResult = { file: PickedFile } | { permissionDenied: true } | { cancelled: true };

/** Camera capture for paper documents. */
export async function pickPhotoFromCamera(): Promise<CameraPickResult> {
  const permission = await ImagePicker.requestCameraPermissionsAsync();
  if (!permission.granted) return { permissionDenied: true };
  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    quality: 0.75,
    exif: false,
  });
  if (result.canceled || !result.assets?.length) return { cancelled: true };
  return { file: fromImageAsset(result.assets[0]) };
}

/** Photo-library picker (also the camera fallback on web). */
export async function pickPhotoFromGallery(): Promise<PickedFile | null> {
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.75,
    exif: false,
  });
  if (result.canceled || !result.assets?.length) return null;
  return fromImageAsset(result.assets[0]);
}

/** Builds the multipart body for upload/replace calls. */
export function buildFileForm(file: PickedFile, fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (Platform.OS === 'web' && file.webFile) {
    form.append('file', file.webFile, file.name);
  } else {
    form.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
  }
  return form;
}

function downloadUrl(documentId: string, inline: boolean): string {
  return `${env.apiBaseUrl.replace(/\/$/, '')}${endpoints.documents.download(documentId, inline)}`;
}

function safeFileName(title: string, extension: string): string {
  const cleaned = title.replace(/[^\w.\-]+/g, '_').replace(/^_+|_+$/g, '') || 'document';
  return extension.startsWith('.') ? `${cleaned}${extension}` : `${cleaned}.${extension}`;
}

/**
 * Resolves a local URI suitable for `<Image source>` previews:
 * - web: authenticated fetch → Blob URL (caller should revoke when done)
 * - native: authenticated download into the cache directory via expo-file-system
 */
export async function resolvePreviewUri(documentId: string, extension: string): Promise<string> {
  if (Platform.OS === 'web') {
    const blob = await fetchBlob(endpoints.documents.download(documentId, true));
    return URL.createObjectURL(blob);
  }
  const token = await getFreshAccessToken();
  const destination = new FsFile(Paths.cache, `vault-preview-${documentId}${extension}`);
  const file = await FsFile.downloadFileAsync(downloadUrl(documentId, true), destination, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    idempotent: true,
  });
  return file.uri;
}

/**
 * Downloads the stored file for the user: a browser download on web; on native
 * a file in the documents directory that is then handed to the share sheet
 * (Save to Files / Drive / etc.). Returns a short confirmation message.
 */
export async function downloadDocumentFile(doc: {
  id: string;
  title: string;
  fileExtension: string;
  contentType: string;
}): Promise<string> {
  const fileName = safeFileName(doc.title, doc.fileExtension);
  if (Platform.OS === 'web') {
    const blob = await fetchBlob(endpoints.documents.download(doc.id));
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return 'Download started.';
  }
  const token = await getFreshAccessToken();
  const destination = new FsFile(Paths.document, fileName);
  const file = await FsFile.downloadFileAsync(downloadUrl(doc.id, false), destination, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    idempotent: true,
  });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, { mimeType: doc.contentType, dialogTitle: fileName });
    return 'Saved — use the share sheet to keep a copy.';
  }
  return 'Downloaded to the app documents folder.';
}
