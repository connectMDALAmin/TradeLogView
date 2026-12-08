// Chart drawings for backtesting. Points are stored as (time, price), so drawings stay put across timeframes.
import type { Bar } from './backtest';

export type Pt = { t: number; p: number };
export type DrawKind =
  | 'trend' | 'ray' | 'info' | 'ext' | 'angle' | 'arrow' | 'hline' | 'hray' | 'vline' | 'xline'
  | 'channel' | 'regr' | 'fib' | 'fibext' | 'fibtime' | 'rect' | 'ellipse' | 'brush'
  | 'long' | 'short' | 'prange' | 'drange' | 'dprange' | 'text';
export type LineStyle = 'solid' | 'dash' | 'dot';
export type Drawing = {
  id: string; kind: DrawKind; pts: Pt[]; color: string; text?: string; lots?: number;
  width?: number; style?: LineStyle; fill?: string; fill2?: string; locked?: boolean; alert?: boolean; hidden?: boolean; // long/short: fill = target, fill2 = stop
};
export const DASH: Record<LineStyle, string | undefined> = { solid: undefined, dash: '7 5', dot: '2 4' };
/** Drawings whose background colour can be changed. */
export const HAS_FILL: DrawKind[] = ['rect', 'ellipse', 'channel', 'regr', 'prange', 'drange', 'dprange'];
/** Drawings that can raise a price alert during replay. */
export const CAN_ALERT: DrawKind[] = ['hline', 'hray', 'trend', 'ray', 'ext', 'info', 'arrow', 'long', 'short'];

/** Price of a line drawing at time t (null when the line does not exist at t). */
export function linePrice(d: Drawing, t: number): number | null {
  const [a, b] = d.pts;
  if (d.kind === 'hline') return a.p;
  if (d.kind === 'hray') return t >= a.t ? a.p : null;
  if (d.kind === 'long' || d.kind === 'short') return t >= a.t && t <= b.t ? a.p : null; // alert when price returns to the entry
  if (!b || b.t === a.t) return null;
  const k = (t - a.t) / (b.t - a.t);
  if ((d.kind === 'trend' || d.kind === 'info' || d.kind === 'arrow') && (k < 0 || k > 1)) return null;
  if (d.kind === 'ray' && k < 0) return null;
  return a.p + (b.p - a.p) * k;
}
export type Cursor = 'cross' | 'dot' | 'arrowc' | 'eraser';
export type Tool = Cursor | DrawKind | 'measure';
export const CURSORS: Cursor[] = ['cross', 'dot', 'arrowc'];

export const COLORS = ['#2962ff', '#f23645', '#089981', '#f59e0b', '#a855f7', '#0ea5e9', '#787b86'];
const blue = '#2962ff', grey = '#787b86';
export const DEFAULT_COLOR: Record<DrawKind, string> = {
  trend: blue, ray: blue, info: blue, ext: blue, angle: blue, arrow: blue, hline: '#f59e0b', hray: '#f59e0b', vline: grey, xline: grey,
  channel: blue, regr: blue, fib: grey, fibext: grey, fibtime: grey, rect: '#a855f7', ellipse: '#0ea5e9', brush: '#f23645',
  long: '#089981', short: '#f23645', prange: blue, drange: blue, dprange: blue, text: blue,
};
/** Clicks needed to place each drawing (brush is freehand). */
export const NPTS: Record<DrawKind, number> = {
  trend: 2, ray: 2, info: 2, ext: 2, angle: 2, arrow: 2, hline: 1, hray: 1, vline: 1, xline: 1, channel: 3, regr: 2, fib: 2, fibext: 3, fibtime: 2,
  rect: 2, ellipse: 2, brush: 0, long: 1, short: 1, prange: 2, drange: 2, dprange: 2, text: 1,
};
export const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export const FIB_EXT = [0, 0.382, 0.618, 1, 1.272, 1.618, 2.618];
export const FIB_TIME = [0, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89];
export const FIB_COLORS = ['#787b86', '#f23645', '#f59e0b', '#089981', '#0ea5e9', '#2962ff', '#787b86', '#a855f7', '#e91e63'];
export const TOOL_NAMES: Record<Tool, string> = {
  cross: 'Cross', dot: 'Dot', arrowc: 'Arrow', eraser: 'Eraser',
  trend: 'Trend line', ray: 'Ray', info: 'Info line', ext: 'Extended line', angle: 'Trend angle', arrow: 'Arrow line', hline: 'Horizontal line', hray: 'Horizontal ray', vline: 'Vertical line', xline: 'Cross line',
  channel: 'Parallel channel', regr: 'Regression trend', fib: 'Fib retracement', fibext: 'Trend-based fib extension', fibtime: 'Fib time zone',
  rect: 'Rectangle', ellipse: 'Ellipse', brush: 'Brush', long: 'Long position', short: 'Short position', prange: 'Price range', drange: 'Date range', dprange: 'Date and price range',
  text: 'Text', measure: 'Measure',
};

