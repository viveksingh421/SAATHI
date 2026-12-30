/** Domain models used by the app UI. Shapes align with the FastAPI backend contracts. */

/** The 13 discovery categories mirrored from data/schemes.json and the backend. */
export type SchemeCategory =
  | 'Education Scholarships'
  | 'Student Welfare'
  | 'Agriculture'
  | 'Farmer Welfare'
  | 'Women Empowerment'
  | 'Employment'
  | 'Skill Development'
  | 'Health'
  | 'Housing'
  | 'Financial Assistance'
  | 'Social Welfare'
  | 'Disability Assistance'
  | 'Senior Citizen Welfare';

export type SchemeLevel = 'Central' | 'State';

/**
 * How trustworthy the directory record is:
 * - `official`   — details checked against a government portal/source on `lastVerified`.
 * - `unverified` — a genuine scheme whose details could not yet be confirmed on an official source.
 * - `demo`       — illustrative placeholder record, not a real scheme.
 */
export type VerificationStatus = 'official' | 'unverified' | 'demo';

export type ApplicationAvailability =
  | 'Open'
  | 'Rolling'
  | 'Closed'
  | 'Survey-based'
  | 'Upcoming';

export type SchemeIncomeRequirement = {
  maxAnnualIncomeInr: number | null;
  label: string;
  notes?: string | null;
};

export type SchemeAgeRange = {
  min: number | null;
  max: number | null;
  label: string;
};

export type Scheme = {
  id: string;
  title: string;
  shortTitle: string;
  ministry: string;
  department: string;
  level: SchemeLevel;
  state: string | null;
  category: SchemeCategory;
  isScholarship: boolean;
  tagline: string;
  description: string;
  targetBeneficiaries: string[];
  beneficiaryTags: string[];
  educationLevels: string[];
  educationRequirement: string;
  incomeRequirement: SchemeIncomeRequirement;
  ageRange: SchemeAgeRange | null;
  genderRequirement: string;
  categoryRequirement: string[];
  disabilityRequirement: string | null;
  benefits: string[];
  benefitAmount: string;
  benefitLabel: string;
  eligibility: string[];
  documents: string[];
  applicationProcess: string[];
  applicationDeadline: string;
  deadlineDate: string | null;
  deadlineIsIndicative: boolean;
  applicationAvailability: ApplicationAvailability;
  officialUrl: string;
  officialSourceLabel: string;
  lastVerified: string;
  verificationStatus: VerificationStatus;
  verificationNote: string;
  highlights: string[];
  accent: 'emerald' | 'gold' | 'navy' | 'saffron';
};

/** Explanation returned by the backend for one recommended scheme. */
export type SchemeRecommendationItem = {
  schemeId: string;
  score: number;
  label: string;
  reasons: string[];
  eligibilityInfo: string[];
  missingInformation: string[];
  documentsRequired: string[];
  nextAction: string;
  cautions: string[];
  disclaimer: string;
};

export type SchemeRecommendations = {
  profileVersion: number;
  matchingEnabled: boolean;
  informationComplete: boolean;
  items: SchemeRecommendationItem[];
  notice: string | null;
  disclaimer: string;
};

export type SchemeQueryParams = {
  q?: string;
  category?: string | null;
  level?: string | null;
  state?: string | null;
  beneficiary?: string | null;
  education?: string | null;
  incomeCap?: string | null;
  availability?: string | null;
  scholarshipsOnly?: boolean;
  sort?: string;
};

export type SchemeListResponse = {
  items: Scheme[];
  total: number;
  compiledOn: string;
  notice: string;
};

export type SchemeFilterOptions = {
  categories: SchemeCategory[];
  beneficiaryTags: string[];
  educationLevels: string[];
  availabilities: string[];
  levels: SchemeLevel[];
};

