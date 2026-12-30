import type { NotificationItem, UserProfile } from '../types/models';

/** Illustrative notifications sample for the Phase 1 UI foundation. */
export const sampleNotifications: NotificationItem[] = [
  {
    id: 'n1',
    title: 'Document renewal due',
    body: 'Your Income Certificate expires on 30 Jun 2027. Renew it before the scholarship deadline.',
    time: '2 hours ago',
    category: 'Document',
    read: false,
    relatedSchemeId: 'nsp-post-matric',
  },
  {
    id: 'n2',
    title: 'Scholarship application deadline approaching',
    body: 'Post-Matric Scholarship applications close on 31 Jan 2027 — 32 days remaining.',
    time: '5 hours ago',
    category: 'Deadline',
    read: false,
    relatedSchemeId: 'nsp-post-matric',
  },
  {
    id: 'n3',
    title: 'Eligibility updated',
    body: 'PM-KISAN now matches your profile at 94%. Confirm your land records for faster e-KYC.',
    time: 'Yesterday',
    category: 'Eligibility',
    read: false,
    relatedSchemeId: 'pm-kisan',
  },
  {
    id: 'n4',
    title: 'Application stage progressed',
    body: 'Your PM-KISAN application is under payment initiation. Review the timeline in Applications.',
    time: 'Yesterday',
    category: 'Application',
    read: true,
    relatedSchemeId: 'pm-kisan',
  },
  {
    id: 'n5',
    title: 'Scheme requirement changed',
    body: 'PMKVY now recommends an additional skill certificate for your selected trade.',
    time: '2 days ago',
    category: 'Scheme Update',
    read: true,
    relatedSchemeId: 'pmkvy',
  },
];

/** Illustrative profile sample — clearly sample data, no real citizen information. */
export const sampleProfile: UserProfile = {
  fullName: 'Aarav Ravi Deshpande',
  dateOfBirth: '14 Mar 2004',
  gender: 'Male',
  phone: '+91 9XXXX XXXX21',
  email: 'aarav.deshpande@example.in',
  state: 'Maharashtra',
  district: 'Mumbai',
  category: 'OBC',
  annualIncome: '₹4,80,000',
  education: 'Pursuing B.Tech (Final Year)',
  occupation: 'Student / Self-employed',
  completionPercent: 62,
  verifiedFields: 11,
  totalFields: 18,
};
