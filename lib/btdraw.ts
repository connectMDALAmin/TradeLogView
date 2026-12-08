// Chart drawings for backtesting. Points are stored as (time, price), so drawings stay put across timeframes.
import type { Bar } from './backtest';

export type Pt = { t: number; p: number };
export type DrawKind = 'trend' | 'ray' | 'arrow' | 'hline' | 'hray' | 'vline' | 'rect' | 'fib' | 'long' | 'short' | 'text' | 'brush';
export type Drawing = { id: string; kind: DrawKind; pts: Pt[]; color: string; text?: string };
export type Tool = 'cross' | DrawKind | 'measure';

export const COLORS = ['#2962ff', '#e5484d', '#16a34a', '#f59e0b', '#a855f7', '#0ea5e9', '#64748b'];
export const DEFAULT_COLOR: Record<DrawKind, string> = { trend: '#2962ff', ray: '#2962ff', arrow: '#2962ff', hline: '#f59e0b', hray: '#f59e0b', vline: '#64748b', rect: '#a855f7', fib: '#64748b', long: '#16a34a', short: '#e5484d', text: '#2962ff', brush: '#e5484d' };
export const TWO_POINT: DrawKind[] = ['trend', 'ray', 'arrow', 'rect', 'fib'];
export const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export const FIB_COLORS = ['#787b86', '#e5484d', '#f59e0b', '#16a34a', '#0ea5e9', '#2962ff', '#787b86'];
export const TOOL_NAMES: Record<Tool, string> = {
  cross: 'Cursor', trend: 'Trend line', ray: 'Ray', arrow: 'Arrow', hline: 'Horizontal line', hray: 'Horizontal ray', vline: 'Vertical line', rect: 'Rectangle',
  fib: 'Fib retracement', long: 'Long position', short: 'Short position', text: 'Text', brush: 'Brush', measure: 'Measure',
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

/** Distance from point to segment (or ray when `ray`). */
export function segDist(px: number, py: number, x1: number, y1: number, x2: number, y2: number, ray = false) {
  const dx = x2 - x1, dy = y2 - y1, len = dx * dx + dy * dy;
  let k = len ? ((px - x1) * dx + (py - y1) * dy) / len : 0;
  k = ray ? Math.max(0, k) : Math.max(0, Math.min(1, k));
  return Math.hypot(px - (x1 + k * dx), py - (y1 + k * dy));
}

export type XY = { x: number; y: number };
/** Screen-space hit test. Returns 'body' or the index of the handle hit, or null. */
export function hit(d: Drawing, s: XY[], px: number, py: number, width: number, tol = 6): 'body' | number | null {
  for (let i = 0; i < s.length; i++) if (Math.hypot(s[i].x - px, s[i].y - py) <= tol + 2) return d.kind === 'hline' || d.kind === 'vline' ? 'body' : i;
  const [a, b] = s;
  switch (d.kind) {
    case 'trend': case 'arrow': return segDist(px, py, a.x, a.y, b.x, b.y) <= tol ? 'body' : null;
    case 'ray': return segDist(px, py, a.x, a.y, b.x, b.y, true) <= tol ? 'body' : null;
    case 'hline': return Math.abs(py - a.y) <= tol ? 'body' : null;
    case 'hray': return Math.abs(py - a.y) <= tol && px >= a.x - tol && px <= width ? 'body' : null;
    case 'vline': return Math.abs(px - a.x) <= tol ? 'body' : null;
    case 'rect': case 'fib': case 'long': case 'short': {
      const xs = s.map((q) => q.x), ys = s.map((q) => q.y);
      const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
      return px >= x1 - tol && px <= x2 + tol && py >= y1 - tol && py <= y2 + tol ? 'body' : null;
    }
    case 'text': return px >= a.x - 4 && px <= a.x + Math.max(40, (d.text || '').length * 8) && py >= a.y - 18 && py <= a.y + 6 ? 'body' : null;
    case 'brush': for (let i = 1; i < s.length; i++) if (segDist(px, py, s[i - 1].x, s[i - 1].y, s[i].x, s[i].y) <= tol) return 'body'; return null;
  }
  return null;
}

/** Moves one handle of a drawing; long/short keep their shape rules. */
export function moveHandle(d: Drawing, i: number, q: Pt): Drawing {
  const pts = d.pts.map((x) => ({ ...x }));
  if (d.kind === 'long' || d.kind === 'short') {
    // pts: 0 entry (left, entry price), 1 stop (right edge, stop price), 2 target (right edge, target price)
    if (i === 0) { const dp = q.p - pts[0].p; pts[0] = { t: Math.min(q.t, pts[1].t - 1), p: q.p }; pts[1].p += dp; pts[2].p += dp; }
    else if (i === 1) { pts[1] = { t: Math.max(q.t, pts[0].t + 1), p: d.kind === 'long' ? Math.min(q.p, pts[0].p) : Math.max(q.p, pts[0].p) }; pts[2].t = pts[1].t; }
    else { pts[2] = { t: Math.max(q.t, pts[0].t + 1), p: d.kind === 'long' ? Math.max(q.p, pts[0].p) : Math.min(q.p, pts[0].p) }; pts[1].t = pts[2].t; }
  } else pts[i] = q;
  return { ...d, pts };
}
export const moveAll = (d: Drawing, dt: number, dp: number): Drawing => ({ ...d, pts: d.pts.map((x) => ({ t: x.t + dt, p: x.p + dp })) });

/** A new long/short position drawing at a point: stop and target sized from the visible price range. */
export function positionTool(kind: 'long' | 'short', at: Pt, range: number, sec: number, id: string): Drawing {
  const r = range * 0.06, sgn = kind === 'long' ? 1 : -1, right = at.t + 24 * sec;
  return { id, kind, color: DEFAULT_COLOR[kind], pts: [at, { t: right, p: at.p - sgn * r }, { t: right, p: at.p + sgn * 2 * r }] };
}
export function positionInfo(d: Drawing, pip: number) {
  const [e, s, t] = d.pts, risk = Math.abs(e.p - s.p), reward = Math.abs(t.p - e.p);
  return { entry: e.p, stop: s.p, target: t.p, riskPips: risk / pip, rewardPips: reward / pip, rr: risk ? reward / risk : 0 };
}

/** Keeps stored drawings valid and small. */
export function cleanDrawings(x: unknown): Drawing[] {
  if (!Array.isArray(x)) return [];
  const kinds = Object.keys(DEFAULT_COLOR);
  return x.filter((d: any) => d && typeof d.id === 'string' && kinds.includes(d.kind) && Array.isArray(d.pts) && d.pts.length && d.pts.every((p: any) => Number.isFinite(p?.t) && Number.isFinite(p?.p)))
    .slice(-200).map((d: any) => ({ id: d.id, kind: d.kind, color: typeof d.color === 'string' ? d.color.slice(0, 20) : DEFAULT_COLOR[d.kind as DrawKind], pts: d.pts.slice(0, d.kind === 'brush' ? 400 : 3).map((p: any) => ({ t: +p.t, p: +p.p })), ...(typeof d.text === 'string' ? { text: d.text.slice(0, 200) } : {}) }));
}

/** Moving averages for the indicator menu. */
export const INDICATORS: { id: string; name: string; len: number; ema: boolean; color: string }[] = [
  { id: 'ema20', name: 'EMA 20', len: 20, ema: true, color: '#f59e0b' }, { id: 'ema50', name: 'EMA 50', len: 50, ema: true, color: '#2962ff' },
  { id: 'sma100', name: 'SMA 100', len: 100, ema: false, color: '#a855f7' }, { id: 'sma200', name: 'SMA 200', len: 200, ema: false, color: '#e5484d' },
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
