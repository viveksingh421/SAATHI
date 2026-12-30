import type { UserProfile } from '../types/models';
import type { PortfolioView } from '../services/portfolioApi';

export function formatINR(value: number | null | undefined): string {
  if (value === null || value === undefined) return 'Not added';
  return `₹${Math.round(value).toLocaleString('en-IN')}`;
}

/** Profile summary for the shared ProfileCard. Only values the user has entered are shown. */
export function toProfileCard(view: PortfolioView): UserProfile {
  return {
    fullName: view.personal.full_name,
    dateOfBirth: view.personal.date_of_birth ?? 'Not added',
    gender: view.personal.gender ?? 'Not added',
    phone: view.personal.mobile,
    email: view.personal.email,
    state: view.personal.state,
    district: view.personal.district,
    category: view.additional.category ?? 'Not added',
    annualIncome: formatINR(view.financial.annual_family_income),
    education: view.education.education_level ?? 'Not added',
    occupation: view.additional.occupation ?? 'Not added',
    completionPercent: view.completion.percent,
    verifiedFields: view.completion.required_filled,
    totalFields: view.completion.required_total,
  };
}
