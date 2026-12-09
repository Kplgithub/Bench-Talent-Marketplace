'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { del, errorMessage, post, put } from '@/lib/client';

interface Cat { id: number; name: string; slug: string; description: string | null; sortOrder: number; posts: number }

export function CategoryManager({ categories }: { categories: Cat[] }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setErr(null);
    try { await fn(); router.refresh(); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <div className="stack">
      {err && <div className="form-error">{err}</div>}
      <form className="card" onSubmit={(e) => { e.preventDefault(); run(async () => { await post('/api/admin/blog/categories', { name, description: desc || null }); setName(''); setDesc(''); }); }}>
        <h2 style={{ fontSize: '1.15rem' }}>Add a category</h2>
        <div className="form-row">
          <div className="field"><label htmlFor="cat-name">Name</label><input id="cat-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} /></div>
          <div className="field"><label htmlFor="cat-desc">Description (optional)</label><input id="cat-desc" className="input" value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} /></div>
        </div>
        <button className="btn btn-primary" disabled={busy}>Add category</button>
      </form>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Name</th><th>Address</th><th>Articles</th><th>Order</th><th></th></tr></thead>
          <tbody>
            {categories.map((c) => <Row key={c.id} c={c} busy={busy} run={run} />)}
            {categories.length === 0 && <tr><td colSpan={5} className="muted">No categories yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Row({ c, busy, run }: { c: Cat; busy: boolean; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [edit, setEdit] = useState(false);
  const [name, setName] = useState(c.name);
  const [desc, setDesc] = useState(c.description ?? '');
  const [order, setOrder] = useState(c.sortOrder);
  if (edit) {
    return (
      <tr>
        <td><input className="input" value={name} onChange={(e) => setName(e.target.value)} aria-label="Name" /><input className="input" style={{ marginTop: 6 }} value={desc} onChange={(e) => setDesc(e.target.value)} aria-label="Description" placeholder="Description" /></td>
        <td className="small muted">/blog?category={c.slug}</td>
        <td>{c.posts}</td>
        <td><input className="input" type="number" value={order} onChange={(e) => setOrder(Number(e.target.value))} style={{ width: 80 }} aria-label="Order" /></td>
        <td><div className="actions"><button className="btn btn-sm btn-primary" disabled={busy} onClick={() => run(async () => { await put(`/api/admin/blog/categories/${c.id}`, { name, description: desc || null, sortOrder: order }); setEdit(false); })}>Save</button><button className="btn btn-sm btn-ghost" onClick={() => setEdit(false)}>Cancel</button></div></td>
      </tr>
    );
  }
  return (
    <tr>
      <td><strong>{c.name}</strong>{c.description && <div className="tiny muted">{c.description}</div>}</td>
      <td className="small muted">/blog?category={c.slug}</td>
      <td>{c.posts}</td>
      <td>{c.sortOrder}</td>
      <td><div className="actions"><button className="btn btn-sm btn-outline" onClick={() => setEdit(true)}>Edit</button><button className="btn btn-sm btn-ghost" style={{ color: 'var(--red)' }} disabled={busy} onClick={() => { if (confirm(`Delete "${c.name}"?`)) run(() => del(`/api/admin/blog/categories/${c.id}`)); }}>Delete</button></div></td>
    </tr>
  );
}
