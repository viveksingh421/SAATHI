import type { Scheme } from '../../types/models';
import { deadlineBadgeText, daysUntil, incomeText, locationText, verificationBadge } from '../schemeView';
import { attentionCount, formatDocumentDate, formatFileSize, formatIncome } from '../documentView';
import { agentLabel, assistantLabel, speechLocale, timeLabel } from '../assistantView';
import { formatINR } from '../portfolioView';

function scheme(overrides: Partial<Scheme> = {}): Scheme {
  return {
    id: 'nsp-post-matric',
    title: 'Post-Matric Scholarship for SC Students',
    shortTitle: 'Post-Matric Scholarship',
    ministry: 'Ministry of Social Justice',
    department: 'Department of Social Justice',
    level: 'Central',
    state: null,
    category: 'Education Scholarships',
    isScholarship: true,
    tagline: 'Support for post-matriculation studies',
    description: 'Financial assistance.',
    targetBeneficiaries: ['SC students'],
    beneficiaryTags: ['student'],
    educationLevels: ['Class 11-12', 'Graduation'],
    educationRequirement: 'Post-matriculation course',
    incomeRequirement: { label: 'Family income up to ₹2.5 lakh', maxAnnualIncomeInr: 250000 },
    ageRange: null,
    genderRequirement: 'Any',
    categoryRequirement: ['SC'],
    disabilityRequirement: null,
    benefits: ['Tuition fee support'],
    benefitAmount: 'Up to ₹75,000',
    benefitLabel: 'Per year',
    eligibility: ['SC category'],
    documents: ['Income certificate'],
    applicationProcess: ['Apply online'],
    applicationDeadline: '31 Oct 2027 (indicative)',
    deadlineDate: '2027-10-31',
    deadlineIsIndicative: true,
    applicationAvailability: 'Open',
    officialUrl: 'https://scholarships.gov.in',
    officialSourceLabel: 'National Scholarship Portal',
    lastVerified: '2026-11-01',
    verificationStatus: 'official',
    verificationNote: 'Checked against the official portal.',
    highlights: ['Direct benefit transfer'],
    accent: 'emerald',
    ...overrides,
  };
}

describe('schemeView', () => {
  const today = new Date(2027, 0, 1);

  it('computes days until a deadline, including past and missing dates', () => {
    expect(daysUntil('2027-01-11', today)).toBe(10);
    expect(daysUntil('2026-12-30', today)).toBe(-2);
    expect(daysUntil(null, today)).toBeNull();
    expect(daysUntil('not-a-date', today)).toBeNull();
  });

  it('labels deadlines as indicative, today, passed or counting down', () => {
    expect(deadlineBadgeText(scheme({ deadlineDate: '2027-01-01' }), today)).toContain('today');
    expect(deadlineBadgeText(scheme({ deadlineDate: '2026-12-01' }), today)).toContain('Date passed');
    expect(deadlineBadgeText(scheme(), today)).toBe('~303 days left (indicative)');
    expect(deadlineBadgeText(scheme({ deadlineDate: null }), today)).toBeNull();
  });

  it('describes income limits and geography honestly', () => {
    expect(incomeText(scheme())).toContain('annual family income');
    expect(incomeText(scheme({ incomeRequirement: { label: 'No limit', maxAnnualIncomeInr: null } }))).toContain(
      'No fixed income limit',
    );
    expect(locationText(scheme())).toContain('All India');
    expect(locationText(scheme({ state: 'Maharashtra' }))).toContain('state scheme');
  });

  it('never presents an unverified record as officially confirmed', () => {
    expect(verificationBadge.official.tone).toBe('success');
    expect(verificationBadge.unverified.label).toContain('Unverified');
    expect(verificationBadge.demo.label).toContain('Demo');
  });
});

describe('documentView formatting', () => {
  it('formats dates and returns unparseable input untouched', () => {
    expect(formatDocumentDate('2026-12-18T00:00:00')).toBe('18 Dec 2026');
    expect(formatDocumentDate(null)).toBeUndefined();
    expect(formatDocumentDate('unknown')).toBe('unknown');
  });

  it('formats file sizes with sensible units', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5 MB');
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });

  it('formats rupee amounts and counts documents needing attention', () => {
    expect(formatIncome(250000)).toBe('₹2,50,000');
    expect(attentionCount(null)).toBe(0);
    expect(attentionCount({ needs_attention: 1, expired: 2, unable_to_verify: 3 } as never)).toBe(6);
  });
});

describe('assistantView', () => {
  it('falls back to English labels for unknown keys and languages', () => {
    expect(assistantLabel('chat', 'hi')).toBe('बातचीत');
    expect(assistantLabel('chat', 'mr')).toBe('चर्चा');
    expect(assistantLabel('missing-key', 'en')).toBe('missing-key');
    // 'auto' and unknown languages fall back to the English catalogue.
    expect(assistantLabel('chat', 'auto')).toBe('Chat');
    expect(assistantLabel('chat', 'klingon')).toBe('Chat');
  });

  it('maps languages to speech locales with an en-IN fallback', () => {
    expect(speechLocale('hi')).toBe('hi-IN');
    expect(speechLocale('mr')).toBe('mr-IN');
    expect(speechLocale('klingon')).toBe('en-IN');
  });

  it('renders relative time labels and agent names', () => {
    expect(timeLabel(undefined)).toBe('Now');
    expect(timeLabel('not-a-date')).toBe('Now');
    expect(agentLabel('scheme_finder')).toBe('Scheme Finder');
  });
});

describe('portfolioView', () => {
  it('formats INR values and marks empty fields as not added', () => {
    expect(formatINR(250000)).toBe('₹2,50,000');
    expect(formatINR(null)).toBe('Not added');
    expect(formatINR(undefined)).toBe('Not added');
    expect(formatINR(2499.6)).toBe('₹2,500');
  });
});
