import fs from 'node:fs';
import type { Request } from 'express';
import maxmind, { type CityResponse, type Reader } from 'maxmind';
import { one, q } from '../lib/db';
import { config } from '../config';
import { classifyDevice, classifySource, visitorHash, type AnalyticsRange } from './blog';

/* ------------------------------------------------------------------------ */
/* Visitor city: hosting headers first, then the optional free city file     */
/* ------------------------------------------------------------------------ */

let geoReader: Reader<CityResponse> | null = null;
let geoTried = false;

async function reader(): Promise<Reader<CityResponse> | null> {
  if (geoTried) return geoReader;
  geoTried = true;
  if (!config.geoipDbPath || !fs.existsSync(config.geoipDbPath)) return null;
  try { geoReader = await maxmind.open<CityResponse>(config.geoipDbPath); } catch (e) {
    // eslint-disable-next-line no-console
    console.warn('[analytics] could not open GEOIP_DB_PATH:', (e as Error).message);
  }
  return geoReader;
}

export function clientIp(req: Request): string {
  return (req.headers['x-forwarded-for']?.toString().split(',')[0] || req.headers['x-real-ip']?.toString() || req.socket.remoteAddress || '').trim().replace(/^::ffff:/, '');
}

export async function geoOf(req: Request): Promise<{ country: string | null; city: string | null }> {
  const hCountry = (req.headers['cf-ipcountry'] || req.headers['x-vercel-ip-country'] || req.headers['x-country'])?.toString() || null;
  const hCity = (req.headers['cf-ipcity'] || req.headers['x-vercel-ip-city'] || req.headers['x-city'])?.toString() || null;
  if (hCity) { let city = hCity; try { city = decodeURIComponent(hCity); } catch { /* keep raw */ } return { country: hCountry, city: city.slice(0, 80) }; }
  const r = await reader();
  const ip = clientIp(req);
  if (r && ip && maxmind.validate(ip)) {
    try {
      // DB-IP / GeoLite2 files use { city: { names: { en } }, country: { iso_code } }; some repackaged files are flat.
      const g = r.get(ip) as any;
      if (g) {
        const city = typeof g.city === 'string' ? g.city : g.city?.names?.en;
        const country = g.country?.iso_code ?? g.country_code ?? hCountry;
        return { country: country ?? null, city: city ? String(city).slice(0, 80) : null };
      }
    } catch { /* unknown address */ }
  }
  return { country: hCountry, city: null };
}

/* ------------------------------------------------------------------------ */
/* Recording                                                                 */
/* ------------------------------------------------------------------------ */

const BOT_UA = /bot|crawl|spider|slurp|lighthouse|pagespeed|preview|facebookexternalhit|whatsapp\/|curl|wget|python-requests|axios|node-fetch/i;

export interface VisitInput { referrer?: string | null; path?: string | null; utmSource?: string | null; utmCampaign?: string | null; utmMedium?: string | null; returning?: boolean }

const clean = (s: string | null | undefined, max: number) => (s ? s.trim().toLowerCase().replace(/[^\w .\-+/]/g, '').slice(0, max) || null : null);

