import type { ApplicationItem } from '../types/models';

/**
 * Illustrative application-tracking sample for the Phase 1 UI foundation.
 * The notice flags these statuses as simulated until live government APIs
 * are connected.
 */
export const sampleApplications: ApplicationItem[] = [
  {
    id: 'app-nsp',
    reference: 'NSP-2026-MU-88441',
    schemeTitle: 'National Scholarship Portal – Post-Matric Scholarship',
    schemeId: 'nsp-post-matric',
    status: 'Under Review',
    progress: 66,
    submittedOn: '02 Dec 2026',
    lastUpdated: '24 Dec 2026',
    benefitAmount: 'Up to ₹50,000',
    stages: [
      { label: 'Application Submitted', date: '02 Dec 2026', completed: true },
      { label: 'Institution Verified', date: '11 Dec 2026', completed: true },
      { label: 'Document Verification', date: 'Expected by 28 Dec 2026', completed: false, current: true },
      { label: 'Approval & Disbursement', date: 'Not yet started', completed: false },
    ],
    simulationNotice: 'Status shown for this build is simulated until live portal APIs are connected.',
  },
  {
    id: 'app-pmkisan',
    reference: 'PMK-MH-99312',
    schemeTitle: 'Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)',
    schemeId: 'pm-kisan',
    status: 'Payment Initiated',
    progress: 92,
    submittedOn: '18 Aug 2026',
    lastUpdated: '19 Dec 2026',
    benefitAmount: '₹6,000 / year',
    stages: [
      { label: 'Application Submitted', date: '18 Aug 2026', completed: true },
      { label: 'e-KYC & Land Verification', date: '04 Sep 2026', completed: true },
      { label: 'Application Approved', date: '21 Nov 2026', completed: true },
      { label: 'Payment Initiated', date: '19 Dec 2026', completed: false, current: true },
    ],
    simulationNotice: 'Status shown for this build is simulated until live DBT APIs are connected.',
  },
  {
    id: 'app-pmjay',
    reference: 'PMJ-MH-55420',
    schemeTitle: 'Ayushman Bharat – PM Jan Arogya Yojana',
    schemeId: 'pmjay',
    status: 'Submitted',
    progress: 25,
    submittedOn: '26 Dec 2026',
    lastUpdated: '26 Dec 2026',
    benefitAmount: '₹5 lakh cover',
    stages: [
      { label: 'Application Submitted', date: '26 Dec 2026', completed: true },
      { label: 'Family Verification', date: 'Expected within 5 working days', completed: false, current: true },
      { label: 'Card Generation', date: 'Not yet started', completed: false },
      { label: 'Active Coverage', date: 'Not yet started', completed: false },
    ],
    simulationNotice: 'Status shown for this build is simulated until live Ayushman Bharat APIs are connected.',
  },
];
