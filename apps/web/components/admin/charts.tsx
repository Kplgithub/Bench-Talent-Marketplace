'use client';

import { useEffect, useId, useRef, useState } from 'react';

/**
 * Small, dependency-free SVG charts for the admin dashboard.
 * Every chart has a hover tooltip, a legend when it shows more than one series,
 * and a "Show as table" view so nothing depends on colour alone.
 */

export interface Series { key: string; label: string; color: string }
export type Unit = 'number' | 'rupees';

const fmt = (unit: Unit) => (v: number) => {
  if (unit === 'number') return String(Math.round(v * 10) / 10);
  const r = v / 100;
  return r >= 100000 ? `₹${(r / 100000).toFixed(r >= 1000000 ? 0 : 1)}L` : r >= 1000 ? `₹${Math.round(r / 1000)}k` : `₹${Math.round(r)}`;
};

/** Width of the plot in real pixels, so text and lines keep their size on every screen. */
function useWidth(): [React.RefObject<HTMLDivElement | null>, number] {
  const ref = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}
const PAD = { top: 12, right: 12, bottom: 26, left: 40 };

function niceMax(v: number) {
  if (v <= 4) return 4;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 2 ? 2 : n <= 5 ? 5 : 10) * p;
}

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="viz-legend">
      {series.map((s) => <li key={s.key}><span className="viz-swatch" style={{ background: s.color }} />{s.label}</li>)}
    </ul>
  );
}

