'use client';

import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

export function AlertSwitch({ kind, id, sig }: { kind: 'lead' | 'req'; id: string; sig: string }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function set(next: boolean) {
    setBusy(true); setError(null);
    try { await post('/api/public/alerts/set', { kind, id, sig, on: next }); setOn(next); } catch (e) { setError(errorMessage(e)); }
    setBusy(false);
  }
  return (
    <div>
      {error && <div className="form-error" role="alert">{error}</div>}
      {on === null && <p className="lede" style={{ margin: '0 auto 20px' }}>Stop the emails we send when a new developer matches your requirement?</p>}
      {on === false && <div className="form-success" role="status">Done. You will not get these emails any more.</div>}
      {on === true && <div className="form-success" role="status">Emails are on again.</div>}
      {on !== false
        ? <button className="btn btn-primary btn-lg" disabled={busy} onClick={() => set(false)}>{busy ? 'Saving…' : 'Turn off emails'}</button>
        : <button className="btn btn-outline" disabled={busy} onClick={() => set(true)}>Turn them back on</button>}
    </div>
  );
}
