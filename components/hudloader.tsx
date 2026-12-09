'use client';
// HUD-style loading animation: rings that spin at different speeds, a segmented core and a counter.
import { useEffect, useState } from 'react';

const C = 160, pol = (r: number, a: number) => [C + r * Math.cos(a), C + r * Math.sin(a)];
const arc = (r: number, a0: number, a1: number) => { const [x0, y0] = pol(r, a0), [x1, y1] = pol(r, a1); return `M${x0},${y0} A${r},${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${x1},${y1}`; };
const T = 2 * Math.PI;

export function HudLoader({ out, label = 'Loading' }: { out?: boolean; label?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => { const t0 = performance.now(); let r = 0; const f = () => { setN(Math.min(100, Math.round(((performance.now() - t0) / 1700) * 100))); r = requestAnimationFrame(f); }; r = requestAnimationFrame(f); return () => cancelAnimationFrame(r); }, []);
  return (<div className={'hud' + (out ? ' out' : '')} role="status" aria-label={label}>
    <svg viewBox="0 0 320 320" className="hudsvg" aria-hidden="true">
      {/* outer thin broken ring */}
      <g className="hudr r1">{[0, 1, 2, 3].map((i) => <path key={i} d={arc(150, i * T / 4 + 0.12, (i + 1) * T / 4 - 0.12)} className="hudline" />)}</g>
      {/* blue bar ring */}
      <g className="hudr r2">{Array.from({ length: 72 }, (_, i) => { const a = i / 72 * T, on = i % 24 < 15; if (!on) return null; const [x0, y0] = pol(132, a), [x1, y1] = pol(140, a); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className="hudbar" />; })}</g>
      {/* bright dash clusters */}
      <g className="hudr r3">{[0, 1, 2].map((k) => Array.from({ length: 6 }, (_, i) => { const a = k * T / 3 + i * 0.05, [x0, y0] = pol(124, a), [x1, y1] = pol(127, a); return <line key={k * 9 + i} x1={x0} y1={y0} x2={x1} y2={y1} className="hudhot" />; }))}</g>
      {/* white arcs */}
      <g className="hudr r4"><path d={arc(112, 0.3, 2.6)} className="hudthick" /><path d={arc(112, 3.4, 5.6)} className="hudthick dim" /></g>
      <g className="hudr r5"><circle cx={C} cy={C} r={100} className="huddots" /></g>
      {/* tick ruler */}
      <g className="hudr r6">{Array.from({ length: 60 }, (_, i) => { if (i > 38) return null; const a = i / 60 * T, [x0, y0] = pol(84, a), [x1, y1] = pol(i % 5 ? 90 : 94, a); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className="hudtick" />; })}</g>
      {/* segmented core */}
      <g className="hudr r7">{Array.from({ length: 12 }, (_, i) => { const a = i / 12 * T; return <path key={i} d={arc(66, a + 0.08, a + T / 12 - 0.08)} className="hudcore" style={{ animationDelay: `${i * 0.08}s` }} />; })}</g>
      <circle cx={C} cy={C} r={52} className="hudin" />
      <text x={C} y={C + 4} textAnchor="middle" className="hudnum">{String(n).padStart(3, '0')}</text>
      <text x={C} y={C + 20} textAnchor="middle" className="hudpct">%</text>
    </svg>
    <p className="hudlab">{label}</p>
  </div>);
}
