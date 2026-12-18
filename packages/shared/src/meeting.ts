/**
 * Interview calls: which meeting links are allowed in a chat, a free link we can make without any outside account,
 * and the weekly interview hours a company sets for a developer.
 */

/** Only video-call sites. Any other link (a website, a WhatsApp link, a profile) could carry contact details. */
export const MEETING_HOSTS = ['meet.google.com', 'zoom.us', 'teams.microsoft.com', 'teams.live.com', 'meet.jit.si', 'webex.com', 'whereby.com'];

export function isMeetingLink(url: string): boolean {
  let u: URL;
  try { u = new URL(url.trim()); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || u.port) return false;
  const host = u.hostname.toLowerCase();
  return MEETING_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

const LETTERS = 'abcdefghijkmnpqrstuvwxyz';

/** A Jitsi Meet room: free, no sign-in, opens in the browser. The random part makes the room hard to guess. */
export function newMeetingLink(prefix = 'Interview'): string {
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  let code = '';
  bytes.forEach((b, i) => { code += LETTERS[b % LETTERS.length]; if (i === 3 || i === 7) code += '-'; });
  return `https://meet.jit.si/${prefix.replace(/[^A-Za-z0-9]/g, '')}-${code}`;
}

/** Weekly interview hours. days: 0 = Sunday ... 6 = Saturday. Times are HH:MM in timeZone. */
export interface InterviewHours {
  days: number[];
  from: string;
  to: string;
  slotMinutes: 30 | 45 | 60;
  timeZone: string;
}

export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Mon to Fri, 11:00 to 18:00" or "Mon, Wed, Fri, 10:00 to 13:00". */
export function describeInterviewDays(days: number[]): string {
  const d = [...new Set(days)].sort((a, b) => a - b);
  if (d.length === 7) return 'Every day';
  const run = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  return run ? `${DAY_SHORT[d[0]]} to ${DAY_SHORT[d[d.length - 1]]}` : d.map((x) => DAY_SHORT[x]).join(', ');
}
