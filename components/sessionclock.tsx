'use client';
// Live 24-hour session clock: hour, minute and sweeping second hands, session arcs labelled along the curve,
// open sessions glowing, the part of today already gone shaded, and the next opening marked. Follows the site theme.
import { PointerEvent as RPE, useEffect, useRef } from 'react';
import type { Session } from '@/lib/sessions';

type Bar = { s: Session; segs: { a: number; b: number }[] };
type Props = {
  at: number; live: boolean; dayStart: number; len: number; nowH: number; bars: Bar[]; overlap: { a: number; b: number }[]; openIds: string[];
  minute: number; second: number; time: string; date: string; vol: string; h12: boolean; nextAt: number | null; onPick: (h: number) => void;
};
const C = 320, V = 640;

export function SessionClock(P: Props) {
  const { len } = P;
  const svg = useRef<SVGSVGElement>(null), secG = useRef<SVGGElement>(null), minG = useRef<SVGGElement>(null), hourG = useRef<SVGGElement>(null);
  const ang = (h: number) => (h / len) * 2 * Math.PI - Math.PI / 2;
  const pt = (h: number, r: number): [number, number] => [C + r * Math.cos(ang(h)), C + r * Math.sin(ang(h))];
  const arc = (a: number, b: number, r: number, rev = false) => {
    const [x1, y1] = pt(rev ? b : a, r), [x2, y2] = pt(rev ? a : b, r), big = b - a > len / 2 ? 1 : 0;
    return `M${x1.toFixed(2)},${y1.toFixed(2)} A${r},${r} 0 ${big} ${rev ? 0 : 1} ${x2.toFixed(2)},${y2.toFixed(2)}`;
  };
  const hourDeg = (P.nowH / len) * 360, minDeg = ((P.minute + P.second / 60) / 60) * 360;

  // Smooth live hands: the second hand sweeps every frame; minute and hour follow without re-rendering React.
  useEffect(() => {
    if (!P.live) return;
    let raf = 0;
    const tick = () => {
      const ms = Date.now(), s = (ms % 60000) / 1000;
      secG.current?.setAttribute('transform', `rotate(${(s / 60) * 360} ${C} ${C})`);
      minG.current?.setAttribute('transform', `rotate(${((P.minute + s / 60) / 60) * 360} ${C} ${C})`);
      hourG.current?.setAttribute('transform', `rotate(${(((ms - P.dayStart) / 3600e3) / len) * 360} ${C} ${C})`);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [P.live, P.minute, P.dayStart, len]);

  const fromPointer = (e: RPE) => {
    const r = svg.current!.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    let h = ((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI)) * len; if (h < 0) h += len;
    P.onPick(Math.round(h * 4) / 4 % len);
  };
  const lab = (h: number) => (P.h12 ? `${h % 12 || 12}` : String(h % 24).padStart(2, '0'));
  const fmtH = (h: number) => { const hh = Math.floor(h) % 24, mm = Math.round((h % 1) * 60); return P.h12 ? `${hh % 12 || 12}${mm ? ':' + String(mm).padStart(2, '0') : ''}${hh < 12 ? 'a' : 'p'}` : `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`; };
  const R = [214, 184, 154, 124], W = 24, curH = Math.floor(P.nowH);
  const nextH = P.nextAt !== null ? (P.nextAt - P.dayStart) / 3600e3 : null;

  return (<svg ref={svg} viewBox={`0 0 ${V} ${V}`} className="sc" role="img" aria-label={`Forex session clock, ${P.time}`}
    onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); fromPointer(e); }} onPointerMove={(e) => { if (e.buttons) fromPointer(e); }}>
    <defs>
      <radialGradient id="scface" cx="50%" cy="45%" r="60%"><stop offset="0" className="scf0" /><stop offset="1" className="scf1" /></radialGradient>
      <filter id="scglow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="6" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
    </defs>
    <circle cx={C} cy={C} r={316} className="scbezel" />
    <circle cx={C} cy={C} r={300} fill="url(#scface)" className="scface" />
    {/* part of today already gone */}
    {P.live && P.nowH > 0.05 && <path d={`M${C},${C} L${pt(0, 262).join(',')} ${arc(0, Math.min(P.nowH, len - 0.001), 262).replace(/^M[^A]+/, '')} Z`} className="scpast" />}
    {/* hour numbers and ticks */}
    {Array.from({ length: Math.round(len * 4) }, (_, q) => { const h = q / 4, big = q % 4 === 0, [x1, y1] = pt(h, big ? 268 : 272), [x2, y2] = pt(h, 280); return <line key={q} x1={x1} y1={y1} x2={x2} y2={y2} className={big ? 'sctick big' : 'sctick'} />; })}
    {Array.from({ length: 24 }, (_, h) => { const [x, y] = pt(h, 293); return <text key={h} x={x} y={y + 6} textAnchor="middle" className={'schr' + (P.live && h === curH ? ' cur' : '') + (h % 6 === 0 ? ' main' : '')}>{lab(h)}</text>; })}
    {/* minute ring */}
    <circle cx={C} cy={C} r={250} className="scmring" />
    {Array.from({ length: 60 }, (_, m) => { const a = (m / 60) * 2 * Math.PI - Math.PI / 2, r1 = m % 5 ? 246 : 242; return <line key={m} x1={C + r1 * Math.cos(a)} y1={C + r1 * Math.sin(a)} x2={C + 250 * Math.cos(a)} y2={C + 250 * Math.sin(a)} className="scmtick" />; })}
    {Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI - Math.PI / 2; return <text key={i} x={C + 233 * Math.cos(a)} y={C + 233 * Math.sin(a) + 3.5} textAnchor="middle" className="scmlab">{String(i * 5).padStart(2, '0')}</text>; })}
    {/* session arcs with names along the curve */}
    {P.bars.map(({ s, segs }, i) => { const r = R[i], on = P.openIds.includes(s.id);
      return <g key={s.id} data-s={s.id} className={'scsess' + (on ? ' on' : '')} style={{ ['--c' as any]: s.color }}>
        <circle cx={C} cy={C} r={r} className="sctrack" />
        {segs.map((g, j) => { const segOn = on && P.nowH >= g.a && P.nowH < g.b, b = Math.min(g.b, len - 0.001), mid = (g.a + b) / 2, rev = Math.cos(ang(mid)) !== 0 && Math.sin(ang(mid)) > 0.15, id = `scp-${s.id}-${j}`, span = b - g.a;
          return <g key={j}>
            {segOn && <path d={arc(g.a, b, r)} className="scarcglow" filter="url(#scglow)" />}
            <path d={arc(g.a, b, r)} className={'scarc' + (segOn ? ' live' : '')} />
            <path id={id} d={arc(g.a, b, r - 4, rev)} fill="none" stroke="none" />
            {(() => { // fit the label to the arc length (about 8px per character)
              const room = ((span / len) * 2 * Math.PI * (r - 4)) / 8.2, name = s.name.toUpperCase(), times = `${fmtH(g.a)}–${fmtH(g.b >= len - 0.01 ? len : g.b)}`;
              const opts = [`${name} · ${times}${segOn ? ' · OPEN' : ''}`, `${name} · ${times}`, `${name}${segOn ? ' · OPEN' : ''}`, name].filter((x) => x.length <= room);
              return opts.length ? <text className={'scarctxt' + (segOn ? ' live' : '')}><textPath href={`#${id}`} startOffset="50%" textAnchor="middle">{opts[0]}</textPath></text> : null; })()}
          </g>; })}
      </g>; })}
    {P.overlap.map((g, j) => <g key={j}><path d={arc(g.a, g.b, 96)} className="scov" /><path id={`scov${j}`} d={arc(g.a, g.b, 92, Math.sin(ang((g.a + g.b) / 2)) > 0.15)} fill="none" stroke="none" />
      {g.b - g.a > 2 && <text className="scovtxt"><textPath href={`#scov${j}`} startOffset="50%" textAnchor="middle">OVERLAP</textPath></text>}</g>)}
    {nextH !== null && nextH >= 0 && nextH < len && (() => { const [x, y] = pt(nextH, 262); return <g><circle cx={x} cy={y} r={7} className="scnext" /><circle cx={x} cy={y} r={7} className="scnextp" /></g>; })()}
    {/* digital readout */}
    <g className="scread"><rect x={C - 74} y={C + 34} width={148} height={56} rx={16} /><text x={C} y={C + 62} textAnchor="middle" className="sctime">{P.time}</text><text x={C} y={C + 80} textAnchor="middle" className={'scvol v' + P.vol.toLowerCase()}>{P.vol === 'Closed' ? 'Market closed' : P.vol + ' volume'}</text></g>
    <text x={C} y={C - 46} textAnchor="middle" className="scdate">{P.date}</text>
    {/* hands */}
    <g ref={hourG} transform={`rotate(${hourDeg} ${C} ${C})`}><path d={`M${C - 5},${C + 26} L${C - 3.5},${C - 186} Q${C},${C - 198} ${C + 3.5},${C - 186} L${C + 5},${C + 26} Z`} className="schour" /></g>
    <g ref={minG} transform={`rotate(${minDeg} ${C} ${C})`} className={P.live ? '' : 'scdim'}><path d={`M${C - 3},${C + 30} L${C - 2},${C - 236} L${C + 2},${C - 236} L${C + 3},${C + 30} Z`} className="scmin" /></g>
    {P.live && <g ref={secG} transform={`rotate(${(P.second / 60) * 360} ${C} ${C})`}><line x1={C} y1={C + 46} x2={C} y2={C - 256} className="scsec" /><circle cx={C} cy={C - 214} r={5} className="scsecdot" /></g>}
    <circle cx={C} cy={C} r={11} className="sccap" /><circle cx={C} cy={C} r={4} className="sccap2" />
  </svg>);
}
