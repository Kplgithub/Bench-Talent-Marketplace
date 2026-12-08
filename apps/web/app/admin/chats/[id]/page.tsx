import { notFound } from 'next/navigation';
import { apiOrNull } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { Breadcrumbs } from '@/components/ui';
import { ActionButton } from '@/components/admin/actions';

export default async function AdminChatDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const d = await apiOrNull<any>(`/api/admin/chats/reported/${id}`);
  if (!d) notFound();
  return (
    <>
      <Breadcrumbs items={[{ label: 'Reported chats', href: '/admin/chats' }, { label: 'Conversation' }]} />
      <div className="page-head"><div><h1>Reported conversation</h1><p>Reason: {d.thread.reason} · reported {formatDate(d.thread.reportedAt, true)}</p></div><ActionButton path={`/api/admin/chats/${id}/resolve`} label="Mark resolved" className="btn btn-primary btn-sm" /></div>
      <div className="card">
        <div className="messages" style={{ maxHeight: 'none' }}>
          {d.messages.map((m: any) => (
            <div key={m.id} className={`bubble ${m.senderSide}`}>
              <div>
                <div className="small muted" style={{ marginBottom: 4 }}>{m.senderName} ({m.senderSide}) · {formatDate(m.createdAt, true)}</div>
                {m.kind === 'interview' && m.interview ? <div><strong>Interview proposed:</strong> {formatDate(m.interview.scheduledAt, true)}{m.interview.note ? ` · ${m.interview.note}` : ''}</div> : <div style={{ whiteSpace: 'pre-wrap' }}>{m.body}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
