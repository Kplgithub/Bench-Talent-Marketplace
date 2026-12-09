'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { errorMessage, post } from '@/lib/client';

export function ProposalForm({ requirementId, developers }: { requirementId: string; developers: { id: string; name: string }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [developerId, setDeveloperId] = useState(developers[0]?.id ?? '');
  const [message, setMessage] = useState('');
  const [rate, setRate] = useState('');
  const [unit, setUnit] = useState('month');
  const [from, setFrom] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (!open) return <div style={{ marginTop: 12 }}><button className="btn btn-sm btn-primary" onClick={() => setOpen(true)}>Propose a developer</button></div>;
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      await post(`/api/company/requirements/${requirementId}/proposals`, { developerId, message, ratePaise: rate ? Math.round(Number(rate) * 100) : null, rateUnit: unit, availableFrom: from || null });
      setOpen(false); router.refresh();
    } catch (e2) { setErr(errorMessage(e2)); } finally { setBusy(false); }
  }
  return (
    <form onSubmit={submit} style={{ marginTop: 14, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
      {err && <div className="form-error">{err}</div>}
      <div className="form-row">
        <div className="field"><label htmlFor={`pf-dev-${requirementId}`}>Developer</label><select id={`pf-dev-${requirementId}`} className="select" value={developerId} onChange={(e) => setDeveloperId(e.target.value)}>{developers.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
        <div className="field"><label htmlFor={`pf-rate-${requirementId}`}>Rate (₹, optional)</label><div style={{ display: 'flex', gap: 6 }}><input id={`pf-rate-${requirementId}`} type="number" className="input" min={0} value={rate} onChange={(e) => setRate(e.target.value)} /><select className="select" value={unit} onChange={(e) => setUnit(e.target.value)} aria-label="Per" style={{ width: 110 }}><option value="month">/ month</option><option value="hour">/ hour</option></select></div></div>
        <div className="field"><label htmlFor={`pf-from-${requirementId}`}>Available from</label><input id={`pf-from-${requirementId}`} type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
      </div>
      <div className="field"><label htmlFor={`pf-msg-${requirementId}`}>Message to the client</label><textarea id={`pf-msg-${requirementId}`} className="textarea" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={10} maxLength={2000} placeholder="Why this developer fits: similar projects, start date, anything useful." /></div>
      <div style={{ display: 'flex', gap: 8 }}><button className="btn btn-primary btn-sm" disabled={busy}>{busy ? 'Sending…' : 'Send proposal'}</button><button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>Cancel</button></div>
    </form>
  );
}
