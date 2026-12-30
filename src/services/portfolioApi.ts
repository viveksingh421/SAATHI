import { api } from './apiClient';

export type ConsentPurpose = 'portfolio_storage' | 'scheme_matching' | 'sensitive_data';

export type ConsentDto = {
  purpose: ConsentPurpose;
  title: string;
  description: string;
  granted: boolean;
  updated_at: string | null;
  policy_version: string;
};

export type FamilyMemberDto = { id: number; relation: string; age: number | null; is_dependent: boolean };

export type PortfolioView = {
  personal: {
    full_name: string;
    email: string;
    mobile: string;
    date_of_birth: string | null;
    gender: string | null;
    state: string;
    district: string;
    address: string | null;
  };
  education: {
    education_level: string | null;
    course: string | null;
    institution: string | null;
    university_board: string | null;
    academic_year: string | null;
    previous_exam: string | null;
    previous_score_percent: number | null;
    admission_year: number | null;
  };
  financial: {
    annual_family_income: number | null;
    income_certificate_status: string | null;
    income_category: string | null;
  };
  family: {
    parents_occupation: string | null;
    other_dependents_count: number | null;
    members: FamilyMemberDto[];
  };
  additional: {
    category: string | null;
    occupation: string | null;
    disability_status: string | null;
    disability_type: string | null;
    special_beneficiary: string | null;
  };
  additional_locked: boolean;
  consents: ConsentDto[];
  completion: {
    percent: number;
    required_total: number;
    required_filled: number;
    sections: { key: string; label: string; percent: number | null; optional: boolean }[];
    missing: { field: string; label: string; section: string }[];
  };
  status: {
    profile_version: number;
    recommendations_stale: boolean;
    matching_enabled: boolean;
    last_change_fields: string[];
    last_change_affects_matching: boolean | null;
  };
};

export type FamilyPayload = {
  parents_occupation: string | null;
  other_dependents_count: number | null;
  members: { relation: string; age: number | null; is_dependent: boolean }[];
};

export const portfolioApi = {
  get: () => api.get<PortfolioView>('/v1/portfolio'),
  savePersonal: (body: Record<string, unknown>) => api.patch<PortfolioView>('/v1/portfolio/personal', body),
  saveEducation: (body: Record<string, unknown>) => api.patch<PortfolioView>('/v1/portfolio/education', body),
  saveFinancial: (body: Record<string, unknown>) => api.patch<PortfolioView>('/v1/portfolio/financial', body),
  saveFamily: (body: FamilyPayload) => api.patch<PortfolioView>('/v1/portfolio/family', body),
  saveAdditional: (body: Record<string, unknown>) => api.patch<PortfolioView>('/v1/portfolio/additional', body),
  setConsent: (purpose: ConsentPurpose, granted: boolean) =>
    api.post<PortfolioView>('/v1/portfolio/consents', { purpose, granted }),
  deleteAll: () => api.delete<PortfolioView>('/v1/portfolio'),
};
