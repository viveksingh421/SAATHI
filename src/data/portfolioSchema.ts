/**
 * Portfolio form definitions. Values mirror backend/app/portfolio/constants.py.
 * `required` means required when the field is shown (for example, course only for courses).
 */
import { INDIAN_STATES_AND_UTS } from './locations';

export type SectionKey = 'personal' | 'education' | 'financial' | 'family' | 'additional';

export const SECTION_ORDER: SectionKey[] = ['personal', 'education', 'financial', 'family', 'additional'];

export const SECTION_META: Record<SectionKey, { label: string; blurb: string; sensitive: boolean }> = {
  personal: { label: 'Personal details', blurb: 'Who you are and where you live.', sensitive: false },
  education: { label: 'Education', blurb: 'Your current or most recent study.', sensitive: false },
  financial: { label: 'Financial information', blurb: 'Family income and income certificate.', sensitive: false },
  family: { label: 'Family', blurb: 'Parents and dependants.', sensitive: false },
  additional: { label: 'Additional information', blurb: 'Optional details that some schemes ask for.', sensitive: true },
};

export type Option = { value: string; label: string };
const opts = (values: readonly string[]): Option[] => values.map((v) => ({ value: v, label: v }));

export const GENDER_OPTIONS = opts(['Female', 'Male', 'Transgender', 'Prefer not to say']);
export const EDUCATION_OPTIONS = opts([
  'Below Class 10', 'Class 10', 'Class 12 / Diploma', 'ITI / Vocational',
  'Undergraduate', 'Postgraduate', 'Doctorate', 'No formal education',
]);
export const STATE_OPTIONS = opts(INDIAN_STATES_AND_UTS);
export const INCOME_CERTIFICATE_OPTIONS: Option[] = [
  { value: 'available', label: 'Yes, I have it' },
  { value: 'applied', label: 'Applied, not received yet' },
  { value: 'not_available', label: 'No' },
  { value: 'unsure', label: 'Not sure' },
];
export const INCOME_CATEGORY_OPTIONS = opts(['BPL', 'APL', 'EWS', 'Other']);
export const CATEGORY_OPTIONS = opts(['General', 'OBC', 'SC', 'ST', 'EWS', 'Other', 'Prefer not to say']);
export const DISABILITY_OPTIONS: Option[] = [
  { value: 'none', label: 'No disability' },
  { value: 'yes', label: 'Yes' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];
export const BENEFICIARY_OPTIONS = opts([
  'None', 'Minority community', 'Single woman', 'Ex-serviceman or dependant', 'Orphan', 'Transgender person', 'Other',
]);
export const RELATION_OPTIONS = opts([
  'Spouse', 'Son', 'Daughter', 'Father', 'Mother', 'Brother', 'Sister', 'Grandparent', 'Other dependant',
]);

const ACADEMIC_LEVELS = new Set(['Class 10', 'Class 12 / Diploma', 'ITI / Vocational', 'Undergraduate', 'Postgraduate', 'Doctorate']);
const COURSE_LEVELS = new Set(['Class 12 / Diploma', 'ITI / Vocational', 'Undergraduate', 'Postgraduate', 'Doctorate']);

export type FormValues = Record<string, string>;
const isAcademic = (v: FormValues) => ACADEMIC_LEVELS.has(v.education_level ?? '');
const isCourse = (v: FormValues) => COURSE_LEVELS.has(v.education_level ?? '');
const hasDisability = (v: FormValues) => v.disability_status === 'yes';

export type FieldKind = 'text' | 'multiline' | 'number' | 'date' | 'select';
export type FieldSpec = {
  key: string;
  label: string;
  kind: FieldKind;
  hint?: string;
  placeholder?: string;
  options?: Option[];
  maxLength?: number;
  required?: boolean;
  showIf?: (values: FormValues) => boolean;
};

export const SECTION_FIELDS: Record<SectionKey, FieldSpec[]> = {
  personal: [
    { key: 'date_of_birth', label: 'Date of birth', kind: 'date', placeholder: 'DD/MM/YYYY', required: true, hint: 'Some schemes depend on age.' },
    { key: 'gender', label: 'Gender', kind: 'select', options: GENDER_OPTIONS, hint: 'Only if a scheme asks for it.' },
    { key: 'state', label: 'State or union territory', kind: 'select', options: STATE_OPTIONS, required: true, hint: 'Set at registration. Change it here if you have moved.' },
    { key: 'district', label: 'District', kind: 'text', maxLength: 80, required: true },
    { key: 'address', label: 'Address', kind: 'multiline', maxLength: 300, hint: 'Only if a scheme asks for it.' },
  ],
  education: [
    { key: 'education_level', label: 'Current education level', kind: 'select', options: EDUCATION_OPTIONS, required: true },
    { key: 'course', label: 'Course', kind: 'text', maxLength: 120, required: true, showIf: isCourse, placeholder: 'e.g. B.Tech (Computer Science)' },
    { key: 'institution', label: 'College or institution', kind: 'text', maxLength: 160, required: true, showIf: isAcademic },
    { key: 'university_board', label: 'University or board', kind: 'text', maxLength: 160, required: true, showIf: isAcademic, placeholder: 'e.g. Savitribai Phule Pune University' },
    { key: 'academic_year', label: 'Academic year', kind: 'text', maxLength: 9, required: true, showIf: isAcademic, placeholder: 'e.g. 2026-27' },
    { key: 'previous_exam', label: 'Previous examination', kind: 'text', maxLength: 80, showIf: isAcademic, placeholder: 'e.g. Class 12 board exam' },
    { key: 'previous_score_percent', label: 'Marks or percentage in previous examination', kind: 'number', required: true, showIf: isAcademic, hint: 'Percentage, 0 to 100.' },
    { key: 'admission_year', label: 'Admission year', kind: 'number', required: true, showIf: isAcademic, placeholder: 'e.g. 2022' },
  ],
  financial: [
    { key: 'annual_family_income', label: 'Annual family income (₹)', kind: 'number', required: true, hint: 'Total yearly income of your family.' },
    { key: 'income_certificate_status', label: 'Income certificate', kind: 'select', options: INCOME_CERTIFICATE_OPTIONS, required: true },
    { key: 'income_category', label: 'Income category', kind: 'select', options: INCOME_CATEGORY_OPTIONS, hint: 'Only where a scheme uses it.' },
  ],
  family: [
    { key: 'parents_occupation', label: "Parents' occupation", kind: 'text', maxLength: 120, placeholder: 'e.g. Farmer, Teacher' },
    { key: 'other_dependents_count', label: 'Other dependants', kind: 'number', required: true, hint: 'Not counting yourself. Enter 0 if none. Add members below if you want to list them.' },
  ],
  additional: [
    { key: 'category', label: 'Category', kind: 'select', options: CATEGORY_OPTIONS, hint: 'Only if a scheme asks for your category.' },
    { key: 'occupation', label: 'Occupation', kind: 'text', maxLength: 120 },
    { key: 'disability_status', label: 'Disability', kind: 'select', options: DISABILITY_OPTIONS },
    { key: 'disability_type', label: 'Type of disability', kind: 'text', maxLength: 80, showIf: hasDisability, hint: 'Needed only for disability-linked schemes.' },
    { key: 'special_beneficiary', label: 'Special beneficiary status', kind: 'select', options: BENEFICIARY_OPTIONS },
  ],
};

/** Numeric and date bounds. Mirrors the server validation. */
const NUMBER_RULES: Record<string, { min: number; max: number; integer?: boolean; label: string }> = {
  previous_score_percent: { min: 0, max: 100, label: 'Percentage' },
  admission_year: { min: 1950, max: new Date().getFullYear() + 1, integer: true, label: 'Admission year' },
  annual_family_income: { min: 0, max: 1_000_000_000, integer: true, label: 'Annual family income' },
  other_dependents_count: { min: 0, max: 30, integer: true, label: 'Number of dependants' },
};

const ACADEMIC_YEAR_RE = /^(\d{4})-(\d{2})$/;

/** Parses DD/MM/YYYY into an ISO date string, or null if the date is not real. */
export function isoFromDisplayDate(display: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display.trim());
  if (!m) return null;
  const [day, month, year] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function displayDateFromIso(iso: string | null | undefined): string {
  if (!iso) return '';
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

/** Validates the fields that are currently visible. Returns field -> message. */
export function validateSection(section: SectionKey, values: FormValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of SECTION_FIELDS[section]) {
    if (field.showIf && !field.showIf(values)) continue;
    const raw = (values[field.key] ?? '').trim();
    if (!raw) {
      if (field.required) errors[field.key] = `${field.label} is required.`;
      continue;
    }
    if (field.kind === 'date') {
      const iso = isoFromDisplayDate(raw);
      if (!iso) errors[field.key] = 'Enter a real date as DD/MM/YYYY.';
      else if (iso > new Date().toISOString().slice(0, 10)) errors[field.key] = 'Date of birth cannot be in the future.';
    } else if (field.kind === 'number') {
      const rule = NUMBER_RULES[field.key];
      const n = Number(raw);
      if (!Number.isFinite(n)) errors[field.key] = 'Enter a number.';
      else if (rule && (rule.integer ? !Number.isInteger(n) : false)) errors[field.key] = `${rule.label} must be a whole number.`;
      else if (rule && (n < rule.min || n > rule.max)) errors[field.key] = `${rule.label} must be between ${rule.min} and ${rule.max}.`;
    } else if (field.key === 'academic_year') {
      const m = ACADEMIC_YEAR_RE.exec(raw);
      if (!m || (Number(m[1]) + 1) % 100 !== Number(m[2])) errors[field.key] = 'Use the form 2026-27.';
    }
  }
  return errors;
}

/** Converts an API section object into form strings. */
export function toFormValues(section: SectionKey, source: Record<string, unknown>): FormValues {
  const out: FormValues = {};
  for (const field of SECTION_FIELDS[section]) {
    const value = source[field.key];
    if (value === null || value === undefined) out[field.key] = '';
    else if (field.key === 'date_of_birth') out[field.key] = displayDateFromIso(String(value));
    else out[field.key] = String(value);
  }
  return out;
}

/** Converts form strings into the PATCH body. Hidden or empty fields become null, which clears them. */
export function toPayload(section: SectionKey, values: FormValues): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  for (const field of SECTION_FIELDS[section]) {
    const visible = !field.showIf || field.showIf(values);
    const raw = (values[field.key] ?? '').trim();
    if (!visible || raw === '') {
      body[field.key] = null;
    } else if (field.kind === 'number') {
      body[field.key] = Number(raw);
    } else if (field.kind === 'date') {
      body[field.key] = isoFromDisplayDate(raw);
    } else {
      body[field.key] = raw;
    }
  }
  return body;
}
