import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { BarList, LineChart, Stat, dayLabel, secondsLabel } from '@/components/charts';

const RANGES = [['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days']] as const;
const SOURCE_NAMES: Record<string, string> = { google: 'Google', bing: 'Bing', whatsapp: 'WhatsApp', linkedin: 'LinkedIn', facebook: 'Facebook', twitter: 'X (Twitter)', internal: 'Our own pages', direct: 'Direct / typed', other: 'Other sites' };

export default async function BlogAnalyticsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const days = RANGES.some(([d]) => d === sp.days) ? sp.days! : '30';
  const qs = new URLSearchParams({ days });
  if (sp.post) qs.set('post', sp.post);
  const [a, posts] = await Promise.all([api<any>(`/api/admin/blog/analytics?${qs}`), api<any>('/api/admin/blog/posts?size=100')]);
  const t = a.totals;
  const labels = a.daily.map((d: any) => dayLabel(d.day));
  const exportUrl = (type: string) => `/api/admin/blog/analytics/export.csv?${new URLSearchParams({ type, days, ...(sp.post ? { post: sp.post } : {}) })}`;
  const here = (patch: Record<string, string | undefined>) => `/admin/blog/analytics?${new URLSearchParams(Object.fromEntries(Object.entries({ days, post: sp.post, ...patch }).filter(([, v]) => v)) as Record<string, string>)}`;
  const selected = sp.post ? posts.posts.find((p: any) => p.id === sp.post) : null;

  return (
    <>
      <div className="page-head">
        <div><h1>Blog analytics</h1><p>How many people read each article, how long they stayed, how far they scrolled, and where they came from. Counted on our own server, without cookies or outside scripts.</p></div>
        <div className="actions"><Link href="/admin/blog" className="btn btn-outline">Back to articles</Link></div>
      </div>

      <div className="toolbar">
        <div className="subtabs">{RANGES.map(([d, label]) => <Link key={d} href={here({ days: d })} className={days === d ? 'on' : ''}>{label}</Link>)}</div>
        <form action="/admin/blog/analytics" style={{ display: 'flex', gap: 8, alignItems: 'center', marginLeft: 'auto' }}>
          <input type="hidden" name="days" value={days} />
          <label htmlFor="an-post" className="small muted">Article</label>
          <select id="an-post" name="post" className="select" defaultValue={sp.post ?? ''} style={{ maxWidth: 320 }}>
            <option value="">All articles</option>
            {posts.posts.map((p: any) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
          <button className="btn btn-sm btn-outline">Show</button>
        </form>
      </div>
      {selected && <p className="small muted">Showing <strong>{selected.title}</strong>. <Link href={here({ post: undefined })}>All articles</Link></p>}

      <div className="stat-row" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))' }}>
        <Stat label="Views" value={t.views} sub={`${formatDate(a.range.from)} to ${formatDate(a.range.to)}`} />
        <Stat label="Unique readers" value={t.readers} sub="one per visitor per day" />
        <Stat label="Average read time" value={secondsLabel(t.avgReadSeconds)} sub="while the tab was open" />
        <Stat label="Average scroll" value={`${t.avgScrollPercent}%`} sub="of the article" />
        <Stat label="Read to the end" value={t.completed} sub={t.views ? `${Math.round((t.completed / t.views) * 100)}% of views` : ''} />
      </div>

      <section className="card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 style={{ fontSize: '1.3rem', margin: 0 }}>Views per day</h2><a href={exportUrl('daily')} className="btn btn-sm btn-ghost">Download CSV</a></div>
        {a.daily.length === 0 ? <p className="muted">No views in this period yet.</p> : <LineChart labels={labels} series={[{ name: 'Views', values: a.daily.map((d: any) => d.views) }, { name: 'Unique readers', values: a.daily.map((d: any) => d.readers) }]} />}
      </section>

      <div className="grid grid-2" style={{ marginTop: 20 }}>
        <section className="card"><h2 style={{ fontSize: '1.2rem' }}>Where readers came from</h2><BarList rows={a.sources.map((s: any) => ({ label: SOURCE_NAMES[s.source] ?? s.source, value: s.views }))} /><p style={{ marginTop: 10, marginBottom: 0 }}><a href={exportUrl('sources')} className="small">Download CSV</a></p></section>
        <section className="card"><h2 style={{ fontSize: '1.2rem' }}>Device</h2><BarList rows={a.devices.map((d: any) => ({ label: d.device.charAt(0).toUpperCase() + d.device.slice(1), value: d.views }))} /></section>
        <section className="card"><h2 style={{ fontSize: '1.2rem' }}>Cities</h2><BarList rows={a.cities.map((c: any) => ({ label: c.city ?? 'Unknown', value: c.views }))} /><p className="tiny muted" style={{ marginTop: 10, marginBottom: 0 }}>City comes from the hosting provider's country and city headers when available.</p></section>
        <section className="card"><h2 style={{ fontSize: '1.2rem' }}>Referring sites</h2><BarList rows={a.referrers.map((r: any) => ({ label: r.host ?? 'Unknown', value: r.views }))} /></section>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}><h2 style={{ fontSize: '1.3rem', margin: 0 }}>Articles in this period</h2><a href={exportUrl('posts')} className="btn btn-sm btn-ghost">Download CSV</a></div>
        <div className="table-wrap" style={{ border: 'none', marginTop: 12 }}>
          <table className="table">
            <thead><tr><th>Article</th><th>Views</th><th>Readers</th><th>Avg read</th><th>Avg scroll</th><th>Finished</th></tr></thead>
            <tbody>
              {a.posts.map((p: any) => (
                <tr key={p.id}><td><Link href={here({ post: p.id })}>{p.title}</Link><div className="tiny muted">{p.status}{p.publishedAt ? ` · ${formatDate(p.publishedAt)}` : ''}</div></td><td>{p.views}</td><td>{p.readers}</td><td>{secondsLabel(p.avgReadSeconds)}</td><td>{p.avgScrollPercent}%</td><td>{p.completed}</td></tr>
              ))}
              {a.posts.length === 0 && <tr><td colSpan={6} className="muted">Nothing read in this period.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
