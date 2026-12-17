'use client';
// AI Copilot chart: TradingView Lightweight Charts™ (Apache-2.0, loaded from a CDN with the TradingView attribution logo on)
// with Copilot's drawings on top: zones, the idea's entry, stop and targets, the long/short box, a projection and level callouts.
import { useEffect, useRef, useState } from 'react';
import { fmt, type Analysis, type Bar, type Idea } from '@/lib/copilot';

const SRC = 'https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js';
let loading: Promise<any> | null = null;
function lib(): Promise<any> {
  const w = window as any; if (w.LightweightCharts) return Promise.resolve(w.LightweightCharts);
  if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = SRC; s.async = true; s.onload = () => res(w.LightweightCharts); s.onerror = () => { loading = null; rej(new Error('Chart failed to load')); }; document.head.appendChild(s); });
  return loading;
}

export type Callout = { p: number; label: string };
type Props = { bars: Bar[]; a: Analysis | null; showB: boolean; callouts: Callout[]; viewKey: string };

export function CpChart({ bars, a, showB, callouts, viewKey }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<{ chart: any; series: any; lines: any[]; key: string } | null>(null);
  const [, setTick] = useState(0);
  const [err, setErr] = useState('');
  const bump = () => setTick((x) => x + 1);

  useEffect(() => {
    let dead = false, ro: ResizeObserver | null = null;
    lib().then((LW) => {
      if (dead || !box.current) return;
      const chart = LW.createChart(box.current, {
        autoSize: true,
        layout: { background: { type: 'solid', color: '#070C12' }, textColor: '#8A9BAE', fontFamily: "'JetBrains Mono', ui-monospace, Menlo, monospace", fontSize: 11, attributionLogo: true },
        grid: { vertLines: { color: '#0D1620' }, horzLines: { color: '#0D1620' } },
        rightPriceScale: { borderColor: '#142130', scaleMargins: { top: 0.12, bottom: 0.1 } },
        timeScale: { borderColor: '#142130', timeVisible: true, secondsVisible: false, rightOffset: 26, barSpacing: 7 },
        crosshair: { mode: 0 },
      });
      const series = chart.addCandlestickSeries({ upColor: '#3FD99A', downColor: '#FF6B5A', wickUpColor: '#3FD99A', wickDownColor: '#FF6B5A', borderVisible: false });
      api.current = { chart, series, lines: [], key: '' };
      chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
      ro = new ResizeObserver(() => requestAnimationFrame(bump)); ro.observe(box.current);
      bump();
    }).catch(() => setErr('The chart could not load. Check your connection and refresh.'));
    return () => { dead = true; ro?.disconnect(); try { api.current?.chart.remove(); } catch {} api.current = null; };
  }, []);

  // Candles, price lines and markers.
  const ready = !!api.current;
  useEffect(() => {
    const x = api.current; if (!x || !bars.length) return;
    const dp = a?.dp ?? 2;
    x.series.applyOptions({ priceFormat: { type: 'price', precision: dp, minMove: 1 / 10 ** dp } });
    x.series.setData(bars.map((b) => ({ time: b.t, open: b.o, high: b.h, low: b.l, close: b.c })));
    if (x.key !== viewKey) { x.key = viewKey; x.chart.timeScale().scrollToRealTime(); }
    for (const l of x.lines) x.series.removePriceLine(l);
    x.lines = [];
    const line = (price: number, color: string, title: string, style = 0, width = 1) => x.lines.push(x.series.createPriceLine({ price, color, title, lineStyle: style, lineWidth: width, axisLabelVisible: true }));
    const draw = (i: Idea, b: boolean) => {
      const g = b ? '#FF8A7A' : '#3FD99A', st = b ? 2 : 0;
      i.tps.forEach((t, k) => line(t.p, b ? '#FF8A7A' : g, `${b ? 'B ' : ''}TP${k + 1} ${t.r}R`, b ? 2 : 1));
      line(i.entry, b ? '#FF8A7A' : '#3EE6D0', b ? 'B ENTRY' : 'ENTRY', st, b ? 1 : 2);
      line(i.sl, b ? '#FFB3A8' : '#FF6B5A', b ? 'B SL' : 'SL', st);
    };
    if (a?.idea) draw(a.idea, false);
    if (a?.planB && showB) draw(a.planB, true);
    const times = new Set(bars.map((b) => b.t));
    const mk = [
      ...(a?.events || []).filter((e) => times.has(e.t)).map((e) => ({ time: e.t, position: e.dir === 'long' ? 'belowBar' : 'aboveBar', color: e.type === 'CHoCH' ? '#E6EDF3' : e.dir === 'long' ? '#3FD99A' : '#FF8A7A', shape: e.dir === 'long' ? 'arrowUp' : 'arrowDown', text: `${e.type} ${e.dir === 'long' ? '↑' : '↓'}` })),
      ...(a?.sweeps || []).filter((s) => times.has(s.t)).map((s) => ({ time: s.t, position: s.dir === 'long' ? 'belowBar' : 'aboveBar', color: '#F5C542', shape: 'circle', text: 'Sweep' })),
    ].sort((p, q) => p.time - q.time);
    x.series.setMarkers(mk);
    requestAnimationFrame(bump);
  }, [ready, bars, a, showB, viewKey]);

  // Drawings layer (re-placed on every scroll, zoom and resize).
  const x = api.current, el = box.current;
  let layer: React.ReactNode = null;
  if (x && el && bars.length && a) {
    const W = el.clientWidth, H = el.clientHeight, ps = x.chart.priceScale('right').width() || 60, right = W - ps;
    const ts = x.chart.timeScale(), y = (p: number) => x.series.priceToCoordinate(p) as number | null;
    const xt = (t: number) => { const v = ts.timeToCoordinate(t); return v == null ? (t < bars[0].t ? 0 : right) : v; };
    const lastX = ts.logicalToCoordinate(bars.length - 1) ?? right * 0.75, step = Math.max(4, (ts.logicalToCoordinate(bars.length) ?? lastX + 7) - lastX);
    const fx = (n: number) => Math.min(right - 4, lastX + step * n);
    const rect = (key: string, x1: number, x2: number, p1: number, p2: number, bg: string, bd: string, label?: string, lc?: string) => {
      const a1 = y(p1), a2 = y(p2); if (a1 == null || a2 == null) return null;
      const top = Math.min(a1, a2), h = Math.max(2, Math.abs(a2 - a1)), l = Math.max(0, Math.min(x1, right)), w = Math.max(0, Math.min(x2, right) - l);
      if (!w || top > H || top + h < 0) return null;
      return <div key={key} className="cpz" style={{ left: l, top, width: w, height: h, background: bg, borderColor: bd }}>{label && <span style={{ color: lc }}>{label}</span>}</div>;
    };
    const items: React.ReactNode[] = [];
    a.zones.slice(0, 4).forEach((z, k) => items.push(rect('z' + k, xt(z.t), right, z.top, z.bot, z.dir === 'long' ? (z.kind === 'FVG' ? 'rgba(159,232,112,.08)' : 'rgba(62,230,208,.08)') : 'rgba(255,107,90,.07)', z.dir === 'long' ? (z.kind === 'FVG' ? 'rgba(159,232,112,.38)' : 'rgba(62,230,208,.38)') : 'rgba(255,107,90,.35)', `${z.dir === 'long' ? 'Bull' : 'Bear'} ${z.kind}`, z.dir === 'long' ? (z.kind === 'FVG' ? '#9FE870' : '#3EE6D0') : '#FF8A7A')));
    const pos = (i: Idea, b: boolean) => {
      const x1 = lastX + step, x2 = fx(28);
      items.push(rect((b ? 'B' : 'I') + 'w', x1, x2, i.entry, i.tps[2].p, b ? 'rgba(255,138,122,.06)' : 'rgba(63,217,154,.10)', 'transparent'));
      items.push(rect((b ? 'B' : 'I') + 'l', x1, x2, i.entry, i.sl, b ? 'rgba(255,138,122,.10)' : 'rgba(255,107,90,.12)', 'transparent'));
      const e = y(i.entry), t1 = y(i.tps[0].p), t2 = y(i.tps[1].p), c = y(bars[bars.length - 1].c);
      if (e != null && t1 != null && t2 != null && c != null) {
        const back = e + (t1 - e) * 0.35;
        items.push(<svg key={(b ? 'B' : 'I') + 'p'} className="cpproj" width={W} height={H} aria-hidden="true"><polyline points={`${lastX},${c} ${fx(6)},${e} ${fx(14)},${t1} ${fx(18)},${back} ${fx(27)},${t2}`} fill="none" stroke={b ? '#FF8A7A' : '#3EE6D0'} strokeWidth="2" strokeDasharray="6 5" /></svg>);
      }
    };
    if (a.idea) pos(a.idea, false);
    if (a.planB && showB) pos(a.planB, true);
    callouts.forEach((c, k) => { const v = y(c.p); if (v != null && v > 10 && v < H - 10) items.push(<div key={'c' + k} className="cpcall" style={{ top: v - 14, left: Math.max(8, right * (0.1 + k * 0.18)) }}>{c.label} · {fmt(c.p, a.dp)}</div>); });
    if (lastX < right) items.push(<div key="proj" className="cpprojlbl" style={{ left: lastX + step * 2 }}>AI projection</div>);
    layer = <div className="cplayer">{items}</div>;
  }

  return (
    <div className="cpchart">
      <div ref={box} className="cpcanvas" />
      {layer}
      {err && <div className="cpchart-err">{err}</div>}
    </div>
  );
}
