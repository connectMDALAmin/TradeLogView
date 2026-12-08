'use client';
// Replay chart: TradingView Lightweight Charts™ (Apache-2.0, loaded from a CDN with the TradingView attribution logo on).
// Lines for entry / stop / target / pending orders; stop, target and order lines can be dragged with the mouse.
import { useEffect, useRef, useState } from 'react';
import type { Bar } from '@/lib/backtest';

const SRC = 'https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js';
let loading: Promise<any> | null = null;
function lib(): Promise<any> {
  const w = window as any; if (w.LightweightCharts) return Promise.resolve(w.LightweightCharts);
  if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = SRC; s.async = true; s.onload = () => res(w.LightweightCharts); s.onerror = () => { loading = null; rej(new Error('Chart failed to load')); }; document.head.appendChild(s); });
  return loading;
}

export type BtLine = { id: string; price: number; color: string; title: string; drag?: boolean; dashed?: boolean };
export type BtMarker = { time: number; position: 'aboveBar' | 'belowBar'; color: string; shape: 'arrowUp' | 'arrowDown' | 'circle'; text: string };

export function BtChart({ bars, reset, lines, markers, digits, tool, onDrag, onPlace }: {
  bars: Bar[]; reset: string; lines: BtLine[]; markers: BtMarker[]; digits: number; tool: 'cross' | 'hline';
  onDrag: (id: string, price: number) => void; onPlace: (price: number) => void;
}) {
  const box = useRef<HTMLDivElement>(null), api = useRef<{ chart: any; series: any; lines: Map<string, any> } | null>(null);
  const [err, setErr] = useState(''), last = useRef({ reset: '', n: 0 });
  const cb = useRef({ onDrag, onPlace, tool, lines }); cb.current = { onDrag, onPlace, tool, lines };
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let dead = false, ro: ResizeObserver | null = null;
    lib().then((LC) => {
      if (dead || !box.current) return;
      // Resolve theme colours to rgb (CSS vars may use light-dark(), which the chart cannot parse).
      const css = (v: string) => { const e = document.createElement('i'); e.style.color = `var(${v})`; box.current!.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c && c !== '' ? c : '#888'; };
      const chart = LC.createChart(box.current, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: css('--mute'), fontFamily: 'Inter, system-ui, sans-serif', attributionLogo: true },
        grid: { vertLines: { color: css('--line') }, horzLines: { color: css('--line') } }, rightPriceScale: { borderColor: css('--line') }, timeScale: { borderColor: css('--line'), timeVisible: true, rightOffset: 10 }, crosshair: { mode: 0 } });
      const theme = () => chart.applyOptions({ layout: { textColor: css('--mute') }, grid: { vertLines: { color: css('--line') }, horzLines: { color: css('--line') } }, rightPriceScale: { borderColor: css('--line') }, timeScale: { borderColor: css('--line') } });
      const mo = new MutationObserver(() => requestAnimationFrame(theme)); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
      const series = chart.addCandlestickSeries({ upColor: '#16a34a', downColor: '#e5484d', borderVisible: false, wickUpColor: '#16a34a', wickDownColor: '#e5484d', priceFormat: { type: 'price', precision: digits, minMove: 1 / 10 ** digits } });
      api.current = { chart, series, lines: new Map() }; last.current = { reset: '', n: 0 };
      setErr('');
      // Dragging stop / target / order lines.
      const el = box.current; let drag: string | null = null;
      const near = (y: number) => cb.current.lines.find((l) => l.drag && Math.abs((series.priceToCoordinate(l.price) ?? -99) - y) < 7);
      const yOf = (e: MouseEvent) => e.clientY - el.getBoundingClientRect().top;
      const down = (e: MouseEvent) => {
        const l = near(yOf(e));
        if (l) { drag = l.id; chart.applyOptions({ handleScroll: false, handleScale: false }); e.preventDefault(); return; }
        if (cb.current.tool === 'hline') { const p = series.coordinateToPrice(yOf(e)); if (p) cb.current.onPlace(+p.toFixed(digits)); }
      };
      const moveH = (e: MouseEvent) => {
        if (!drag) { el.style.cursor = near(yOf(e)) ? 'ns-resize' : cb.current.tool === 'hline' ? 'crosshair' : ''; return; }
        const p = series.coordinateToPrice(yOf(e)); const pl = api.current?.lines.get(drag); if (p && pl) pl.applyOptions({ price: +p.toFixed(digits) });
      };
      const up = (e: MouseEvent) => {
        if (!drag) return; const id = drag; drag = null; chart.applyOptions({ handleScroll: true, handleScale: true });
        const p = series.coordinateToPrice(yOf(e)); if (p) cb.current.onDrag(id, +p.toFixed(digits));
      };
      el.addEventListener('mousedown', down, true); window.addEventListener('mousemove', moveH); window.addEventListener('mouseup', up);
      (api.current as any).off = () => { mo.disconnect(); el.removeEventListener('mousedown', down, true); window.removeEventListener('mousemove', moveH); window.removeEventListener('mouseup', up); };
      setTick((x) => x + 1);
    }).catch((e) => setErr(String(e?.message || e)));
    return () => { dead = true; ro?.disconnect(); (api.current as any)?.off?.(); api.current?.chart.remove(); api.current = null; };
  }, [digits]);

  // Bars: full reset when the dataset, timeframe or jump changes; otherwise update the last bar.
  useEffect(() => {
    const a = api.current; if (!a || !bars.length) return;
    const data = bars.map((b) => ({ time: b.t, open: b.o, high: b.h, low: b.l, close: b.c }));
    if (last.current.reset !== reset) { a.series.setData(data); a.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, data.length - 120), to: data.length + 10 }); }
    else if (bars.length >= last.current.n - 1) { const n = last.current.n; for (let i = Math.max(0, n - 1); i < data.length; i++) a.series.update(data[i]); }
    else a.series.setData(data);
    last.current = { reset, n: bars.length };
  }, [bars, reset, tick]);

  useEffect(() => {
    const a = api.current; if (!a) return;
    const want = new Set(lines.map((l) => l.id));
    a.lines.forEach((pl, id) => { if (!want.has(id)) { a.series.removePriceLine(pl); a.lines.delete(id); } });
    for (const l of lines) {
      const o = { price: l.price, color: l.color, lineWidth: l.dashed ? 1 : 2, lineStyle: l.dashed ? 2 : 0, axisLabelVisible: true, title: l.title };
      const pl = a.lines.get(l.id); if (pl) pl.applyOptions(o); else a.lines.set(l.id, a.series.createPriceLine(o));
    }
  }, [lines, tick]);
  useEffect(() => { api.current?.series.setMarkers([...markers].sort((x, y) => x.time - y.time)); }, [markers, tick]);

  return <div className="btchart" ref={box}>{err && <div className="btchart-err">The chart could not load. Check your connection and reload.</div>}</div>;
}
