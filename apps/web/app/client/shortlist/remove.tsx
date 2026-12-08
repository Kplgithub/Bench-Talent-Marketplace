'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { del } from '@/lib/client';

export function RemoveShortlist({ developerId }: { developerId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function remove() {
    setBusy(true);
    try { await del(`/api/client/shortlist/${developerId}`); router.refresh(); } finally { setBusy(false); }
  }
  return <button className="btn btn-ghost btn-sm" onClick={remove} disabled={busy}>Remove from shortlist</button>;
}
