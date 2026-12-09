import { redirect } from 'next/navigation';
import { api } from '@/lib/api';
import { Empty } from '@/components/ui';
import { formatDate } from '@/lib/format';

export const metadata = { title: 'Screening' };

export default async function ScreeningPage() {
  const data = await api<any>('/api/client/screening');
  if (!data.enabled && data.screenings.length === 0) redirect('/client');
  return (
    <>
      <div className="page-head"><div><h1>Screening</h1><p>We screen the developer, record a short video and send it to you with the questions we asked. You will also get an email.</p></div></div>
      {data.screenings.length === 0 ? <Empty title="No screenings yet" text="Open a developer profile and choose Screen this developer." /> : (
        <div className="grid" style={{ gap: 16 }}>
          {data.screenings.map((s: any) => (
            <section className="card" key={s.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div><strong>{s.developerName}</strong><div className="small muted">{s.roleTitle} · asked {formatDate(s.createdAt)}</div></div>
                <span className={`badge ${s.status === 'completed' ? 'badge-green' : 'badge-amber'}`}>{s.status === 'completed' ? 'Ready' : 'In progress'}</span>
              </div>
              {s.focus && <p className="small muted" style={{ marginBottom: 0 }}>You asked us to check: {s.focus}</p>}
              {s.status === 'completed' && (
                <>
                  <p style={{ marginTop: 12 }}><a className="btn btn-primary btn-sm" href={s.videoUrl} target="_blank" rel="noopener noreferrer">Watch the video</a></p>
                  <h3 style={{ fontSize: '1rem' }}>Questions we asked</h3>
                  <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{s.questions}</p>
                </>
              )}
            </section>
          ))}
        </div>
      )}
    </>
  );
}
