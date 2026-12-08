/**
 * The platform never passes phone numbers, emails or outside profile links
 * between clients and companies. Free text from users goes through this mask.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const URL = /\b(?:https?:\/\/|www\.)\S+/gi;
const PROFILE = /\b(?:linkedin|github|facebook|instagram|twitter|x)\.com\/\S*/gi;
// 8+ digits possibly separated by spaces, dashes, dots or brackets, optional +country code
const PHONE = /(?:\+?\d[\s\-.()]*){8,}\d/g;

export const MASK = '[hidden]';

export function maskContactDetails(text: string): string {
  return text
    .replace(EMAIL, MASK)
    .replace(PROFILE, MASK)
    .replace(URL, MASK)
    .replace(PHONE, MASK);
}

export function hasContactDetails(text: string): boolean {
  return maskContactDetails(text) !== text;
}
