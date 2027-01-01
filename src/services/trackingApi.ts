/** Citizen-entered SIMULATED application & payment tracker API (Phase 12 / Feature 5). */
import { api } from './apiClient';
import { endpoints } from './endpoints';
import type { GrievanceStage } from './grievanceApi';

export type TrackedApplication = {
  id: string;
  schemeId: string;
  schemeTitle: string;
  applicationReference: string;
  submittedOn: string;
  stage: GrievanceStage;
  stageLabel: string;
  progress: number;
  stageTrace: { key: string; label: string; completed: boolean; current?: boolean }[];
  benefitAmount: string | null;
  notes: string | null;
  officialSourceLabel: string | null;
  officialUrl: string | null;
  paymentCount: number;
  simulated: true;
  notice: string;
  createdAt: string | null;
  updatedAt: string | null;
};

export type TrackedPayment = {
  id: string;
  applicationId: string | null;
  schemeId: string;
  schemeTitle: string;
  amountInr: number;
  paidOn: string;
  reference: string | null;
  note: string | null;
  isVerified: false;
  simulated: true;
  notice: string;
  createdAt: string | null;
};

export type ApplicationInput = {
  scheme_id: string;
  application_reference: string;
  submitted_on: string;
  stage: GrievanceStage;
  benefit_amount?: string | null;
  notes?: string | null;
};

export type PaymentInput = {
  scheme_id: string;
  application_id?: string | null;
  amount_inr: number;
  paid_on: string;
  reference?: string | null;
  note?: string | null;
  acknowledged_simulated: boolean;
};

export type TrackedList<T> = { items: T[]; total: number; simulated: true; notice: string };

export const trackingApi = {
  listApplications: () => api.get<TrackedList<TrackedApplication>>(endpoints.tracking.applications),
  getApplication: (id: string) => api.get<TrackedApplication>(endpoints.tracking.application(id)),
  createApplication: (input: ApplicationInput) =>
    api.post<TrackedApplication>(endpoints.tracking.applications, input),
  updateApplication: (id: string, input: Partial<ApplicationInput>) =>
    api.patch<TrackedApplication>(endpoints.tracking.application(id), input),
  deleteApplication: (id: string) =>
    api.delete<{ deleted: boolean; id: string }>(endpoints.tracking.application(id)),
  listPayments: () => api.get<TrackedList<TrackedPayment>>(endpoints.tracking.payments),
  createPayment: (input: PaymentInput) => api.post<TrackedPayment>(endpoints.tracking.payments, input),
  deletePayment: (id: string) =>
    api.delete<{ deleted: boolean; id: string }>(endpoints.tracking.payment(id)),
};
