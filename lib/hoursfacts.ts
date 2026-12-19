// Facts for the market hours pages, worked out from the time-zone database (never typed by hand).
// Every helper takes an IANA time zone, so daylight saving in London, New York, Sydney and the visitor's own country is handled.
import { partsIn, zonedToUtc, offsetMin, gmtLabel } from './sessions';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n: number) => String(n).padStart(2, '0');
type Ymd = { y: number; m: number; d: number };

/** "09:00" in `tz`, with "(+1 day)" or "(previous day)" when it falls on another local day than `ref`. */
export function clock(ms: number, tz: string, ref?: number) {
  const p = partsIn(ms, tz); let tag = '';
  if (ref !== undefined) { const r = partsIn(ref, tz), diff = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(r.y, r.m - 1, r.d)) / 864e5); if (diff) tag = diff > 0 ? ' (+1 day)' : ' (previous day)'; }
  return `${two(p.h)}:${two(p.min)}${tag}`;
}
/** "Monday 06:00" in `tz`. */
export const dayClock = (ms: number, tz: string) => `${DAYS[partsIn(ms, tz).wd]} ${clock(ms, tz)}`;
/** "Friday 25 Dec, 06:00" in `tz`. */
export const dateClock = (ms: number, tz: string) => { const p = partsIn(ms, tz); return `${DAYS[p.wd]} ${p.d} ${MON[p.m - 1]}, ${clock(ms, tz)}`; };
export const shortDate = (x: Ymd) => `${x.d} ${MON[x.m - 1]}`;
export const longDate = (x: Ymd) => `${DAYS[new Date(Date.UTC(x.y, x.m - 1, x.d)).getUTCDay()]} ${x.d} ${MON[x.m - 1]} ${x.y}`;

/** A session window on a given date, as local clock text in `tz`. */
export function windowText(d: Ymd, open: number, close: number, cityTz: string, tz: string) {
  const a = zonedToUtc(d.y, d.m, d.d, open, cityTz), b = zonedToUtc(d.y, d.m, d.d, close, cityTz);
  return `${clock(a, tz)} – ${clock(b, tz, a)}`;
}
export const londonText = (d: Ymd, tz: string) => windowText(d, 8, 17, 'Europe/London', tz);
export const newYorkText = (d: Ymd, tz: string) => windowText(d, 8, 17, 'America/New_York', tz);
export const tokyoText = (d: Ymd, tz: string) => windowText(d, 9, 18, 'Asia/Tokyo', tz);
export const sydneyText = (d: Ymd, tz: string) => windowText(d, 7, 16, 'Australia/Sydney', tz);
/** London–New York overlap: New York 08:00 until London 17:00. */
export function overlapText(d: Ymd, tz: string) {
  const a = zonedToUtc(d.y, d.m, d.d, 8, 'America/New_York'), b = zonedToUtc(d.y, d.m, d.d, 17, 'Europe/London');
  return `${clock(a, tz)} – ${clock(b, tz, a)}`;
}
/** Weekly open (Sunday 17:00 New York) and close (Friday 17:00 New York) for the week that contains `d`. */
export function weekText(d: Ymd, tz: string) {
  const wd = new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();
  return { open: dayClock(zonedToUtc(d.y, d.m, d.d - wd, 17, 'America/New_York'), tz), close: dayClock(zonedToUtc(d.y, d.m, d.d - wd + 5, 17, 'America/New_York'), tz) };
}
/** Gold (XAUUSD / COMEX): opens Sunday 18:00 New York, closes Friday 17:00, daily break 17:00–18:00 New York. */
export function goldText(d: Ymd, tz: string) {
  const wd = new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay();
  const open = zonedToUtc(d.y, d.m, d.d - wd, 18, 'America/New_York'), close = zonedToUtc(d.y, d.m, d.d - wd + 5, 17, 'America/New_York');
  const a = zonedToUtc(d.y, d.m, d.d, 17, 'America/New_York'), b = zonedToUtc(d.y, d.m, d.d, 18, 'America/New_York');
  return { open: dayClock(open, tz), close: dayClock(close, tz), pause: `${clock(a, tz)} – ${clock(b, tz, a)}` };
}

