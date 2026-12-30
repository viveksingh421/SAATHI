/** Presentation helpers shared by the scheme discovery screens. */
import type { ApplicationAvailability, Scheme, VerificationStatus } from '../types/models';

export const DISCLAIMER_SHORT =
  'Suggestions are indicative only. The government authority decides eligibility and approval.';

export const verificationBadge: Record<VerificationStatus, { label: string; tone: 'success' | 'warning' | 'neutral' }> = {
  official: { label: 'Official source checked', tone: 'success' },
  unverified: { label: 'Unverified — confirm on portal', tone: 'warning' },
  demo: { label: 'Demo record', tone: 'neutral' },
};

export const availabilityMeta: Record<ApplicationAvailability, { label: string; tone: 'success' | 'primary' | 'danger' | 'warning' | 'neutral' }> = {
  Open: { label: 'Applications open', tone: 'success' },
  Rolling: { label: 'Rolling / round the year', tone: 'primary' },
  Closed: { label: 'Applications closed', tone: 'danger' },
  'Survey-based': { label: 'Via survey / beneficiary list', tone: 'warning' },
  Upcoming: { label: 'Opening soon', tone: 'warning' },
};

export function availabilityText(scheme: Scheme): string {
  return availabilityMeta[scheme.applicationAvailability]?.label ?? scheme.applicationAvailability;
}

export function deadlineText(scheme: Scheme): string {
  return scheme.applicationDeadline;
}

/** Days until `deadlineDate` (positive = future, 0 = today, negative = past); null when unknown. */
export function daysUntil(dateIso: string | null | undefined, today = new Date()): number | null {
  if (!dateIso) return null;
  const target = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((target.getTime() - start.getTime()) / 86_400_000);
}

export function deadlineBadgeText(scheme: Scheme, today = new Date()): string | null {
  const days = daysUntil(scheme.deadlineDate, today);
  if (days === null) return null;
  if (days < 0) return `Date passed — check next cycle`;
  if (days === 0) return `Deadline today (indicative)`;
  if (days === 1) return `~1 day left (indicative)`;
  return `~${days} days left (indicative)`;
}

export function incomeText(scheme: Scheme): string {
  const cap = scheme.incomeRequirement.maxAnnualIncomeInr;
  if (cap === null) return 'No fixed income limit listed';
  return `${scheme.incomeRequirement.label} — annual family income`;
}

export function educationText(scheme: Scheme): string {
  if (scheme.educationLevels.includes('Any')) return 'No specific education level required';
  return scheme.educationLevels.join(' · ');
}

export function locationText(scheme: Scheme): string {
  return scheme.state ? `${scheme.state} (state scheme)` : 'All India (central scheme)';
}

/** Last-verified date formatted as "30 Dec 2026". */
export function formatVerifiedOn(dateIso: string): string {
  const date = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateIso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDeadlineDate(dateIso: string): string {
  const date = new Date(`${dateIso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateIso;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function firstName(fullName: string | undefined): string {
  if (!fullName) return '';
  return fullName.trim().split(/\s+/)[0] ?? '';
}

export function greetingFor(hour: number): string {
  if (hour < 5) return 'Hello';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}
