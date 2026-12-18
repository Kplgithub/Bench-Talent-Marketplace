import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { LineChart, RankBars } from '@/components/admin/charts';

const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['365', 'Last 12 months']] as const;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dayLabel = (iso: string) => { const [, m, d] = iso.split('-'); return `${Number(d)} ${MONTHS[Number(m) - 1]}`; };

const SOURCE_NAMES: Record<string, string> = {
  google: 'Google', bing: 'Bing', 'other-search': 'Other search engines', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', facebook: 'Facebook',
  twitter: 'X (Twitter)', instagram: 'Instagram', youtube: 'YouTube', telegram: 'Telegram', internal: 'Our own pages', direct: 'Direct / typed',
  other: 'Other sites', unknown: 'Not known',
};
const sourceName = (s: string) => SOURCE_NAMES[s] ?? s;

function Delta({ now, prev }: { now: number; prev: number }) {
  if (!prev && !now) return <span className="delta flat">no change</span>;
  if (!prev) return <span className="delta up">new</span>;
  const pct = Math.round(((now - prev) / prev) * 100);
  if (pct === 0) return <span className="delta flat">same as before</span>;
  return <span className={`delta ${pct > 0 ? 'up' : 'down'}`}>{pct > 0 ? '▲' : '▼'} {Math.abs(pct)}%</span>;
}

const rate = (v: number | null) => (v == null ? '—' : `${v}%`);

