import Link from 'next/link';
import { api } from '@/lib/api';
import { Empty } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { AlertToggle, DeleteSearch, RerunJd } from './actions';

export default async function SavedSearchesPage() {
  const data = await api<any>('/api/client/searches');
  return (
    <>
      <div className="page-head"><div><h1>Saved searches and past JDs</h1><p>Run a search again, re-match a job description, or turn on a daily email when new developers match a saved search.</p></div></div>
      {data.searches.length === 0 ? (
        <Empty title="Nothing saved yet" text="Save a text search from the results page, or upload a JD while signed in and it will appear here." action={<Link href="/search" className="btn btn-primary">Search now</Link>} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Type</th><th>Search</th><th>We looked for</th><th>Date</th><th>Alert</th><th></th></tr></thead>
            <tbody>
              {data.searches.map((s: any) => (
                <tr key={s.id}>
                  <td><span className={`badge ${s.kind === 'jd' ? 'badge-copper' : 'badge-grey'}`}>{s.kind === 'jd' ? 'Job description' : 'Text'}</span></td>
                  <td>{s.kind === 'text' ? <Link href={`/search?q=${encodeURIComponent(s.query)}`}>{s.query}</Link> : <span>{s.jdFilename || 'Pasted JD'}<div className="tiny muted">{s.jdPreview}{s.jdPreview?.length >= 200 ? '...' : ''}</div></span>}</td>
                  <td className="small muted">{[s.parsed?.role, s.parsed?.skills?.map((x: any) => x.name).join(', '), s.parsed?.minYears != null ? `${s.parsed.minYears}+ yrs` : null].filter(Boolean).join(' · ')}</td>
                  <td className="small muted">{formatDate(s.createdAt)}</td>
                  <td>{s.kind === 'text' ? <><AlertToggle id={s.id} alert={!!s.alert} />{s.lastAlertedAt && <div className="tiny muted">Last sent {formatDate(s.lastAlertedAt)}</div>}</> : <span className="tiny muted">Text searches only</span>}</td>
                  <td><div className="actions">{s.kind === 'jd' ? <RerunJd id={s.id} /> : <Link href={`/search?q=${encodeURIComponent(s.query)}`} className="btn btn-sm btn-outline">Run again</Link>}<DeleteSearch id={s.id} /></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
