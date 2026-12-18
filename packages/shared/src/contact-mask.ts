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

/* ------------------------------------------------------------------------ */
/* Chat guard: finds attempts to move the conversation off the platform      */
/* ------------------------------------------------------------------------ */

export type ContactPattern = 'phone' | 'email' | 'link' | 'social_handle' | 'spelled_number' | 'split_number' | 'off_platform_app' | 'email_words';

export const CONTACT_PATTERN_LABEL: Record<ContactPattern, string> = {
  phone: 'Phone number',
  email: 'Email address',
  link: 'Website or profile link',
  social_handle: 'Social media handle',
  spelled_number: 'Number written in words',
  split_number: 'Number split across messages',
  off_platform_app: 'Asks to talk on another app',
  email_words: 'Email written in words',
};

const WORD_DIGITS: Record<string, string> = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
  ek: '1', do: '2', teen: '3', char: '4', chaar: '4', paanch: '5', panch: '5', chhe: '6', che: '6', saat: '7', aath: '8', nau: '9', shunya: '0',
  double: 'D', triple: 'T',
};
const APPS = /\b(?:whats\s*app|whatsapp|wa\.me|watsapp|telegram|t\.me|signal\s+app|skype|viber|wechat|imo\s+app|google\s*meet\s+id|zoom\s+id|dm\s+me|call\s+me\s+(?:on|at)|my\s+(?:number|no\.?|mobile|cell|contact)|mobile\s+(?:number|no\.?)|phone\s+(?:number|no\.?)|personal\s+(?:email|mail|number))\b/i;
const EMAIL_WORDS = /\b[a-z0-9._-]{2,}\s*(?:\(|\[)?\s*(?:at|@|at\s+the\s+rate(?:\s+of)?)\s*(?:\)|\])?\s*(?:gmail|yahoo|outlook|hotmail|rediff|icloud|proton(?:mail)?|[a-z0-9-]{2,})\s*(?:\(|\[)?\s*(?:dot|\.)\s*(?:\)|\])?\s*(?:com|in|net|org|co|io)\b/i;
const MAIL_HOSTS = /\b(?:gmail|yahoo|hotmail|outlook|rediffmail|icloud|protonmail)\b/i;
const HANDLE = /(?:^|\s)@[a-z0-9_.]{3,}\b|\b(?:insta|instagram|linkedin|facebook|fb|twitter|snapchat|github)\s*(?:id|handle|profile)?\s*[:\-]?\s*@?[a-z0-9_.]{3,}/i;
const BARE_DOMAIN = /\b[a-z0-9-]{2,}\s*(?:\.|\s+dot\s+)\s*(?:com|in|net|org|io|co|dev|me|xyz)\b(?:\/\S*)?/i;

/** Digits in a text, counting number words ("nine eight seven") and "double five". */
export function digitsIn(text: string): string {
  const tokens = text.toLowerCase().match(/[a-z]+|\d/g) ?? [];
  let out = '';
  let pending = '';
  for (const tok of tokens) {
    if (/^\d$/.test(tok)) { out += pending === 'D' ? tok + tok : pending === 'T' ? tok + tok + tok : tok; pending = ''; continue; }
    const w = WORD_DIGITS[tok];
    if (w === 'D' || w === 'T') { pending = w; continue; }
    if (w) { out += pending === 'D' ? w + w : pending === 'T' ? w + w + w : w; pending = ''; }
  }
  return out;
}

function spelledDigitRun(text: string): number {
  // Longest run of number words in a row (ignoring small filler like "and", commas, dashes).
  const tokens = text.toLowerCase().match(/[a-z]+|\d+/g) ?? [];
  let best = 0, run = 0;
  for (const tok of tokens) {
    if (WORD_DIGITS[tok] && WORD_DIGITS[tok] !== 'D' && WORD_DIGITS[tok] !== 'T') { run += 1; best = Math.max(best, run); }
    else if (tok === 'double' || tok === 'triple' || /^\d$/.test(tok)) { run += 1; best = Math.max(best, run); }
    else if (tok === 'and') continue;
    else run = 0;
  }
  return best;
}

/**
 * Looks for any way of sharing contact details: phone numbers (also written in words or split
 * over a few messages), emails (also "name at gmail dot com"), links, social handles and requests
 * to move to WhatsApp, Telegram and similar. `recent` are the sender's last few messages in the
 * same chat, oldest first, so a number typed two digits at a time is still caught.
 */
export function detectContactPatterns(text: string, recent: string[] = []): ContactPattern[] {
  const found = new Set<ContactPattern>();
  // Dates and times are not phone numbers.
  const t = text.normalize('NFKC').replace(/\b\d{4}[-/.]\d{1,2}[-/.]\d{1,2}\b|\b\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}\b|\b\d{1,2}:\d{2}\b/g, ' ');
  if (new RegExp(EMAIL.source, 'i').test(t)) found.add('email');
  else if (EMAIL_WORDS.test(t) || (MAIL_HOSTS.test(t) && /\b(?:at|dot|@)\b/i.test(t))) found.add('email_words');
  if (new RegExp(URL.source, 'i').test(t) || new RegExp(PROFILE.source, 'i').test(t) || (!found.has('email') && BARE_DOMAIN.test(t))) found.add('link');
  if (HANDLE.test(t)) found.add('social_handle');
  if (APPS.test(t)) found.add('off_platform_app');
  if (new RegExp(PHONE.source).test(t)) found.add('phone');
  else {
    const spelled = spelledDigitRun(t);
    if (spelled >= 5 && digitsIn(t).length >= 7) found.add('spelled_number');
    else if (digitsIn(t).replace(/\D/g, '').length >= 8 && /\d/.test(t) && /[a-z]/i.test(t) && spelled >= 3) found.add('spelled_number');
  }
  if (!found.has('phone') && !found.has('spelled_number')) {
    const own = digitsIn(t);
    if (own.length >= 1 && own.length < 8 && /^[\d\s\-.+()a-z]*$/i.test(t.trim()) && t.trim().length <= 40) {
      const joined = recent.slice(-6).map((r) => {
        const d = digitsIn(r);
        return r.trim().length <= 40 && d.length > 0 && d.length < 8 ? d : '|';
      }).join('').split('|').pop() + own;
      if (joined.length >= 8) found.add('split_number');
    }
  }
  return [...found];
}
