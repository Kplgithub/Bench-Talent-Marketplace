/* Small server-rendered SVG charts in the brand palette. No chart library, no client JavaScript. */

export interface Series { name: string; color?: string; values: number[] }

export function LineChart({ labels, series, height = 220, formatValue = (v: number) => String(v) }: { labels: string[]; series: Series[]; height?: number; formatValue?: (v: number) => string }) {
  const w = 720, h = height, padL = 44, padR = 12, padT = 12, padB = 28;
  const max = Math.max(1, ...series.flatMap((s) => s.values));
  const n = Math.max(1, labels.length - 1);
  const x = (i: number) => padL + (i / n) * (w - padL - padR);
  const y = (v: number) => padT + (1 - v / max) * (h - padT - padB);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(max * t));
  const step = Math.max(1, Math.ceil(labels.length / 8));
  const colors = ['var(--copper)', 'var(--ink)', '#8b8b92'];
  return (
    <figure className="chart">
      <svg viewBox={`0 0 ${w} ${h}`} role="img" aria-label={series.map((s) => `${s.name}: ${s.values.join(', ')}`).join('. ')} preserveAspectRatio="none">
        {ticks.map((t) => <g key={t}><line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeWidth={1} /><text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--muted)">{formatValue(t)}</text></g>)}
        {labels.map((l, i) => (i % step === 0 || i === labels.length - 1) ? <text key={i} x={x(i)} y={h - 8} textAnchor="middle" fontSize={11} fill="var(--muted)">{l}</text> : null)}
        {series.map((s, si) => {
          const color = s.color ?? colors[si % colors.length];
          const d = s.values.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
          const area = `${d} L${x(s.values.length - 1).toFixed(1)},${y(0)} L${x(0)},${y(0)} Z`;
          return <g key={s.name}>{si === 0 && <path d={area} fill={color} opacity={0.08} />}<path d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinejoin="round" />{s.values.length <= 40 && s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r={2.6} fill={color} />)}</g>;
        })}
      </svg>
      <figcaption className="chart-legend">{series.map((s, si) => <span key={s.name}><i style={{ background: s.color ?? colors[si % colors.length] }} />{s.name}</span>)}</figcaption>
    </figure>
  );
}

export function BarList({ rows, total, formatValue = (v: number) => String(v) }: { rows: { label: string; value: number }[]; total?: number; formatValue?: (v: number) => string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const sum = total ?? rows.reduce((a, r) => a + r.value, 0);
  if (rows.length === 0) return <p className="muted small" style={{ margin: 0 }}>No data for this period.</p>;
  return (
    <ul className="bar-list">
      {rows.map((r) => (
        <li key={r.label}>
          <span className="bl-label">{r.label}</span>
          <span className="meter" aria-hidden="true"><span style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="bl-value">{formatValue(r.value)}{sum > 0 && <span className="tiny muted"> · {Math.round((r.value / sum) * 100)}%</span>}</span>
        </li>
      ))}
    </ul>
  );
}

export function Stat({ label, value, sub, delta }: { label: string; value: string | number; sub?: string; delta?: number | null }) {
  return (
    <div className="stat card">
      <div className="label">{label}</div>
      <div className="value">{value}</div>
      {(sub || delta != null) && <div className="sub">{delta != null && <span className={delta >= 0 ? 'delta up' : 'delta down'}>{delta >= 0 ? '+' : ''}{delta}%</span>} {sub}</div>}
    </div>
  );
}

export const dayLabel = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const secondsLabel = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${s % 60}s` : `${s}s`);
