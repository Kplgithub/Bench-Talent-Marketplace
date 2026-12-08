'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { del, req } from '@/lib/client';

export function DeleteSearch({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return <button className="btn btn-sm btn-ghost" disabled={busy} onClick={async () => { setBusy(true); await del(`/api/client/searches/${id}`); router.refresh(); }}>Delete</button>;
}

export function RerunJd({ id }: { id: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function rerun() {
    setBusy(true);
    const r = await req(`/api/client/searches/${id}`);
    const text: string = r.search.jdText || '';
    const b64 = btoa(unescape(encodeURIComponent(text)));
    sessionStorage.setItem('jd-file', JSON.stringify({ name: r.search.jdFilename || 'job-description.txt', type: 'text/plain', data: b64 }));
    router.push('/search?jd=1');
  }
  return <button className="btn btn-sm btn-outline" disabled={busy} onClick={rerun}>Match again</button>;
}
