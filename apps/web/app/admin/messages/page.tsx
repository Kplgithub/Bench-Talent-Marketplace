import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';

export default async function AdminContactMessages() {
  const d = await api<any>('/api/admin/contact-messages');
  return (
    <>
      <div className="page-head"><div><h1>Contact messages</h1><p>Sent from the contact page.</p></div></div>
      <div className="stack">
        {d.messages.map((m: any) => (
          <article key={m.id} className="card">
            <div className="review-admin-head"><div><strong>{m.subject || 'No subject'}</strong><div className="small muted">{m.name}{m.company ? ` (${m.company}${m.role ? `, ${m.role}` : ''})` : ''} · <a href={`mailto:${m.email}`}>{m.email}</a> · {formatDate(m.createdAt, true)}</div></div></div>
            <p style={{ whiteSpace: 'pre-wrap', margin: 0 }}>{m.message}</p>
          </article>
        ))}
        {d.messages.length === 0 && <div className="empty"><h3>No messages yet</h3></div>}
      </div>
    </>
  );
}
