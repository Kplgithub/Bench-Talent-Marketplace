import Link from 'next/link';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { ActionButton } from '@/components/admin/actions';
import { CONTACT_PATTERN_LABEL, type ContactPattern } from '@benchhire/shared';

export const metadata = { title: 'Chat alerts' };

const label = (p: string) => CONTACT_PATTERN_LABEL[p as ContactPattern] ?? p;

/** Messages that tried to share a phone number, email, link or similar. They were blocked; the admin decides on suspension. */
export default async function AdminChatAlerts({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const sp = await searchParams;
  const all = sp.status === 'all';
  const d = await api<any>(`/api/admin/chat-alerts${all ? '?status=all' : ''}`);
  return (
    <>
      <div className="page-head"><div><h1>Chat alerts</h1><p>Messages where someone tried to share a phone number, email, link, social handle or move the talk to another app. These messages were blocked and never reached the other side. You also get an email for each one. Suspend the account if it keeps happening.</p></div></div>
      <div className="subtabs" style={{ marginBottom: 14 }}><Link href="/admin/chat-alerts" className={all ? '' : 'active'}>open</Link><Link href="/admin/chat-alerts?status=all" className={all ? 'active' : ''}>all</Link></div>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Sent by</th><th>Blocked message</th><th>Pattern found</th><th>Chat about</th><th>When</th><th></th></tr></thead>
          <tbody>
            {d.alerts.map((a: any) => (
              <tr key={a.id}>
                <td>
                  <strong>{a.user.name}</strong>
                  <div className="small muted">{a.side === 'client' ? 'Client' : 'Company'} · {a.user.email}</div>
                  <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span className={`badge ${a.attempts >= 3 ? 'badge-red' : 'badge-amber'}`}>{a.attempts} attempt{a.attempts === 1 ? '' : 's'}</span>
                    {a.user.status === 'suspended' && <span className="badge badge-red">Suspended</span>}
                  </div>
                </td>
                <td style={{ maxWidth: 320 }}><q style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{a.body}</q></td>
                <td>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>{a.patterns.map((p: string) => <span key={p} className="badge badge-copper">{label(p)}</span>)}</div>
                  {a.allPatterns.length > a.patterns.length && <div className="tiny muted" style={{ marginTop: 4 }}>Pattern so far: {a.allPatterns.map(label).join(', ')}</div>}
                </td>
                <td>{a.developerName}<div className="small muted">{a.companyName}</div></td>
                <td className="small">{formatDate(a.createdAt, true)}</td>
                <td>
                  <div className="actions" style={{ display: 'grid', gap: 6, justifyItems: 'start' }}>
                    {a.user.status === 'suspended'
                      ? <ActionButton path={`/api/admin/chat-alerts/${a.id}/reactivate`} label="Reactivate account" />
                      : <ActionButton path={`/api/admin/chat-alerts/${a.id}/suspend`} label="Suspend account" className="btn btn-danger btn-sm" confirm="Yes, suspend" />}
                    {a.status === 'open' && <ActionButton path={`/api/admin/chat-alerts/${a.id}/dismiss`} label="Dismiss" className="btn btn-ghost btn-sm" />}
                  </div>
                </td>
              </tr>
            ))}
            {d.alerts.length === 0 && <tr><td colSpan={6} className="muted">No {all ? '' : 'open '}alerts.</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}