/** Time → logical bar index on the current timeframe (fractional; extends past the last bar). */
export function tToL(bars: Bar[], t: number, sec: number) {
  if (!bars.length) return 0;
  const last = bars.length - 1;
  if (t >= bars[last].t) return last + (t - bars[last].t) / sec;
  if (t <= bars[0].t) return (t - bars[0].t) / sec;
  let lo = 0, hi = last;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (bars[m].t <= t) lo = m; else hi = m - 1; }
  const span = (bars[lo + 1]?.t ?? bars[lo].t + sec) - bars[lo].t;
  return lo + Math.min(0.999, (t - bars[lo].t) / span);
}
/** Logical index → time (snapped to the bar's open; past the end, steps by the timeframe). */
export function lToT(bars: Bar[], l: number, sec: number) {
  if (!bars.length) return 0;
  const i = Math.round(l), last = bars.length - 1;
  if (i > last) return bars[last].t + (i - last) * sec;
  if (i < 0) return bars[0].t + i * sec;
  return bars[i].t;
}

/** Distance from point to segment (or ray / full line). */
export function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number, mode: 'seg' | 'ray' | 'line' | boolean = 'seg') {
  const m = mode === true ? 'ray' : mode === false ? 'seg' : mode;
  const dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy;
  let k = len ? ((px - x1) * dx + (py - y1) * dy) / len : 0;
  if (m === 'seg') k = Math.max(0, Math.min(1, k)); else if (m === 'ray') k = Math.max(0, k);
  return Math.hypot(px - (x1 + k * dx), py - (y1 + k * dy));
}

export type XY = { x: number; y: number };
/** Screen points of the handles a drawing shows when selected (index = handle id for moveHandle). */
export function handles(d: Drawing, s: XY[]): XY[] {
  if (d.kind === 'long' || d.kind === 'short') { const [e, sl, tp] = s; return [e, { x: e.x, y: sl.y }, { x: e.x, y: tp.y }, { x: sl.x, y: e.y }]; }
  if (d.kind === 'hline' || d.kind === 'vline' || d.kind === 'xline' || d.kind === 'brush') return [];
  return s;
}
const inBox = (px: number, py: number, xs: number[], ys: number[], tol: number) => px >= Math.min(...xs) - tol && px <= Math.max(...xs) + tol && py >= Math.min(...ys) - tol && py <= Math.max(...ys) + tol;
/** Vertical screen offset of a parallel channel's second line. */
export function channelOffset(a: XY, b: XY, c: XY) { return c.y - (a.y + ((b.y - a.y) * (c.x - a.x)) / (b.x - a.x || 1)); }

