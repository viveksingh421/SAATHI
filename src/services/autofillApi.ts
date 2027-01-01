/** Smart autofill for sample application drafts (Phase 8) — mirrors backend/app/autofill/schemas.py. */
import { api } from './apiClient';
import { endpoints } from './endpoints';
import type { ChecklistDto } from './documentApi';

export type AutofillFieldSource = 'portfolio' | 'document' | 'user' | 'empty';
export type AutofillConfidence = 'verified' | 'readable' | 'attention' | 'manual';

export type AutofillField = {
  key: string;
  label: string;
  value: string;
  required: boolean;
  source: AutofillFieldSource;
  source_detail: string | null;
  confidence: AutofillConfidence;
  reason: string | null;
  editable: boolean;
};

export type AutofillDraft = {
  id: string;
  scheme_id: string;
  scheme_title: string;
  official_url: string | null;
  official_source_label: string | null;
  status: 'draft' | 'approved';
  simulated: boolean;
  fields: AutofillField[];
  summary: {
    total: number;
    filled: number;
    needs_review: number;
    missing: number;
    required_missing: number;
  };
  documents: ChecklistDto;
  consent_autofill_at: string;
  created_at: string;
  updated_at: string;
  approved_at: string | null;
  notice: string;
  disclaimer: string;
};

export type AutofillDraftSummary = {
  id: string;
  scheme_id: string;
  scheme_title: string;
  status: 'draft' | 'approved';
  required_missing: number;
  needs_review: number;
  updated_at: string;
  approved_at: string | null;
};

export const autofillApi = {
  list: () => api.get<{ items: AutofillDraftSummary[]; total: number }>(endpoints.autofill.drafts),
  get: (schemeId: string) => api.get<AutofillDraft>(endpoints.autofill.draft(schemeId)),
  prepare: (schemeId: string, consentAutofill: boolean, overrides: Record<string, string> = {}) =>
    api.post<AutofillDraft>(endpoints.autofill.drafts, {
      scheme_id: schemeId,
      consent_autofill: consentAutofill,
      overrides,
    }),
  saveOverrides: (schemeId: string, overrides: Record<string, string>) =>
    api.patch<AutofillDraft>(endpoints.autofill.draft(schemeId), { overrides }),
  approve: (schemeId: string, acknowledged: boolean) =>
    api.post<AutofillDraft>(endpoints.autofill.approve(schemeId), { acknowledged }),
  remove: (schemeId: string) =>
    api.delete<{ deleted: boolean; schemeId: string }>(endpoints.autofill.draft(schemeId)),
};
