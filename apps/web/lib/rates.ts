import { formatINR } from './format';

/** Monthly rate ranges by experience, from the rates companies set on the profiles shown. */
const BANDS = [
  { label: 'Up to 3 years', min: 0, max: 36 },
  { label: '3 to 6 years', min: 36, max: 72 },
  { label: '6 to 10 years', min: 72, max: 120 },
  { label: '10+ years', min: 120, max: 1200 },
];

export function rateBands(devs: any[]) {
  return BANDS.map((b) => {
    const rates = devs.filter((d) => d.expMonths >= b.min && d.expMonths < b.max && d.rates?.monthlyPaise).map((d) => d.rates.monthlyPaise as number).sort((a, z) => a - z);
    if (rates.length === 0) return { ...b, range: null as string | null, median: null as string | null };
    const mid = rates[Math.floor(rates.length / 2)];
    return { ...b, range: rates.length > 1 ? `${formatINR(rates[0])} to ${formatINR(rates[rates.length - 1])}` : formatINR(rates[0]), median: formatINR(mid) };
  });
}
