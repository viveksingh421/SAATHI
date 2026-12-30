/** Scheme catalogue, discovery, recommendation, bookmark and recently-viewed API calls. */
import { api } from './apiClient';
import { endpoints } from './endpoints';
import type {
  RecentSchemesResponse,
  SaveResponse,
  Scheme,
  SchemeFilterOptions,
  SchemeListResponse,
  SchemeQueryParams,
  SchemeRecommendations,
  SavedSchemesResponse,
  ViewResponse,
  PaymentEvent,
} from '../types/models';

function buildQuery(params: SchemeQueryParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set('q', params.q);
  if (params.category && params.category !== 'All') search.set('category', params.category);
  if (params.level) search.set('level', params.level);
  if (params.state) search.set('state', params.state);
  if (params.beneficiary) search.set('beneficiary', params.beneficiary);
  if (params.education) search.set('education', params.education);
  if (params.incomeCap) search.set('income_cap', params.incomeCap);
  if (params.availability) search.set('availability', params.availability);
  if (params.scholarshipsOnly) search.set('scholarships_only', 'true');
  if (params.sort) search.set('sort', params.sort);
  const qs = search.toString();
  return qs ? `?${qs}` : '';
}

export const schemeApi = {
  /** Public catalogue endpoints work without (and with) a session. */
  list: (params: SchemeQueryParams = {}) =>
    api.get<SchemeListResponse>(`${endpoints.schemes.list}${buildQuery(params)}`, { auth: false }),
  detail: (id: string) => api.get<Scheme>(endpoints.schemes.detail(id), { auth: false }),
  filterOptions: () => api.get<SchemeFilterOptions>(endpoints.schemes.categories, { auth: false }),
  deadlines: () => api.get<{ items: Scheme[] }>(endpoints.schemes.deadlines, { auth: false }),

  /** Personalised, consent-gated recommendations. */
  recommended: () => api.get<SchemeRecommendations>(endpoints.schemes.recommended),

  saved: () => api.get<SavedSchemesResponse>(endpoints.schemes.saved),
  recentlyViewed: () => api.get<RecentSchemesResponse>(endpoints.schemes.recent),
  save: (id: string) => api.post<SaveResponse>(endpoints.schemes.save(id)),
  unsave: (id: string) => api.delete<SaveResponse>(endpoints.schemes.save(id)),
  recordView: (id: string) => api.post<ViewResponse>(endpoints.schemes.view(id)),

  paymentEvents: () => api.get<PaymentEvent>(endpoints.payments.events),
};
