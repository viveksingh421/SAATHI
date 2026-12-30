/**
 * Canonical curated scheme catalogue.
 *
 * The records are maintained in `data/schemes.json` (repository root) so the API and the app
 * serve identical data. Records marked `official` were checked against the linked government
 * portal on `lastVerified`; records marked `unverified` or `demo` are genuine schemes whose
 * details must still be confirmed — the UI always surfaces that distinction.
 */
import schemeData from '../../data/schemes.json';
import type {
  Scheme,
  SchemeCategory,
  SchemeFilterOptions,
  VerificationStatus,
} from '../types/models';

type RawScheme = Omit<Scheme, 'targetBeneficiaries'> & { beneficiaries: string[] };
type RawCatalogue = {
  schemaVersion: string;
  compiledOn: string;
  notice: string;
  categories: SchemeCategory[];
  schemes: RawScheme[];
};

const raw = schemeData as unknown as RawCatalogue;

function toScheme(item: RawScheme): Scheme {
  const { beneficiaries, ...rest } = item;
  return { ...rest, targetBeneficiaries: beneficiaries };
}

export const schemeCatalogue: Scheme[] = raw.schemes.map(toScheme);

export const schemeCategories: SchemeCategory[] = raw.categories;

export const schemeCompiledOn: string = raw.compiledOn;

export const schemeNotice: string = raw.notice;

export const schemeFilterOptions: SchemeFilterOptions = {
  categories: raw.categories,
  beneficiaryTags: [...new Set(raw.schemes.flatMap((s) => s.beneficiaryTags))].sort(),
  educationLevels: [...new Set(raw.schemes.flatMap((s) => s.educationLevels))].filter((l) => l !== 'Any').sort(),
  availabilities: [...new Set(raw.schemes.map((s) => s.applicationAvailability))].sort(),
  levels: ['Central', 'State'],
};

export function findScheme(id: string): Scheme | undefined {
  return schemeCatalogue.find((scheme) => scheme.id === id);
}

/** Schemes whose deadline date is today or later, soonest first. */
export function upcomingSchemes(todayIso: string): Scheme[] {
  return schemeCatalogue
    .filter((scheme) => scheme.deadlineDate !== null && scheme.deadlineDate >= todayIso)
    .sort((a, b) => (a.deadlineDate ?? '').localeCompare(b.deadlineDate ?? ''));
}

export function schemesByVerification(status: VerificationStatus): Scheme[] {
  return schemeCatalogue.filter((scheme) => scheme.verificationStatus === status);
}
