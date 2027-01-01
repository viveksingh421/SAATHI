/** Rejection analysis API (Phase 9) — mirrors backend/app/rejection/schemas.py & service.py. */
import { api, requestForm } from './apiClient';
import { endpoints } from './endpoints';
import { buildFileForm, type PickedFile } from './documentFiles';
import type { ChecklistDto } from './documentApi';

export type ConfirmedReason = {
  code: string;
  title: string;
  quote: string;
  simpleExplanation: string;
  correctiveAction: string;
  documentHints: string[];
  basis: 'confirmed_from_notice';
};

export type PossibleCause = {
  code: string;
  title: string;
  explanation: string;
  suggestedAction: string;
  basis: 'portfolio_check' | 'document_check' | 'ai_possibility' | 'manual_review';
};

export type RejectionAnalysisResult = {
  id: string;
  createdAt: string | null;
  status: 'analysed' | 'unable_to_read';
  sourceType: 'text' | 'notice';
  schemeId: string | null;
  schemeTitle: string | null;
  officialUrl: string | null;
  ocr: { status: string; engine: string; detail: string; wordCount: number } | null;
  isOfficialDecision: boolean;
  simulated: boolean;
  confirmedReasons: ConfirmedReason[];
  possibleCauses: PossibleCause[];
  plainLanguageSummary: string;
  correctiveActions: string[];
  documentChecklist: ChecklistDto | null;
  officialAssistance: { label: string; detail: string; url: string | null }[];
  notice: string | null;
  disclaimer: string;
};

export type RejectionAnalysisSummary = {
  id: string;
  createdAt: string | null;
  sourceType: 'text' | 'notice';
  status: string;
  schemeId: string | null;
  schemeTitle: string | null;
  confirmedCount: number;
  possibleCount: number;
  summary: string;
};

export const rejectionApi = {
  analyzeText: (text: string, schemeId?: string | null) =>
    api.post<RejectionAnalysisResult>(endpoints.rejection.analyze, {
      text,
      ...(schemeId ? { scheme_id: schemeId } : {}),
    }),
  analyzeNotice: (file: PickedFile, schemeId?: string | null) => {
    const form = buildFileForm(file, schemeId ? { scheme_id: schemeId } : {});
    return requestForm<RejectionAnalysisResult>(endpoints.rejection.analyzeNotice, form);
  },
  list: () =>
    api.get<{ items: RejectionAnalysisSummary[]; total: number }>(endpoints.rejection.list),
  get: (id: string) => api.get<RejectionAnalysisResult>(endpoints.rejection.detail(id)),
  remove: (id: string) =>
    api.delete<{ deleted: boolean; id: string }>(endpoints.rejection.detail(id)),
};
