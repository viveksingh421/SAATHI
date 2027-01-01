/** Local SIMULATED hash-chained payment ledger API (Phase 13 / Feature 6). */
import { api } from './apiClient';
import { endpoints } from './endpoints';

export type LedgerIntegrity = {
  valid: boolean;
  count: number;
  brokenAtSequence: number | null;
  mode: 'local_hash_chain';
  simulated: true;
  notice: string;
  disclaimer: string;
};

export type LedgerEvent = {
  id: string;
  sequence: number;
  schemeId: string;
  amountInr: number;
  eventDate: string;
  referenceHash: string;
  prevHash: string;
  hash: string;
  createdAt: string | null;
  simulated: true;
  chainValid: boolean;
};

export type LedgerResponse = {
  items: LedgerEvent[];
  total: number;
  chainLength: number;
  integrity: LedgerIntegrity;
  simulated: true;
  mode: 'local_hash_chain';
  notice: string;
  disclaimer: string;
};

export type LedgerEventInput = {
  scheme_id: string;
  amount_inr: number;
  event_date: string;
  reference?: string | null;
  acknowledged_simulated: boolean;
};

export const ledgerApi = {
  list: () => api.get<LedgerResponse>(endpoints.ledger.list),
  verify: () => api.get<LedgerIntegrity>(endpoints.ledger.verify),
  append: (input: LedgerEventInput) => api.post<LedgerResponse & { event: LedgerEvent }>(endpoints.ledger.events, input),
};
