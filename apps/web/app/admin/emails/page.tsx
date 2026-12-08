import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { StatusBadge } from '@/components/ui';
import { TemplateEditor } from './editor';

export default async function AdminEmails() {
  const d = await api<any>('/api/admin/emails');
  return (
    <>
      <div className="page-head"><div><h1>Email templates</h1><p>Placeholders like {'{{name}}'} are filled in when the email is sent. {'{{siteName}}'} and {'{{siteUrl}}'} work in every template.</p></div></div>
      <div className="stack">
        {d.templates.map((t: any) => <TemplateEditor key={t.key} template={t} fallback={d.defaults.find((x: any) => x.key === t.key)} />)}
      </div>
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Recent emails</h2>
        <p className="small muted">Status "logged" means no SMTP server is configured yet, so the email was recorded but not delivered.</p>
        <div className="table-wrap" style={{ border: 'none' }}>
          <table className="table">
            <thead><tr><th>When</th><th>To</th><th>Template</th><th>Subject</th><th>Status</th></tr></thead>
            <tbody>
              {d.log.map((l: any) => <tr key={l.id}><td>{formatDate(l.createdAt, true)}</td><td>{l.to}</td><td>{l.templateKey}</td><td>{l.subject}</td><td><StatusBadge status={l.status} />{l.error && <div className="small" style={{ color: 'var(--red)' }}>{l.error}</div>}</td></tr>)}
              {d.log.length === 0 && <tr><td colSpan={5} className="muted">No emails sent yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
