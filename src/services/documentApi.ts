/** Document vault API calls (Phase 6) — mirrors backend/app/documents/schemas.py. */
import { api, requestForm } from './apiClient';
import { endpoints } from './endpoints';
import { buildFileForm, type PickedFile } from './documentFiles';

export type DocumentCategoryDto = {
  key: string;
  label: string;
  description: string;
  icon: string;
  expiry_applicable: boolean;
  expected_fields: string[];
  count: number;
};

export type CategoriesResponse = {
  categories: DocumentCategoryDto[];
  allowed_types: string[];
  max_file_mb: number;
  max_storage_mb_per_user: number;
  ai_ocr_available: boolean;
  disclaimer: string;
  consent_notice: string;
};

export type ExtractedFieldsDto = {
  name: string | null;
  date_of_birth: string | null;
  issue_date: string | null;
  expiry_date: string | null;
  document_number_masked: string | null;
  issuer: string | null;
  institution: string | null;
  income_amount: number | null;
  account_number_masked: string | null;
  address: string | null;
  caste_category: string | null;
  image_width: number | null;
  image_height: number | null;
};

export type VerificationWarningDto = {
  code: string;
  severity: 'error' | 'warning' | 'info';
  field: string | null;
  message: string;
};

export type VerificationStatusCode = 'verified' | 'needs_attention' | 'expired' | 'unable_to_verify';

export type DocumentVerificationDto = {
  status: VerificationStatusCode;
  status_label: string;
  summary: string;
  warnings: VerificationWarningDto[];
  disclaimer: string;
  checked_at: string | null;
};

export type DocumentDto = {
  id: string;
  title: string;
  category: string;
  category_label: string;
  original_filename: string;
  content_type: string;
  file_extension: string;
  size_bytes: number;
  sha256: string;
  document_number_masked: string | null;
  issuer: string | null;
  user_declared_expiry: string | null;
  effective_expiry: string | null;
  extracted: ExtractedFieldsDto;
  ocr: { status: string; engine: string; confidence: number | null; word_count: number };
  verification: DocumentVerificationDto;
  consent: { storage_at: string; ai_ocr: boolean };
  created_at: string;
  updated_at: string;
};

export type DocumentSummary = {
  total: number;
  verified: number;
  needs_attention: number;
  expired: number;
  unable_to_verify: number;
};

export type DocumentListResponse = {
  items: DocumentDto[];
  total: number;
  summary: DocumentSummary;
};

export type DocumentListParams = {
  category?: string | null;
  status?: string | null;
  q?: string | null;
};

export type UploadDocumentOptions = {
  category: string;
  title?: string | null;
  userDeclaredExpiry?: string | null;
  consentAiOcr?: boolean;
};

export type ChecklistItemStatus = 'satisfied' | 'needs_attention' | 'missing' | 'manual_review';

export type ChecklistItemDto = {
  required_document: string;
  category: string;
  category_label: string;
  optional: boolean;
  status: ChecklistItemStatus;
  matched_document: { id: string; title: string; status: string; status_label: string } | null;
  reasons: string[];
};

export type ChecklistDto = {
  scheme_id: string;
  scheme_title: string;
  official_url: string | null;
  summary: {
    total: number;
    satisfied: number;
    needs_attention: number;
    missing: number;
    manual_review: number;
    optional: number;
  };
  vault_total: number;
  items: ChecklistItemDto[];
  disclaimer: string;
  generated_at: string;
};

function buildQuery(params: DocumentListParams): string {
  const search = new URLSearchParams();
  if (params.category) search.set('category', params.category);
  if (params.status) search.set('status', params.status);
  if (params.q?.trim()) search.set('q', params.q.trim());
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const documentApi = {
  categories: () => api.get<CategoriesResponse>(endpoints.documents.categories),
  list: (params: DocumentListParams = {}) =>
    api.get<DocumentListResponse>(`${endpoints.documents.list}${buildQuery(params)}`),
  get: (id: string) => api.get<DocumentDto>(endpoints.documents.detail(id)),
  upload: (file: PickedFile, options: UploadDocumentOptions) => {
    const form = buildFileForm(file, {
      category: options.category,
      consent_storage: 'true',
      consent_ai_ocr: options.consentAiOcr ? 'true' : 'false',
      ...(options.title?.trim() ? { title: options.title.trim() } : {}),
      ...(options.userDeclaredExpiry ? { user_declared_expiry: options.userDeclaredExpiry } : {}),
    });
    return requestForm<DocumentDto>(endpoints.documents.upload, form);
  },
  replace: (id: string, file: PickedFile) => {
    const form = buildFileForm(file, { consent_storage: 'true' });
    return requestForm<DocumentDto>(endpoints.documents.replace(id), form);
  },
  patch: (id: string, body: { title?: string; category?: string; user_declared_expiry?: string | null }) =>
    api.patch<DocumentDto>(endpoints.documents.detail(id), body),
  remove: (id: string) => api.delete<{ deleted: boolean; id: string }>(endpoints.documents.detail(id)),
  verify: (id: string) => api.post<DocumentDto>(endpoints.documents.verify(id)),
  checklist: (schemeId: string) =>
    api.post<ChecklistDto>(endpoints.documents.checklist, { scheme_id: schemeId }),
};
