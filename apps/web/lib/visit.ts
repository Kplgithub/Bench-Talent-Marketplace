'use client';

/**
 * Lead source tracking. The first page of each browser session is reported once to our own server.
 * The browser keeps the id of its FIRST visit (localStorage, no cookie) so a later sign up or contact
 * message can be tied to where that person first came from. No outside scripts.
 */
const FIRST = 'unb_first_visit';
const SESSION = 'unb_visit_sent';
const MAX_AGE_MS = 180 * 86400000;

export function firstVisitId(): string | null {
  try {
    const raw = localStorage.getItem(FIRST);
    if (!raw) return null;
    const v = JSON.parse(raw) as { id: string; at: number };
    if (!v?.id || Date.now() - v.at > MAX_AGE_MS) return null;
    return v.id;
  } catch { return null; }
}

export async function trackVisit(): Promise<void> {
  try {
    if (sessionStorage.getItem(SESSION)) return;
    sessionStorage.setItem(SESSION, '1');
    const url = new URL(location.href);
    const known = firstVisitId();
    const returning = !!localStorage.getItem(FIRST);
    const res = await fetch('/api/public/visit', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        referrer: document.referrer || null,
        path: url.pathname,
        utmSource: url.searchParams.get('utm_source'),
        utmCampaign: url.searchParams.get('utm_campaign'),
        utmMedium: url.searchParams.get('utm_medium'),
        returning,
      }),
    });
    const body = res.ok ? await res.json() : null;
    if (body?.visitId && !known) localStorage.setItem(FIRST, JSON.stringify({ id: body.visitId, at: Date.now() }));
  } catch { /* analytics must never break the page */ }
}
