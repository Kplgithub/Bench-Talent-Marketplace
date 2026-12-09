'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { del, errorMessage, post } from '@/lib/client';

export function PostRowActions({ id, slug, status }: { id: string; slug: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  async function run(fn: () => Promise<unknown>) {
    setBusy(true); setErr(null);
    try { await fn(); router.refresh(); } catch (e) { setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <div className="actions">
      <Link href={`/blog/${slug}`} className="btn btn-sm btn-ghost" target="_blank">View</Link>
      {status !== 'published' && <button className="btn btn-sm btn-outline" disabled={busy} onClick={() => run(() => post(`/api/admin/blog/posts/${id}/status`, { status: 'published' }))}>Publish</button>}
      {status === 'published' && <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => run(() => post(`/api/admin/blog/posts/${id}/status`, { status: 'archived' }))}>Archive</button>}
      <button className="btn btn-sm btn-ghost" style={{ color: 'var(--red)' }} disabled={busy} onClick={() => { if (confirm('Delete this article? This cannot be undone.')) run(() => del(`/api/admin/blog/posts/${id}`)); }}>Delete</button>
      {err && <span className="tiny" style={{ color: 'var(--red)' }}>{err}</span>}
    </div>
  );
}
