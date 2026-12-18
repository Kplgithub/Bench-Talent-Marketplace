/**
 * Indian company registration numbers used for company verification.
 * The API enforces these rules; the company form shows the same message early.
 */

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const CIN_RE = /^[LU][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** Upper case, without spaces, dots or dashes people often type. */
export function normalizeRegNumber(v: string): string {
  return v.toUpperCase().replace(/[\s.\-/]/g, '');
}

/** The 15th GSTIN character is a check digit over the first 14. */
export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CHARS.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

export function isValidGstin(v: string): boolean {
  const g = normalizeRegNumber(v);
  return GSTIN_RE.test(g) && gstinCheckChar(g.slice(0, 14)) === g[14];
}

export function isValidCin(v: string): boolean {
  return CIN_RE.test(normalizeRegNumber(v));
}

export const GSTIN_ERROR = 'Enter a valid 15 character GST number, for example 27AAACB1234C1ZF.';
export const CIN_ERROR = 'Enter a valid 21 character CIN, for example U72200MH2015PTC123456.';
