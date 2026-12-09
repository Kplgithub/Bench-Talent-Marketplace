'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icon } from '@/components/ui';
import { errorMessage, post, upload } from '@/lib/client';
import { startCheckout } from '@/components/checkout';
import { formatDate, formatINR } from '@/lib/format';

export function VerificationBox({ verification, verified, pricePaise }: { verification: { paid?: boolean; status: string; docName: string | null; note: string | null; submittedAt: string | null }; verified: boolean; pricePaise: number }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData(); form.append('file', file); form.append('note', note);
    setBusy(true); setMsg(null);
    try { await upload('/api/company/verification', form); setMsg({ ok: true, text: 'Document received. Our team checks it within two working days.' }); router.refresh(); } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); if (ref.current) ref.current.value = ''; }
  }
  async function pay() {
    setBusy(true); setMsg(null);
    try {
      const { order, checkout } = await post('/api/company/verification/order');
      await startCheckout(order, checkout, 'Company verification');
      setMsg({ ok: true, text: 'Payment received. Now upload your document.' });
      router.refresh();
    } catch (err) { setMsg({ ok: false, text: errorMessage(err) }); } finally { setBusy(false); }
  }
  const v = verification;
  const needsPayment = pricePaise > 0 && !v.paid;
  return (
    <section className="card" style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: '1.2rem' }}><Icon name="shield" size={16} /> Verify your company <span className="badge badge-ink">+10% profile score</span></h2>
      {verified ? <p className="small" style={{ color: 'var(--green)' }}>Your company is verified. The badge shows on your company page and on every developer card.</p> : (
        <>
          <p className="small muted">Upload your company registration certificate, GST certificate or a similar document. Only our team sees it. Verified companies get a badge on every developer card and rank higher.</p>
          {v.status === 'submitted' && <div className="notice">Submitted {v.submittedAt ? formatDate(v.submittedAt) : ''} ({v.docName}). Waiting for review.</div>}
          {v.status === 'rejected' && <div className="notice" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>Not accepted{v.note ? `: ${v.note}` : ''}. Upload a clearer or different document.</div>}
          {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
          <div className="field"><label htmlFor="vf-note">Note for the reviewer (optional)</label><input id="vf-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. GST certificate, registered name differs slightly" /></div>
          {needsPayment && <p className="small"><strong>One-time verification fee: {formatINR(pricePaise)}.</strong> Pay first, then upload your document.</p>}
          <input ref={ref} type="file" accept=".pdf,image/png,image/jpeg,image/webp" hidden onChange={onFile} />
          {needsPayment ? <button type="button" className="btn btn-copper" disabled={busy} onClick={pay}>{busy ? 'Opening payment…' : `Pay ${formatINR(pricePaise)} and verify`}</button> : <button type="button" className="btn btn-outline" disabled={busy} onClick={() => ref.current?.click()}><Icon name="upload" size={15} /> {busy ? 'Uploading…' : v.status === 'submitted' ? 'Replace document' : 'Upload document'}</button>}
        </>
      )}
    </section>
  );
}