/** Screen-space hit test. Returns 'body' or the index of the handle hit, or null. */
export function hit(d: Drawing, s: XY[], px: number, py: number, width: number, tol = 6): 'body' | number | null {
  const hs = handles(d, s);
  for (let i = 0; i < hs.length; i++) if (Math.abs(hs[i].x - px) <= tol + 1 && Math.abs(hs[i].y - py) <= tol + 1) return i;
  const [a, b, c] = s;
  switch (d.kind) {
    case 'trend': case 'arrow': case 'info': case 'angle': return segDist(px, py, a.x, a.y, b.x, b.y) <= tol ? 'body' : null;
    case 'ray': return segDist(px, py, a.x, a.y, b.x, b.y, 'ray') <= tol ? 'body' : null;
    case 'ext': return segDist(px, py, a.x, a.y, b.x, b.y, 'line') <= tol ? 'body' : null;
    case 'hline': return Math.abs(py - a.y) <= tol ? 'body' : null;
    case 'hray': return Math.abs(py - a.y) <= tol && px >= a.x - tol && px <= width ? 'body' : null;
    case 'vline': return Math.abs(px - a.x) <= tol ? 'body' : null;
    case 'xline': return Math.abs(px - a.x) <= tol || Math.abs(py - a.y) <= tol ? 'body' : null;
    case 'channel': {
      if (!c) return segDist(px, py, a.x, a.y, b.x, b.y) <= tol ? 'body' : null;
      const dy = channelOffset(a, b, c);
      if (segDist(px, py, a.x, a.y, b.x, b.y) <= tol || segDist(px, py, a.x, a.y + dy, b.x, b.y + dy) <= tol) return 'body';
      if (px < Math.min(a.x, b.x) || px > Math.max(a.x, b.x)) return null;
      const ly = a.y + ((b.y - a.y) * (px - a.x)) / (b.x - a.x || 1);
      return py >= Math.min(ly, ly + dy) && py <= Math.max(ly, ly + dy) ? 'body' : null;
    }
    case 'fibtime': { const u = b.x - a.x; return FIB_TIME.some((n) => Math.abs(px - (a.x + u * n)) <= tol) ? 'body' : null; }
    case 'fibext': {
      if (!c) return segDist(px, py, a.x, a.y, b.x, b.y) <= tol ? 'body' : null;
      const w = Math.max(40, Math.abs(b.x - a.x)), ys = FIB_EXT.map((l) => c.y + (b.y - a.y) * l);
      return inBox(px, py, [c.x, c.x + w], ys, tol) || segDist(px, py, a.x, a.y, b.x, b.y) <= tol || segDist(px, py, b.x, b.y, c.x, c.y) <= tol ? 'body' : null;
    }
    case 'ellipse': { const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2, rx = Math.abs(b.x - a.x) / 2 + tol, ry = Math.abs(b.y - a.y) / 2 + tol; return ((px - cx) / rx) ** 2 + ((py - cy) / ry) ** 2 <= 1 ? 'body' : null; }
    case 'rect': case 'fib': case 'prange': case 'drange': case 'dprange': case 'regr': return inBox(px, py, s.map((q) => q.x), s.map((q) => q.y), tol) ? 'body' : null;
    case 'long': case 'short': return inBox(px, py, [a.x, b.x], s.map((q) => q.y), tol) ? 'body' : null;
    case 'text': return px >= a.x - 4 && px <= a.x + Math.max(40, (d.text || '').length * 8.5) && py >= a.y - 18 && py <= a.y + 6 ? 'body' : null;
    case 'brush': for (let i = 1; i < s.length; i++) if (segDist(px, py, s[i - 1].x, s[i - 1].y, s[i].x, s[i].y) <= tol) return 'body'; return null;
  }
  return null;
}

/** Moves one handle of a drawing; long/short keep their shape rules. */
export function moveHandle(d: Drawing, i: number, q: Pt): Drawing {
  const pts = d.pts.map((x) => ({ ...x }));
  if (d.kind === 'long' || d.kind === 'short') {
    // pts: 0 entry (left time, entry price), 1 stop (right time, stop price), 2 target (right time, target price)
    // handles: 0 entry, 1 stop, 2 target, 3 right edge
    const L = d.kind === 'long';
    if (i === 0) { const dp = q.p - pts[0].p; pts[0] = { t: Math.min(q.t, pts[1].t - 1), p: q.p }; pts[1].p += dp; pts[2].p += dp; }
    else if (i === 1) pts[1].p = L ? Math.min(q.p, pts[0].p) : Math.max(q.p, pts[0].p);
    else if (i === 2) pts[2].p = L ? Math.max(q.p, pts[0].p) : Math.min(q.p, pts[0].p);
    else { const t = Math.max(q.t, pts[0].t + 1); pts[1].t = t; pts[2].t = t; }
  } else pts[i] = q;
  return { ...d, pts };
}
export const moveAll = (d: Drawing, dt: number, dp: number): Drawing => ({ ...d, pts: d.pts.map((x) => ({ t: x.t + dt, p: x.p + dp })) });