function TableView({ rows, xKey, xLabel, series, format }: { rows: Record<string, any>[]; xKey: string; xLabel: string; series: Series[]; format: (v: number) => string }) {
  return (
    <details className="viz-table">
      <summary>Show as table</summary>
      <div className="table-wrap" style={{ border: 'none' }}>
        <table className="table">
          <thead><tr><th>{xLabel}</th>{series.map((s) => <th key={s.key}>{s.label}</th>)}</tr></thead>
          <tbody>{rows.map((r) => <tr key={r[xKey]}><td>{r[xKey + 'Label'] ?? r[xKey]}</td>{series.map((s) => <td key={s.key}>{format(r[s.key])}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </details>
  );
}

/** Lines over time with a crosshair and a tooltip that lists every series for the hovered day. */
export function LineChart({ rows, xKey, series, height = 220, unit = 'number', xLabel = 'Day' }: { rows: Record<string, any>[]; xKey: string; series: Series[]; height?: number; unit?: Unit; xLabel?: string }) {
  const format = fmt(unit);
  const [hover, setHover] = useState<number | null>(null);
  const titleId = useId();
  const [ref, W] = useWidth();
  const max = niceMax(Math.max(1, ...rows.flatMap((r) => series.map((s) => Number(r[s.key]) || 0))));
  const iw = W - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (rows.length <= 1 ? iw / 2 : (i / (rows.length - 1)) * iw);
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const step = Math.max(1, Math.ceil(rows.length / Math.max(3, Math.floor(W / 90))));
  const h = hover !== null ? rows[hover] : null;
  return (
    <div className="viz">
      <Legend series={series} />
      <div className="viz-plot" ref={ref} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-labelledby={titleId} width={W} height={height}>
          <title id={titleId}>{series.map((s) => s.label).join(', ')} by {xLabel.toLowerCase()}</title>
          {ticks.map((t) => <g key={t}><line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="viz-grid" /><text x={PAD.left - 6} y={y(t) + 4} className="viz-axis" textAnchor="end">{format(t)}</text></g>)}
          {rows.map((r, i) => (i % step === 0 || i === rows.length - 1) && <text key={r[xKey]} x={x(i)} y={height - 6} className="viz-axis" textAnchor={i === 0 ? 'start' : i === rows.length - 1 ? 'end' : 'middle'}>{r[xKey + 'Label'] ?? r[xKey]}</text>)}
          {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={PAD.top} y2={PAD.top + ih} className="viz-cross" />}
          {series.map((s) => (
            <polyline key={s.key} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke"
              points={rows.map((r, i) => `${x(i)},${y(Number(r[s.key]) || 0)}`).join(' ')} />
          ))}
          {hover !== null && series.map((s) => <circle key={s.key} cx={x(hover)} cy={y(Number(rows[hover][s.key]) || 0)} r={4.5} fill={s.color} className="viz-dot" />)}
          {rows.map((r, i) => (
            <rect key={r[xKey]} x={x(i) - iw / Math.max(1, rows.length - 1) / 2} y={PAD.top} width={iw / Math.max(1, rows.length - 1)} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
          ))}
        </svg>
        {h && (
          <div className="viz-tip" style={{ left: `${Math.min(80, Math.max(20, (x(hover!) / W) * 100))}%` }}>
            <strong>{h[xKey + 'Label'] ?? h[xKey]}</strong>
            {series.map((s) => <div key={s.key}><span className="viz-swatch" style={{ background: s.color }} />{s.label}: <b>{format(Number(h[s.key]) || 0)}</b></div>)}
          </div>
        )}
      </div>
      <TableView rows={rows} xKey={xKey} xLabel={xLabel} series={series} format={format} />
    </div>
  );
}

/** Vertical bars, one bar per series per group, with a hover tooltip per group. */
export function BarChart({ rows, xKey, series, height = 220, unit = 'number', xLabel = 'Month' }: { rows: Record<string, any>[]; xKey: string; series: Series[]; height?: number; unit?: Unit; xLabel?: string }) {
  const format = fmt(unit);
  const [hover, setHover] = useState<number | null>(null);
  const titleId = useId();
  const [ref, W] = useWidth();
  const max = niceMax(Math.max(1, ...rows.flatMap((r) => series.map((s) => Number(r[s.key]) || 0))));
  const iw = W - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const band = iw / rows.length;
  const gap = 2;
  const bw = Math.max(2, Math.min(28, (band * 0.7 - gap * (series.length - 1)) / series.length));
  const y = (v: number) => PAD.top + ih - (v / max) * ih;
  const ticks = [0, max / 2, max];
  const step = Math.max(1, Math.ceil(rows.length / Math.max(3, Math.floor(W / 90))));
  const h = hover !== null ? rows[hover] : null;
  return (
    <div className="viz">
      <Legend series={series} />
      <div className="viz-plot" ref={ref} onMouseLeave={() => setHover(null)}>
        <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-labelledby={titleId} width={W} height={height}>
          <title id={titleId}>{series.map((s) => s.label).join(', ')} by {xLabel.toLowerCase()}</title>
          {ticks.map((t) => <g key={t}><line x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} className="viz-grid" /><text x={PAD.left - 6} y={y(t) + 4} className="viz-axis" textAnchor="end">{format(t)}</text></g>)}
          {rows.map((r, i) => {
            const cx = PAD.left + band * i + band / 2;
            const groupW = bw * series.length + gap * (series.length - 1);
            return (
              <g key={r[xKey]} opacity={hover === null || hover === i ? 1 : 0.55}>
                {series.map((s, j) => {
                  const v = Number(r[s.key]) || 0;
                  const top = y(v);
                  const hgt = PAD.top + ih - top;
                  const bx = cx - groupW / 2 + j * (bw + gap);
                  if (hgt <= 0) return null;
                  const rad = Math.min(4, bw / 2, hgt);
                  return <path key={s.key} fill={s.color} d={`M${bx},${PAD.top + ih} V${top + rad} Q${bx},${top} ${bx + rad},${top} H${bx + bw - rad} Q${bx + bw},${top} ${bx + bw},${top + rad} V${PAD.top + ih} Z`} />;
                })}
                {(i % step === 0 || i === rows.length - 1) && <text x={cx} y={height - 6} className="viz-axis" textAnchor="middle">{r[xKey + 'Label'] ?? r[xKey]}</text>}
                <rect x={cx - band / 2} y={PAD.top} width={band} height={ih} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
        </svg>
        {h && (
          <div className="viz-tip" style={{ left: `${Math.min(80, Math.max(20, ((PAD.left + band * hover! + band / 2) / W) * 100))}%` }}>
            <strong>{h[xKey + 'Label'] ?? h[xKey]}</strong>
            {series.map((s) => <div key={s.key}><span className="viz-swatch" style={{ background: s.color }} />{s.label}: <b>{format(Number(h[s.key]) || 0)}</b></div>)}
          </div>
        )}
      </div>
      <TableView rows={rows} xKey={xKey} xLabel={xLabel} series={series} format={format} />
    </div>
  );
}

/** A ring of parts with the total in the middle; every part is also listed with its number. */
export function Donut({ parts, label }: { parts: { key: string; label: string; value: number; color: string }[]; label: string }) {
  const [hover, setHover] = useState<string | null>(null);
  const total = parts.reduce((a, p) => a + p.value, 0);
  const R = 52; const C = 2 * Math.PI * R;
  let off = 0;
  const shown = parts.filter((p) => p.value > 0);
  const gapLen = shown.length > 1 ? 2 : 0;
  return (
    <div className="viz-donut">
      <svg viewBox="0 0 140 140" width={140} height={140} role="img" aria-label={`${label}: ${parts.map((p) => `${p.label} ${p.value}`).join(', ')}`}>
        <circle cx={70} cy={70} r={R} fill="none" className="viz-track" strokeWidth={16} />
        {shown.map((p) => {
          const len = (p.value / Math.max(1, total)) * C;
          const el = <circle key={p.key} cx={70} cy={70} r={R} fill="none" stroke={p.color} strokeWidth={hover === p.key ? 20 : 16} strokeDasharray={`${Math.max(0.5, len - gapLen)} ${C}`} strokeDashoffset={-off} transform="rotate(-90 70 70)" onMouseEnter={() => setHover(p.key)} onMouseLeave={() => setHover(null)} />;
          off += len;
          return el;
        })}
        <text x={70} y={68} textAnchor="middle" className="viz-donut-n">{hover ? parts.find((p) => p.key === hover)?.value : total}</text>
        <text x={70} y={86} textAnchor="middle" className="viz-axis">{hover ? parts.find((p) => p.key === hover)?.label : 'total'}</text>
      </svg>
      <ul className="viz-parts">
        {parts.map((p) => (
          <li key={p.key} onMouseEnter={() => setHover(p.key)} onMouseLeave={() => setHover(null)} className={hover === p.key ? 'on' : ''}>
            <span className="viz-swatch" style={{ background: p.color }} />{p.label}<b>{p.value}</b><span className="muted tiny">{total ? Math.round((p.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Ranked horizontal bars, value printed at the end of each bar. */
export function RankBars({ items, color, empty }: { items: { label: string; value: number }[]; color: string; empty: string }) {
  if (!items.length) return <p className="muted small">{empty}</p>;
  const max = Math.max(...items.map((i) => i.value));
  return (
    <ol className="viz-rank">
      {items.map((i) => (
        <li key={i.label} title={`${i.label}: ${i.value}`}>
          <span className="viz-rank-label">{i.label}</span>
          <span className="viz-rank-bar"><span style={{ width: `${Math.max(3, (i.value / max) * 100)}%`, background: color }} /></span>
          <b>{i.value}</b>
        </li>
      ))}
    </ol>
  );
}
