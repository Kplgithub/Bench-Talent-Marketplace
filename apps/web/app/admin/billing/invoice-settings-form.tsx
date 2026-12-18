'use client';

import { useState } from 'react';
import { GST_STATES, gstinStateCode } from '@benchhire/shared';
import { put } from '@/lib/client';
import { useSave } from '@/components/admin/actions';

/** Seller details printed on every new GST invoice. */
export function InvoiceSettingsForm({ settings }: { settings: any }) {
  const { busy, save, Msg } = useSave();
  const [s, setS] = useState({ legalName: '', gstin: '', address: '', stateCode: '', sacCode: '998599', email: '', note: '', ...settings });
  const set = (k: string) => ({ value: s[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setS({ ...s, [k]: e.target.value }) });
  const fromGstin = gstinStateCode(String(s.gstin).toUpperCase().replace(/\s+/g, ''));
  return (
    <form className="card gst-form" style={{ marginTop: 20 }} onSubmit={(e) => { e.preventDefault(); save(() => put('/api/admin/billing/invoice-settings', s)); }}>
      <h2 style={{ fontSize: '1.2rem' }}>Invoice details</h2>
      <p className="muted">Printed on every new invoice. Same state as the buyer = CGST + SGST, other state = IGST. The GST rate is the one in pricing above.</p>
      {Msg}
      <div className="gst-grid">
        <div className="field"><label htmlFor="i-name">Legal business name</label><input id="i-name" className="input" placeholder="Site name is used when empty" {...set('legalName')} /></div>
        <div className="field"><label htmlFor="i-gstin">GSTIN</label><input id="i-gstin" className="input" maxLength={15} placeholder="27ABCDE1234F1Z5" style={{ textTransform: 'uppercase' }} {...set('gstin')} /></div>
        <div className="field"><label htmlFor="i-state">State</label>
          <select id="i-state" className="input" value={fromGstin ?? s.stateCode} disabled={!!fromGstin} onChange={(e) => setS({ ...s, stateCode: e.target.value })}>
            <option value="">Select state</option>
            {GST_STATES.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </select>
        </div>
        <div className="field"><label htmlFor="i-sac">SAC code</label><input id="i-sac" className="input" inputMode="numeric" {...set('sacCode')} /></div>
        <div className="field"><label htmlFor="i-email">Billing email</label><input id="i-email" type="email" className="input" placeholder="Contact email is used when empty" {...set('email')} /></div>
      </div>
      <div className="field"><label htmlFor="i-addr">Registered address</label><textarea id="i-addr" className="input" rows={2} {...set('address')} /></div>
      <div className="field"><label htmlFor="i-note">Note at the bottom</label><input id="i-note" className="input" {...set('note')} /></div>
      <button className="btn btn-primary" disabled={busy}>Save invoice details</button>
    </form>
  );
}
