import type { DocumentDto, DocumentSummary, VerificationStatusCode } from '../services/documentApi';
import type { DocumentStatus, VaultDocument } from '../types/models';

export const DOCUMENT_STATUS_META: Record<
  VerificationStatusCode,
  { label: string; tone: 'success' | 'warning' | 'danger' | 'primary'; shortLabel: string }
> = {
  verified: { label: 'Verified information', tone: 'success', shortLabel: 'Verified' },
  needs_attention: { label: 'Needs attention', tone: 'warning', shortLabel: 'Needs attention' },
  expired: { label: 'Expired', tone: 'danger', shortLabel: 'Expired' },
  unable_to_verify: { label: 'Unable to verify', tone: 'primary', shortLabel: 'Unable to verify' },
};

const CATEGORY_ICON: Record<string, VaultDocument['icon']> = {
  aadhaar_identity: 'id',
  income_certificate: 'income',
  caste_certificate: 'caste',
  domicile_certificate: 'address',
  marksheet: 'education',
  college_id: 'institution',
  institution_certificate: 'institution',
  bank_document: 'bank',
  address_proof: 'address',
  age_proof: 'calendar',
  photo: 'photo',
  other: 'other',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** '2026-12-18T...' → '18 Dec 2026'; returns the input untouched when unparseable. */
export function formatDocumentDate(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

export function formatIncome(inr: number): string {
  return `₹${inr.toLocaleString('en-IN')}`;
}

/** Maps an API document to the card view model used across the vault UI. */
export function toVaultDocument(dto: DocumentDto): VaultDocument {
  const meta = DOCUMENT_STATUS_META[dto.verification.status] ?? DOCUMENT_STATUS_META.unable_to_verify;
  const firstWarning = dto.verification.warnings.find((w) => w.severity !== 'info');
  return {
    id: dto.id,
    title: dto.title,
    category: dto.category,
    documentType: dto.category_label,
    number: dto.document_number_masked ?? 'Not read',
    issuer: dto.issuer ?? 'Not read',
    expiresOn: formatDocumentDate(dto.effective_expiry),
    status: dto.verification.status as DocumentStatus,
    statusLabel: meta.shortLabel,
    updatedAt: formatDocumentDate(dto.updated_at) ?? '',
    sizeLabel: formatFileSize(dto.size_bytes),
    icon: CATEGORY_ICON[dto.category] ?? 'other',
    note: firstWarning?.message ?? (dto.verification.status === 'verified' ? dto.verification.summary : undefined),
  };
}

export function attentionCount(summary: DocumentSummary | null | undefined): number {
  if (!summary) return 0;
  return summary.needs_attention + summary.expired + summary.unable_to_verify;
}
