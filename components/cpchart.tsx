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
/** Optional drawings, all off by default so the chart stays clean: order blocks, FVGs, sweeps, BOS/CHoCH and the AI path. */
export type Layers = { ob: boolean; fvg: boolean; liq: boolean; bos: boolean; path: boolean };
export const NO_LAYERS: Layers = { ob: false, fvg: false, liq: false, bos: false, path: false };
type Props = { bars: Bar[]; a: Analysis | null; showB: boolean; callouts: Callout[]; viewKey: string; layers?: Layers };

export function CpChart({ bars, a, showB, callouts, viewKey, layers = NO_LAYERS }: Props) {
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
    // Fit the price scale to the setup too, so SL and every TP stay on screen.
    const lv = [a?.idea, showB ? a?.planB : null].flatMap((i) => (i ? [i.sl, i.entry, ...i.tps.map((t) => t.p)] : []));
    x.series.applyOptions({ autoscaleInfoProvider: (orig: () => any) => { const r = orig(); if (!r?.priceRange || !lv.length) return r; return { ...r, priceRange: { minValue: Math.min(r.priceRange.minValue, ...lv), maxValue: Math.max(r.priceRange.maxValue, ...lv) } }; } });
    if (x.key !== viewKey) { x.key = viewKey; x.chart.timeScale().scrollToRealTime(); }
    for (const l of x.lines) x.series.removePriceLine(l);
    x.lines = [];
    const line = (price: number, color: string, title: string, style = 0, width = 1) => x.lines.push(x.series.createPriceLine({ price, color, title: '', lineVisible: false, lineStyle: style, lineWidth: width, axisLabelVisible: true }));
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
      ...(layers.bos ? a?.events || [] : []).filter((e) => times.has(e.t)).map((e) => ({ time: e.t, position: e.dir === 'long' ? 'belowBar' : 'aboveBar', color: e.type === 'CHoCH' ? '#E6EDF3' : e.dir === 'long' ? '#3FD99A' : '#FF8A7A', shape: e.dir === 'long' ? 'arrowUp' : 'arrowDown', text: `${e.type} ${e.dir === 'long' ? '↑' : '↓'}` })),
      ...(layers.liq ? a?.sweeps || [] : []).filter((s) => times.has(s.t)).map((s) => ({ time: s.t, position: s.dir === 'long' ? 'belowBar' : 'aboveBar', color: '#F5C542', shape: 'circle', text: 'Sweep' })),
    ].sort((p, q) => p.time - q.time);
    x.series.setMarkers(mk);
    requestAnimationFrame(bump);
  }, [ready, bars, a, showB, viewKey, layers.bos, layers.liq]);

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
    a.zones.slice(0, 4).filter((z) => (z.kind === 'FVG' ? layers.fvg : layers.ob)).forEach((z, k) => items.push(rect('z' + k, xt(z.t), right, z.top, z.bot, z.dir === 'long' ? (z.kind === 'FVG' ? 'rgba(159,232,112,.08)' : 'rgba(62,230,208,.08)') : 'rgba(255,107,90,.07)', z.dir === 'long' ? (z.kind === 'FVG' ? 'rgba(159,232,112,.38)' : 'rgba(62,230,208,.38)') : 'rgba(255,107,90,.35)', `${z.dir === 'long' ? 'Bull' : 'Bear'} ${z.kind}`, z.dir === 'long' ? (z.kind === 'FVG' ? '#9FE870' : '#3EE6D0') : '#FF8A7A')));
    // Position box: starts at the signal candle, gradient stop and target zones, lines with price tags on the right.
    const pos = (i: Idea, b: boolean) => {
      const k = b ? 'B' : 'I';
      const sig = [...(a.events || [])].filter((ev) => ev.dir === i.dir).sort((p, q) => q.t - p.t)[0]?.t ?? i.zone?.t ?? bars[Math.max(0, bars.length - 25)].t;
      // Signal pills: this idea's signal candle, and the last opposite signal before it.
      if (!b) {
        const opp = [...(a.events || [])].filter((ev) => ev.dir !== i.dir && ev.t < sig).sort((p, q) => q.t - p.t)[0];
        const pill = (kk: string, t: number, d: 'long' | 'short', strong: boolean) => {
          const bar = bars.find((q) => q.t === t), px = ts.timeToCoordinate(t); if (!bar || px == null || px < 0 || px > right) return;
          const v = y(d === 'long' ? bar.l : bar.h); if (v == null) return;
          items.push(<div key={kk} className={'cpsig ' + d} style={{ left: px, top: d === 'long' ? v + 6 : v - 30 }}>{d === 'long' ? 'Bullish' : 'Bearish'}{strong ? '+' : ''}</div>);
        };
        if (opp) pill('so', opp.t, opp.dir, false);
        if (a.events?.some((ev) => ev.t === sig)) pill('si', sig, i.dir, i.confidence === 'high');
      }
      // Fixed length like a drawn position tool: from the signal candle to ~10 bars past the last candle, never into the tag column.
      const tagW = 104, maxX = Math.max(0, right - tagW - 6), sx = xt(sig);
      const x2 = Math.min(maxX, Math.max(lastX + step * 10, sx + step * 24));
      const x1 = Math.max(0, Math.min(sx, x2 - 60)), w = x2 - x1;
      const last = i.tps[i.tps.length - 1], e = y(i.entry), tp = y(last.p), s = y(i.sl), c = y(bars[bars.length - 1].c);
      if (w > 30 && e != null && tp != null && s != null) {
        const zone = (kk: string, a1: number, a2: number, cls: string) => <div key={k + kk} className={`cppos-zone ${cls}${b ? ' cppos-b' : ''}`} style={{ left: x1, top: Math.min(a1, a2), width: w, height: Math.max(2, Math.abs(a2 - a1)) }} />;
        items.push(zone('l', e, s, 'cppos-loss'), zone('w', e, tp, 'cppos-win'));
        const tags: { v: number; cls: string; text: string }[] = [];
        const ln = (kk: string, v: number | null, cls: string, text: string) => {
          if (v == null) return;
          items.push(<div key={k + kk} className={`cppos-ln ${cls}${b ? ' cppos-b' : ''}`} style={{ left: x1, top: v, width: w }} />);
          tags.push({ v, cls, text: (b ? 'B ' : '') + text });
        };
        ln('s', s, 'cppos-sl', `SL ${fmt(i.sl, a.dp)}`);
        ln('e', e, 'cppos-en', `Entry ${fmt(i.entry, a.dp)}`);
        i.tps.forEach((t, n) => ln('t' + n, y(t.p), 'cppos-tp', `TP${n + 1} ${fmt(t.p, a.dp)}`));
        // Keep tags from overlapping and inside the chart.
        tags.sort((p, q) => p.v - q.v);
        const tops = tags.map((t) => t.v - 10);
        for (let n = 0; n < tops.length; n++) tops[n] = Math.max(4, n ? Math.max(tops[n], tops[n - 1] + 21) : tops[n]);
        for (let n = tops.length - 1; n >= 0; n--) tops[n] = Math.min(H - 22, n < tops.length - 1 ? Math.min(tops[n], tops[n + 1] - 21) : tops[n]);
        tags.forEach((t, n) => items.push(<div key={k + 'g' + n} className={`cppos-tag ${t.cls}${b ? ' cppos-b' : ''}`} style={{ left: x2 + 4, top: tops[n] }}>{t.text}</div>));
      }
      const t1 = y(i.tps[0].p), t2 = y(i.tps[Math.min(1, i.tps.length - 1)].p);
      if (layers.path && e != null && t1 != null && t2 != null && c != null) {
        const back = e + (t1 - e) * 0.35;
        items.push(<svg key={(b ? 'B' : 'I') + 'p'} className="cpproj" width={W} height={H} aria-hidden="true"><polyline points={`${lastX},${c} ${fx(6)},${e} ${fx(14)},${t1} ${fx(18)},${back} ${fx(27)},${t2}`} fill="none" stroke={b ? '#FF8A7A' : '#3EE6D0'} strokeWidth="2" strokeDasharray="6 5" /></svg>);
      }
    };
    if (a.idea) pos(a.idea, false);
    if (a.planB && showB) pos(a.planB, true);
    callouts.forEach((c, k) => { const v = y(c.p); if (v != null && v > 10 && v < H - 10) items.push(<div key={'c' + k} className="cpcall" style={{ top: v - 14, left: Math.max(8, right * (0.1 + k * 0.18)) }}>{c.label} · {fmt(c.p, a.dp)}</div>); });
    if (layers.path && lastX < right) items.push(<div key="proj" className="cpprojlbl" style={{ left: lastX + step * 2 }}>AI projection</div>);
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