export type Span = { value: string; ranges: [Ymd, Ymd][] };
/** Walks every day of `year` and groups the days on which `fn` gives the same text (for example the London session in Lagos time). */
export function spans(year: number, fn: (d: Ymd) => string, onlyWeekday?: number): Span[] {
  const out: Span[] = []; let cur: { value: string; from: Ymd; to: Ymd } | null = null;
  const push = () => { if (!cur) return; const s = out.find((x) => x.value === cur!.value); if (s) s.ranges.push([cur.from, cur.to]); else out.push({ value: cur.value, ranges: [[cur.from, cur.to]] }); };
  const days: { d: Ymd; v: string }[] = [];
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 864e5) {
    const dt = new Date(t), d = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
    if (onlyWeekday !== undefined && dt.getUTCDay() !== onlyWeekday) continue;
    days.push({ d, v: fn(d) });
  }
  // A window that runs across the night the local clocks change is an hour longer or shorter for that one night; count that day with the day before.
  if (onlyWeekday === undefined) for (let i = 1; i < days.length - 1; i++) if (days[i].v !== days[i - 1].v && days[i].v !== days[i + 1].v) days[i].v = days[i - 1].v;
  for (const { d, v } of days) { if (cur && cur.value === v) cur.to = d; else { push(); cur = { value: v, from: d, to: d }; } }
  push(); return out;
}
export const rangeText = (r: [Ymd, Ymd][]) => r.map(([a, b]) => (a.m === b.m && a.d === b.d ? shortDate(a) : `${shortDate(a)} – ${shortDate(b)}`)).join(' and ');

/** Days (local to `tz`) on which the zone's UTC offset changes during `year`. */
export function clockChanges(tz: string, year: number) {
  const out: { date: Ymd; from: string; to: string; forward: boolean }[] = [];
  let prev = offsetMin(Date.UTC(year, 0, 1), tz);
  for (let t = Date.UTC(year, 0, 1) + 3600e3; t < Date.UTC(year + 1, 0, 1); t += 3600e3) {
    const o = offsetMin(t, tz); if (o === prev) continue;
    const p = partsIn(t, tz);
    out.push({ date: { y: p.y, m: p.m, d: p.d }, from: gmtLabel(t - 3600e3, tz), to: gmtLabel(t, tz), forward: o > prev }); prev = o;
  }
  return out;
}

/** The periods of `year` in which the four session times in `tz` stay the same, in order, for a year table. */
export function sessionPeriods(year: number, tz: string) {
  const key = (d: Ymd) => [sydneyText(d, tz), tokyoText(d, tz), londonText(d, tz), newYorkText(d, tz), overlapText(d, tz)].join('|');
  const rows: { from: Ymd; to: Ymd; sydney: string; tokyo: string; london: string; newyork: string; overlap: string }[] = [];
  for (let t = Date.UTC(year, 0, 1); t < Date.UTC(year + 1, 0, 1); t += 864e5) {
    const dt = new Date(t), d = { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() }, last = rows[rows.length - 1];
    const nx = new Date(t + 864e5), next = { y: nx.getUTCFullYear(), m: nx.getUTCMonth() + 1, d: nx.getUTCDate() };
    let k = key(d);
    // Same rule as spans(): a one-night change caused by a clock switch is counted with the day before.
    if (last && k !== key(last.from) && k !== key(next) && t + 864e5 < Date.UTC(year + 1, 0, 1)) k = key(last.from);
    if (last && key(last.from) === k) { last.to = d; continue; }
    const [sydney, tokyo, london, newyork, overlap] = k.split('|');
    rows.push({ from: d, to: d, sydney, tokyo, london, newyork, overlap });
  }
  return rows;
}
