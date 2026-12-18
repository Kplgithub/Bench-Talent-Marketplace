import { roleBlock } from '@/components/company-role';
import Link from 'next/link';
import { api } from '@/lib/api';
import { BarList, LineChart, Stat, dayLabel } from '@/components/charts';

const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']] as const;

function pct(now: number, prev: number): number | null {
  if (!prev) return null;
  return Math.round(((now - prev) / prev) * 100);
}

export default async function CompanyAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const blocked = await roleBlock('analytics');
  if (blocked) return blocked;
  const sp = await searchParams;
  const days = RANGES.some(([d]) => d === sp.days) ? sp.days! : '30';
  const a = await api<any>(`/api/company/analytics?days=${days}`);
  const t = a.totals, p = a.previous;
  const labels = a.daily.map((d: any) => dayLabel(d.day));
  return (
    <>
      <div className="page-head"><div><h1>Analytics</h1><p>How often your developers appear in search, get opened, lead to chats and interviews, and get hired.</p></div></div>
      <div className="subtabs">{RANGES.map(([d, label]) => <Link key={d} href={`/company/analytics?days=${d}`} className={days === d ? 'on' : ''}>{label}</Link>)}</div>
      <div className="stat-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Stat label="Search appearances" value={t.appearances} delta={pct(t.appearances, p.appearances)} sub="vs previous period" />
        <Stat label="Profile views" value={t.views} delta={pct(t.views, p.views)} sub="by signed-in clients" />
        <Stat label="Chats started" value={t.chats} delta={pct(t.chats, p.chats)} sub="vs previous period" />
        <Stat label="Interviews" value={t.interviews} delta={pct(t.interviews, p.interviews)} sub="scheduled in chat" />
        <Stat label="Hired" value={t.hired} delta={pct(t.hired, p.hired)} sub={a.hireRate != null ? `${a.hireRate}% of chats` : 'no chats yet'} />
      </div>
      <section className="card">
        <h2 style={{ fontSize: '1.3rem', margin: 0 }}>Day by day</h2>
        {a.daily.length === 0 ? <p className="muted" style={{ marginTop: 10 }}>Nothing recorded in this period yet. Appearances are counted every time a client's search lists one of your developers.</p> : (
          <LineChart labels={labels} series={[{ name: 'Appearances', values: a.daily.map((d: any) => d.search_appearance ?? 0) }, { name: 'Profile views', values: a.daily.map((d: any) => d.profile_view ?? 0) }, { name: 'Chats', values: a.daily.map((d: any) => d.chat_started ?? 0) }]} />
        )}
      </section>
      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Funnel</h2>
          <BarList rows={[{ label: 'Appearances', value: t.appearances }, { label: 'Profile views', value: t.views }, { label: 'Chats', value: t.chats }, { label: 'Interviews', value: t.interviews }, { label: 'Offers', value: t.offers }, { label: 'Hired', value: t.hired }]} total={t.appearances || 1} />
          {a.chatToHire != null && <p className="small muted" style={{ marginTop: 10, marginBottom: 0 }}>{a.chatToHire}% of chats end in a hire.</p>}
        </section>
        <section className="card">
          <h2 style={{ fontSize: '1.2rem' }}>Requirements</h2>
          <p className="small muted">Proposals you sent to client requirements in this period: <strong style={{ color: 'var(--ink)' }}>{t.proposals}</strong>.</p>
          <Link href="/company/requirements" className="btn btn-sm btn-outline">See open requirements</Link>
        </section>
      </div>
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.3rem' }}>By developer</h2>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>Developer</th><th>Status</th><th>Appearances</th><th>Views</th><th>Chats</th><th>Interviews</th><th>Offers</th><th>Hired</th></tr></thead>
            <tbody>
              {a.developers.map((d: any) => <tr key={d.id}><td><Link href={`/company/developers/${d.id}`}>{d.name}</Link><div className="tiny muted">{d.roleTitle}</div></td><td>{d.status}</td><td>{d.appearances}</td><td>{d.views}</td><td>{d.chats}</td><td>{d.interviews}</td><td>{d.offers}</td><td>{d.hired}</td></tr>)}
              {a.developers.length === 0 && <tr><td colSpan={8} className="muted">Add developers to see their numbers here.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