export default async function LeadsAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const days = RANGES.some(([d]) => d === sp.days) ? sp.days! : '30';
  const a = await api<any>(`/api/admin/analytics?days=${days}`);
  const t = a.totals;
  const p = a.previous;
  const f = a.funnel;
  const csv = (type: string) => `/api/admin/analytics/export.csv?type=${type}&days=${days}`;
  const daily = a.daily.map((r: any) => ({ ...r, dayLabel: dayLabel(r.day) }));
  const anyVisits = daily.some((r: any) => r.visits);
  const anyLeads = daily.some((r: any) => r.signups || r.requirements || r.shortlists);
  const rangeLabel = `${formatDate(a.range.from)} to ${formatDate(a.range.to)}`;
  const kpis = [
    { label: 'Visits', value: t.visits, now: t.visits, prev: p.visits, sub: `${t.newVisitors} first-time` },
    { label: 'Leads', value: t.leads, now: t.leads, prev: p.leads, sub: 'sign ups + contact forms' },
    { label: 'Sign ups', value: t.signups, now: t.signups, prev: p.signups, sub: `${t.clients} clients · ${t.companies} companies` },
    { label: 'Requirements posted', value: t.requirements, now: t.requirements, prev: p.requirements, sub: 'by clients' },
    { label: 'Shortlists', value: t.shortlists, now: t.shortlists, prev: p.shortlists, sub: `${t.searches} searches` },
    { label: 'Hires', value: t.hires, now: t.hires, prev: p.hires, sub: `visit to sign up ${rate(t.signupRate)}` },
  ];
  const steps = [
    { label: 'Shortlisted', value: f.shortlisted, note: 'client asked for the developer' },
    { label: 'Chat opened', value: f.chatOpened, note: `${rate(f.chatRate)} of shortlists · company paid` },
    { label: 'Hired', value: f.hired, note: `${rate(f.hireFromChatRate)} of chats · ${rate(f.hireRate)} of shortlists` },
  ];
  const maxStep = Math.max(1, f.shortlisted);

  return (
    <div className="la">
      <div className="page-head">
        <div><h1>Leads &amp; demand</h1><p>Where visitors and leads come from, which skills and cities ask for developers, and how many shortlists end in a hire. Counted on our own server, without cookies or outside scripts. Arrows compare with the period before.</p></div>
      </div>

      <div className="subtabs" role="tablist" aria-label="Period">
        {RANGES.map(([d, label]) => <Link key={d} href={`/admin/analytics?days=${d}`} className={days === d ? 'active' : ''} aria-current={days === d ? 'page' : undefined}>{label}</Link>)}
      </div>
      <p className="small muted la-range">{rangeLabel}</p>

      <div className="kpi-grid">
        {kpis.map((k) => (
          <div key={k.label} className="kpi"><div className="k-label">{k.label}</div><div className="k-value">{k.value}</div><div className="k-sub"><Delta now={k.now} prev={k.prev} /> · {k.sub}</div></div>
        ))}
      </div>

      <div className="la-grid">
        <section className="panel" aria-labelledby="la-visits">
          <div className="panel-head"><h2 id="la-visits">Visits per day</h2><a href={csv('daily')} className="small">Download CSV</a></div>
          {anyVisits ? <LineChart rows={daily} xKey="day" series={[{ key: 'visits', label: 'Visits', color: 'var(--viz-1)' }]} height={200} /> : <div className="viz-empty">No visits in this period yet.</div>}
        </section>
        <section className="panel" aria-labelledby="la-leads">
          <div className="panel-head"><h2 id="la-leads">Leads per day</h2><span className="muted">{rangeLabel}</span></div>
          {anyLeads ? <LineChart rows={daily} xKey="day" series={[{ key: 'signups', label: 'Sign ups', color: 'var(--viz-1)' }, { key: 'requirements', label: 'Requirements', color: 'var(--viz-2)' }, { key: 'shortlists', label: 'Shortlists', color: 'var(--viz-3)' }]} height={200} /> : <div className="viz-empty">No leads in this period yet.</div>}
        </section>
      </div>

      <section className="panel la-section" aria-labelledby="la-sources">
        <div className="panel-head"><h2 id="la-sources">Where leads come from</h2><a href={csv('sources')} className="small">Download CSV</a></div>
        <p className="small muted la-note">A lead is counted under the place the person first came from (Google, LinkedIn, a campaign link and so on), even if they signed up on a later visit. &quot;Not known&quot; means they joined before this tracking started or their browser blocked it.</p>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table la-table" data-testid="la-sources">
            <thead><tr><th>Source</th><th>Visits</th><th>Client sign ups</th><th>Company sign ups</th><th>Contact forms</th><th>Visit to sign up</th><th>Requirements</th><th>Shortlists</th><th>Hires</th></tr></thead>
            <tbody>
              {a.sources.map((s: any) => (
                <tr key={s.source}><td className="la-name">{sourceName(s.source)}</td><td>{s.visits}</td><td>{s.clients}</td><td>{s.companies}</td><td>{s.contacts}</td><td>{rate(s.signupRate)}</td><td>{s.requirements}</td><td>{s.shortlists}</td><td>{s.hires}</td></tr>
              ))}
              {a.sources.length === 0 && <tr><td colSpan={9} className="muted">No visits or leads in this period yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="la-grid">
        <section className="panel" aria-labelledby="la-campaigns">
          <div className="panel-head"><h2 id="la-campaigns">Campaign links</h2><span className="muted">utm_campaign</span></div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table la-table">
              <thead><tr><th>Campaign</th><th>Source</th><th>Visits</th><th>Sign ups</th></tr></thead>
              <tbody>
                {a.campaigns.map((c: any) => <tr key={`${c.campaign}-${c.source}`}><td className="la-name">{c.campaign}</td><td>{sourceName(c.source)}</td><td>{c.visits}</td><td>{c.signups}</td></tr>)}
                {a.campaigns.length === 0 && <tr><td colSpan={4} className="muted">No campaign links used yet. Add ?utm_source=linkedin&amp;utm_campaign=your-name to links you share.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel" aria-labelledby="la-pages">
          <div className="panel-head"><h2 id="la-pages">First page opened</h2><a href={csv('pages')} className="small">Download CSV</a></div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table la-table">
              <thead><tr><th>Page</th><th>Visits</th><th>Sign ups</th></tr></thead>
              <tbody>
                {a.landingPages.map((l: any) => <tr key={l.path}><td className="la-name la-path">{l.path}</td><td>{l.visits}</td><td>{l.signups}</td></tr>)}
                {a.landingPages.length === 0 && <tr><td colSpan={3} className="muted">No visits in this period yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="panel" aria-labelledby="la-ref">
          <div className="panel-head"><h2 id="la-ref">Referring sites</h2></div>
          <RankBars items={a.referrers.map((r: any) => ({ label: r.host, value: r.visits }))} color="var(--viz-2)" empty="No visits from other sites yet." />
        </section>
        <section className="panel" aria-labelledby="la-device">
          <div className="panel-head"><h2 id="la-device">Device</h2></div>
          <RankBars items={a.devices.map((d: any) => ({ label: d.device.charAt(0).toUpperCase() + d.device.slice(1), value: d.visits }))} color="var(--viz-3)" empty="No visits in this period yet." />
        </section>
      </div>

      <section className="panel la-section" aria-labelledby="la-skills">
        <div className="panel-head"><h2 id="la-skills">Skills in demand</h2><a href={csv('skills')} className="small">Download CSV</a></div>
        <p className="small muted la-note">Searches, posted requirements and shortlists per skill, next to how many developers with that skill are listed right now. &quot;Need more developers&quot; marks skills where demand is high for the developers on offer.</p>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table la-table" data-testid="la-skills">
            <thead><tr><th>Skill</th><th>Searches</th><th>Requirements</th><th>Shortlists</th><th>Hires</th><th>Shortlist to hire</th><th>Listed developers</th></tr></thead>
            <tbody>
              {a.skills.map((s: any) => (
                <tr key={s.id}><td className="la-name">{s.name}{s.lowSupply && <> <span className="badge badge-copper la-badge">Need more developers</span></>}</td><td>{s.searches}</td><td>{s.requirements}</td><td>{s.shortlists}</td><td>{s.hires}</td><td>{rate(s.hireRate)}</td><td>{s.listed}</td></tr>
              ))}
              {a.skills.length === 0 && <tr><td colSpan={7} className="muted">No skill searches, requirements or shortlists in this period yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <div className="la-grid">
        <section className="panel" aria-labelledby="la-cities">
          <div className="panel-head"><h2 id="la-cities">Cities</h2><a href={csv('cities')} className="small">Download CSV</a></div>
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table la-table" data-testid="la-cities">
              <thead><tr><th>City</th><th>Visits</th><th>Client sign ups</th><th>Company sign ups</th><th>Requirements</th><th>Shortlists</th></tr></thead>
              <tbody>
                {a.cities.map((c: any) => <tr key={c.city}><td className="la-name">{c.city}</td><td>{c.visits}</td><td>{c.clients}</td><td>{c.companies}</td><td>{c.requirements}</td><td>{c.shortlists}</td></tr>)}
                {a.cities.length === 0 && <tr><td colSpan={6} className="muted">No visits in this period yet.</td></tr>}
              </tbody>
            </table>
          </div>
          <p className="tiny muted la-note" style={{ marginTop: 10, marginBottom: 0 }}>
            {a.geoCity
              ? <>City is read from the visitor&apos;s internet address when the page opens; the address itself is never saved. <a href="https://db-ip.com" rel="noopener noreferrer" target="_blank">IP Geolocation by DB-IP</a>.</>
              : <>Cities show as Unknown until the free city file is added on the server (see DEPLOY.md, &quot;Visitor cities&quot;).</>}
          </p>
        </section>
        <section className="panel" aria-labelledby="la-noresult">
          <div className="panel-head"><h2 id="la-noresult">Searches with no results</h2></div>
          <p className="small muted la-note">What people looked for and did not find. Good skills to add developers for.</p>
          <RankBars items={a.noResults.map((r: any) => ({ label: r.query, value: r.searches }))} color="var(--viz-2)" empty="Every search found developers in this period." />
        </section>
      </div>

      <section className="panel la-section" aria-labelledby="la-funnel">
        <div className="panel-head"><h2 id="la-funnel">Shortlist to hire</h2><span className="muted">shortlists made in this period</span></div>
        <ol className="la-funnel" data-testid="la-funnel">
          {steps.map((s) => (
            <li key={s.label}>
              <div className="la-step-head"><span className="la-step-label">{s.label}</span><span className="la-step-value">{s.value}</span></div>
              <span className="meter" aria-hidden="true"><span style={{ width: `${(s.value / maxStep) * 100}%` }} /></span>
              <span className="tiny muted">{s.note}</span>
            </li>
          ))}
        </ol>
        <div className="la-outcomes">
          <div><span className="la-o-n">{f.waitingCompany}</span><span className="la-o-l">Waiting for the company</span></div>
          <div><span className="la-o-n">{f.inTalks}</span><span className="la-o-l">In talks, no decision yet</span></div>
          <div><span className="la-o-n">{f.notHiring}</span><span className="la-o-l">Client not hiring</span></div>
          <div><span className="la-o-n">{f.hiredElsewhere}</span><span className="la-o-l">Developer hired elsewhere</span></div>
          <div><span className="la-o-n">{f.declined}</span><span className="la-o-l">Company declined</span></div>
          <div><span className="la-o-n">{f.medianDaysToHire == null ? '—' : f.medianDaysToHire}</span><span className="la-o-l">Days from shortlist to hire (median)</span></div>
        </div>
      </section>
    </div>
  );
}
