// Forex market sessions in their own local time, so daylight saving is handled by the time-zone database.
// The forex week runs from Sunday 17:00 to Friday 17:00 New York time.

export type Session = { id: 'sydney' | 'tokyo' | 'london' | 'newyork'; name: string; city: string; tz: string; open: number; close: number; color: string };
export const SESSIONS: Session[] = [
  { id: 'sydney', name: 'Sydney', city: 'Sydney', tz: 'Australia/Sydney', open: 7, close: 16, color: '#a855f7' },
  { id: 'tokyo', name: 'Tokyo', city: 'Tokyo', tz: 'Asia/Tokyo', open: 9, close: 18, color: '#f23645' },
  { id: 'london', name: 'London', city: 'London', tz: 'Europe/London', open: 8, close: 17, color: '#2962ff' },
  { id: 'newyork', name: 'New York', city: 'New York', tz: 'America/New_York', open: 8, close: 17, color: '#089981' },
];
const H = 3600e3, D = 24 * H;

type Parts = { y: number; m: number; d: number; h: number; min: number; wd: number };
const fmtCache = new Map<string, Intl.DateTimeFormat>();
/** Wall-clock parts of a UTC instant in a time zone. */
export function partsIn(ms: number, tz: string): Parts {
  let f = fmtCache.get(tz);
  if (!f) { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', weekday: 'short' }); fmtCache.set(tz, f); }
  const p: Record<string, string> = {}; for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
  return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour % 24, min: +p.minute, wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday) };
}
/** Minutes the zone is ahead of UTC at that instant. */
export function offsetMin(ms: number, tz: string) { const p = partsIn(ms, tz); return Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(ms / 60e3) * 60e3) / 60e3); }
/** UTC instant of a wall-clock time in a zone (y, m 1-12, d, hour may be fractional). */
export function zonedToUtc(y: number, m: number, d: number, hour: number, tz: string) {
  const guess = Date.UTC(y, m - 1, d) + hour * H;
  let t = guess - offsetMin(guess, tz) * 60e3;
  t = guess - offsetMin(t, tz) * 60e3;
  return t;
}

/** The forex market is shut from Friday 17:00 to Sunday 17:00 New York time. */
export function weekendClosed(ms: number) {
  const p = partsIn(ms, 'America/New_York');
  return (p.wd === 5 && p.h >= 17) || p.wd === 6 || (p.wd === 0 && p.h < 17);
}
/** When the market next opens (Sunday 17:00 New York) or next closes for the weekend (Friday 17:00 New York). */
export function weekendEdge(ms: number) {
  const p = partsIn(ms, 'America/New_York'), closed = weekendClosed(ms);
  const target = closed ? 0 : 5; let add = (target - p.wd + 7) % 7;
  let t = zonedToUtc(p.y, p.m, p.d + add, 17, 'America/New_York');
  if (t <= ms) { add += 7; t = zonedToUtc(p.y, p.m, p.d + add, 17, 'America/New_York'); }
  return { closed, at: t };
}

/** Session windows (UTC ms) whose local day is within a day of `ms`. */
export function windows(s: Session, ms: number) {
  const p = partsIn(ms, s.tz), out: { start: number; end: number }[] = [];
  for (const k of [-1, 0, 1, 2]) {
    const start = zonedToUtc(p.y, p.m, p.d + k, s.open, s.tz), end = zonedToUtc(p.y, p.m, p.d + k, s.close, s.tz);
    const lp = partsIn(start + H, s.tz); if (lp.wd === 0 || lp.wd === 6) continue; // sessions trade Monday to Friday local time
    out.push({ start, end });
  }
  return out;
}

export type SessionState = { s: Session; open: boolean; start: number; end: number; next: number };
/** Open/closed state of each session at `ms`, with the next change. */
export function sessionStates(ms: number): SessionState[] {
  const wk = weekendClosed(ms);
  return SESSIONS.map((s) => {
    const ws = windows(s, ms), cur = ws.find((w) => w.start <= ms && ms < w.end && !weekendClosed(Math.max(w.start, ms)));
    if (cur && !wk) return { s, open: true, start: cur.start, end: cur.end, next: cur.end };
    const nx = ws.find((w) => w.start > ms && !weekendClosed(w.start)) || (() => { const later = windows(s, ms + 3 * D).find((w) => w.start > ms && !weekendClosed(w.start)); return later; })();
    // Sydney's Monday session starts before the market reopens: it opens when the week opens.
    const open = nx ? Math.max(nx.start, weekendEdge(ms).closed ? weekendEdge(ms).at : nx.start) : ms + D;
    return { s, open: false, start: nx?.start ?? open, end: nx?.end ?? open, next: open };
  });
}

