/** Domain models used by the Phase 1 UI. Shapes align with the planned API contracts. */

export type SchemeCategory =
  | 'Scholarship'
  | 'Education'
  | 'Employment'
  | 'Health'
  | 'Housing'
  | 'Women & Child'
  | 'Agriculture'
  | 'Finance';

export type SchemeLevel = 'Central' | 'State' | 'State + Central';

export type Scheme = {
  id: string;
  title: string;
  shortTitle: string;
  ministry: string;
  level: SchemeLevel;
  state?: string;
  category: SchemeCategory;
  tagline: string;
  benefitAmount: string;
  benefitLabel: string;
  matchPercent: number;
  matchLabel: string;
  deadline?: string;
  verifiedOn: string;
  officialUrl: string;
  description: string;
  eligibility: string[];
  documents: string[];
  highlights: string[];
  accent: 'emerald' | 'gold' | 'navy' | 'saffron';
};

export type DocumentStatus = 'Verified' | 'Expiring Soon' | 'Action Needed' | 'Pending Review';

export type VaultDocument = {
  id: string;
  title: string;
  documentType: string;
  number: string;
  issuer: string;
  expiresOn?: string;
  status: DocumentStatus;
  updatedAt: string;
  sizeLabel: string;
  icon: 'id' | 'income' | 'education' | 'bank' | 'caste' | 'address' | 'photo';
  note?: string;
};

export type ApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Documents Required'
  | 'Approved'
  | 'Payment Initiated';

export type ApplicationStage = {
  label: string;
  date: string;
  completed: boolean;
  current?: boolean;
};

export type ApplicationItem = {
  id: string;
  reference: string;
  schemeTitle: string;
  schemeId: string;
  status: ApplicationStatus;
  progress: number;
  submittedOn: string;
  lastUpdated: string;
  benefitAmount: string;
  stages: ApplicationStage[];
  simulationNotice?: string;
};

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  time: string;
  category: 'Deadline' | 'Eligibility' | 'Document' | 'Application' | 'Scheme Update';
  read: boolean;
  relatedSchemeId?: string;
};

export type UserProfile = {
  fullName: string;
  dateOfBirth: string;
  gender: string;
  phone: string;
  email: string;
  state: string;
  district: string;
  category: string;
  annualIncome: string;
  education: string;
  occupation: string;
  completionPercent: number;
  verifiedFields: number;
  totalFields: number;
};

export type AssistantMessage = {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  time: string;
  illustrative?: boolean;
  relatedSchemeId?: string;
};

export type OnboardingSlide = {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  icon: 'profile' | 'sparkles' | 'shield' | 'bell';
  highlights: string[];
};
