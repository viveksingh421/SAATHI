/**
 * Client-side validation. These rules mirror backend/app/schemas.py; the server is still the
 * authority and its messages are shown when a request is rejected.
 */

export const NAME_RE = /^[A-Za-z][A-Za-z .'\-]{1,99}$/;
const DISTRICT_RE = /^[A-Za-z][A-Za-z .'\-()/]{1,79}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MOBILE_RE = /^[6-9]\d{9}$/;

/** Strips spaces and punctuation and any +91 / 0 prefix. */
export function normalizeMobile(raw: string): string {
  let digits = raw.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return digits;
}

export function validateFullName(value: string): string | undefined {
  const v = value.trim();
  if (v.length < 2) return 'Please enter your full name.';
  if (!NAME_RE.test(v)) return 'Use letters, spaces, apostrophes, dots and hyphens only.';
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Please enter your email address.';
  if (!EMAIL_RE.test(v)) return 'Please enter a valid email address.';
  return undefined;
}

export function validateMobile(value: string): string | undefined {
  const digits = normalizeMobile(value);
  if (!digits) return 'Please enter your mobile number.';
  if (!MOBILE_RE.test(digits)) return 'Enter a valid 10-digit mobile number starting with 6-9.';
  return undefined;
}

export function validateState(value: string): string | undefined {
  return value ? undefined : 'Please select your state or union territory.';
}

export function validateDistrict(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Please enter your district.';
  if (!DISTRICT_RE.test(v)) return 'Enter a valid district name.';
  return undefined;
}

export function validatePassword(value: string): string | undefined {
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (new TextEncoder().encode(value).length > 72) return 'Password must be at most 72 bytes.';
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) return 'Include at least one letter and one number.';
  return undefined;
}

export function validateConfirmPassword(password: string, confirm: string): string | undefined {
  if (!confirm) return 'Please re-enter your password.';
  if (password !== confirm) return 'Passwords do not match.';
  return undefined;
}

/** Sign-in identifier: an email address or a 10-digit mobile number. */
export function validateIdentifier(value: string): string | undefined {
  const v = value.trim();
  if (!v) return 'Enter your registered email or mobile number.';
  if (v.includes('@')) return validateEmail(v);
  const digits = normalizeMobile(v);
  if (!MOBILE_RE.test(digits)) return 'Enter a valid email or 10-digit mobile number.';
  return undefined;
}

export function validateResetCode(value: string): string | undefined {
  if (!/^\d{6}$/.test(value.trim())) return 'Enter the 6-digit code.';
  return undefined;
}

export function passwordChecklist(value: string) {
  return [
    { label: 'At least 8 characters', met: value.length >= 8 },
    { label: 'One letter', met: /[A-Za-z]/.test(value) },
    { label: 'One number', met: /\d/.test(value) },
  ];
}
