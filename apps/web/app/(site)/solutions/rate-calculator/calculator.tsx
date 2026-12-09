'use client';

import { useState } from 'react';
import { formatINR } from '@/lib/format';

export function RateCalculator() {
  const [devs, setDevs] = useState(2);
  const [months, setMonths] = useState(6);
  const [rate, setRate] = useState(150000);
  const [gst, setGst] = useState(18);
  const monthly = devs * rate;
  const subtotal = monthly * months;
  const tax = Math.round((subtotal * gst) / 100);
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Number(v) || min));
  return (
    <div className="card">
      <div className="grid grid-2" style={{ gap: 16 }}>
        <div className="field"><label htmlFor="rc-devs">Number of developers</label><input id="rc-devs" className="input" type="number" min={1} max={200} value={devs} onChange={(e) => setDevs(num(e.target.value, 1, 200))} /></div>
        <div className="field"><label htmlFor="rc-months">Months</label><input id="rc-months" className="input" type="number" min={1} max={36} value={months} onChange={(e) => setMonths(num(e.target.value, 1, 36))} /></div>
        <div className="field"><label htmlFor="rc-rate">Monthly rate per developer (INR)</label><input id="rc-rate" className="input" type="number" min={0} step={5000} value={rate} onChange={(e) => setRate(num(e.target.value, 0, 5000000))} /></div>
        <div className="field"><label htmlFor="rc-gst">Tax (GST) %</label><input id="rc-gst" className="input" type="number" min={0} max={30} value={gst} onChange={(e) => setGst(num(e.target.value, 0, 30))} /></div>
      </div>
      <div className="price-summary" style={{ marginTop: 16 }} aria-live="polite">
        <div><span>Per month ({devs} developer{devs > 1 ? 's' : ''})</span><strong>{formatINR(monthly * 100)}</strong></div>
        <div><span>Over {months} month{months > 1 ? 's' : ''}</span><strong>{formatINR(subtotal * 100)}</strong></div>
        {gst > 0 && <div><span>Tax {gst}%</span><strong>{formatINR(tax * 100)}</strong></div>}
        <div className="total"><span>Total</span><strong>{formatINR((subtotal + tax) * 100)}</strong></div>
      </div>
    </div>
  );
}
