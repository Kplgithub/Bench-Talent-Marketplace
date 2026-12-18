'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { Icon } from '@/components/ui';
import { errorMessage, post, upload } from '@/lib/client';
import { startCheckout } from '@/components/checkout';
import { formatDate, formatINR } from '@/lib/format';
import { CIN_ERROR, GSTIN_ERROR, isValidCin, isValidGstin, normalizeRegNumber } from '@benchhire/shared';

export function VerificationBox({ verification, verified, pricePaise }: { verification: { paid?: boolean; status: string; docName: string | null; note: string | null; submittedAt: string | null; gstNumber?: string | null; cinNumber?: string | null }; verified: boolean; pricePaise: number }) {
  const router = useRouter();
  const ref = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState('');
  const [gst, setGst] = useState(verification.gstNumber ?? '');
  const [cin, setCin] = useState(verification.cinNumber ?? '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData(); form.append('file', file); form.append('note', note); form.append('gstNumber', normalizeRegNumber(gst)); form.append('cinNumber', normalizeRegNumber(cin));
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
  /** Checks the numbers before the file picker opens, so a wrong number never costs an upload. */
  function pick() {
    setMsg(null);
    const g = normalizeRegNumber(gst), c = normalizeRegNumber(cin);
    if (!g && !c) return setMsg({ ok: false, text: 'Enter your GST number or CIN (or both) first.' });
    if (g && !isValidGstin(g)) return setMsg({ ok: false, text: GSTIN_ERROR });
    if (c && !isValidCin(c)) return setMsg({ ok: false, text: CIN_ERROR });
    ref.current?.click();
  }
  const needsPayment = pricePaise > 0 && !v.paid;
  return (
    <section className="card" style={{ marginBottom: 20 }}>
      <h2 style={{ fontSize: '1.2rem' }}><Icon name="shield" size={16} /> Verify your company <span className="badge badge-ink">+10% profile score</span></h2>
      {verified ? (
        <>
          <p className="small" style={{ color: 'var(--green)' }}>Your company is verified. The badge shows on your company page and on every developer card.</p>
          {(v.gstNumber || v.cinNumber) && <p className="tiny muted" style={{ marginBottom: 0 }}>{v.gstNumber && <>GST: {v.gstNumber}</>}{v.gstNumber && v.cinNumber && ' · '}{v.cinNumber && <>CIN: {v.cinNumber}</>}. Only you and our team see these numbers; visitors see the Verified badge.</p>}
        </>
      ) : (
        <>
          <p className="small muted">Enter your GST number or CIN (or both) and upload the GST certificate or certificate of incorporation. Only our team sees the numbers and the document; visitors see a Verified badge. Verified companies get the badge on every developer card and rank higher.</p>
          {v.status === 'submitted' && <div className="notice">Submitted {v.submittedAt ? formatDate(v.submittedAt) : ''} ({v.docName}). Waiting for review.</div>}
          {v.status === 'rejected' && <div className="notice" style={{ background: 'var(--red-soft)', color: 'var(--red)' }}>Not accepted{v.note ? `: ${v.note}` : ''}. Upload a clearer or different document.</div>}
          {msg && <div className={msg.ok ? 'form-success' : 'form-error'}>{msg.text}</div>}
          <div className="vf-ids">
            <div className="field"><label htmlFor="vf-gst">GST number (GSTIN)</label><input id="vf-gst" className="input" value={gst} onChange={(e) => setGst(e.target.value)} maxLength={20} placeholder="27AAACB1234C1ZF" autoComplete="off" spellCheck={false} style={{ textTransform: 'uppercase' }} /></div>
            <div className="field"><label htmlFor="vf-cin">CIN (company registration number)</label><input id="vf-cin" className="input" value={cin} onChange={(e) => setCin(e.target.value)} maxLength={25} placeholder="U72200MH2015PTC123456" autoComplete="off" spellCheck={false} style={{ textTransform: 'uppercase' }} /></div>
          </div>
          <div className="field"><label htmlFor="vf-note">Note for the reviewer (optional)</label><input id="vf-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder="e.g. GST certificate, registered name differs slightly" /></div>
          {needsPayment && <p className="small"><strong>One-time verification fee: {formatINR(pricePaise)}.</strong> Pay first, then upload your document.</p>}
          <input ref={ref} type="file" accept=".pdf,image/png,image/jpeg,image/webp" hidden onChange={onFile} />
          {needsPayment ? <button type="button" className="btn btn-copper" disabled={busy} onClick={pay}>{busy ? 'Opening payment…' : `Pay ${formatINR(pricePaise)} and verify`}</button> : <button type="button" className="btn btn-outline" disabled={busy} onClick={pick}><Icon name="upload" size={15} /> {busy ? 'Uploading…' : v.status === 'submitted' ? 'Replace document' : 'Upload document'}</button>}
        </>
      )}
    </section>
  );
}
