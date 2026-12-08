import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { NotificationsForm } from './form';

export default async function NotificationsPage() {
  const d = await api<any>('/api/admin/notifications');
  return (
    <>
      <div className="page-head"><div><h1>WhatsApp and SMS notifications</h1><p>Short messages to companies and clients when something needs a reply. Email always goes out; these are on top.</p></div></div>
      <div className="notice info">Provider: <strong>{d.provider === 'mock' ? 'none connected (messages are logged, not sent)' : d.provider}</strong>. Set MSG91 or Twilio keys in the server environment to send real messages; see the README.</div>
      <NotificationsForm settings={d.settings} />
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Recent messages</h2>
        {d.log.length === 0 ? <p className="muted small" style={{ margin: 0 }}>No messages yet.</p> : (
          <div className="table-wrap" style={{ border: 'none' }}>
            <table className="table">
              <thead><tr><th>When</th><th>Channel</th><th>To</th><th>Kind</th><th>Status</th></tr></thead>
              <tbody>{d.log.map((l: any) => <tr key={l.id}><td className="small muted">{formatDate(l.createdAt, true)}</td><td>{l.channel}</td><td className="small">{l.to}</td><td className="small">{l.kind.replace(/_/g, ' ')}</td><td><StatusBadge status={l.status} />{l.error && <div className="tiny" style={{ color: 'var(--red)' }}>{l.error}</div>}</td></tr>)}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