export type SavedSchemesResponse = { schemeIds: string[]; items: Scheme[] };
export type RecentSchemesResponse = SavedSchemesResponse;
export type ViewResponse = { viewed: boolean; schemeId: string };
export type SaveResponse = { saved: boolean; schemeId: string };

export type DeadlineItem = Scheme;

export type PaymentEvent = {
  events: { id: string; label: string; amount: string; date: string; schemeId?: string }[];
  notice: string;
};

/** Verification outcome of a vault document (Phase 6). Labels live in utils/documentView. */
export type DocumentStatus = 'verified' | 'needs_attention' | 'expired' | 'unable_to_verify';

export type VaultDocument = {
  id: string;
  title: string;
  /** Vault category key, e.g. 'income_certificate'. */
  category: string;
  documentType: string;
  number: string;
  issuer: string;
  expiresOn?: string;
  status: DocumentStatus;
  statusLabel: string;
  updatedAt: string;
  sizeLabel: string;
  icon: 'id' | 'income' | 'education' | 'bank' | 'caste' | 'address' | 'photo' | 'institution' | 'other' | 'calendar';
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

export type AssistantLanguage = {
  code: string;
  name: string;
  nativeName: string;
  speechLocale: string;
};

export type AssistantSource = {
  docId: string;
  schemeId?: string | null;
  schemeTitle?: string | null;
  title: string;
  kind: string;
  url: string;
  sourceLabel: string;
  lastVerified: string;
  verificationStatus: string;
  indicative: boolean;
};

export type AgentTraceItem = {
  agent: string;
  title: string;
  tools: string[];
  summary: string;
  unavailable: boolean;
};

export type EligibilityCondition = {
  key: string;
  label: string;
  requirement: string;
  userValue: string;
  status: 'satisfied' | 'not_satisfied' | 'unknown';
  statusLabel: string;
  explanation: string;
};

export type EligibilityResult = {
  schemeId: string;
  schemeTitle: string;
  verdict: 'potentially_eligible' | 'not_eligible' | 'more_information_required';
  verdictLabel: string;
  isOfficialDecision: boolean;
  conditions: EligibilityCondition[];
  failedConditions: string[];
  missingInformation: string[];
  cautions: string[];
  sources: AssistantSource[];
  profileVersion: number;
  matchingEnabled: boolean;
  disclaimer: string;
  documentsRequired: string[];
  officialUrl: string;
};

export type AssistantReply = {
  conversationId: string;
  messageId: string;
  reply: string;
  language: string;
  languageName: string;
  speechLocale: string;
  detectedLanguage: string;
  sources: AssistantSource[];
  verificationStatus: string;
  unavailable: boolean;
  disclaimer: string;
  suggestions: string[];
  agentTrace: AgentTraceItem[];
  generationMode: 'gemini' | 'verified_local';
  eligibility?: EligibilityResult | null;
  terminology?: string[];
  relatedSchemeId?: string | null;
  createdAt: string;
};

export type AssistantMessage = {
  id: string;
  role: 'assistant' | 'user';
  text: string;
  time: string;
  illustrative?: boolean;
  relatedSchemeId?: string;
  language?: string;
  speechLocale?: string;
  sources?: AssistantSource[];
  agentTrace?: AgentTraceItem[];
  verificationStatus?: string;
  unavailable?: boolean;
  disclaimer?: string;
  suggestions?: string[];
  eligibility?: EligibilityResult | null;
  terminology?: string[];
  generationMode?: 'gemini' | 'verified_local';
};

export type AssistantConversationSummary = {
  id: string;
  language: string;
  title: string;
  createdAt: string;
  updatedAt: string;
};

export type AssistantHistory = {
  conversations: AssistantConversationSummary[];
  messages: {
    id: string;
    conversationId: string;
    role: 'assistant' | 'user';
    text: string;
    language: string;
    sources: AssistantSource[];
    agentTrace: AgentTraceItem[];
    verificationStatus?: string | null;
    createdAt: string;
  }[];
};
