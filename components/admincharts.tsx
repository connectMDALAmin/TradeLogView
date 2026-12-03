'use client';
// Small SVG charts for the admin Overview. No chart library: plain SVG that follows the site's colours.
import { useId } from 'react';

const smooth = (pts: [number, number][]) => {
  if (pts.length < 2) return pts.length ? `M${pts[0][0]},${pts[0][1]}` : '';
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], mx = (x0 + x1) / 2;
    d += ` C${mx},${y0} ${mx},${y1} ${x1},${y1}`;
  }
  return d;
};

/** Tiny trend chart for a stat card: smooth area, line, or bars. */
export function Spark({ values, color, kind = 'area', label }: { values: number[]; color: string; kind?: 'area' | 'line' | 'bars'; label: string }) {
  const id = useId().replace(/:/g, ''), W = 200, H = 64, n = values.length, max = Math.max(0, ...values) || 1;
  if (!n) return null;
  if (kind === 'bars') {
    const bw = W / n;
    return (<svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} /><stop offset="1" stopColor={color} stopOpacity=".45" /></linearGradient></defs>
      {values.map((v, i) => { const h = Math.max(3, (v / max) * (H - 4)); return <rect key={i} x={i * bw + bw * 0.28} y={H - h} width={bw * 0.44} height={h} rx={Math.min(4, bw * 0.22)} fill={`url(#${id})`}><title>{v}</title></rect>; })}
    </svg>);
  }
  const pts = values.map((v, i) => [n === 1 ? W / 2 : (i / (n - 1)) * W, H - 4 - (v / max) * (H - 10)] as [number, number]);
  const line = smooth(pts);
  return (<svg className="spark" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={label}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={color} stopOpacity=".38" /><stop offset="1" stopColor={color} stopOpacity="0" /></linearGradient></defs>
    {kind === 'area' && <path d={`${line} L${W},${H} L0,${H} Z`} fill={`url(#${id})`} />}
    <path d={line} fill="none" stroke={color} strokeWidth="2.2" vectorEffect="non-scaling-stroke" strokeLinecap="round" />
  </svg>);
}

export type Seg = { label: string; value: number; color: string };
/** Donut with rounded segments and a big number in the middle. */
export function Donut({ segs, big, small }: { segs: Seg[]; big: string; small: string }) {
  const total = segs.reduce((s, x) => s + x.value, 0) || 1, R = 70, C = 2 * Math.PI * R, gap = segs.filter((s) => s.value).length > 1 ? 4 : 0;
  let off = 0;
  return (<svg className="donut" viewBox="0 0 180 180" role="img" aria-label={`${small}: ${big}`}>
    <circle cx="90" cy="90" r={R} fill="none" stroke="var(--line)" strokeWidth="14" />
    {segs.map((s) => { if (!s.value) return null; const len = Math.max(0, (s.value / total) * C - gap); const el = <circle key={s.label} cx="90" cy="90" r={R} fill="none" stroke={s.color} strokeWidth="14" strokeLinecap="round" strokeDasharray={`${len} ${C - len}`} strokeDashoffset={-off} transform="rotate(-90 90 90)"><title>{`${s.label}: ${s.value}`}</title></circle>; off += (s.value / total) * C; return el; })}
    <text x="90" y="88" textAnchor="middle" className="dbig">{big}</text>
    <text x="90" y="110" textAnchor="middle" className="dsmall">{small}</text>
  </svg>);
}

/** Two series side by side per label (for example visitors and sign-ups per day). */
export function PairBars({ labels, a, b }: { labels: string[]; a: { name: string; values: number[]; color: [string, string] }; b: { name: string; values: number[]; color: [string, string] } }) {
  // Each series has its own scale (left axis for a, right axis for b) so a small series is still readable.
  const id = useId().replace(/:/g, ''), W = 660, H = 230, L = 34, R = 30, B = 26, T = 10, n = labels.length;
  const sa = niceStep(Math.max(1, ...a.values) / 4), sb = niceStep(Math.max(1, ...b.values) / 4), ma = sa * 4, mb = sb * 4;
  const cw = (W - L - R) / Math.max(1, n), bw = Math.min(16, cw * 0.3);
  const ya = (v: number) => T + (H - T - B) * (1 - v / ma), yb = (v: number) => T + (H - T - B) * (1 - v / mb), y = ya;
  const every = Math.ceil(n / 10);
  return (<div className="pairbars">
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${a.name} and ${b.name} per day`}>
      <defs>
        <linearGradient id={id + 'a'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={a.color[0]} /><stop offset="1" stopColor={a.color[1]} /></linearGradient>
        <linearGradient id={id + 'b'} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={b.color[0]} /><stop offset="1" stopColor={b.color[1]} /></linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((k) => <g key={k}><line x1={L} x2={W - R} y1={ya(k * sa)} y2={ya(k * sa)} stroke="var(--line)" strokeDasharray={k ? '3 4' : undefined} /><text x={L - 6} y={ya(k * sa) + 4} textAnchor="end" className="axl" style={{ fill: a.color[0] }}>{fmtN(k * sa)}</text><text x={W - R + 6} y={yb(k * sb) + 4} className="axl" style={{ fill: b.color[0] }}>{fmtN(k * sb)}</text></g>)}
      {labels.map((lb, i) => { const x = L + i * cw + cw / 2; return (<g key={i}>
        <rect x={x - bw - 1} y={y(a.values[i])} width={bw} height={Math.max(0, y(0) - y(a.values[i]))} rx={Math.min(5, bw / 2)} fill={`url(#${id}a)`}><title>{`${lb} · ${a.name}: ${a.values[i]}`}</title></rect>
        <rect x={x + 1} y={yb(b.values[i])} width={bw} height={Math.max(0, yb(0) - yb(b.values[i]))} rx={Math.min(5, bw / 2)} fill={`url(#${id}b)`}><title>{`${lb} · ${b.name}: ${b.values[i]}`}</title></rect>
        {i % every === 0 && <text x={x} y={H - 8} textAnchor="middle" className="axl">{lb}</text>}
      </g>); })}
    </svg>
    <div className="pblegend"><span><i style={{ background: a.color[0] }} />{a.name}</span><span><i style={{ background: b.color[0] }} />{b.name}</span></div>
  </div>);
}

/** Progress ring for the summary strip. */
export function RingStat({ f, color }: { f: number; color: string }) {
  const R = 30, C = 2 * Math.PI * R, v = Math.max(0, Math.min(1, f));
  return (<svg className="ringstat" viewBox="0 0 80 80" aria-hidden="true">
    <circle cx="40" cy="40" r={R} fill="none" stroke="var(--line)" strokeWidth="8" />
    <circle cx="40" cy="40" r={R} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" strokeDasharray={`${v * C} ${C}`} transform="rotate(-90 40 40)" />
  </svg>);
}

function niceStep(x: number) {
  const p = Math.pow(10, Math.floor(Math.log10(Math.max(1, x)))), m = x / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}
export const fmtN = (n: number) => (n >= 1e6 ? (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n >= 1e4 ? 0 : 1) + 'k' : String(Math.round(n)));
