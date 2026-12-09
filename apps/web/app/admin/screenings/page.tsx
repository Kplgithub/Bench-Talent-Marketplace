import { api } from '@/lib/api';
import { Empty } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { ScreeningForm } from './form';

export const metadata = { title: 'Screenings' };

export default async function AdminScreeningsPage() {
  const data = await api<any>('/api/admin/screenings');
  return (
    <>
      <div className="page-head"><div><h1>Screenings</h1><p>Paid requests from clients. Screen the developer, then add the video link and the questions you asked. The client is emailed.</p></div></div>
      {data.screenings.length === 0 ? <Empty title="No paid screenings" text="Requests appear here after the client pays. The feature is switched on in Plans and payments." /> : (
        <div className="grid" style={{ gap: 16 }}>
          {data.screenings.map((s: any) => (
            <section className="card" key={s.id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                <div><strong>{s.developerName}</strong> <span className="muted">({s.roleTitle}, {s.companyName})</span><div className="small muted">For {s.clientName} · {s.clientEmail} · {formatDate(s.createdAt)}</div></div>
                <span className={`badge ${s.status === 'completed' ? 'badge-green' : 'badge-amber'}`}>{s.status === 'completed' ? 'Sent' : 'To do'}</span>
              </div>
              {s.focus && <p className="small" style={{ marginBottom: 0 }}>Client wants checked: {s.focus}</p>}
              <ScreeningForm id={s.id} initial={{ videoUrl: s.videoUrl ?? '', questions: s.questions ?? '', note: s.adminNote ?? '' }} done={s.status === 'completed'} />
            </section>
          ))}
        </div>
      )}
    </>
  );
}
