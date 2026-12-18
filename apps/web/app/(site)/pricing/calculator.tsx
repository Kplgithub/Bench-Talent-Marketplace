'use client';

import { useState } from 'react';
import { formatINR } from '@/lib/format';

const DEV_PRESETS = [1, 3, 5, 10];
const MONTH_PRESETS = [1, 3, 6, 12];

/** Cost of hiring N developers for M months: developer rates (paid to the company) plus our one-time hiring fee. */
export function CostCalculator({ hireFeePaise, gstPercent }: { hireFeePaise: number; gstPercent: number }) {
  // Kept as typed text so a box can be cleared while typing; the numbers below are clamped.
  const [devsText, setDevs] = useState('5');
  const [monthsText, setMonths] = useState('3');
  const [rateText, setRate] = useState('150000');
  const [taxText, setTax] = useState('18');
  const num = (v: string, min: number, max: number) => Math.max(min, Math.min(max, Math.round(Number(v)) || min));
  const devs = num(devsText, 1, 200);
  const months = num(monthsText, 1, 36);
  const rate = num(rateText, 0, 5000000);
  const tax = num(taxText, 0, 30);

  const monthly = devs * rate * 100; // paise
  const devCost = monthly * months;
  const devTax = Math.round((devCost * tax) / 100);
  const fee = devs * hireFeePaise;
  const feeTax = Math.round((fee * gstPercent) / 100);
  const total = devCost + devTax + fee + feeTax;
  const s = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

  return (
    <div className="pc-calc">
      <div className="pc-inputs">
        <div className="field">
          <label htmlFor="pc-devs">Number of developers</label>
          <input id="pc-devs" className="input" type="number" inputMode="numeric" min={1} max={200} value={devsText} onChange={(e) => setDevs(e.target.value)} />
          <div className="pc-presets" role="group" aria-label="Quick pick: developers">
            {DEV_PRESETS.map((n) => <button key={n} type="button" className={`chip${devs === n ? ' on' : ''}`} aria-pressed={devs === n} onClick={() => setDevs(String(n))}>{n}</button>)}
          </div>
        </div>
        <div className="field">
          <label htmlFor="pc-months">Months</label>
          <input id="pc-months" className="input" type="number" inputMode="numeric" min={1} max={36} value={monthsText} onChange={(e) => setMonths(e.target.value)} />
          <div className="pc-presets" role="group" aria-label="Quick pick: months">
            {MONTH_PRESETS.map((n) => <button key={n} type="button" className={`chip${months === n ? ' on' : ''}`} aria-pressed={months === n} onClick={() => setMonths(String(n))}>{n}</button>)}
          </div>
        </div>
        <div className="field">
          <label htmlFor="pc-rate">Monthly rate per developer (INR)</label>
          <input id="pc-rate" className="input" type="number" inputMode="numeric" min={0} step={5000} value={rateText} onChange={(e) => setRate(e.target.value)} />
          <p className="tiny muted">Use the rate the company quotes you. Each company sets its own rate.</p>
        </div>
        <div className="field">
          <label htmlFor="pc-tax">Tax on the company&apos;s invoice (GST %)</label>
          <input id="pc-tax" className="input" type="number" inputMode="numeric" min={0} max={30} value={taxText} onChange={(e) => setTax(e.target.value)} />
        </div>
      </div>

      <div className="pc-result" aria-live="polite">
        <p className="pc-headline"><span>{s(devs, 'developer')} for {s(months, 'month')}</span><strong data-testid="pc-total">{formatINR(total)}</strong><span className="tiny">Estimated total</span></p>
        <dl className="pc-lines">
          <div><dt>Developers, per month</dt><dd>{formatINR(monthly)}</dd></div>
          <div><dt>Developers, {s(months, 'month')}</dt><dd>{formatINR(devCost)}</dd></div>
          {tax > 0 && <div><dt>Tax on that ({tax}%)</dt><dd>{formatINR(devTax)}</dd></div>}
          <div><dt>Hiring fee, one time ({devs} × {formatINR(hireFeePaise)})</dt><dd>{hireFeePaise > 0 ? formatINR(fee) : 'Free'}</dd></div>
          {gstPercent > 0 && fee > 0 && <div><dt>GST on hiring fee ({gstPercent}%)</dt><dd>{formatINR(feeTax)}</dd></div>}
          <div className="pc-total"><dt>Total</dt><dd>{formatINR(total)}</dd></div>
        </dl>
        <p className="tiny muted">The developer rate is paid to the company that employs the developer. The hiring fee is paid to us once per developer when you hire. This is an estimate to help you plan a budget.</p>
      </div>
    </div>
  );
}
