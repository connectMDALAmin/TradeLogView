'use client';
// Replay chart: TradingView Lightweight Charts™ (Apache-2.0, loaded from a CDN with the TradingView attribution logo on),
// plus our own drawing layer (SVG) for trend lines, rays, horizontal/vertical lines, rectangles, Fibonacci, long/short
// position tools, text, brush and a measure tool. Stop, target and order lines can be dragged.
import { MutableRefObject, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import type { Bar } from '@/lib/backtest';
import { DrawToolbar } from '@/components/btdtb';
import { ChartCfg, fmtTime, lum, tickLabel } from '@/components/btsettings';
import {
  CURSORS, Cursor, DASH, DEFAULT_COLOR, Drawing, FIB, FIB_COLORS, FIB_EXT, FIB_TIME, INDICATORS, NPTS, Pt, Tool, XY, channelOffset, handles, hit, lToT, moveAll, moveHandle, movingAvg, positionInfo, positionTool, regression, tToL,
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
export type CtxAction = 'alert' | 'buy' | 'sell' | 'order' | 'tree' | 'removeAll' | 'settings';
let clip: Drawing | null = null; // copied drawing (Ctrl+C / Ctrl+V)
const UP = '#089981', DOWN = '#f23645';
const rid = () => Math.random().toString(36).slice(2, 10);

type Props = {
  bars: Bar[]; reset: string; sec: number; lines: BtLine[]; markers: BtMarker[]; digits: number; pip: number; title: string; ctype: ChartType; inds: string[];
  tool: Tool; cursorTool: Cursor; setTool: (t: Tool) => void; contract: number; posLots: number; magnet: boolean; locked: boolean; hidden: boolean;
  drawings: Drawing[]; onDrawings: (d: Drawing[]) => void; onDrag: (id: string, price: number) => void; onTradeTool: (d: Drawing) => void;
  apiRef: MutableRefObject<ChartApi | null>; children?: ReactNode;
  fade?: number; selecting?: boolean; onSelectBar?: (t: number) => void; keepView?: string;
  cfg: ChartCfg; symbol: string; wm: string; bid: number; ask: number; onContext: (a: CtxAction, price: number) => void;
};

export function BtChart(P: Props) {
  const { bars, reset, sec, lines, markers, digits, ctype, inds } = P;
  const wrap = useRef<HTMLDivElement>(null), box = useRef<HTMLDivElement>(null), svg = useRef<SVGSVGElement>(null);
  const api = useRef<{ chart: any; series: any; lines: Map<string, any>; ind: Map<string, { s: any; n: number }> } | null>(null);
  const [err, setErr] = useState(''), [tick, setTick] = useState(0), [view, setView] = useState(0);
  const last = useRef({ reset: '', n: 0, pc: false, fade: -1, kv: '' });
  const [selX, setSelX] = useState<number | null>(null);
  const cssRef = useRef<(v: string) => string>(() => '#888'), applyRef = useRef<() => void>(() => {});
  const [ctx, setCtx] = useState<{ x: number; y: number; p: number; t: number } | null>(null), mouse = useRef<{ p: number; t: number } | null>(null);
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
      const css = (v: string) => { if (!box.current) return '#888'; const e = document.createElement('i'); e.style.color = `var(${v})`; box.current.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c || '#888'; };
      const chart = LC.createChart(box.current, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: css('--mute'), fontFamily: 'Inter, system-ui, sans-serif', fontSize: 12, attributionLogo: true },
        grid: { vertLines: { color: css('--line') }, horzLines: { color: css('--line') } }, rightPriceScale: { borderColor: css('--line'), scaleMargins: { top: 0.12, bottom: 0.08 } },
        timeScale: { borderColor: css('--line'), timeVisible: true, rightOffset: 12, barSpacing: 8 }, crosshair: { mode: 0 } });
      cssRef.current = css;
      const mo = new MutationObserver(() => requestAnimationFrame(() => applyRef.current())); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
      const pf = { type: 'price', precision: digits, minMove: 1 / 10 ** digits };
      const series = ctype === 'bars' ? chart.addBarSeries({ upColor: UP, downColor: DOWN, priceFormat: pf })
        : ctype === 'line' ? chart.addLineSeries({ color: '#2962ff', lineWidth: 2, priceFormat: pf })
        : ctype === 'area' ? chart.addAreaSeries({ lineColor: '#2962ff', topColor: 'rgba(41,98,255,.28)', bottomColor: 'rgba(41,98,255,0)', lineWidth: 2, priceFormat: pf })
        : chart.addCandlestickSeries({ upColor: ctype === 'hollow' ? 'rgba(0,0,0,0)' : UP, downColor: DOWN, borderVisible: ctype === 'hollow', borderUpColor: UP, borderDownColor: DOWN, wickUpColor: UP, wickDownColor: DOWN, priceFormat: pf });
      api.current = { chart, series, lines: new Map(), ind: new Map() }; last.current = { reset: '', n: 0, pc: false, fade: -1, kv: '' }; setErr('');
      const bump = () => setView((v) => v + 1);
      chart.timeScale().subscribeVisibleLogicalRangeChange(bump);
      chart.subscribeCrosshairMove((p: any) => { if (!p?.time) { setLegend(null); return; } const b = S.current.bars, i = Math.round(tToL(b, p.time, S.current.sec)); setLegend(b[i] || null); });
      const ro = new ResizeObserver(bump); ro.observe(box.current);
      (api.current as any).off = () => { mo.disconnect(); ro.disconnect(); };
      setTick((x) => x + 1);
    }).catch((e) => setErr(String(e?.message || e)));
    return () => { dead = true; (api.current as any)?.off?.(); api.current?.chart.remove(); api.current = null; };
  }, [digits, ctype]);

  // Chart settings → chart options (empty colours follow the light/dark theme).
  const cfg = P.cfg;
  applyRef.current = () => {
    const a = api.current; if (!a) return; const css = cssRef.current;
    // With a custom background, automatic text/grid/cursor colours follow its lightness instead of the app theme.
    const dark = cfg.bg ? lum(cfg.bg) < 0.35 : null;
    const auto = { text: dark === null ? css('--mute') : dark ? '#b2b5be' : '#5d606b', grid: dark === null ? css('--line') : dark ? 'rgba(255,255,255,0.07)' : 'rgba(19,23,34,0.07)', cross: dark === null ? css('--mute') : dark ? '#9598a1' : '#787b86', border: dark === null ? css('--line') : dark ? 'rgba(255,255,255,0.12)' : 'rgba(19,23,34,0.12)' };
    const ls = { dash: 3, solid: 0, dot: 1 }[cfg.crossStyle], cross = { color: cfg.crossColor || auto.cross, style: ls, width: 1 };
    const tz = (t: number, type: number) => tickLabel(t, type, cfg);
    a.chart.applyOptions({
      layout: { background: { type: 'solid', color: cfg.bg || 'transparent' }, textColor: cfg.textColor || auto.text, fontSize: cfg.fontSize },
      grid: { vertLines: { visible: cfg.vgrid, color: cfg.gridColor || auto.grid }, horzLines: { visible: cfg.hgrid, color: cfg.gridColor || auto.grid } },
      crosshair: { vertLine: cross, horzLine: cross },
      rightPriceScale: { borderColor: auto.border, scaleMargins: { top: cfg.mTop / 100, bottom: cfg.mBottom / 100 } },
      timeScale: { borderColor: auto.border, rightOffset: cfg.right, tickMarkFormatter: tz },
      localization: { timeFormatter: (t: number) => fmtTime(t, cfg) },
      watermark: { visible: cfg.watermark, text: P.wm, color: cfg.wmColor || 'rgba(120,123,134,0.13)', fontSize: 52, horzAlign: 'center', vertAlign: 'center' },
    });
    const prec = cfg.precision >= 0 ? cfg.precision : digits, pf = { type: 'price', precision: prec, minMove: 1 / 10 ** prec }, base = { lastValueVisible: cfg.lastLabel, priceLineVisible: cfg.lastLine, priceFormat: pf };
    const hollow = ctype === 'hollow', T = 'rgba(0,0,0,0)';
    if (ctype === 'candles' || hollow) a.series.applyOptions({ ...base, upColor: hollow || !cfg.body ? T : cfg.up, downColor: cfg.body ? cfg.down : T, borderVisible: cfg.borders || hollow, borderUpColor: cfg.borderUp, borderDownColor: cfg.borderDown, wickVisible: cfg.wick, wickUpColor: cfg.wickUp, wickDownColor: cfg.wickDown });
    else if (ctype === 'bars') a.series.applyOptions({ ...base, upColor: cfg.up, downColor: cfg.down });
    else a.series.applyOptions(base);
    setView((v) => v + 1);
  };
  useEffect(() => { applyRef.current(); }, [cfg, tick, P.wm]); // eslint-disable-line
  const fade = P.fade ?? -1, fc = (c: string) => (/^#[0-9a-f]{6}$/i.test(c) ? c + '4d' : c);
  const toData = (b: Bar, i = -1, arr: Bar[] = bars) => {
    const faded = fade >= 0 && i >= fade;
    if (ctype === 'line' || ctype === 'area') return faded ? { time: b.t, value: b.c, color: 'rgba(41,98,255,0.3)' } : { time: b.t, value: b.c };
    const o: any = { time: b.t, open: b.o, high: b.h, low: b.l, close: b.c };
    if (faded) { const up = b.c >= b.o; o.color = fc(up ? cfg.up : cfg.down); o.borderColor = fc(up ? cfg.borderUp : cfg.borderDown); o.wickColor = fc(up ? cfg.wickUp : cfg.wickDown); return o; }
    if (cfg.prevClose && i > 0) { const up = b.c >= arr[i - 1].c, col = up ? cfg.up : cfg.down; if (ctype === 'bars') o.color = col; else { o.color = ctype === 'hollow' && up ? 'rgba(0,0,0,0)' : col; o.borderColor = up ? cfg.borderUp : cfg.borderDown; o.wickColor = up ? cfg.wickUp : cfg.wickDown; } }
    return o;
  };
  useEffect(() => {
    const a = api.current; if (!a || !bars.length) return;
    const same = last.current.reset === reset && last.current.pc === cfg.prevClose && last.current.fade === fade && last.current.kv === (P.keepView || '');
    if (!same) {
      // Same account/timeframe/position (only the select mode or colours changed): keep the view where it is.
      const keep = last.current.reset === reset ? a.chart.timeScale().getVisibleLogicalRange() : null;
      a.series.setData(bars.map((b, i) => toData(b, i)));
      if (keep) a.chart.timeScale().setVisibleLogicalRange(keep); else a.chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, bars.length - 130), to: bars.length + 12 });
    }
    else if (bars.length >= last.current.n - 1) { for (let i = Math.max(0, last.current.n - 1); i < bars.length; i++) a.series.update(toData(bars[i], i)); }
    else a.series.setData(bars.map((b, i) => toData(b, i)));
    last.current = { reset, n: bars.length, pc: cfg.prevClose, fade, kv: P.keepView || '' };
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
  }, [bars, reset, tick, inds.join(), cfg.prevClose, fade, P.keepView]); // eslint-disable-line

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
    const finish = (d: Drawing) => { commit([...S.current.drawings, d]); setDraft(null); setSel(d.id); S.current.setTool(S.current.cursorTool); };
    // Multi-click placement: the draft's last point follows the mouse until enough points are fixed.
    const addPoint = (dr: Drawing, p: Pt) => { const pts = [...dr.pts]; pts[pts.length - 1] = p; if (pts.length >= NPTS[dr.kind]) finish({ ...dr, pts }); else setDraft({ ...dr, pts: [...pts, p] }); };
    const isCursor = (t: Tool) => (CURSORS as string[]).includes(t);
    const lineNear = (y: number) => S.current.lines.find((l) => l.drag && Math.abs(Y(l.price) - y) < 6);
    const shapeAt = (q: XY) => {
      if (S.current.hidden) return null;
      const w = pane().w, list = S.current.drawings;
      for (let i = list.length - 1; i >= 0; i--) { if (list[i].hidden) continue; const h = hit(list[i], scr(list[i]), q.x, q.y, w); if (h !== null) return { d: list[i], h }; }
      return null;
    };

    const down = (e: PointerEvent) => {
      handled = false;
      if ((e.target as Element | null)?.closest?.('.btdtb,.btdtext,.btlegend') || e.button !== 0) return;
      const q = pos(e); if (!inPane(q)) return;
      const T = S.current.tool, s = st.current;
      const stop = () => { handled = true; e.stopPropagation(); e.preventDefault(); lock(true); };
      if (S.current.selecting) {
        stop(); const L = api.current?.chart.timeScale().coordinateToLogical(q.x); const b = S.current.bars;
        if (L != null && b.length) { const i = Math.max(0, Math.min(b.length - 1, Math.round(L))); S.current.onSelectBar?.(b[i].t); }
        return;
      }
      if (T === 'measure') {
        stop(); const p = toPt(q.x, q.y, false, true); if (!p) return;
        if (!s.measure || s.measure.done) { setMeasure({ a: p, b: p, done: false }); drag = { kind: 'place', down: q }; } else setMeasure({ ...s.measure, b: p, done: true });
        return;
      }
      if (T === 'eraser') {
        stop(); const sh = shapeAt(q); if (sh && !S.current.locked && !sh.d.locked) commit(S.current.drawings.filter((x) => x.id !== sh.d.id));
        return;
      }
      if (!isCursor(T)) {
        stop(); const p = toPt(q.x, q.y, true); if (!p) return;
        const k = T as Drawing['kind'], base = { id: rid(), kind: k, color: DEFAULT_COLOR[k], pts: [p] } as Drawing;
        if (s.draft && s.draft.kind !== 'brush') { addPoint(s.draft, p); return; }
        if (NPTS[k] >= 2) { setDraft({ ...base, pts: [p, p] }); drag = { kind: 'place', down: q }; return; }
        if (k === 'brush') { const d = { ...base, pts: [toPt(q.x, q.y, false, true)!] }; setDraft(d); drag = { kind: 'brush', d }; return; }
        if (k === 'long' || k === 'short') { const a = api.current!, top = a.series.coordinateToPrice(0), bot = a.series.coordinateToPrice(pane().h); finish(positionTool(k, p, Math.abs(top - bot), S.current.sec, base.id, S.current.posLots)); return; }
        if (k === 'text') { finish({ ...base, text: '' }); setEdit(base.id); return; }
        finish(base); return; // one-click lines
      }
      // Cursor: price lines first, then drawings.
      const l = lineNear(q.y); if (l) { stop(); drag = { kind: 'line', id: l.id }; return; }
      const sh = shapeAt(q);
      if (sh) {
        setSel(sh.d.id);
        if (S.current.locked || sh.d.locked) return;
        stop(); const L = api.current!.chart.timeScale().coordinateToLogical(q.x), p = api.current!.series.coordinateToPrice(q.y);
        drag = { kind: 'shape', d: sh.d, h: sh.h, at: { L, p } }; return;
      }
      setSel(null); if (s.measure?.done) setMeasure(null);
    };
    const swallow = (e: Event) => { if (handled) { e.stopPropagation(); e.preventDefault(); } };
    const move = (e: PointerEvent) => {
      const q = pos(e), s = st.current;
      if (e.buttons && !drag) requestAnimationFrame(() => setView((v) => v + 1));
      if (S.current.selecting) { if (inPane(q)) { cursor('cut'); setSelX(q.x); } else { cursor(''); setSelX(null); } return; }
      if (!drag) {
        const T = S.current.tool;
        if (T === 'measure' && s.measure && !s.measure.done) { const p = toPt(q.x, q.y, false, true); if (p) setMeasure({ ...s.measure, b: p }); }
        if (s.draft && s.draft.kind !== 'brush') { const p = toPt(q.x, q.y, true); if (p) setDraft({ ...s.draft, pts: [...s.draft.pts.slice(0, -1), p] }); }
        if (!inPane(q)) { cursor(''); return; }
        if (T === 'eraser') { cursor(shapeAt(q) ? 'erase' : 'erase0'); return; }
        if (!isCursor(T)) { cursor('cross'); return; }
        if (lineNear(q.y)) { cursor('ns'); return; }
        const sh = shapeAt(q); cursor(sh ? (S.current.locked || sh.d.locked ? 'pointer' : sh.h === 'body' ? 'move' : 'grab') : T); return;
      }
      if (drag.kind === 'line') { const pl = api.current?.lines.get(drag.id), p = api.current?.series.coordinateToPrice(q.y); if (pl && p) pl.applyOptions({ price: +p.toFixed(S.current.digits) }); return; }
      if (drag.kind === 'place') {
        const T = S.current.tool, p = toPt(q.x, q.y, T !== 'measure', T === 'measure'); if (!p) return;
        if (T === 'measure' && s.measure) setMeasure({ ...s.measure, b: p }); else if (s.draft) setDraft({ ...s.draft, pts: [...s.draft.pts.slice(0, -1), p] });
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
        if (moved && s.draft) { const p = toPt(q.x, q.y, true); if (p) addPoint(s.draft, p); }
        return;
      }
      if (d0.kind === 'brush') { if (d0.d.pts.length > 1) finish(d0.d); else setDraft(null); return; }
      if (d0.kind === 'shape' && s.live) { const lv = s.live; commit(S.current.drawings.map((x) => (x.id === lv.id ? lv : x))); setLive(null); }
    };
    const dbl = (e: MouseEvent) => { const sh = shapeAt(pos(e)); if (sh?.d.kind === 'text' && !S.current.locked) { setEdit(sh.d.id); e.stopPropagation(); } };
    const wheel = () => requestAnimationFrame(() => setView((v) => v + 1));
    el.addEventListener('pointerdown', down, true); el.addEventListener('mousedown', swallow, true); el.addEventListener('touchstart', swallow, { capture: true, passive: false } as any);
    const ctxm = (e: MouseEvent) => {
      const q = pos(e); if (!inPane(q)) return; e.preventDefault();
      const sh = shapeAt(q); if (sh) setSel(sh.d.id);
      const p = api.current?.series.coordinateToPrice(q.y), pt = toPt(q.x, q.y); if (p == null || !pt) return;
      const box = el.getBoundingClientRect(); setCtx({ x: Math.max(4, Math.min(q.x, box.width - 330)), y: Math.max(4, Math.min(q.y, box.height - 410)), p: +p.toFixed(S.current.digits), t: pt.t });
    };
    const track = (e: PointerEvent) => { const q = pos(e); if (!inPane(q)) return; const pt = toPt(q.x, q.y); if (pt) mouse.current = { p: +pt.p.toFixed(S.current.digits), t: pt.t }; };
    el.addEventListener('contextmenu', ctxm); el.addEventListener('pointermove', track);
    el.addEventListener('dblclick', dbl); el.addEventListener('wheel', wheel, { passive: true });
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
    return () => { el.removeEventListener('pointerdown', down, true); el.removeEventListener('mousedown', swallow, true); el.removeEventListener('touchstart', swallow, true); el.removeEventListener('dblclick', dbl); el.removeEventListener('contextmenu', ctxm); el.removeEventListener('pointermove', track); el.removeEventListener('wheel', wheel); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
  }, [tick]); // eslint-disable-line

  // Keys: Delete removes the selected drawing, Escape cancels.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest?.('input,select,textarea,[contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey, key = e.key.toLowerCase(), at = mouse.current || { p: P.bid, t: bars[bars.length - 1]?.t || 0 };
      if (mod && key === 'c' && sel) { clip = P.drawings.find((d) => d.id === sel) || null; return; }
      if (mod && key === 'v' && clip) { e.preventDefault(); paste(clip, null); return; }
      if (e.altKey && !e.shiftKey && key === 'r') { e.preventDefault(); P.apiRef.current?.fit(); return; }
      if (e.altKey && !e.shiftKey && key === 'a') { e.preventDefault(); P.onContext('alert', at.p); return; }
      if (e.altKey && e.shiftKey && key === 's') { e.preventDefault(); P.onContext('sell', at.p); return; }
      if (e.altKey && e.shiftKey && key === 'b') { e.preventDefault(); P.onContext('buy', at.p); return; }
      if (e.shiftKey && !e.altKey && !mod && key === 't') { e.preventDefault(); P.onContext('order', at.p); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && sel && !P.locked) { e.preventDefault(); P.onDrawings(P.drawings.filter((d) => d.id !== sel)); setSel(null); }
      if (e.key === 'Escape') { setDraft(null); setMeasure(null); setSel(null); P.setTool(P.cursorTool); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => {
    if (P.tool !== 'measure') setMeasure(null); if ((CURSORS as string[]).includes(P.tool) || P.tool === 'eraser') setDraft(null);
    // Dot and arrow cursors hide the crosshair lines.
    const show = P.tool !== 'dot' && P.tool !== 'arrowc';
    api.current?.chart.applyOptions({ crosshair: { vertLine: { visible: show, labelVisible: true }, horzLine: { visible: show, labelVisible: true } } });
  }, [P.tool, tick]);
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
  const paste = (d: Drawing, at: { p: number; t: number } | null) => {
    const dt = at ? at.t - d.pts[0].t : 5 * sec, dp = at ? at.p - d.pts[0].p : 0;
    const n = { ...d, id: rid(), locked: undefined, alert: undefined, hidden: undefined, pts: d.pts.map((q) => ({ t: q.t + dt, p: q.p + dp })) };
    P.onDrawings([...P.drawings, n]); setSel(n.id);
  };
  useEffect(() => { if (!ctx) return; const c = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.btctx')) setCtx(null); }; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setCtx(null); };
    document.addEventListener('mousedown', c); document.addEventListener('keydown', k); return () => { document.removeEventListener('mousedown', c); document.removeEventListener('keydown', k); }; }, [ctx]);
  // Session breaks: a line where the day changes (in the chosen time zone).
  const sessions = (() => {
    if (!cfg.sessions || !api.current || bars.length < 2) return null;
    const r = api.current.chart.timeScale().getVisibleLogicalRange(); if (!r) return null;
    const off = (() => { if (cfg.tz === 'UTC') return 0; try { const t = new Date(bars[bars.length - 1].t * 1000), u = new Date(t.toLocaleString('en-US', { timeZone: 'UTC' })), z = new Date(t.toLocaleString('en-US', cfg.tz === 'local' ? {} : { timeZone: cfg.tz })); return (z.getTime() - u.getTime()) / 1000; } catch { return 0; } })();
    const day = (t: number) => Math.floor((t + off) / 86400), out: ReactNode[] = [];
    for (let i = Math.max(1, Math.floor(r.from)); i <= Math.min(bars.length - 1, Math.ceil(r.to)) && out.length < 400; i++) if (day(bars[i].t) !== day(bars[i - 1].t)) { const x = api.current.chart.timeScale().logicalToCoordinate(i - 0.5); out.push(<line key={i} x1={x} x2={x} y1={0} y2={pane().h} stroke={cfg.sessColor} strokeWidth={1} strokeDasharray="4 4" opacity={0.7} />); }
    return out;
  })();
  const all = useMemo(() => { const l = P.drawings.filter((d) => !d.hidden).map((d) => (live && d.id === live.id ? live : d)); return draft ? [...l, draft] : l; }, [P.drawings, live, draft]);
  const fmt = (p: number) => p.toFixed(digits);
  const selD = all.find((d) => d.id === sel);
  const lg = legend || bars[bars.length - 1], prev = lg ? bars[Math.round(tToL(bars, lg.t, sec)) - 1] : undefined, chg = lg && prev ? lg.c - prev.c : 0;

  // Label boxes (SVG, so chart images include them).
  const tw = (t: string) => { const cv = (tw as any).c || ((tw as any).c = document.createElement('canvas').getContext('2d')); cv.font = '600 12px Inter, system-ui, sans-serif'; return cv.measureText(t).width; };
  const label = (x: number, y: number, rows: string[], bg: string, anchor: 'start' | 'middle', valign: 'top' | 'bottom' | 'mid') => {
    const w = Math.max(...rows.map(tw)) + 14, h = rows.length * 16 + 8, lx = anchor === 'middle' ? x - w / 2 : x, ly = valign === 'top' ? y : valign === 'bottom' ? y - h : y - h / 2;
    return <g><rect x={lx} y={ly} width={w} height={h} rx={4} fill={bg} />{rows.map((r, i) => <text key={i} x={lx + w / 2} y={ly + 16 + i * 16} textAnchor="middle" fill="#fff" fontSize="12" fontWeight="600">{r}</text>)}</g>;
  };
  const span = (mins: number) => (mins >= 1440 ? `${(mins / 1440).toFixed(1)}d` : mins >= 60 ? `${Math.floor(mins / 60)}h ${Math.round(mins % 60)}m` : `${Math.round(mins)}m`);
  const shape = (d: Drawing) => {
    const s = scr(d), [a, b, c3] = s, c = d.color, on = d.id === sel, W = pn.w, H = pn.h;
    const dots = on ? handles(d, s).map((q, i) => <circle key={'h' + i} cx={q.x} cy={q.y} r={5} fill="#fff" stroke={c} strokeWidth={1.5} />) : null;
    const fc = d.fill || c, sw = d.width || 2, da = DASH[d.style || 'solid'];
    // Optional text on line drawings, placed above the middle of the line.
    const tx = d.text && d.kind !== 'text' && d.kind !== 'long' && d.kind !== 'short' ? (() => {
      const m = d.kind === 'hline' ? { x: W / 2, y: a.y } : d.kind === 'vline' ? { x: a.x, y: H / 2 } : b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : a;
      return <text x={m.x} y={m.y - 8} textAnchor="middle" fill={c} fontSize="13" fontWeight="600">{d.text}</text>; })() : null;
    const bell = d.alert && cfg.aLines ? <text x={(a?.x ?? 0) + 4} y={(a?.y ?? 0) - 6} fontSize="12">🔔</text> : null;
    const g = (body: ReactNode, extra?: ReactNode) => <g key={d.id}>{body}{extra}{tx}{bell}{dots}</g>;
    const line = (x1: number, y1: number, x2: number, y2: number, o: Record<string, any> = {}) => <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth={sw} strokeDasharray={da} {...o} />;
    const pr = (p1: number, p2: number) => `${p2 - p1 >= 0 ? '' : '−'}${fmt(Math.abs(p2 - p1))} (${(((p2 - p1) / p1) * 100).toFixed(2)}%) ${((p2 - p1) / P.pip).toFixed(1)} pips`;
    const tl = (t1: number, t2: number) => `${Math.round(tToL(bars, t2, sec) - tToL(bars, t1, sec))} bars, ${span(Math.abs(t2 - t1) / 60)}`;
    switch (d.kind) {
      case 'trend': return g(line(a.x, a.y, b.x, b.y));
      case 'arrow': return g(<><defs><marker id={`ah-${d.id}`} markerWidth="10" markerHeight="10" refX="8" refY="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill={c} /></marker></defs>{line(a.x, a.y, b.x, b.y, { markerEnd: `url(#ah-${d.id})` })}</>);
      case 'ray': { const dx = b.x - a.x, dy = b.y - a.y, k = 4000 / (Math.hypot(dx, dy) || 1); return g(line(a.x, a.y, a.x + dx * k, a.y + dy * k)); }
      case 'ext': { const dx = b.x - a.x, dy = b.y - a.y, k = 4000 / (Math.hypot(dx, dy) || 1); return g(line(a.x - dx * k, a.y - dy * k, a.x + dx * k, a.y + dy * k)); }
      case 'info': { const deg = (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI;
        return g(line(a.x, a.y, b.x, b.y), label(b.x + 10, b.y, [pr(d.pts[0].p, d.pts[1].p), tl(d.pts[0].t, d.pts[1].t), `Angle ${deg.toFixed(1)}°`], c, 'start', 'mid')); }
      case 'angle': { const deg = (Math.atan2(a.y - b.y, b.x - a.x) * 180) / Math.PI, r = 46, ex = a.x + r * Math.cos((deg * Math.PI) / 180), ey = a.y - r * Math.sin((deg * Math.PI) / 180);
        return g(<>{line(a.x, a.y, b.x, b.y)}{line(a.x, a.y, a.x + 70, a.y, { strokeWidth: 1, strokeDasharray: '4 3' })}<path d={`M${a.x + r},${a.y} A${r},${r} 0 0 ${deg > 0 ? 0 : 1} ${ex},${ey}`} fill="none" stroke={c} strokeWidth={1} /></>, <text x={a.x + r + 8} y={a.y + (deg > 0 ? -6 : 14)} fill={c} fontSize="12" fontWeight="600">{deg.toFixed(1)}°</text>); }
      case 'hline': return g(<>{line(0, a.y, W, a.y, { strokeWidth: d.width || 1.5 })}<text x={W - 6} y={a.y - 5} textAnchor="end" fill={c} fontSize="11" fontWeight="600">{fmt(d.pts[0].p)}</text></>);
      case 'hray': return g(<>{line(a.x, a.y, W, a.y)}<text x={W - 6} y={a.y - 5} textAnchor="end" fill={c} fontSize="11" fontWeight="600">{fmt(d.pts[0].p)}</text></>);
      case 'vline': return g(line(a.x, 0, a.x, H, { strokeWidth: d.width || 1.5 }));
      case 'xline': return g(<>{line(0, a.y, W, a.y)}{line(a.x, 0, a.x, H)}</>);
      case 'channel': {
        if (!c3) return g(line(a.x, a.y, b.x, b.y));
        const dy = channelOffset(a, b, c3);
        return g(<><path d={`M${a.x},${a.y} L${b.x},${b.y} L${b.x},${b.y + dy} L${a.x},${a.y + dy} Z`} fill={fc} fillOpacity={0.14} />{line(a.x, a.y, b.x, b.y)}{line(a.x, a.y + dy, b.x, b.y + dy)}{line(a.x, a.y + dy / 2, b.x, b.y + dy / 2, { strokeWidth: 1, strokeDasharray: '5 4' })}</>);
      }
      case 'regr': {
        const r = regression(bars, tToL(bars, d.pts[0].t, sec), tToL(bars, d.pts[1].t, sec)); if (!r) return g(line(a.x, a.y, b.x, b.y, { strokeDasharray: '4 4' }));
        const ts = api.current!.chart.timeScale(), x1 = ts.logicalToCoordinate(r.i1), x2 = ts.logicalToCoordinate(r.i2), k = 2 * r.sd;
        const y = (p: number) => Y(p);
        return g(<><path d={`M${x1},${y(r.start + k)} L${x2},${y(r.end + k)} L${x2},${y(r.end - k)} L${x1},${y(r.start - k)} Z`} fill={fc} fillOpacity={0.12} />
          {line(x1, y(r.start), x2, y(r.end))}{line(x1, y(r.start + k), x2, y(r.end + k), { strokeWidth: 1.2 })}{line(x1, y(r.start - k), x2, y(r.end - k), { strokeWidth: 1.2 })}</>);
      }
      case 'rect': return g(<rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill={fc} fillOpacity={0.16} stroke={c} strokeWidth={sw} strokeDasharray={da} />);
      case 'ellipse': return g(<ellipse cx={(a.x + b.x) / 2} cy={(a.y + b.y) / 2} rx={Math.abs(b.x - a.x) / 2} ry={Math.abs(b.y - a.y) / 2} fill={fc} fillOpacity={0.16} stroke={c} strokeWidth={sw} strokeDasharray={da} />);
      case 'fib': {
        const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), [p1, p2] = [d.pts[0].p, d.pts[1].p];
        return g(<>{line(a.x, a.y, b.x, b.y, { strokeWidth: 1, strokeDasharray: '4 4' })}
          {FIB.map((lv, i) => { const p = p2 + (p1 - p2) * lv, y = Y(p), ny = i < FIB.length - 1 ? Y(p2 + (p1 - p2) * FIB[i + 1]) : y;
            return <g key={lv}>{i < FIB.length - 1 && <rect x={x1} width={x2 - x1} y={Math.min(y, ny)} height={Math.abs(ny - y)} fill={FIB_COLORS[i + 1]} fillOpacity={0.08} />}
              <line x1={x1} x2={x2} y1={y} y2={y} stroke={FIB_COLORS[i]} strokeWidth={1} /><text x={x1 - 4} y={y + 4} textAnchor="end" fill={FIB_COLORS[i]} fontSize="11">{lv} ({fmt(p)})</text></g>; })}</>);
      }
      case 'fibext': {
        if (!c3) return g(line(a.x, a.y, b.x, b.y, { strokeWidth: 1, strokeDasharray: '4 4' }));
        const mv = d.pts[1].p - d.pts[0].p, x1 = c3.x, x2 = c3.x + Math.max(60, Math.abs(b.x - a.x));
        return g(<>{line(a.x, a.y, b.x, b.y, { strokeWidth: 1, strokeDasharray: '4 4' })}{line(b.x, b.y, c3.x, c3.y, { strokeWidth: 1, strokeDasharray: '4 4' })}
          {FIB_EXT.map((lv, i) => { const p = d.pts[2].p + mv * lv, y = Y(p), ny = i < FIB_EXT.length - 1 ? Y(d.pts[2].p + mv * FIB_EXT[i + 1]) : y;
            return <g key={lv}>{i < FIB_EXT.length - 1 && <rect x={x1} width={x2 - x1} y={Math.min(y, ny)} height={Math.abs(ny - y)} fill={FIB_COLORS[i + 1]} fillOpacity={0.08} />}
              <line x1={x1} x2={x2} y1={y} y2={y} stroke={FIB_COLORS[i]} strokeWidth={1} /><text x={x1 - 4} y={y + 4} textAnchor="end" fill={FIB_COLORS[i]} fontSize="11">{lv} ({fmt(p)})</text></g>; })}</>);
      }
      case 'fibtime': { const u = b.x - a.x;
        return g(<>{FIB_TIME.map((n, i) => { const x = a.x + u * n; return <g key={n}><line x1={x} x2={x} y1={0} y2={H} stroke={FIB_COLORS[i % FIB_COLORS.length]} strokeWidth={1} /><text x={x + 4} y={14} fill={FIB_COLORS[i % FIB_COLORS.length]} fontSize="11">{n}</text></g>; })}</>); }
      case 'prange': case 'drange': case 'dprange': {
        const x1 = Math.min(a.x, b.x), x2 = Math.max(a.x, b.x), y1 = Math.min(a.y, b.y), y2 = Math.max(a.y, b.y), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
        const up = d.pts[1].p >= d.pts[0].p, right = d.pts[1].t >= d.pts[0].t;
        const vArrow = <><line x1={mx} y1={a.y} x2={mx} y2={b.y} stroke={c} strokeWidth={1.5} /><path d={`M${mx - 5},${b.y + (up ? 7 : -7)} L${mx},${b.y} L${mx + 5},${b.y + (up ? 7 : -7)}`} fill="none" stroke={c} strokeWidth={1.5} /></>;
        const hArrow = <><line x1={a.x} y1={my} x2={b.x} y2={my} stroke={c} strokeWidth={1.5} /><path d={`M${b.x + (right ? -7 : 7)},${my - 5} L${b.x},${my} L${b.x + (right ? -7 : 7)},${my + 5}`} fill="none" stroke={c} strokeWidth={1.5} /></>;
        const lines: string[] = d.kind === 'prange' ? [pr(d.pts[0].p, d.pts[1].p)] : d.kind === 'drange' ? [tl(d.pts[0].t, d.pts[1].t)] : [pr(d.pts[0].p, d.pts[1].p), tl(d.pts[0].t, d.pts[1].t)];
        return g(<><rect x={x1} y={y1} width={x2 - x1} height={y2 - y1} fill={fc} fillOpacity={0.14} />
          {d.kind !== 'drange' && <>{line(x1, a.y, x2, a.y, { strokeWidth: 1 })}{line(x1, b.y, x2, b.y, { strokeWidth: 1 })}{vArrow}</>}
          {d.kind !== 'prange' && <>{line(a.x, y1, a.x, y2, { strokeWidth: 1 })}{line(b.x, y1, b.x, y2, { strokeWidth: 1 })}{hArrow}</>}</>,
          label(mx, up || d.kind === 'drange' ? y1 - 6 : y2 + 6, lines, c, 'middle', up || d.kind === 'drange' ? 'bottom' : 'top'));
      }
      case 'long': case 'short': {
        const [e, sl, tp] = s, x1 = e.x, x2 = Math.max(e.x + 10, sl.x), w = x2 - x1, mid = x1 + w / 2, inf = positionInfo(d, P.pip), isL = d.kind === 'long';
        const lots = d.lots || P.posLots || 1, money = (v: number) => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        const rAmt = inf.reward * lots * P.contract, sAmt = inf.risk * lots * P.contract;
        // Open / closed P&L: replays the bars after the entry until the stop or target is touched.
        let pnl: number | null = null, closed = '';
        const i0 = Math.ceil(tToL(bars, d.pts[0].t, sec)), iEnd = Math.min(bars.length - 1, Math.floor(tToL(bars, d.pts[1].t, sec)));
        if (i0 <= bars.length - 1 && i0 >= 0) {
          for (let i = i0; i <= iEnd; i++) { const k = bars[i];
            if (isL ? k.l <= inf.stop : k.h >= inf.stop) { pnl = -sAmt; closed = 'stop'; break; }
            if (isL ? k.h >= inf.target : k.l <= inf.target) { pnl = rAmt; closed = 'target'; break; } }
          if (!closed) { const px = bars[Math.min(iEnd, bars.length - 1)].c; pnl = (isL ? px - inf.entry : inf.entry - px) * lots * P.contract; }
        }
        const TG = d.fill || UP, SL = d.fill2 || DOWN, tAbove = tp.y < e.y, cBg = pnl === null ? '#787b86' : pnl >= 0 ? TG : SL;
        const center = [`${closed ? 'Closed' : 'Open'} P&L: ${pnl === null ? '—' : (pnl >= 0 ? '' : '−') + money(Math.abs(pnl))}, Qty: ${lots}`, `Risk/reward ratio: ${inf.rr.toFixed(2)}`];
        const sq = (x: number, y: number, k: string) => <rect key={k} x={x - 4.5} y={y - 4.5} width={9} height={9} rx={1.5} fill="#fff" stroke="#2962ff" strokeWidth={1.5} />;
        return <g key={d.id}>
          <rect x={x1} width={w} y={Math.min(e.y, tp.y)} height={Math.abs(tp.y - e.y)} fill={TG} fillOpacity={0.2} />
          <rect x={x1} width={w} y={Math.min(e.y, sl.y)} height={Math.abs(sl.y - e.y)} fill={SL} fillOpacity={0.2} />
          {on && <line x1={x1} x2={x2} y1={e.y} y2={e.y} stroke="#787b86" strokeWidth={1} />}
          {label(mid, tAbove ? tp.y - 4 : tp.y + 4, [`Target: ${fmt(inf.reward)} (${inf.rewardPct.toFixed(3)}%) ${inf.rewardPips.toFixed(1)} pips, Amount: ${money(rAmt)}`], TG, 'middle', tAbove ? 'bottom' : 'top')}
          {label(mid, tAbove ? sl.y + 4 : sl.y - 4, [`Stop: ${fmt(inf.risk)} (${inf.riskPct.toFixed(3)}%) ${inf.riskPips.toFixed(1)} pips, Amount: ${money(sAmt)}`], SL, 'middle', tAbove ? 'top' : 'bottom')}
          {(() => { // Centre label goes inside whichever box has room, else below the stop label.
            const sH = Math.abs(sl.y - e.y), tH = Math.abs(tp.y - e.y);
            if (sH >= 44) return label(mid, tAbove ? e.y + 4 : e.y - 4, center, cBg, 'middle', tAbove ? 'top' : 'bottom');
            if (tH >= 44) return label(mid, tAbove ? e.y - 4 : e.y + 4, center, cBg, 'middle', tAbove ? 'bottom' : 'top');
            return label(mid, tAbove ? sl.y + 30 : sl.y - 30, center, cBg, 'middle', tAbove ? 'top' : 'bottom');
          })()}
          {d.text && <text x={x1 + 4} y={(tAbove ? tp.y : sl.y) + (tAbove ? 16 : -6)} fill={TG} fontSize="12" fontWeight="700">{d.text}</text>}
          {d.alert && cfg.aLines && <text x={x2 - 16} y={e.y - 5} fontSize="12">🔔</text>}
          {on && <><circle cx={x1} cy={e.y} r={5} fill="#fff" stroke="#2962ff" strokeWidth={1.5} />{sq(x1, sl.y, 's')}{sq(x1, tp.y, 't')}{sq(x2, e.y, 'r')}</>}
        </g>;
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
  // Floating toolbar sits at the top centre of the chart, so it never covers the drawing or its labels.
  const tb = !!(selD && !draft && !edit);

  void view;
  const bgDark = cfg.bg ? lum(cfg.bg) < 0.35 : null;
  return (<div className={'btcw' + (bgDark === null ? '' : bgDark ? ' bgdark' : ' bglight')} ref={wrap} style={cfg.bg ? { background: cfg.bg } : undefined}>
    <div className="btchart" ref={box} />
    {err && <div className="btchart-err">The chart could not load. Check your connection and reload.</div>}
    <svg ref={svg} className="btsvg" width={pn.w} height={Math.max(0, pn.h)} xmlns="http://www.w3.org/2000/svg" fontFamily="Inter, system-ui, sans-serif" style={{ width: pn.w, height: Math.max(0, pn.h), display: P.hidden && !draft ? 'none' : undefined }}>
      {sessions}{all.map(shape)}{ms?.box}
      {P.selecting && selX !== null && (() => { const ts = api.current?.chart.timeScale(); const L = ts?.coordinateToLogical(selX); if (L == null) return null; const i = Math.max(0, Math.min(bars.length - 1, Math.round(L))); const x = (ts.logicalToCoordinate(i) ?? selX) + 3;
        return <g><line x1={x} x2={x} y1={0} y2={pn.h} stroke="#2962ff" strokeWidth={1.5} /><text x={x - 8} y={pn.h / 2} fontSize="18" fill="currentColor">✂</text></g>; })()}
    </svg>
    {ms?.label}
    {P.selecting && <div className="btselhint">Click a bar to start the replay there · Esc to cancel</div>}
    {P.selecting && selX !== null && (() => { const L = api.current?.chart.timeScale().coordinateToLogical(selX); if (L == null) return null; const b = bars[Math.max(0, Math.min(bars.length - 1, Math.round(L)))]; if (!b) return null;
      return <div className="btsellab" style={{ left: selX, top: pn.h + 2 }}>Replay: {fmtTime(b.t, cfg)}</div>; })()}
    <div className="btlegend">
      <div className="btlg1">{cfg.slTitle && <b>{P.title}</b>}{lg && (cfg.slValues || cfg.slChange) && <span className="btohlc">{cfg.slValues && <><i>O</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.o)}</span><i>H</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.h)}</span><i>L</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.l)}</span><i>C</i><span className={chg >= 0 ? 'pos' : 'neg'}>{fmt(lg.c)}</span></>}{cfg.slChange && <span className={chg >= 0 ? 'pos' : 'neg'}>{chg >= 0 ? '+' : ''}{fmt(chg)} ({prev ? ((chg / prev.c) * 100).toFixed(2) : '0.00'}%)</span>}</span>}</div>
      {cfg.slInds && inds.length > 0 && <div className="btlginds">{INDICATORS.filter((x) => inds.includes(x.id)).map((x) => <span key={x.id} style={{ color: x.color }}>{x.name}</span>)}</div>}
      {cfg.slButtons && P.children}
    </div>
    {tb && selD && <DrawToolbar d={selD} box={{ w: wrap.current?.clientWidth || pn.w, h: pn.h }} digits={digits} posLots={P.posLots}
      update={(patch) => P.onDrawings(P.drawings.map((d) => (d.id === selD.id ? { ...d, ...patch } : d)))}
      remove={() => { P.onDrawings(P.drawings.filter((d) => d.id !== selD.id)); setSel(null); }}
      clone={() => { const n = { ...selD, id: rid(), pts: selD.pts.map((q) => ({ t: q.t + 5 * sec, p: q.p })), locked: undefined, alert: undefined }; P.onDrawings([...P.drawings, n]); setSel(n.id); }}
      order={(w) => { const o = P.drawings.filter((d) => d.id !== selD.id), me = P.drawings.find((d) => d.id === selD.id)!; P.onDrawings(w === 'front' ? [...o, me] : [me, ...o]); }}
      trade={() => P.onTradeTool(selD)} editText={() => setEdit(selD.id)} />}
    {edit && (() => { const d = P.drawings.find((x) => x.id === edit); if (!d) return null; const s = scr(d)[0];
      return <input className="btdtext" autoFocus defaultValue={d.text || ''} placeholder="Type, then Enter" style={{ left: s.x - 4, top: s.y - 22, color: d.color }}
        onBlur={(e) => { const v = e.target.value.trim(); S.current.onDrawings(v ? S.current.drawings.map((x) => (x.id === edit ? { ...x, text: v.slice(0, 200) } : x)) : S.current.drawings.filter((x) => x.id !== edit)); setEdit(null); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') (e.target as HTMLInputElement).blur(); }} />; })()}
    {ctx && (() => {
      const lots = P.posLots, sym = P.symbol, px = fmt(ctx.p), sellK = ctx.p > P.bid ? 'limit' : 'stop', buyK = ctx.p > P.ask ? 'stop' : 'limit', n = P.drawings.length;
      const it = (icon: string, label: ReactNode, key: string, run: () => void, dis = false) => <button disabled={dis} onClick={() => { setCtx(null); run(); }}><span className="ci">{icon}</span><span className="cl">{label}</span>{key && <kbd>{key}</kbd>}</button>;
      return <div className="btctx" style={{ left: ctx.x, top: ctx.y }} role="menu" onContextMenu={(e) => e.preventDefault()}>
        {it('↺', 'Reset chart view', 'Alt + R', () => P.apiRef.current?.fit())}
        <hr />
        {it('', `Copy price ${px}`, '', () => { try { navigator.clipboard?.writeText(px); } catch { /* ignore */ } })}
        {it('', 'Paste', 'Ctrl + V', () => clip && paste(clip, { p: ctx.p, t: ctx.t }), !clip)}
        <hr />
        {it('⏰', `Add alert on ${sym} at ${px}`, 'Alt + A', () => P.onContext('alert', ctx.p))}
        {it('⌄', `Sell ${lots} ${sym} @ ${px} ${sellK}`, 'Alt + Shift + S', () => P.onContext('sell', ctx.p))}
        {it('⌃', `Buy ${lots} ${sym} @ ${px} ${buyK}`, 'Alt + Shift + B', () => P.onContext('buy', ctx.p))}
        {it('📈', `Add order on ${sym} at ${px}…`, 'Shift + T', () => P.onContext('order', ctx.p))}
        <hr />
        {it('', 'Object tree', '', () => P.onContext('tree', ctx.p))}
        <hr />
        {it('', n ? `Remove ${n} drawing${n === 1 ? '' : 's'}` : 'Remove drawings', '', () => P.onContext('removeAll', ctx.p), !n)}
        <hr />
        {it('⬡', 'Settings…', '', () => P.onContext('settings', ctx.p))}
      </div>; })()}
  </div>);
}
