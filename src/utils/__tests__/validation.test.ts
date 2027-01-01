import {
  normalizeMobile,
  validateEmail,
  validateFullName,
  validateMobile,
  validatePassword,
} from '../validation';

describe('normalizeMobile', () => {
  it('strips punctuation and country/trunk prefixes', () => {
    expect(normalizeMobile('98765 43210')).toBe('9876543210');
    expect(normalizeMobile('+91 98765-43210')).toBe('9876543210');
    expect(normalizeMobile('098765 43210')).toBe('9876543210');
  });
});

describe('validateFullName', () => {
  it('accepts real names with spaces, dots and hyphens', () => {
    expect(validateFullName('Aarav Ravi Deshpande')).toBeUndefined();
    expect(validateFullName("Mary-Jane O'Neil")).toBeUndefined();
  });

  it('rejects blank, very short or digit-laden names', () => {
    expect(validateFullName('')).toBeDefined();
    expect(validateFullName('A')).toBeDefined();
    expect(validateFullName('Aarav 123')).toBeDefined();
  });
});

describe('validateEmail', () => {
  it('accepts a well-formed address', () => {
    expect(validateEmail('aarav.deshpande@example.in')).toBeUndefined();
  });

  it('rejects missing or malformed addresses', () => {
    expect(validateEmail('')).toBeDefined();
    expect(validateEmail('aarav@example')).toBeDefined();
    expect(validateEmail('aarav example@test.com')).toBeDefined();
  });
});

describe('validateMobile', () => {
  it('accepts a 10-digit Indian mobile starting 6-9', () => {
    expect(validateMobile('9876543210')).toBeUndefined();
  });

  it('rejects wrong length or invalid leading digit', () => {
    expect(validateMobile('5876543210')).toBeDefined();
    expect(validateMobile('98765')).toBeDefined();
  });
});

describe('validatePassword', () => {
  it('accepts a password with letters and digits of sufficient length', () => {
    expect(validatePassword('Secure123')).toBeUndefined();
  });

  it('rejects short or single-class passwords', () => {
    expect(validatePassword('abc123')).toBeDefined();
    expect(validatePassword('onlyletters')).toBeDefined();
  });
});