/** A new long/short position drawing at a point: stop and target sized from the visible price range. */
export function positionTool(kind: 'long' | 'short', at: Pt, range: number, sec: number, id: string, lots?: number): Drawing {
  const r = range * 0.06, sgn = kind === 'long' ? 1 : -1, right = at.t + 24 * sec;
  return { id, kind, color: DEFAULT_COLOR[kind], pts: [at, { t: right, p: at.p - sgn * r }, { t: right, p: at.p + sgn * 2 * r }], ...(lots ? { lots } : {}) };
}
export function positionInfo(d: Drawing, pip: number) {
  const [e, s, t] = d.pts, risk = Math.abs(e.p - s.p), reward = Math.abs(t.p - e.p);
  return { entry: e.p, stop: s.p, target: t.p, risk, reward, riskPips: risk / pip, rewardPips: reward / pip, rr: risk ? reward / risk : 0, riskPct: e.p ? (risk / e.p) * 100 : 0, rewardPct: e.p ? (reward / e.p) * 100 : 0 };
}

/** Least-squares line through closes between two logical indexes, with the standard deviation of the residuals. */
export function regression(bars: Bar[], l1: number, l2: number) {
  const i1 = Math.max(0, Math.round(Math.min(l1, l2))), i2 = Math.min(bars.length - 1, Math.round(Math.max(l1, l2)));
  const n = i2 - i1 + 1; if (n < 2) return null;
  let sx = 0, sy = 0, sxx = 0, sxy = 0;
  for (let i = i1; i <= i2; i++) { const x = i - i1, y = bars[i].c; sx += x; sy += y; sxx += x * x; sxy += x * y; }
  const slope = (n * sxy - sx * sy) / (n * sxx - sx * sx || 1), icpt = (sy - slope * sx) / n;
  let ss = 0; for (let i = i1; i <= i2; i++) { const r = bars[i].c - (icpt + slope * (i - i1)); ss += r * r; }
  return { i1, i2, start: icpt, end: icpt + slope * (n - 1), sd: Math.sqrt(ss / n) };
}

/** Keeps stored drawings valid and small. */
export function cleanDrawings(x: unknown): Drawing[] {
  if (!Array.isArray(x)) return [];
  const kinds = Object.keys(DEFAULT_COLOR);
  return x.filter((d: any) => d && typeof d.id === 'string' && kinds.includes(d.kind) && Array.isArray(d.pts) && d.pts.length && d.pts.every((p: any) => Number.isFinite(p?.t) && Number.isFinite(p?.p)))
    .slice(-200).map((d: any) => ({ id: d.id, kind: d.kind, color: typeof d.color === 'string' ? d.color.slice(0, 20) : DEFAULT_COLOR[d.kind as DrawKind], pts: d.pts.slice(0, d.kind === 'brush' ? 400 : 3).map((p: any) => ({ t: +p.t, p: +p.p })),
      ...(typeof d.text === 'string' ? { text: d.text.slice(0, 200) } : {}), ...(Number.isFinite(d.lots) && d.lots > 0 ? { lots: +d.lots } : {}),
      ...(Number.isFinite(d.width) && d.width >= 1 && d.width <= 4 ? { width: +d.width } : {}), ...(['solid', 'dash', 'dot'].includes(d.style) ? { style: d.style } : {}),
      ...(typeof d.fill === 'string' ? { fill: d.fill.slice(0, 20) } : {}), ...(typeof d.fill2 === 'string' ? { fill2: d.fill2.slice(0, 20) } : {}), ...(d.locked === true ? { locked: true } : {}), ...(d.alert === true ? { alert: true } : {}), ...(d.hidden === true ? { hidden: true } : {}) }));
}

/** Moving averages for the indicator menu. */
export const INDICATORS: { id: string; name: string; len: number; ema: boolean; color: string }[] = [
  { id: 'ema20', name: 'EMA 20', len: 20, ema: true, color: '#f59e0b' }, { id: 'ema50', name: 'EMA 50', len: 50, ema: true, color: '#2962ff' },
  { id: 'sma100', name: 'SMA 100', len: 100, ema: false, color: '#a855f7' }, { id: 'sma200', name: 'SMA 200', len: 200, ema: false, color: '#f23645' },
];
export function movingAvg(bars: Bar[], len: number, ema: boolean) {
  const out: { time: number; value: number }[] = []; let sum = 0, e = 0; const k = 2 / (len + 1);
  for (let i = 0; i < bars.length; i++) {
    const c = bars[i].c; sum += c; if (i >= len) sum -= bars[i - len].c;
    if (ema) { e = i === 0 ? c : c * k + e * (1 - k); if (i >= len - 1) out.push({ time: bars[i].t, value: e }); }
    else if (i >= len - 1) out.push({ time: bars[i].t, value: sum / len });
  }
  return out;
}
