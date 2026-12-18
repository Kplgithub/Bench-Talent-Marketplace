import { z } from 'zod';
import { describeInterviewDays, isMeetingLink, type InterviewHours } from '@benchhire/shared';
import { one, q } from '../lib/db';
import { badRequest } from '../lib/errors';

/** How far ahead a client can book, and how soon the first slot can start. */
export const BOOKING_DAYS = 14;
const MIN_NOTICE_MS = 2 * 3600_000;

function validTimeZone(tz: string) {
  try { new Intl.DateTimeFormat('en-US', { timeZone: tz }); return true; } catch { return false; }
}

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);

export const interviewHoursSchema = z.object({
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  from: hhmm,
  to: hhmm,
  slotMinutes: z.union([z.literal(30), z.literal(45), z.literal(60)]),
  timeZone: z.string().max(60).refine(validTimeZone, 'Pick a valid time zone.'),
}).refine((h) => toMin(h.to) - toMin(h.from) >= h.slotMinutes, { message: 'The end time must be at least one slot after the start time.', path: ['to'] });

function toMin(t: string) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }

/** Minutes to add to UTC to get the wall clock in timeZone, at this instant. */
function offsetMinutes(at: number, timeZone: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
    .formatToParts(new Date(at)).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
  return (Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000) / 60000;
}

/** The UTC instant of a wall-clock time in a time zone (handles daylight saving). */
export function zonedToUtc(y: number, mo: number, d: number, minutes: number, timeZone: string): number {
  const guess = Date.UTC(y, mo, d, 0, minutes);
  let t = guess - offsetMinutes(guess, timeZone) * 60000;
  t = guess - offsetMinutes(t, timeZone) * 60000;
  return t;
}

function todayIn(timeZone: string, now: number) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(now)).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]));
  return { y: p.year, mo: p.month - 1, d: p.day };
}

/** Every slot start in the next BOOKING_DAYS days, in UTC ms, before taking out booked ones. */
export function slotStarts(h: InterviewHours, now = Date.now()): number[] {
  const out: number[] = [];
  const t0 = todayIn(h.timeZone, now);
  for (let i = 0; i < BOOKING_DAYS; i++) {
    const day = new Date(Date.UTC(t0.y, t0.mo, t0.d + i));
    if (!h.days.includes(day.getUTCDay())) continue;
    for (let m = toMin(h.from); m + h.slotMinutes <= toMin(h.to); m += h.slotMinutes) {
      const at = zonedToUtc(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), m, h.timeZone);
      if (at >= now + MIN_NOTICE_MS) out.push(at);
    }
  }
  return out;
}

export function hoursOf(d: any): InterviewHours | null {
  const h = d?.interview_hours;
  return h && Array.isArray(h.days) && h.days.length ? (h as InterviewHours) : null;
}

/** "Mon to Fri, 11:00 to 18:00 (Asia/Kolkata), 30 min" for profiles. */
export function interviewHoursSummary(d: any) {
  const h = hoursOf(d);
  return h ? { ...h, label: `${describeInterviewDays(h.days)}, ${h.from} to ${h.to}` } : null;
}

/** The free slots a client can book for this developer, with the ones already booked taken out. */
export async function freeSlots(developerId: string) {
  const d = await one('SELECT interview_hours, available_from FROM developers WHERE id=$1', [developerId]);
  const h = hoursOf(d);
  if (!h) return { hours: null, availableFrom: d?.available_from ?? null, slots: [] as { start: string; end: string }[] };
  const booked = await q(`SELECT starts_at, ends_at FROM interviews WHERE developer_id=$1 AND status='booked' AND ends_at > now()`, [developerId]);
  const busy = booked.map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()]);
  const len = h.slotMinutes * 60000;
  const slots = slotStarts(h)
    .filter((s) => !busy.some(([a, b]) => s < b && s + len > a))
    .map((s) => ({ start: new Date(s).toISOString(), end: new Date(s + len).toISOString() }));
  return { hours: interviewHoursSummary(d), availableFrom: d?.available_from ?? null, slots };
}

export const interviewSchema = z.object({
  scheduledAt: z.string().datetime({ offset: true }),
  durationMinutes: z.number().int().min(15).max(180).optional(),
  meetingLink: z.string().trim().url().max(500),
  note: z.string().trim().max(500).optional(),
});

/**
 * Checks a booking before it is saved: the link must be a video-call site, the time in the future,
 * and the developer free then. A time picked from the calendar must still be one of the free slots.
 */
export async function checkBooking(developerId: string, iv: z.infer<typeof interviewSchema>) {
  if (!isMeetingLink(iv.meetingLink)) throw badRequest('Use a Google Meet, Zoom, Microsoft Teams, Jitsi, Webex or Whereby link, or press "Create link".', 'meeting_link');
  const start = new Date(iv.scheduledAt).getTime();
  if (start < Date.now() - 60_000) throw badRequest('Pick a time in the future.');
  const d = await one('SELECT interview_hours FROM developers WHERE id=$1', [developerId]);
  const h = hoursOf(d);
  const minutes = iv.durationMinutes ?? h?.slotMinutes ?? 30;
  const end = start + minutes * 60000;
  const fromSlot = !!h && slotStarts(h).includes(start);
  const clash = await one(`SELECT 1 FROM interviews WHERE developer_id=$1 AND status='booked' AND starts_at < $3 AND ends_at > $2`, [developerId, new Date(start).toISOString(), new Date(end).toISOString()]);
  if (clash) throw badRequest('This time was just booked by someone else. Please pick another slot.', 'slot_taken');
  return { start, end, minutes, fromSlot };
}