/** Rough liquidity: highest when London and New York overlap. */
export function volume(states: SessionState[]): 'High' | 'Medium' | 'Low' | 'Closed' {
  const o = new Set(states.filter((x) => x.open).map((x) => x.s.id));
  if (!o.size) return 'Closed';
  if (o.has('london') && o.has('newyork')) return 'High';
  if (o.has('london') || o.has('newyork') || (o.has('tokyo') && o.has('sydney'))) return 'Medium';
  return 'Low';
}

/** Parts of each session inside one local day of `tz` (hours 0–24 from that day's midnight), for the timeline. */
export function dayBars(dayStartMs: number, dayEndMs: number) {
  return SESSIONS.map((s) => {
    const seen = new Set<number>(), segs: { a: number; b: number }[] = [];
    for (const w of [...windows(s, dayStartMs), ...windows(s, dayEndMs)]) {
      if (seen.has(w.start)) continue; seen.add(w.start);
      const a = Math.max(w.start, dayStartMs), b = Math.min(w.end, dayEndMs);
      if (b > a) segs.push({ a: (a - dayStartMs) / H, b: (b - dayStartMs) / H });
    }
    return { s, segs };
  });
}

export const fmtDur = (ms: number) => { const m = Math.max(0, Math.round(ms / 60e3)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), mm = m % 60; return d ? `${d}d ${h}h` : h ? `${h}h ${mm}m` : `${mm}m`; };

/** Pairs that usually move most while a session is open. */
export const PAIRS: Record<Session['id'] | 'overlap', string[]> = {
  sydney: ['AUDUSD', 'NZDUSD', 'AUDJPY', 'AUDNZD'],
  tokyo: ['USDJPY', 'EURJPY', 'GBPJPY', 'AUDJPY'],
  london: ['EURUSD', 'GBPUSD', 'EURGBP', 'XAUUSD', 'GER40'],
  newyork: ['EURUSD', 'USDCAD', 'XAUUSD', 'US30', 'NAS100'],
  overlap: ['EURUSD', 'GBPUSD', 'XAUUSD', 'USDCHF'],
};
const WEIGHT: Record<Session['id'], number> = { sydney: 0.45, tokyo: 0.75, london: 1.25, newyork: 1.1 };
/** 0–1 estimate of how busy the market usually is (more and bigger sessions, overlaps count extra). */
export function volumeScore(ms: number) {
  const o = sessionStates(ms).filter((x) => x.open).map((x) => x.s.id); if (!o.length) return 0;
  let v = o.reduce((a, id) => a + WEIGHT[id], 0);
  if (o.includes('london') && o.includes('newyork')) v += 0.9;
  if (o.includes('tokyo') && o.includes('london')) v += 0.25;
  return Math.min(1, v / 3.25);
}
/** Next session opens and closes after `ms`, in time order. */
export function upcoming(ms: number, n = 6) {
  const ev: { at: number; s: Session; kind: 'opens' | 'closes' }[] = [];
  for (const s of SESSIONS) for (const k of [0, 1, 2, 3]) for (const w of windows(s, ms + k * D)) {
    if (weekendClosed(w.start + 60e3) && weekendClosed(w.end - 60e3)) continue;
    const st = weekendClosed(w.start) ? weekendEdge(w.start).at : w.start, en = weekendClosed(w.end - 60e3) ? weekendEdge(w.start).at : w.end;
    if (st > ms) ev.push({ at: st, s, kind: 'opens' }); if (en > ms && en > st) ev.push({ at: en, s, kind: 'closes' });
  }
  const seen = new Set<string>();
  return ev.sort((a, b) => a.at - b.at).filter((e) => { const k = e.s.id + e.kind + e.at; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, n);
}
/** Short zone label such as "GMT+5:30". */
export function gmtLabel(ms: number, tz: string) { const o = offsetMin(ms, tz), a = Math.abs(o); return `GMT${o >= 0 ? '+' : '−'}${Math.floor(a / 60)}${a % 60 ? ':' + String(a % 60).padStart(2, '0') : ''}`; }
export const hhmm = (ms: number, tz: string, h12 = false) => { const p = partsIn(ms, tz); if (!h12) return `${String(p.h).padStart(2, '0')}:${String(p.min).padStart(2, '0')}`; const h = p.h % 12 || 12; return `${h}:${String(p.min).padStart(2, '0')} ${p.h < 12 ? 'am' : 'pm'}`; };