/** One row per browser session. Returns the visit id the browser keeps so a later sign up can be tied to its source. */
export async function recordVisit(req: Request, input: VisitInput): Promise<string | null> {
  const ua = req.headers['user-agent']?.toString() ?? '';
  if (!ua || BOT_UA.test(ua)) return null;
  let { source, host } = classifySource(input.referrer);
  const utm = clean(input.utmSource, 40);
  if (utm) source = utm;
  let path = (input.path ?? '/').split(/[?#]/)[0].slice(0, 200) || '/';
  if (!path.startsWith('/')) path = '/';
  const geo = await geoOf(req);
  const row = await one(
    `INSERT INTO site_visits(visitor_hash, is_returning, source, campaign, medium, referrer_host, landing_path, device, country, city)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
    [visitorHash(clientIp(req), ua), !!input.returning, source, clean(input.utmCampaign, 80), clean(input.utmMedium, 40), host, path, classifyDevice(ua), geo.country, geo.city],
  );
  return row?.id ?? null;
}

/** A visit id sent by the browser, accepted only if it is real and recent. */
export async function validVisitId(id: unknown): Promise<string | null> {
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return null;
  const r = await one(`SELECT id FROM site_visits WHERE id=$1 AND created_at > now() - interval '180 days'`, [id]).catch(() => null);
  return r?.id ?? null;
}

/* ------------------------------------------------------------------------ */
/* Report                                                                    */
/* ------------------------------------------------------------------------ */

const n = (x: unknown) => Number(x ?? 0);
const pct = (a: number, b: number) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : null);

/** Source of a user = source of the first visit of the browser they signed up from. */
const USER_SOURCE = `COALESCE(sv.source, 'unknown')`;

export async function siteAnalytics(range: AnalyticsRange) {
  const P = [range.from, range.to];
  const span = range.to.getTime() - range.from.getTime();
  const PREV = [new Date(range.from.getTime() - span), range.from];
  const inRange = (col: string) => `${col} >= $1 AND ${col} <= $2`;
  const dayOf = (col: string) => `(${col} AT TIME ZONE 'Asia/Kolkata')::date`;

  const totalsSql = `SELECT
      (SELECT COUNT(*) FROM site_visits WHERE ${inRange('created_at')}) AS visits,
      (SELECT COUNT(*) FROM site_visits WHERE ${inRange('created_at')} AND NOT is_returning) AS new_visitors,
      (SELECT COUNT(*) FROM users WHERE role='client' AND ${inRange('created_at')}) AS clients,
      (SELECT COUNT(*) FROM users WHERE role='company' AND ${inRange('created_at')}) AS companies,
      (SELECT COUNT(*) FROM users WHERE role IN ('client','company') AND first_visit_id IS NOT NULL AND ${inRange('created_at')}) AS tracked_signups,
      (SELECT COUNT(*) FROM requirements WHERE ${inRange('created_at')}) AS requirements,
      (SELECT COUNT(*) FROM contact_messages WHERE ${inRange('created_at')}) AS contacts,
      (SELECT COUNT(*) FROM search_log WHERE ${inRange('created_at')}) AS searches,
      (SELECT COUNT(*) FROM detail_requests WHERE ${inRange('created_at')}) AS shortlists,
      (SELECT COUNT(*) FROM detail_requests WHERE ${inRange('outcome_at')} AND outcome='hired') AS hires`;

  const [totals, prev, daily, sources, campaigns, landing, devices, referrers, cities, skills, noResults, funnel] = await Promise.all([
    one(totalsSql, P),
    one(totalsSql, PREV),
    q(`SELECT d AS day,
              (SELECT COUNT(*) FROM site_visits WHERE ${dayOf('created_at')}=d) AS visits,
              (SELECT COUNT(*) FROM users WHERE role IN ('client','company') AND ${dayOf('created_at')}=d) AS signups,
              (SELECT COUNT(*) FROM requirements WHERE ${dayOf('created_at')}=d) AS requirements,
              (SELECT COUNT(*) FROM detail_requests WHERE ${dayOf('created_at')}=d) AS shortlists
         FROM generate_series(${dayOf('$1::timestamptz')}, ${dayOf('$2::timestamptz')}, interval '1 day') AS d ORDER BY d`, P),
    q(`WITH v AS (SELECT source, COUNT(*) AS visits FROM site_visits WHERE ${inRange('created_at')} GROUP BY 1),
            u AS (SELECT ${USER_SOURCE} AS source, COUNT(*) FILTER (WHERE u.role='client') AS clients, COUNT(*) FILTER (WHERE u.role='company') AS companies
                    FROM users u LEFT JOIN site_visits sv ON sv.id=u.first_visit_id WHERE u.role IN ('client','company') AND ${inRange('u.created_at')} GROUP BY 1),
            r AS (SELECT ${USER_SOURCE} AS source, COUNT(*) AS requirements FROM requirements r JOIN users u ON u.id=r.client_user_id LEFT JOIN site_visits sv ON sv.id=u.first_visit_id WHERE ${inRange('r.created_at')} GROUP BY 1),
            c AS (SELECT ${USER_SOURCE} AS source, COUNT(*) AS contacts FROM contact_messages m LEFT JOIN site_visits sv ON sv.id=m.visit_id WHERE ${inRange('m.created_at')} GROUP BY 1),
            s AS (SELECT ${USER_SOURCE} AS source, COUNT(*) AS shortlists, COUNT(*) FILTER (WHERE dr.outcome='hired') AS hires
                    FROM detail_requests dr JOIN users u ON u.id=dr.client_user_id LEFT JOIN site_visits sv ON sv.id=u.first_visit_id WHERE ${inRange('dr.created_at')} GROUP BY 1),
            k AS (SELECT source FROM v UNION SELECT source FROM u UNION SELECT source FROM r UNION SELECT source FROM c UNION SELECT source FROM s)
       SELECT k.source, COALESCE(v.visits,0) AS visits, COALESCE(u.clients,0) AS clients, COALESCE(u.companies,0) AS companies, COALESCE(r.requirements,0) AS requirements,
              COALESCE(c.contacts,0) AS contacts, COALESCE(s.shortlists,0) AS shortlists, COALESCE(s.hires,0) AS hires
         FROM k LEFT JOIN v USING (source) LEFT JOIN u USING (source) LEFT JOIN r USING (source) LEFT JOIN c USING (source) LEFT JOIN s USING (source)`, P),
    q(`SELECT sv.campaign, sv.source, COUNT(*) AS visits,
              (SELECT COUNT(*) FROM users u JOIN site_visits x ON x.id=u.first_visit_id WHERE x.campaign=sv.campaign AND x.source=sv.source AND u.role IN ('client','company') AND ${inRange('u.created_at')}) AS signups
         FROM site_visits sv WHERE sv.campaign IS NOT NULL AND ${inRange('sv.created_at')} GROUP BY 1, 2 ORDER BY visits DESC LIMIT 20`, P),
    q(`SELECT sv.landing_path AS path, COUNT(*) AS visits,
              (SELECT COUNT(*) FROM users u JOIN site_visits x ON x.id=u.first_visit_id WHERE x.landing_path=sv.landing_path AND u.role IN ('client','company') AND ${inRange('u.created_at')}) AS signups
         FROM site_visits sv WHERE ${inRange('sv.created_at')} GROUP BY 1 ORDER BY visits DESC LIMIT 15`, P),
    q(`SELECT device, COUNT(*) AS visits FROM site_visits WHERE ${inRange('created_at')} GROUP BY 1 ORDER BY 2 DESC`, P),
    q(`SELECT referrer_host AS host, COUNT(*) AS visits FROM site_visits WHERE ${inRange('created_at')} AND referrer_host IS NOT NULL AND source<>'internal' GROUP BY 1 ORDER BY 2 DESC LIMIT 12`, P),
    q(`WITH v AS (SELECT COALESCE(city,'Unknown') AS city, COUNT(*) AS visits FROM site_visits WHERE ${inRange('created_at')} GROUP BY 1),
            u AS (SELECT COALESCE(sv.city,'Unknown') AS city, COUNT(*) FILTER (WHERE u.role='client') AS clients, COUNT(*) FILTER (WHERE u.role='company') AS companies
                    FROM users u LEFT JOIN site_visits sv ON sv.id=u.first_visit_id WHERE u.role IN ('client','company') AND ${inRange('u.created_at')} GROUP BY 1),
            r AS (SELECT COALESCE(sv.city,'Unknown') AS city, COUNT(*) AS requirements FROM requirements r JOIN users u ON u.id=r.client_user_id LEFT JOIN site_visits sv ON sv.id=u.first_visit_id WHERE ${inRange('r.created_at')} GROUP BY 1),
            s AS (SELECT COALESCE(sv.city,'Unknown') AS city, COUNT(*) AS shortlists FROM detail_requests dr JOIN users u ON u.id=dr.client_user_id LEFT JOIN site_visits sv ON sv.id=u.first_visit_id WHERE ${inRange('dr.created_at')} GROUP BY 1),
            k AS (SELECT city FROM v UNION SELECT city FROM u UNION SELECT city FROM r UNION SELECT city FROM s)
       SELECT k.city, COALESCE(v.visits,0) AS visits, COALESCE(u.clients,0) AS clients, COALESCE(u.companies,0) AS companies, COALESCE(r.requirements,0) AS requirements, COALESCE(s.shortlists,0) AS shortlists
         FROM k LEFT JOIN v USING (city) LEFT JOIN u USING (city) LEFT JOIN r USING (city) LEFT JOIN s USING (city)
        ORDER BY (k.city='Unknown'), COALESCE(r.requirements,0) + COALESCE(s.shortlists,0) + COALESCE(u.clients,0) DESC, COALESCE(v.visits,0) DESC LIMIT 30`, P),
    q(`WITH se AS (SELECT unnest(skill_ids) AS skill_id, COUNT(*) AS searches FROM search_log WHERE ${inRange('created_at')} GROUP BY 1),
            re AS (SELECT unnest(skill_ids) AS skill_id, COUNT(*) AS requirements FROM requirements WHERE ${inRange('created_at')} GROUP BY 1),
            sh AS (SELECT unnest(d.skill_ids) AS skill_id, COUNT(*) AS shortlists, COUNT(*) FILTER (WHERE dr.outcome='hired') AS hires
                     FROM detail_requests dr JOIN developers d ON d.id=dr.developer_id WHERE ${inRange('dr.created_at')} GROUP BY 1),
            li AS (SELECT unnest(skill_ids) AS skill_id, COUNT(*) AS listed FROM developers WHERE status='listed' GROUP BY 1)
       SELECT sk.id, sk.name, sk.slug, COALESCE(se.searches,0) AS searches, COALESCE(re.requirements,0) AS requirements, COALESCE(sh.shortlists,0) AS shortlists, COALESCE(sh.hires,0) AS hires, COALESCE(li.listed,0) AS listed
         FROM skills sk LEFT JOIN se ON se.skill_id=sk.id LEFT JOIN re ON re.skill_id=sk.id LEFT JOIN sh ON sh.skill_id=sk.id LEFT JOIN li ON li.skill_id=sk.id
        WHERE COALESCE(se.searches,0) + COALESCE(re.requirements,0) + COALESCE(sh.shortlists,0) > 0
        ORDER BY COALESCE(se.searches,0) + 3 * COALESCE(re.requirements,0) + 2 * COALESCE(sh.shortlists,0) DESC, sk.name LIMIT 40`, P),
    q(`SELECT lower(trim(query)) AS query, COUNT(*) AS searches FROM search_log WHERE ${inRange('created_at')} AND result_count=0 AND trim(coalesce(query,''))<>'' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 12`, P),
    one(`SELECT COUNT(*) AS shortlisted,
                COUNT(*) FILTER (WHERE status='approved' OR unlocked_at IS NOT NULL) AS chat_opened,
                COUNT(*) FILTER (WHERE outcome='hired') AS hired,
                COUNT(*) FILTER (WHERE outcome='not_hired') AS not_hiring,
                COUNT(*) FILTER (WHERE outcome='hired_elsewhere') AS hired_elsewhere,
                COUNT(*) FILTER (WHERE status='declined' AND outcome IS NULL) AS declined,
                COUNT(*) FILTER (WHERE status='pending') AS waiting_company,
                COUNT(*) FILTER (WHERE status='approved' AND outcome IS NULL) AS in_talks,
                COALESCE(percentile_cont(0.5) WITHIN GROUP (ORDER BY EXTRACT(EPOCH FROM outcome_at - created_at) / 86400) FILTER (WHERE outcome='hired'), 0) AS median_days
           FROM detail_requests WHERE ${inRange('created_at')}`, P),
  ]);

  const T = totals ?? {}; const PV = prev ?? {};
  const iso = (d: any) => (d instanceof Date ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : String(d).slice(0, 10));
  const f = funnel ?? {};
  const shortlisted = n(f.shortlisted), chatOpened = n(f.chat_opened), hired = n(f.hired);
  const sourceRows = sources.map((s) => {
    const signups = n(s.clients) + n(s.companies);
    return { source: s.source, visits: n(s.visits), clients: n(s.clients), companies: n(s.companies), signups, requirements: n(s.requirements), contacts: n(s.contacts), leads: signups + n(s.contacts), shortlists: n(s.shortlists), hires: n(s.hires), signupRate: pct(signups, n(s.visits)), hireRate: pct(n(s.hires), n(s.shortlists)) };
  }).sort((a, b) => b.leads - a.leads || b.visits - a.visits || a.source.localeCompare(b.source));

  return {
    range: { from: range.from.toISOString(), to: range.to.toISOString() },
    geoCity: !!(await reader()),
    totals: {
      visits: n(T.visits), newVisitors: n(T.new_visitors), clients: n(T.clients), companies: n(T.companies), signups: n(T.clients) + n(T.companies),
      requirements: n(T.requirements), contacts: n(T.contacts), leads: n(T.clients) + n(T.companies) + n(T.contacts), searches: n(T.searches), shortlists: n(T.shortlists), hires: n(T.hires),
      signupRate: pct(n(T.tracked_signups), n(T.visits)),
    },
    previous: { visits: n(PV.visits), signups: n(PV.clients) + n(PV.companies), leads: n(PV.clients) + n(PV.companies) + n(PV.contacts), requirements: n(PV.requirements), shortlists: n(PV.shortlists), hires: n(PV.hires), searches: n(PV.searches) },
    daily: daily.map((d) => ({ day: iso(d.day), visits: n(d.visits), signups: n(d.signups), requirements: n(d.requirements), shortlists: n(d.shortlists) })),
    sources: sourceRows,
    campaigns: campaigns.map((c) => ({ campaign: c.campaign, source: c.source, visits: n(c.visits), signups: n(c.signups) })),
    landingPages: landing.map((l) => ({ path: l.path, visits: n(l.visits), signups: n(l.signups) })),
    devices: devices.map((d) => ({ device: d.device, visits: n(d.visits) })),
    referrers: referrers.map((r) => ({ host: r.host, visits: n(r.visits) })),
    cities: cities.map((c) => ({ city: c.city, visits: n(c.visits), clients: n(c.clients), companies: n(c.companies), requirements: n(c.requirements), shortlists: n(c.shortlists) })),
    skills: skills.map((s) => {
      const demand = n(s.searches) + n(s.requirements) + n(s.shortlists);
      const listed = n(s.listed);
      return { id: n(s.id), name: s.name, slug: s.slug, searches: n(s.searches), requirements: n(s.requirements), shortlists: n(s.shortlists), hires: n(s.hires), listed, hireRate: pct(n(s.hires), n(s.shortlists)), lowSupply: demand >= 3 && (listed === 0 || demand / listed >= 3) };
    }),
    noResults: noResults.map((r) => ({ query: r.query, searches: n(r.searches) })),
    funnel: {
      shortlisted, chatOpened, hired,
      notHiring: n(f.not_hiring), hiredElsewhere: n(f.hired_elsewhere), declined: n(f.declined), waitingCompany: n(f.waiting_company), inTalks: n(f.in_talks),
      chatRate: pct(chatOpened, shortlisted), hireFromChatRate: pct(hired, chatOpened), hireRate: pct(hired, shortlisted),
      medianDaysToHire: hired ? Math.round(n(f.median_days) * 10) / 10 : null,
    },
  };
}
