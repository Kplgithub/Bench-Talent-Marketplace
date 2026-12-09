/** A generated cover for articles with no uploaded image: palette and motif come from the slug, so every article looks different but stable. */
const PALETTES: [string, string, string][] = [
  ['#14213d', '#27406e', '#c8794a'],
  ['#1b2a41', '#324a5f', '#e0a96d'],
  ['#2b2d42', '#4a4e69', '#d9886a'],
  ['#102a43', '#1f5f7a', '#f0b67f'],
  ['#2a1f2d', '#5b3a5c', '#e8a07a'],
  ['#18332f', '#2f6b5e', '#e3b273'],
];

function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

export function CoverArt({ seed, label, size = 'card' }: { seed: string; label?: string; size?: 'card' | 'wide' }) {
  const h = hash(seed);
  const [a, b, accent] = PALETTES[h % PALETTES.length];
  const motif = (h >>> 3) % 4;
  const id = `g${h}`;
  return (
    <svg viewBox="0 0 800 450" width="800" height="450" preserveAspectRatio="xMidYMid slice" role="img" aria-label={label ?? 'Article cover'} className={`cover-art ${size}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={a} /><stop offset="1" stopColor={b} /></linearGradient>
      </defs>
      <rect width="800" height="450" fill={`url(#${id})`} />
      {motif === 0 && (<g opacity="0.9">{[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={430 + i * 50} y={330 - (40 + ((h >>> i) % 5) * 38)} width="34" height={40 + ((h >>> i) % 5) * 38} rx="6" fill={i === 4 ? accent : '#ffffff'} opacity={i === 4 ? 1 : 0.18} />)}<path d="M430 300 L480 250 L530 270 L580 200 L630 220 L680 150" stroke={accent} strokeWidth="5" fill="none" strokeLinecap="round" /></g>)}
      {motif === 1 && (<g><circle cx="620" cy="225" r="120" fill="#fff" opacity="0.08" /><circle cx="620" cy="225" r="80" fill="#fff" opacity="0.1" /><circle cx="620" cy="225" r="38" fill={accent} />{[[540, 130], [700, 150], [690, 310], [545, 320]].map(([x, y], i) => <g key={i}><line x1="620" y1="225" x2={x} y2={y} stroke="#fff" opacity="0.3" strokeWidth="3" /><circle cx={x} cy={y} r="16" fill="#fff" opacity="0.85" /></g>)}</g>)}
      {motif === 2 && (<g><rect x="470" y="110" width="250" height="170" rx="14" fill="#fff" opacity="0.12" /><rect x="470" y="110" width="250" height="26" rx="14" fill="#fff" opacity="0.2" />{[0, 1, 2, 3].map((i) => <rect key={i} x="492" y={158 + i * 28} width={150 - i * 22} height="10" rx="5" fill={i === 1 ? accent : '#fff'} opacity={i === 1 ? 1 : 0.5} />)}<rect x="420" y="296" width="350" height="14" rx="7" fill="#fff" opacity="0.2" /></g>)}
      {motif === 3 && (<g>{[0, 1, 2].map((i) => <rect key={i} x={470 + i * 60} y={120 + i * 30} width="190" height="110" rx="14" fill={i === 2 ? accent : '#fff'} opacity={i === 2 ? 1 : 0.14 + i * 0.05} />)}<circle cx="720" cy="330" r="26" fill="#fff" opacity="0.2" /></g>)}
      <circle cx="80" cy="390" r="150" fill={accent} opacity="0.12" />
    </svg>
  );
}
