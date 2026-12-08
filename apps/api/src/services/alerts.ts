import { config } from '../config';
import { one, q } from '../lib/db';
import { sendLater } from '../lib/email';
import { parseQuery, searchDevelopers } from './search';

/**
 * Saved-search alerts: once a day, every saved search with alerts on is run again and the client
 * is emailed the developers listed since the last alert. Each search is marked so a developer is
 * never sent twice.
 */
export async function sendSearchAlerts() {
  const searches = await q(`SELECT s.*, u.name, u.email FROM saved_searches s JOIN users u ON u.id=s.client_user_id WHERE s.alert AND u.status='active' ORDER BY s.created_at`);
  let sent = 0;
  for (const s of searches) {
    const since = s.last_alerted_at ?? s.created_at;
    const parsed = s.kind === 'jd' ? await parseQuery(s.jd_text ?? '') : await parseQuery(s.query ?? '');
    const { results } = await searchDevelopers(parsed, { limit: 10, listedSince: since, track: false });
    await q('UPDATE saved_searches SET last_alerted_at=now() WHERE id=$1', [s.id]);
    if (!results.length) continue;
    const lines = results.map((r) => `- ${r.d.name}, ${r.d.role_title}, ${Math.round(r.d.exp_months / 12)} yrs, match ${r.match}%: ${config.publicSiteUrl}/developers/${r.d.id}`).join('\n');
    const label = s.kind === 'jd' ? (s.jd_filename || 'your job description') : `"${s.query}"`;
    sendLater('search_alert', s.email, { name: s.name, query: label, count: results.length, developers: lines, searchUrl: s.kind === 'jd' ? `${config.publicSiteUrl}/client/searches` : `${config.publicSiteUrl}/search?q=${encodeURIComponent(s.query ?? '')}` });
    sent++;
  }
  return { sent };
}

export async function toggleAlert(clientUserId: string, searchId: string, alert: boolean) {
  const r = await one('UPDATE saved_searches SET alert=$3, last_alerted_at = CASE WHEN $3 THEN now() ELSE last_alerted_at END WHERE id=$1 AND client_user_id=$2 RETURNING id', [searchId, clientUserId, alert]);
  return !!r;
}
