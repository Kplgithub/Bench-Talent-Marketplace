/**
 * Work-email rules shared by the API (which enforces them) and the web forms (which show the same message early).
 * No free mail providers, and the domain has to look like the company name.
 */

export const FREE_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'yahoo.co.in', 'yahoo.co.uk', 'ymail.com', 'rocketmail.com',
  'hotmail.com', 'hotmail.co.uk', 'outlook.com', 'live.com', 'msn.com', 'icloud.com', 'me.com', 'mac.com',
  'aol.com', 'proton.me', 'protonmail.com', 'pm.me', 'zoho.com', 'zohomail.com', 'mail.com', 'gmx.com', 'gmx.net',
  'yandex.com', 'yandex.ru', 'rediffmail.com', 'inbox.com', 'fastmail.com', 'tutanota.com', 'tuta.io', 'hey.com',
  'qq.com', '163.com', '126.com', 'mail.ru', 'web.de', 'seznam.cz', 'naver.com', 'daum.net', 'duck.com',
]);

const DISPOSABLE_HINTS = ['mailinator', 'guerrillamail', 'tempmail', '10minutemail', 'trashmail', 'yopmail', 'sharklasers', 'throwaway'];

/** Second-level parts that sit before the country code, e.g. co.uk, com.au, co.in. */
const SECOND_LEVEL = new Set(['co', 'com', 'org', 'net', 'gov', 'edu', 'ac', 'ltd', 'plc', 'nic']);

const LEGAL_WORDS = new Set([
  'pvt', 'private', 'ltd', 'limited', 'llp', 'llc', 'inc', 'incorporated', 'corp', 'corporation', 'co', 'company',
  'gmbh', 'ag', 'bv', 'sa', 'srl', 'pte', 'plc', 'pty', 'ug', 'oy', 'ab', 'as', 'the', 'and', 'of', 'for',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function emailDomain(email: string): string {
  return email.trim().toLowerCase().split('@')[1] ?? '';
}

/** The registrable name of a domain, without the country or generic ending: "mail.mycareer.co.in" gives "mycareer". */
export function domainLabel(domain: string): string {
  const parts = domain.toLowerCase().split('.').filter(Boolean);
  if (parts.length < 2) return parts[0] ?? '';
  let i = parts.length - 2;
  if (parts.length >= 3 && parts[parts.length - 1].length === 2 && SECOND_LEVEL.has(parts[parts.length - 2])) i = parts.length - 3;
  return parts[i];
}

const norm = (s: string) => s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');

function tokens(name: string): string[] {
  return name
    .normalize('NFKD').replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' ')
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function distance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  }
  return dp[a.length][b.length];
}

/**
 * Does this domain look like it belongs to this company?
 * "My Career Solution" accepts mycareer.com, mcs.io, careersolution.co.uk and my-career-solutions.com.
 */
export function domainMatchesCompany(domain: string, companyName: string): boolean {
  const label = norm(domainLabel(domain));
  if (label.length < 2) return false;
  const all = tokens(companyName);
  const core = all.filter((t) => !LEGAL_WORDS.has(t));
  const words = core.length ? core : all;
  if (!words.length) return false;

  const joined = words.join('');
  const candidates = new Set<string>();
  // Every run of consecutive words: mycareer, careersolution, mycareersolution.
  for (let i = 0; i < words.length; i++) {
    let run = '';
    for (let j = i; j < words.length; j++) {
      run += words[j];
      if (run.length >= 3 && (j > i || words[j].length >= 4)) candidates.add(run);
    }
  }
  if (joined.length >= 3) candidates.add(joined);
  for (const c of candidates) {
    if (label === c || label.includes(c)) return true;
    // A longer company name is often shortened in the domain: "careers" for "career solution".
    if (c.length >= 5 && c.length > label.length && label.length >= 5 && c.startsWith(label)) return true;
  }

  // Initials: MCS for My Career Solution (also the version with the legal words kept).
  const initials = [words.map((w) => w[0]).join(''), all.map((w) => w[0]).join('')];
  for (const ini of initials) {
    if (ini.length >= 2 && label === ini) return true;
    if (ini.length >= 3 && (label.startsWith(ini) || label.endsWith(ini))) return true;
  }

  // Small spelling differences: mycarear, my-carrer.
  if (joined.length >= 6 && distance(label, joined) <= Math.max(1, Math.floor(joined.length / 6))) return true;
  return false;
}

export type EmailCheck = { ok: true } | { ok: false; code: 'format' | 'free' | 'disposable' | 'company'; message: string };

/** Format check only, plus the free-mail rule. Used where there is no company name to compare (login, forgot password). */
export function checkWorkEmail(email: string): EmailCheck {
  const e = email.trim().toLowerCase();
  if (!EMAIL_RE.test(e) || e.length > 200 || e.includes('..') || e.startsWith('.') || e.split('@')[0].endsWith('.')) {
    return { ok: false, code: 'format', message: 'Enter a valid email address, like name@yourcompany.com.' };
  }
  const domain = emailDomain(e);
  if (!domain.includes('.') || domain.startsWith('-') || domain.endsWith('-')) {
    return { ok: false, code: 'format', message: 'Enter a valid email address, like name@yourcompany.com.' };
  }
  if (FREE_EMAIL_DOMAINS.has(domain)) {
    return { ok: false, code: 'free', message: 'Please use your official company email. Personal addresses such as Gmail or Yahoo are not accepted.' };
  }
  if (DISPOSABLE_HINTS.some((h) => domain.includes(h))) {
    return { ok: false, code: 'disposable', message: 'Temporary email addresses are not accepted. Use your official company email.' };
  }
  return { ok: true };
}

/** Work email whose domain must look like the company name. */
export function checkCompanyEmail(email: string, companyName: string): EmailCheck {
  const base = checkWorkEmail(email);
  if (!base.ok) return base;
  if (!domainMatchesCompany(emailDomain(email), companyName)) {
    return {
      ok: false,
      code: 'company',
      message: `The email domain (${emailDomain(email)}) does not look like ${companyName.trim() || 'your company'}. Use your official company email, for example name@${norm(companyName).slice(0, 24) || 'yourcompany'}.com.`,
    };
  }
  return { ok: true };
}
