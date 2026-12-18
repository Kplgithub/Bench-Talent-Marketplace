'use client';

import { useState } from 'react';
import { put } from '@/lib/client';
import { useSave } from '@/components/admin/actions';

export function BillingSettingsForm({ settings }: { settings: any }) {
  const { busy, save, Msg } = useSave();
  const [s, setS] = useState({ ...settings });
  const num = (k: string, scale = 1) => ({ value: s[k] / scale, onChange: (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Math.round(Number(e.target.value) * scale) }) });
  return (
    <form className="card" onSubmit={(e) => { e.preventDefault(); save(() => put('/api/admin/billing/settings', { pricePerDeveloperPaise: s.pricePerDeveloperPaise, refundPercent: s.refundPercent, listingDays: s.listingDays, maxSlotsPerPurchase: s.maxSlotsPerPurchase, clientHireChargeEnabled: s.clientHireChargeEnabled, clientHireChargePaise: s.clientHireChargePaise, unlockPricePaise: s.unlockPricePaise ?? 0, gstPercent: s.gstPercent, featuredPricePaise: s.featuredPricePaise, featuredDays: s.featuredDays, verificationPricePaise: s.verificationPricePaise ?? 0, screeningEnabled: !!s.screeningEnabled, screeningPricePaise: s.screeningPricePaise ?? 0 })); }}>
      <h2 style={{ fontSize: '1.2rem' }}>Pricing rules</h2>
      {Msg}
      <div className="grid-3">
        <div className="field"><label htmlFor="b-price">Price per developer per month (₹)</label><input id="b-price" type="number" min={1} step={1} className="input" {...num('pricePerDeveloperPaise', 100)} /></div>
        <div className="field"><label htmlFor="b-refund">Refund if not hired (%)</label><input id="b-refund" type="number" min={0} max={100} className="input" {...num('refundPercent')} /></div>
        <div className="field"><label htmlFor="b-days">Listing length (days)</label><input id="b-days" type="number" min={1} max={365} className="input" {...num('listingDays')} /></div>
        <div className="field"><label htmlFor="b-max">Max slots per purchase</label><input id="b-max" type="number" min={1} className="input" {...num('maxSlotsPerPurchase')} /></div>
        <div className="field"><label htmlFor="b-gst">GST (%)</label><input id="b-gst" type="number" min={0} max={50} step={0.5} className="input" {...num('gstPercent')} /></div>
        <div className="field"><label htmlFor="b-fprice">Featured developer price (₹ per developer)</label><input id="b-fprice" type="number" min={0} className="input" {...num('featuredPricePaise', 100)} /></div>
        <div className="field"><label htmlFor="b-ver">Company verification fee (₹, 0 = free)</label><input id="b-ver" type="number" min={0} className="input" {...num('verificationPricePaise', 100)} /></div>
        <div className="field"><label htmlFor="b-fdays">Featured listing length (days)</label><input id="b-fdays" type="number" min={1} max={365} className="input" {...num('featuredDays')} /></div>
      </div>
      <fieldset className="fieldset">
        <legend>Shortlist chat (company pays, amount held)</legend>
        <p className="small muted" style={{ marginTop: 0 }}>When a client shortlists a developer, the company pays this to open the chat. It is held: kept if the client hires, refunded in full if not. 0 = the chat opens free.</p>
        <div className="field" style={{ maxWidth: 240 }}><label htmlFor="b-unlock">Amount per shortlist (₹, plus GST)</label><input id="b-unlock" type="number" min={0} className="input" {...num('unlockPricePaise', 100)} /></div>
      </fieldset>
      <fieldset className="fieldset">
        <legend>Client hiring fee</legend>
        <label className="check"><input type="checkbox" checked={!!s.clientHireChargeEnabled} onChange={(e) => setS({ ...s, clientHireChargeEnabled: e.target.checked })} /> Charge clients when they press Hire (shown as a payment popup)</label>
        <div className="field" style={{ maxWidth: 240, marginTop: 10 }}><label htmlFor="b-hire">Hiring fee (₹, plus GST)</label><input id="b-hire" type="number" min={0} className="input" {...num('clientHireChargePaise', 100)} disabled={!s.clientHireChargeEnabled} /></div>
      </fieldset>
      <fieldset className="fieldset">
        <legend>Screening (switch)</legend>
        <label className="check"><input type="checkbox" checked={!!s.screeningEnabled} onChange={(e) => setS({ ...s, screeningEnabled: e.target.checked })} /> Let clients ask us to screen a developer. While this is off, the screening button is hidden everywhere.</label>
        <div className="field" style={{ maxWidth: 240, marginTop: 10 }}><label htmlFor="b-scr">Screening price (₹)</label><input id="b-scr" type="number" min={0} className="input" {...num('screeningPricePaise', 100)} disabled={!s.screeningEnabled} /></div>
      </fieldset>
      <button className="btn btn-primary" disabled={busy}>Save pricing</button>
    </form>
  );
}
