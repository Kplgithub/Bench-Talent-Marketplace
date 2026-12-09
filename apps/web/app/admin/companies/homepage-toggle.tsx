'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { errorMessage, post } from '@/lib/client';

/** Checkbox that adds a company to, or removes it from, the homepage logo strip. */
export function HomepageToggle({ id, name, on, hasLogo }: { id: string; name: string; on: boolean; hasLogo: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [checked, setChecked] = useState(on);
  async function change(next: boolean) {
    setBusy(true); setErr(null); setChecked(next);
    try { await post(`/api/admin/companies/${id}/homepage`, { on: next }); router.refresh(); } catch (e) { setChecked(!next); setErr(errorMessage(e)); } finally { setBusy(false); }
  }
  return (
    <span style={{ display: 'inline-flex', flexDirection: 'column', gap: 4 }}>
      <label className="check" title={hasLogo ? undefined : 'Upload a logo first'}>
        <input type="checkbox" checked={checked} disabled={busy || (!checked && !hasLogo)} onChange={(e) => change(e.target.checked)} aria-label={`Show ${name} on the homepage`} /> Homepage
      </label>
      {err && <span className="small" style={{ color: 'var(--red)' }}>{err}</span>}
    </span>
  );
}
