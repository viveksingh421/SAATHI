/** Delay assessment and grievance draft API (Phase 10) — mirrors backend/app/grievance/*. */
import { api } from './apiClient';
import { endpoints } from './endpoints';

export type GrievanceStage =
  | 'submitted'
  | 'under_review'
  | 'documents_required'
  | 'approved'
  | 'payment_processing'
  | 'payment_completed'
  | 'rejected';

export type DraftType = 'follow_up' | 'grievance';

export type GrievanceCase = {
  scheme_id: string;
  application_reference: string | null;
  submitted_on: string;
  stage: GrievanceStage;
  official_expected_days: number | null;
  official_source_note: string | null;
};

export type OfficialChannel = {
  label: string;
  detail: string;
  url: string | null;
  sourceLabel: string;
};

export type SampleTimeline = {
  schemeId: string;
  schemeTitle: string;
  sampleExpectedDays: number;
  sampleNote: string;
  officialSourceLabel: string;
  officialUrl: string;
  simulated: true;
  notice: string;
};

export type DelayAssessment = {
  schemeId: string;
  schemeTitle: string;
  applicationReference: string | null;
  submittedOn: string;
  stage: GrievanceStage;
  stageLabel: string;
  daysElapsed: number;
  officialSourceLabel: string;
  officialUrl: string;
  channels: OfficialChannel[];
  disclaimer: string;
  isOfficialFinding: false;
  status: 'closed' | 'no_timeline' | 'within_expected' | 'may_be_delayed' | 'delayed_against_timeline';
  expectedDays: number | null;
  expectedBy: string | null;
  daysOverdue: number;
  basis: 'user_supplied_official' | 'sample_indicative' | null;
  simulated: boolean;
  notice: string | null;
  explanation: string;
  suggestedAction: string;
};

export type GrievanceDraft = {
  id: string;
  schemeId: string;
  schemeTitle: string | null;
  applicationReference: string | null;
  draftType: DraftType;
  status: 'draft' | 'approved';
  subject: string;
  body: string;
  case: GrievanceCase;
  assessment: DelayAssessment;
  channels: OfficialChannel[];
  approvalRequired: true;
  submitted: false;
  notice: string | null;
  disclaimer: string;
  createdAt: string | null;
  updatedAt: string | null;
  approvedAt: string | null;
};

export type GrievanceDraftSummary = {
  id: string;
  schemeId: string;
  schemeTitle: string | null;
  applicationReference: string | null;
  draftType: DraftType;
  status: 'draft' | 'approved';
  subject: string;
  updatedAt: string | null;
  approvedAt: string | null;
};

export type GenerateDraftInput = {
  case: GrievanceCase;
  draft_type: DraftType;
  citizen_name?: string | null;
  extra_details?: string | null;
};

export const grievanceApi = {
  timelines: () =>
    api.get<{
      items: SampleTimeline[];
      simulated: true;
      notice: string;
      disclaimer: string;
    }>(endpoints.grievance.timelines, { auth: false }),
  channels: (schemeId?: string | null) =>
    api.get<{ items: OfficialChannel[]; notice: string }>(
      `${endpoints.grievance.channels}${schemeId ? `?scheme_id=${encodeURIComponent(schemeId)}` : ''}`,
      { auth: false },
    ),
  checkDelay: (caseData: GrievanceCase) =>
    api.post<DelayAssessment>(endpoints.grievance.checkDelay, caseData),
  generateDraft: (input: GenerateDraftInput) =>
    api.post<GrievanceDraft>(endpoints.grievance.drafts, input),
  listDrafts: () =>
    api.get<{ items: GrievanceDraftSummary[]; total: number }>(endpoints.grievance.drafts),
  getDraft: (id: string) => api.get<GrievanceDraft>(endpoints.grievance.draft(id)),
  updateDraft: (id: string, patch: { subject?: string; body?: string }) =>
    api.patch<GrievanceDraft>(endpoints.grievance.draft(id), patch),
  approveDraft: (id: string, acknowledged: boolean) =>
    api.post<GrievanceDraft>(endpoints.grievance.approve(id), { acknowledged }),
  deleteDraft: (id: string) =>
    api.delete<{ deleted: boolean; id: string }>(endpoints.grievance.draft(id)),
};
