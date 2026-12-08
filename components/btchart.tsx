'use client';
// Replay chart: TradingView Lightweight Charts™ (Apache-2.0, loaded from a CDN with the TradingView attribution logo on),
// plus our own drawing layer (SVG) for trend lines, rays, horizontal/vertical lines, rectangles, Fibonacci, long/short
// position tools, text, brush and a measure tool. Stop, target and order lines can be dragged.
import { MutableRefObject, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { Bar } from '@/lib/backtest';
import {
  COLORS, DEFAULT_COLOR, Drawing, FIB, FIB_COLORS, INDICATORS, Pt, Tool, TWO_POINT, XY, hit, lToT, moveAll, moveHandle, movingAvg, positionInfo, positionTool, tToL,
} from '@/lib/btdraw';

const SRC = 'https://cdn.jsdelivr.net/npm/lightweight-charts@4.2.0/dist/lightweight-charts.standalone.production.js';
let loading: Promise<any> | null = null;
function lib(): Promise<any> {
  const w = window as any; if (w.LightweightCharts) return Promise.resolve(w.LightweightCharts);
  if (!loading) loading = new Promise((res, rej) => { const s = document.createElement('script'); s.src = SRC; s.async = true; s.onload = () => res(w.LightweightCharts); s.onerror = () => { loading = null; rej(new Error('Chart failed to load')); }; document.head.appendChild(s); });
  return loading;
}

export type BtLine = { id: string; price: number; color: string; title: string; drag?: boolean; dashed?: boolean };
export type BtMarker = { time: number; position: 'aboveBar' | 'belowBar'; color: string; shape: 'arrowUp' | 'arrowDown' | 'circle'; text: string };
export type ChartType = 'candles' | 'hollow' | 'bars' | 'line' | 'area';
export type ChartApi = { shot: (name: string) => void; fit: () => void };
const UP = '#089981', DOWN = '#f23645';
const rid = () => Math.random().toString(36).slice(2, 10);

type Props = {
  bars: Bar[]; reset: string; sec: number; lines: BtLine[]; markers: BtMarker[]; digits: number; pip: number; title: string; ctype: ChartType; inds: string[];
  tool: Tool; setTool: (t: Tool) => void; magnet: boolean; locked: boolean; hidden: boolean;
  drawings: Drawing[]; onDrawings: (d: Drawing[]) => void; onDrag: (id: string, price: number) => void; onTradeTool: (d: Drawing) => void;
  apiRef: MutableRefObject<ChartApi | null>; children?: ReactNode;
};

export function BtChart(P: Props) {
  const { bars, reset, sec, lines, markers, digits, ctype, inds } = P;
  const wrap = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const api = useRef<{ chart: any; series: any; lines: Map<string, any>; ind: Map<string, { s: any; n: number }> } | null>(null);
  const [err, setErr] = useState(''), [tick, setTick] = useState(0), [view, setView] = useState(0);
  const last = useRef({ reset: '', n: 0 });
  const [legend, setLegend] = useState<Bar | null>(null);
  const [sel, setSel] = useState<string | null>(null), [live, setLive] = useState<Drawing | null>(null), [draft, setDraft] = useState<Drawing | null>(null);
  const [measure, setMeasure] = useState<{ a: Pt; b: Pt; done: boolean } | null>(null), [edit, setEdit] = useState<string | null>(null);
  const S = useRef(P); S.current = P;
  const st = useRef({ draft, sel, measure, live }); st.current = { draft, sel, measure, live };

  // ===== Chart =====
  useEffect(() => {
    let dead = false;
    lib().then((LC) => {
      if (dead || !box.current) return;
      const css = (v: string) => { const e = document.createElement('i'); e.style.color = `var(${v})`; box.current!.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c || '#888'; };
      const chart = LC.createChart(box.current, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: css('--mute'), fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, attributionLogo: true },
        grid: { vertLines: { color: css('--line') }, horzLines: { color: css('--line') } }, rightPriceScale: { borderColor: css('--line'), scaleMargins: { top: 0.12, bottom: 0.08 } },
        timeScale: { borderColor: css('--line'), timeVisible: true, rightOffset: 12, barSpacing: 8 }, crosshair: { mode: 0 } });
      const theme = () => chart.applyOptions({ layout: { textColor: css('--mute') }, grid: { vertLines: { color: css('--line') }, horzLines: { color: css('--line') } }, rightPriceScale: { borderColor: css('--line') }, timeScale: { borderColor: css('--line') } });
      const mo = new MutationObserver(() => requestAnimationFrame(theme)); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
      const pf = { type: 'price', precision: digits, minMove: 1 / 10 ** digits };
      const series = ctype === 'bars' ? chart.addBarSeries({ upColor: UP, downColor: DOWN, priceFormat: pf })
        : ctype === 'line' ? chart.addLineSeries({ color: '#2962ff', lineWidth: 2, priceFormat: pf })
        : ctype === 'area' ? chart.addAreaSeries({ lineColor: '#2962ff', topColor: 'rgba(41,98,255,.28)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2, priceFormat: pf })
        : chart.addCandlestickSeries({ upColor: ctype === 'hollow' ? 'rgba(0,0,0,0)' : UP, downColor: DOWN, borderVisible: ctype === 'hollow', borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, priceFormat: pf });
      api.current = { chart, series, lines: new Map(), ind: new Map() }; last.current = { reset: '', n: 0 }; setErr('');
      const bump = () => setView((v) => v + 1);
      chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
      chart.subscribeCrosshairMove((p: any) => { if (!p?.time) { setLegend(null); return; } const b = S.current.bars, i = Math.round(tToL(b, p.time, S.current.sec)); setLegend(b[i] || null); });
      const ro = new ResizeObserver(bump); ro.observe(box.current);
      (api.current as any).off = () => { mo.disconnect(); ro.disconnect(); };
      setTick((x) => x + 1);
    }).catch((e) => setErr(String(e?.message || e)));
    return () => { dead = true; (api.current as any)?.off?.(); api.current?.chart.remove(); api.current = null; };
  }, [digits, ctype]);

  const toData = (b: Bar) => (ctype === 'line' || ctype === 'area' ? { time: b.t, value: b.c } : { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c });
  useEffect(() => {
    const a = api.current; if (!a || !bars.length) return;
    const same = last.current.reset === reset;
    if (!same) { a.series.setData(bars.map(toData)); a.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, bars.length - 130), to: bars.length + 12 }); }
    else if (bars.length >= last.current.n - 1) { for (let i = Math.max(0, last.current.n - 1); i < bars.length; i++) a.series.update(toData(bars[i])); }
    else a.series.setData(bars.map(toData));
    last.current = { reset, n: bars.length };
    // Moving averages.
    const want = new Set(inds);
    a.ind.forEach((v, id) => { if (!want.has(id)) { a.chart.removeSeries(v.s); a.ind.delete(id); } });
    for (const ind of INDICATORS) {
      if (!want.has(ind.id)) continue;
      let e = a.ind.get(ind.id); if (!e) { e = { s: a.chart.addLineSeries({ color: ind.color, lineWidth: 1.5, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }), n: -1 }; a.ind.set(ind.id, e); }
      const d = movingAvg(bars, ind.len, ind.ema);
      if (same && e.n >= 0 && d.length >= e.n && d.length - e.n < 5) d.slice(Math.max(0, e.n - 1)).forEach((x) => e!.s.update(x)); else e.s.setData(d);
      e.n = d.length;
    }
    setView((v) => v + 1);
  }, [bars, reset, tick, inds.join()]); // eslint-disable-line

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

  // ===== Coordinates =====
  const pane = () => { const a = api.current, el = wrap.current; if (!a || !el) return { w: 0, h: 0 }; return { w: a.chart.timeScale().width(), h: el.clientHeight - a.chart.timeScale().height() }; };
  const X = (t: number) => api.current?.chart.timeScale().logicalToCoordinate(tToL(S.current.bars, t, S.current.sec)) ?? -9999;
  const Y = (p: number) => api.current?.series.priceToCoordinate(p) ?? -9999;
  const toPt = (x: number, y: number, snap = false, exact = false): Pt | null => {
    const a = api.current; if (!a) return null;
    const L = a.chart.timeScale().coordinateToLogical(x), p = a.series.coordinateToPrice(y); if (L === null || p === null) return null;
    const b = S.current.bars; let t = lToT(b, L, S.current.sec), price = p;
    if (exact) { const i = Math.floor(L); t = i >= 0 && i < b.length - 1 ? b[i].t + (L - i) * (b[i + 1].t - b[i].t) : lToT(b, i, S.current.sec) + (L - i) * S.current.sec; }
    if (snap && S.current.magnet) { const bar = b[Math.round(L)]; if (bar) { const best = [bar.o, bar.h, bar.l, bar.c].sort((u, v) => Math.abs(Y(u) - y) - Math.abs(Y(v) - y))[0]; if (Math.abs(Y(best) - y) < 30) price = best; } }
    return { t, p: +price.toFixed(S.current.digits + 1) };
  };
  const scr = (d: Drawing): XY[] => d.pts.map((q) => ({ x: X(q.t), y: Y(q.p) }));

  // ===== Pointer =====
  useEffect(() => {
    const el = wrap.current; if (!el) return;
    type Drag = { kind: 'line'; id: string } | { kind: 'shape'; d: Drawing; h: 'body' | number; at: { L: number; p: number } } | { kind: 'brush'; d: Drawing } | { kind: 'place'; down: XY };
    let drag: Drag | null = null, handled = false;
    const pos = (e: PointerEvent | MouseEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    const inPane = (q: XY) => { const p = pane(); return q.x >= 0 && q.x <= p.w && q.y >= 0 && q.y <= p.h; };
    const lock = (on: boolean) => api.current?.chart.applyOptions({ handleScroll: !on, handleScale: !on });
    const cursor = (c: string) => { el.dataset.cur = c; };
    const commit = (list: Drawing[]) => S.current.onDrawings(list);
    const finish = (d: Drawing) => { commit([...S.current.drawings, d]); setDraft(null); setSel(d.id); S.current.setTool('cross'); };
    const lineNear = (y: number) => S.current.lines.find((l) => l.drag && Math.abs(Y(l.price) - y) < 6);
    const shapeAt = (q: XY) => {
      if (S.current.hidden) return null;
      const w = pane().w, list = S.current.drawings;
      for (let i = list.length - 1; i >= 0; i--) { const h = hit(list[i], scr(list[i]), q.x, q.y, w); if (h !== null) return { d: list[i], h }; }
      return null;
    };

    const down = (e: PointerEvent) => {
      handled = false;
      if ((e.target as HTMLElement).closest('.btdtb,.btdtext,.btlegend') || e.button !== 0) return;
      const q = pos(e); if (!inPane(q)) return;
      const T = S.current.tool, s = st.current;
      const stop = () => { handled = true; e.stopPropagation(); e.preventDefault(); lock(true); };
      if (T === 'measure') {
        stop(); const p = toPt(q.x, q.y, false, true); if (!p) return;
        if (!s.measure || s.measure.done) { setMeasure({ a: p, b: p, done: false }); drag = { kind: 'place', down: q }; } else setMeasure({ ...s.measure, b: p, done: true });
        return;
      }
      if (T !== 'cross') {
        stop(); const p = toPt(q.x, q.y, true); if (!p) return;
        const base = { id: rid(), kind: T, color: DEFAULT_COLOR[T], pts: [p] } as Drawing;
        if (s.draft && TWO_POINT.includes(T)) { finish({ ...s.draft, pts: [s.draft.pts[0], p] }); return; }
        if (TWO_POINT.includes(T)) { setDraft({ ...base, pts: [p, p] }); drag = { kind: 'place', down: q }; return; }
        if (T === 'brush') { const d = { ...base, pts: [toPt(q.x, q.y, false, true)!] }; setDraft(d); drag = { kind: 'brush', d }; return; }
        if (T === 'long' || T === 'short') { const a = api.current!, top = a.series.coordinateToPrice(0), bot = a.series.coordinateToPrice(pane().h); finish(positionTool(T, p, Math.abs(top - bot), S.current.sec, base.id)); return; }
        if (T === 'text') { finish({ ...base, text: '' }); setEdit(base.id); return; }
        finish(base); return; // hline, hray, vline
      }
      // Cursor: price lines first, then drawings.
      const l = lineNear(q.y); if (l) { stop(); drag = { kind: 'line', id: l.id }; return; }
      const sh = shapeAt(q);
      if (sh) {
        setSel(sh.d.id);
        if (S.current.locked) return;
        stop(); const L = api.current!.chart.timeScale().coordinateToLogical(q.x), p = api.current!.series.coordinateToPrice(q.y);
        drag = { kind: 'shape', d: sh.d, h: sh.h, at: { L, p } }; return;
      }
      setSel(null); if (s.measure?.done) setMeasure(null);
    };
    const swallow = (e: Event) => { if (handled) { e.stopPropagation(); e.preventDefault(); } };
    const move = (e: PointerEvent) => {
      const q = pos(e), s = st.current;
      if (e.buttons && !drag) requestAnimationFrame(() => setView((v) => v + 1));
      if (!drag) {
        const T = S.current.tool;
        if (T === 'measure' && s.measure && !s.measure.done) { const p = toPt(q.x, q.y, false, true); if (p) setMeasure({ ...s.measure, b: p }); }
        if (s.draft && TWO_POINT.includes(s.draft.kind)) { const p = toPt(q.x, q.y, true); if (p) setDraft({ ...s.draft, pts: [s.draft.pts[0], p] }); }
        if (!inPane(q)) { cursor(''); return; }
        if (T !== 'cross') { cursor('cross'); return; }
        if (lineNear(q.y)) { cursor('ns'); return; }
        const sh = shapeAt(q); cursor(sh ? (sh.h === 'body' ? (S.current.locked ? 'pointer' : 'move') : 'grab') : ''); return;
      }
      if (drag.kind === 'line') { const pl = api.current?.lines.get(drag.id), p = api.current?.series.coordinateToPrice(q.y); if (pl && p) pl.applyOptions({ price: +p.toFixed(S.current.digits) }); return; }
      if (drag.kind === 'place') {
        const T = S.current.tool, p = toPt(q.x, q.y, T !== 'measure', T === 'measure'); if (!p) return;
        if (T === 'measure' && s.measure) setMeasure({ ...s.measure, b: p }); else if (s.draft) setDraft({ ...s.draft, pts: [s.draft.pts[0], p] });
        return;
      }
      if (drag.kind === 'brush') { const p = toPt(q.x, q.y, false, true), lastP = drag.d.pts[drag.d.pts.length - 1]; if (p && Math.hypot(X(p.t) - X(lastP.t), Y(p.p) - Y(lastP.p)) > 3 && drag.d.pts.length < 400) { drag.d = { ...drag.d, pts: [...drag.d.pts, p] }; setDraft(drag.d); } return; }
      if (drag.kind === 'shape') {
        const a = api.current!, L = a.chart.timeScale().coordinateToLogical(q.x), p = a.series.coordinateToPrice(q.y); if (L === null || p === null) return;
        if (drag.h === 'body') { const dl = Math.round(L - drag.at.L); setLive(moveAll(drag.d, drag.d.kind === 'hline' ? 0 : dl * S.current.sec, drag.d.kind === 'vline' ? 0 : p - drag.at.p)); }
        else { const np = toPt(q.x, q.y, true); if (np) setLive(moveHandle(drag.d, drag.h, np)); }
      }
    };
    const up = (e: PointerEvent) => {
      const s = st.current, q = pos(e), d0 = drag; drag = null;
      if (handled) lock(false);
      if (!d0) return;
      if (d0.kind === 'line') { const p = api.current?.series.coordinateToPrice(q.y); if (p) S.current.onDrag(d0.id, +p.toFixed(S.current.digits)); return; }
      if (d0.kind === 'place') {
        const moved = Math.hypot(q.x - d0.down.x, q.y - d0.down.y) > 6;
        if (S.current.tool === 'measure') { if (moved && s.measure) setMeasure({ ...s.measure, done: true }); return; }
        if (moved && s.draft) finish(s.draft);
        return;
      }
      if (d0.kind === 'brush') { if (d0.d.pts.length > 1) finish(d0.d); else setDraft(null); return; }
      if (d0.kind === 'shape' && s.live) { const lv = s.live; commit(S.current.drawings.map((x) => (x.id === lv.id ? lv : x))); setLive(null); }
    };
    const dbl = (e: MouseEvent) => { const sh = shapeAt(pos(e)); if (sh?.d.kind === 'text' && !S.current.locked) { setEdit(sh.d.id); e.stopPropagation(); } };
    const wheel = () => requestAnimationFrame(() => setView((v) => v + 1));
    el.addEventListener('pointerdown', down, true); el.addEventListener('mousedown', swallow, true); el.addEventListener('touchstart', swallow, { capture: true, passive: false } as any);
    el.addEventListener('dblclick', dbl); el.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    return () => { el.removeEventListener('pointerdown', down, true); el.removeEventListener('mousedown', swallow, true); el.removeEventListener('touchstart', swallow, true); el.removeEventListener('dblclick', dbl); el.removeEventListener('wheel', wheel); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [tick]); // eslint-disable-line

  // Keys: Delete removes the selected drawing, Escape cancels.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]')) return;
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !P.locked) { e.preventDefault(); P.onDrawings(P.drawings.filter((d) => d.id !== sel)); setSel(null); }
      if (e.key === 'Escape') { setDraft(null); setMeasure(null); setSel(null); P.setTool('cross'); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => { if (P.tool !== 'measure') setMeasure(null); if (P.tool === 'cross') setDraft(null); }, [P.tool]);
  useEffect(() => { if (sel && !P.drawings.some((d) => d.id === sel)) setSel(null); }, [P.drawings, sel]);

  // Screenshot and reset view.
  P.apiRef.current = {
    fit: () => { const a = api.current; if (!a) return; a.chart.priceScale('right').applyOptions({ autoScale: true }); a.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, bars.length - 130), to: bars.length + 12 }); },
    shot: (name) => {
      const a = api.current; if (!a) return;
      const c: HTMLCanvasElement = a.chart.takeScreenshot(), ctx = c.getContext('2d')!, k = c.width / (wrap.current?.clientWidth || c.width);
      const done = () => { ctx.save(); ctx.scale(k, k); ctx.font = '600 14px Inter, system-ui, sans-serif'; ctx.fillStyle = getComputedStyle(document.body).color; ctx.fillText(P.title, 12, 22); ctx.restore(); c.toBlob((b) => { if (!b) return; const u = URL.createObjectURL(b), l = document.createElement('a'); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 2000); }); };
      if (!svg.current || P.hidden) { done(); return; }
      const img = new Image(); img.onload = () => { ctx.drawImage(img, 0, 0, svg.current!.clientWidth * k, svg.current!.clientHeight * k); done(); }; img.onerror = done;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(svg.current));
    },
  };

  // ===== Render =====
  const pn = pane();
  const all = useMemo(() => { const l = P.drawings.map((d) => (live && d.id === live.id ? live : d)); return draft ? [...l, draft] : l; }, [P.drawings, live, draft]);
  const fmt = (p: number) => p.toFixed(digits);
  const selD = all.find((d) => d.id === sel);
  const lg = legend || bars[bars.length - 1], prev = lg ? bars[Math.round(tToL(bars, lg.t, sec)) - 1] : undefined, chg = lg && prev ? lg.c - prev.c : 0;

  const shape = (d: Drawing) => {
    const s = scr(d), [a, b] = s, c = d.color, on = d.id === sel, W = pn.w;
    const handles = on ? s.map((q, i) => <circle key={i} cx={q.x} cy={q.y} r={5} fill="#fff" stroke={c} strokeWidth={1.5} />) : null;
    switch (d.kind) {
      case 'trend': case 'arrow': return <g key={d.id}>{d.kind === 'arrow' && <defs><marker id={`ah-${d.id}`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={c} /></marker></defs>}
        <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeWidth={2} markerEnd={d.kind === 'arrow' ? `url(#ah-${d.id})` : undefined} />{handles}</g>;
      case 'ray': { const dx = b.x - a.x, dy = b.y - a.y, k = 4000 / (Math.hypot(dx, dy) || 1); return <g key={d.id}><line x1={a.x} y1={a.y} x2={a.x + dx * k} y2={a.y + dy * k} stroke={c} strokeWidth={2} />{handles}</g>; }
      case 'hline': return <g key={d.id}><line x1={0} x2={W} y1={a.y} y2={a.y} stroke={c} strokeWidth={on ? 2 : 1.5} /><text x={W - 6} y={a.y - 5} textAnchor="end" fill={c} fontSize="11" fontWeight="600">{fmt(d.pts[0].p)}</text></g>;
      case 'hray': return <g key={d.id}><line x1={a.x} x2={W} y1={a.y} y2={a.y} stroke={c} strokeWidth={1.5} /><text x={W - 6} y={a.y - 5} textAnchor="end" fill={c} fontSize="11" fontWeight="600">{fmt(d.pts[0].p)}</text>{handles}</g>;
      case 'vline': return <g key={d.id}><line x1={a.x} x2={a.x} y1={0} y2={pn.h} stroke={c} strokeWidth={on ? 2 : 1.5} /></g>;
      case 'rect': return <g key={d.id}><rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill={c} fillOpacity={0.14} stroke={c} strokeWidth={1.5} />{handles}</g>;
      case 'fib': {
        const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), [p1, p2] = [d.pts[0].p, d.pts[1].p];
        return <g key={d.id}><line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={c} strokeDasharray="4 4" />
          {FIB.map((lv, i) => { const pr = p2 + (p1 - p2) * lv, y = Y(pr), ny = i < FIB.length - 1 ? Y(p2 + (p1 - p2) * FIB[i + 1]) : y;
            return <g key={lv}>{i < FIB.length - 1 && <rect x={x1} width={x2 - x1} y={Math.min(y, ny)} height={Math.abs(ny - y)} fill={FIB_COLORS[i + 1]} fillOpacity={0.08} />}
              <line x1={x1} x2={x2} y1={y} y2={y} stroke={FIB_COLORS[i]} strokeWidth={1} /><text x={x1 - 4} y={y + 4} textAnchor="end" fill={FIB_COLORS[i]} fontSize="11">{lv} ({fmt(pr)})</text></g>; })}{handles}</g>;
      }
      case 'long': case 'short': {
        const [e, sl, tp] = s, x1 = e.x, x2 = Math.max(e.x + 10, sl.x), inf = positionInfo(d, P.pip), w = x2 - x1;
        return <g key={d.id}><rect x={x1} width={w} y={Math.min(e.y, tp.y)} height={Math.abs(tp.y - e.y)} fill={UP} fillOpacity={0.18} /><rect x={x1} width={w} y={Math.min(e.y, sl.y)} height={Math.abs(sl.y - e.y)} fill={DOWN} fillOpacity={0.18} />
          <line x1={x1} x2={x2} y1={e.y} y2={e.y} stroke="#787b86" strokeWidth={1} />
          <text x={x1 + w / 2} y={tp.y + (tp.y < e.y ? -6 : 14)} textAnchor="middle" fontSize="11" fontWeight="600" fill={UP}>Target {fmt(inf.target)} ({inf.rewardPips.toFixed(1)} pips)</text>
          <text x={x1 + w / 2} y={sl.y + (sl.y > e.y ? 14 : -6)} textAnchor="middle" fontSize="11" fontWeight="600" fill={DOWN}>Stop {fmt(inf.stop)} ({inf.riskPips.toFixed(1)} pips)</text>
          <text x={x1 + w / 2} y={e.y + (d.kind === 'long' ? 14 : -6)} textAnchor="middle" fontSize="11" fontWeight="700" fill="#787b86">R:R {inf.rr.toFixed(2)}</text>{handles}</g>;
      }
      case 'text': return <g key={d.id}>{edit !== d.id && <text x={a.x} y={a.y} fill={c} fontSize="15" fontWeight="600">{d.text || 'Text'}</text>}{on && edit !== d.id && <rect x={a.x - 4} y={a.y - 18} width={Math.max(40, (d.text || 'Text').length * 8.5) + 8} height={24} fill="none" stroke={c} strokeDasharray="3 3" />}</g>;
      case 'brush': return <g key={d.id}><polyline points={s.map((q) => `${q.x},${q.y}`).join(' ')} fill="none" stroke={c} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />{on && <circle cx={a.x} cy={a.y} r={4} fill={c} />}</g>;
    }
  };

  const ms = measure && (() => {
    const a = { x: X(measure.a.t), y: Y(measure.a.p) }, b = { x: X(measure.b.t), y: Y(measure.b.p) }, dp = measure.b.p - measure.a.p, up = dp >= 0, col = up ? '#2962ff' : DOWN;
    const nb = Math.round(tToL(bars, measure.b.t, sec) - tToL(bars, measure.a.t, sec)), mins = Math.round(Math.abs(measure.b.t - measure.a.t) / 60);
    const span = mins >= 1440 ? `${(mins / 1440).toFixed(1)}d` : mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
    return { box: <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill={col} fillOpacity={0.15} />,
      label: <div className="btmeasure" style={{ background: col, left: (a.x + b.x) / 2, top: up ? Math.min(a.y, b.y) - 8 : Math.max(a.y, b.y) + 8, transform: `translate(-50%, ${up ? '-100%' : '0'})` }}>{dp >= 0 ? '+' : ''}{fmt(dp)} ({((dp / measure.a.p) * 100).toFixed(2)}%) · {(dp / P.pip).toFixed(1)} pips<br />{nb} bars, {span}</div> };
  })();

  // Floating toolbar for the selected drawing.
  const tb = selD && !draft && !edit && (() => { const s = scr(selD), ys = s.map((q) => q.y), xs = s.map((q) => q.x); return { x: Math.min(Math.max(8, (Math.min(...xs) + Math.max(...xs)) / 2 - 120), Math.max(8, pn.w - 300)), y: Math.max(56, Math.min(...ys) - 50) }; })();

  void view;
  return (<div className="btcw" ref={wrap}>
    <div className="btchart" ref={box} />
    {err && <div className="btchart-err">The chart could not load. Check your connection and reload.</div>}
    <svg ref={svg} className="btsvg" width={pn.w} height={Math.max(0, pn.h)} xmlns="http://www.w3.org/2000/svg" fontFamily="Inter, system-ui, sans-serif" style={{ width: pn.w, height: Math.max(0, pn.h), display: P.hidden && !draft ? 'none' : undefined }}>
      {all.map(shape)}{ms?.box}
    </svg>
    {ms?.label}
    <div className="btlegend">
      <div className="btlg1"><b>{P.title}</b>{lg && <span className="btohlc"><i>O</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.o)}</span><i>H</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.h)}</span><i>L</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.l)}</span><i>C</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.c)}</span><span className={chg >= 0 ? 'pos' : 'neg'}>{chg >= 0 ? '+' : ''}{fmt(chg)} ({prev ? ((chg / prev.c) * 100).toFixed(2) : '0.00'}%)</span></span>}</div>
      {inds.length > 0 && <div className="btlginds">{INDICATORS.filter((x) => inds.includes(x.id)).map((x) => <span key={x.id} style={{ color: x.color }}>{x.name}</span>)}</div>}
      {P.children}
    </div>
    {tb && selD && <div className="btdtb" style={{ left: tb.x, top: tb.y }}>
      {COLORS.map((c) => <button key={c} title="Colour" aria-label="Colour" className={'sw' + (selD.color === c ? ' on' : '')} style={{ background: c }} onClick={() => P.onDrawings(P.drawings.map((d) => (d.id === selD.id ? { ...d, color: c } : d)))} />)}
      {selD.kind === 'text' && <button title="Edit text" onClick={() => setEdit(selD.id)}>Aa</button>}
      {(selD.kind === 'long' || selD.kind === 'short') && <button className="pri" title="Place this trade" onClick={() => P.onTradeTool(selD)}>Place order</button>}
      <button title="Delete (Del)" aria-label="Delete drawing" onClick={() => { P.onDrawings(P.drawings.filter((d) => d.id !== selD.id)); setSel(null); }}>🗑</button>
    </div>}
    {edit && (() => { const d = P.drawings.find((x) => x.id === edit); if (!d) return null; const s = scr(d)[0];
      return <input className="btdtext" autoFocus defaultValue={d.text || ''} placeholder="Type, then Enter" style={{ left: s.x - 4, top: s.y - 22, color: d.color }}
        onBlur={(e) => { const v = e.target.value.trim(); S.current.onDrawings(v ? S.current.drawings.map((x) => (x.id === edit ? { ...x, text: v.slice(0, 200) } : x)) : S.current.drawings.filter((x) => x.id !== edit)); setEdit(null); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur(); }} />; })()}
  </div>);
}
