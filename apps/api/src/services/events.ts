import { q } from '../lib/db';

export type CompanyEventKind = 'search_appearance' | 'profile_view' | 'chat_started' | 'interview' | 'offer' | 'hired' | 'proposal';

/** Company analytics events. Never throws: analytics must not break the main action. */
export function recordEvent(companyId: string, kind: CompanyEventKind, developerId?: string | null, actorUserId?: string | null) {
  q('INSERT INTO company_events(company_id, developer_id, kind, actor_user_id) VALUES ($1,$2,$3,$4)', [companyId, developerId ?? null, kind, actorUserId ?? null]).catch(() => undefined);
}

export function recordSearchAppearances(rows: { company_id: string; id: string }[]) {
  if (!rows.length) return;
  const values = rows.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2}, 'search_appearance')`).join(',');
  q(`INSERT INTO company_events(company_id, developer_id, kind) VALUES ${values}`, rows.flatMap((r) => [r.company_id, r.id])).catch(() => undefined);
}

export async function companyAnalytics(companyId: string, days: number) {
  const n = (x: any) => Number(x ?? 0);
  const params = [companyId, days];
  const [totals, prev, daily, perDev, hires] = await Promise.all([
    q(`SELECT kind, COUNT(*) AS n FROM company_events WHERE company_id=$1 AND created_at > now() - make_interval(days => $2) GROUP BY kind`, params),
    q(`SELECT kind, COUNT(*) AS n FROM company_events WHERE company_id=$1 AND created_at <= now() - make_interval(days => $2) AND created_at > now() - make_interval(days => $2 * 2) GROUP BY kind`, params),
    q(`SELECT date_trunc('day', created_at)::date AS day, kind, COUNT(*) AS n FROM company_events WHERE company_id=$1 AND created_at > now() - make_interval(days => $2) GROUP BY 1, 2 ORDER BY 1`, params),
    q(`SELECT d.id, d.name, d.role_title, d.status,
              COUNT(e.id) FILTER (WHERE e.kind='search_appearance') AS appearances, COUNT(e.id) FILTER (WHERE e.kind='profile_view') AS views,
              COUNT(e.id) FILTER (WHERE e.kind='chat_started') AS chats, COUNT(e.id) FILTER (WHERE e.kind='interview') AS interviews,
              COUNT(e.id) FILTER (WHERE e.kind='offer') AS offers, COUNT(e.id) FILTER (WHERE e.kind='hired') AS hired
         FROM developers d LEFT JOIN company_events e ON e.developer_id=d.id AND e.created_at > now() - make_interval(days => $2)
        WHERE d.company_id=$1 AND d.status<>'removed' GROUP BY d.id ORDER BY views DESC, appearances DESC, d.name`, params),
    q(`SELECT COUNT(*) FILTER (WHERE outcome='hired') AS hired, COUNT(*) AS closed FROM slots WHERE company_id=$1 AND status='closed' AND closed_at > now() - make_interval(days => $2)`, params),
  ]);
  const t: Record<string, number> = {}; for (const r of totals) t[r.kind] = n(r.n);
  const p: Record<string, number> = {}; for (const r of prev) p[r.kind] = n(r.n);
  const days_: Record<string, any> = {};
  for (const r of daily) { const k = String(r.day).slice(0, 10); days_[k] ??= { day: k }; days_[k][r.kind] = n(r.n); }
  const chats = t.chat_started ?? 0;
  const closed = n(hires[0]?.closed); const hired = n(hires[0]?.hired);
  return {
    days,
    totals: { appearances: t.search_appearance ?? 0, views: t.profile_view ?? 0, chats, interviews: t.interview ?? 0, offers: t.offer ?? 0, hired: t.hired ?? 0, proposals: t.proposal ?? 0 },
    previous: { appearances: p.search_appearance ?? 0, views: p.profile_view ?? 0, chats: p.chat_started ?? 0, interviews: p.interview ?? 0, offers: p.offer ?? 0, hired: p.hired ?? 0 },
    hireRate: closed > 0 ? Math.round((hired / closed) * 100) : null,
    chatToHire: chats > 0 ? Math.round(((t.hired ?? 0) / chats) * 100) : null,
    daily: Object.values(days_),
    developers: perDev.map((d) => ({ id: d.id, name: d.name, roleTitle: d.role_title, status: d.status, appearances: n(d.appearances), views: n(d.views), chats: n(d.chats), interviews: n(d.interviews), offers: n(d.offers), hired: n(d.hired) })),
  };
}
