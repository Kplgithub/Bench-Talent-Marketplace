'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { del, errorMessage, put } from '@/lib/client';

interface Page { path: string; title: string | null; description: string | null; noindex: boolean; inSitemap: boolean }
interface Redirect { fromPath: string; toPath: string; statusCode: number }

export function SeoManager({ pages, redirects }: { pages: Page[]; redirects: Redirect[] }) {
  const router = useRouter();
  const [page, setPage] = useState<Page>({ path: '/', title: '', description: '', noindex: false, inSitemap: true });
  const [redir, setRedir] = useState<Redirect>({ fromPath: '', toPath: '', statusCode: 301 });
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>, text: string) {
    setBusy(true); setMsg(null);
    try { await fn(); setMsg({ ok: true, text }); router.refresh(); } catch (e) { setMsg({ ok: false, text: errorMessage(e) }); } finally { setBusy(false); }
  }
  return (
    <>
      {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
      <div className="grid-2">
        <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => put('/api/admin/seo/pages', { ...page, title: page.title || null, description: page.description || null }), 'Page saved.'); }}>
          <h2 style={{ fontSize: '1.2rem' }}>Page settings</h2>
          <div className="field"><label htmlFor="p-path">Path</label><input id="p-path" className="input" value={page.path} onChange={(e) => setPage({ ...page, path: e.target.value })} placeholder="/pricing" required /></div>
          <div className="field"><label htmlFor="p-title">Title tag</label><input id="p-title" className="input" maxLength={120} value={page.title ?? ''} onChange={(e) => setPage({ ...page, title: e.target.value })} /><span className="small muted">{(page.title ?? '').length}/60 recommended</span></div>
          <div className="field"><label htmlFor="p-desc">Meta description</label><textarea id="p-desc" className="input" rows={3} maxLength={320} value={page.description ?? ''} onChange={(e) => setPage({ ...page, description: e.target.value })} /><span className="small muted">{(page.description ?? '').length}/160 recommended</span></div>
          <label className="check"><input type="checkbox" checked={page.noindex} onChange={(e) => setPage({ ...page, noindex: e.target.checked })} /> Hide from search engines (noindex)</label>
          <label className="check"><input type="checkbox" checked={page.inSitemap} onChange={(e) => setPage({ ...page, inSitemap: e.target.checked })} /> Include in sitemap</label>
          <div style={{ marginTop: 12 }}><button className="btn btn-primary" disabled={busy}>Save page</button></div>
        </form>
        <form className="card" onSubmit={(e) => { e.preventDefault(); run(() => put('/api/admin/seo/redirects', redir), 'Redirect saved.'); }}>
          <h2 style={{ fontSize: '1.2rem' }}>Redirect</h2>
          <div className="field"><label htmlFor="r-from">From path</label><input id="r-from" className="input" value={redir.fromPath} onChange={(e) => setRedir({ ...redir, fromPath: e.target.value })} placeholder="/old-page" required /></div>
          <div className="field"><label htmlFor="r-to">To</label><input id="r-to" className="input" value={redir.toPath} onChange={(e) => setRedir({ ...redir, toPath: e.target.value })} placeholder="/new-page or https://…" required /></div>
          <div className="field"><label htmlFor="r-code">Type</label><select id="r-code" className="input" value={redir.statusCode} onChange={(e) => setRedir({ ...redir, statusCode: Number(e.target.value) })}><option value={301}>301 permanent</option><option value={302}>302 temporary</option><option value={308}>308 permanent (keep method)</option><option value={307}>307 temporary (keep method)</option></select></div>
          <button className="btn btn-primary" disabled={busy}>Save redirect</button>
        </form>
      </div>
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Pages with custom settings</h2>
        <table className="table">
          <thead><tr><th>Path</th><th>Title</th><th>Description</th><th>Index</th><th>Sitemap</th><th></th></tr></thead>
          <tbody>
            {pages.map((p) => (
              <tr key={p.path}><td>{p.path}</td><td>{p.title ?? <span className="muted">default</span>}</td><td className="small">{p.description ?? <span className="muted">default</span>}</td><td>{p.noindex ? 'noindex' : 'yes'}</td><td>{p.inSitemap ? 'yes' : 'no'}</td>
                <td><div className="actions"><button className="btn btn-ghost btn-sm" onClick={() => setPage({ ...p, title: p.title ?? '', description: p.description ?? '' })}>Edit</button><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => del('/api/admin/seo/pages', { path: p.path }), 'Removed.')}>Remove</button></div></td></tr>
            ))}
            {pages.length === 0 && <tr><td colSpan={6} className="muted">All pages use their defaults.</td></tr>}
          </tbody>
        </table>
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Redirects</h2>
        <table className="table">
          <thead><tr><th>From</th><th>To</th><th>Type</th><th></th></tr></thead>
          <tbody>
            {redirects.map((r) => (
              <tr key={r.fromPath}><td>{r.fromPath}</td><td>{r.toPath}</td><td>{r.statusCode}</td><td><div className="actions"><button className="btn btn-ghost btn-sm" onClick={() => setRedir(r)}>Edit</button><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => run(() => del('/api/admin/seo/redirects', { fromPath: r.fromPath }), 'Removed.')}>Remove</button></div></td></tr>
            ))}
            {redirects.length === 0 && <tr><td colSpan={4} className="muted">No redirects.</td></tr>}
          </tbody>
        </table>
      </section>
      <section className="card" style={{ marginTop: 20 }}>
        <h2 style={{ fontSize: '1.2rem' }}>Generated files</h2>
        <p className="muted small">These are built automatically from live data: <a href="/sitemap.xml" target="_blank">/sitemap.xml</a> and <a href="/robots.txt" target="_blank">/robots.txt</a>. Developer profiles, the client, company and admin areas are always noindex.</p>
      </section>
    </>
  );
}
