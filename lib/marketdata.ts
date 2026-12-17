// Server-side market data for the AI Copilot: candles from Yahoo Finance's public chart feed (futures, shifted to the spot
// price for gold and silver), spot prices from gold-api.com and this week's economic calendar from the ForexFactory feed.
// Everything is cached in memory so many visitors cost only a few upstream requests a minute.
import type { Bar, CalEvent, Sym } from './copilot';

const YH: Record<Sym, string> = { XAUUSD: 'GC=F', XAGUSD: 'SI=F', DXY: 'DX-Y.NYB', OIL: 'CL=F' };
const SPOT: Partial<Record<Sym, string>> = { XAUUSD: 'XAU', XAGUSD: 'XAG' };
const cache = new Map<string, { at: number; v: any }>();
async function cached<T>(key: string, ttlMs: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttlMs) return hit.v as T;
  try { const v = await fn(); cache.set(key, { at: Date.now(), v }); return v; }
  catch (e) { if (hit) return hit.v as T; throw e; }
}

async function yahoo(sym: Sym, interval: string, range: string): Promise<Bar[]> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YH[sym])}?interval=${interval}&range=${range}`;
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (TradeLogView Copilot)', Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('yahoo ' + r.status);
  const j: any = await r.json(), res = j?.chart?.result?.[0], ts: number[] = res?.timestamp || [], q = res?.indicators?.quote?.[0] || {};
  const out: Bar[] = [];
  for (let i = 0; i < ts.length; i++) {
    const o = q.open?.[i], h = q.high?.[i], l = q.low?.[i], c = q.close?.[i];
    if ([o, h, l, c].every((x) => typeof x === 'number' && Number.isFinite(x) && x > 0)) out.push({ t: ts[i], o, h, l, c });
  }
  return out;
}

async function spot(sym: Sym): Promise<number | null> {
  const m = SPOT[sym]; if (!m) return null;
  try {
    const r = await fetch('https://api.gold-api.com/price/' + m, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    const p = Number((await r.json())?.price); return r.ok && Number.isFinite(p) && p > 0 ? p : null;
  } catch { return null; }
}

const shift = (bars: Bar[], d: number) => (d ? bars.map((b) => ({ t: b.t, o: b.o + d, h: b.h + d, l: b.l + d, c: b.c + d })) : bars);

export type Candles = { m1: Bar[]; m5: Bar[]; h1: Bar[]; d1: Bar[]; offset: number; spot: number | null; source: string };
/** All the candles one symbol needs, shifted so the last close matches spot (gold and silver). */
export function candles(sym: Sym, withM1 = false): Promise<Candles> {
  return cached(`c:${sym}:${withM1 ? 1 : 0}`, 30_000, async () => {
    const [m5, h1, d1, m1, sp] = await Promise.all([
      yahoo(sym, '5m', '5d'), cached(`h1:${sym}`, 120_000, () => yahoo(sym, '60m', '1mo')), cached(`d1:${sym}`, 600_000, () => yahoo(sym, '1d', '6mo')),
      withM1 ? yahoo(sym, '1m', '1d').catch(() => [] as Bar[]) : Promise.resolve([] as Bar[]), spot(sym),
    ]);
    if (m5.length < 50) throw new Error('not enough data');
    const last = (m1.length ? m1 : m5)[(m1.length ? m1 : m5).length - 1].c;
    // Futures trade above spot by a few dollars; only shift when the gap looks like that (not a bad quote).
    const off = sp && Math.abs(sp - last) / last < 0.03 ? sp - last : 0;
    return { m1: shift(m1, off), m5: shift(m5, off), h1: shift(h1, off), d1: shift(d1, off), offset: off, spot: sp, source: SPOT[sym] && off ? `${YH[sym]} futures, shifted to spot` : YH[sym] };
  });
}

/** This week's economic calendar (high and medium impact). The feed asks for few requests, so it is cached for 30 minutes. */
export function calendar(): Promise<CalEvent[]> {
  return cached('cal', 30 * 60_000, async () => {
    const r = await fetch('https://nfs.faireconomy.media/ff_calendar_thisweek.json', { headers: { 'User-Agent': 'TradeLogView Copilot' }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('calendar ' + r.status);
    const j: any[] = await r.json();
    return j.map((e) => ({ title: String(e.title || '').slice(0, 80), country: String(e.country || ''), t: Math.floor(Date.parse(e.date) / 1000), impact: e.impact, forecast: e.forecast || undefined, previous: e.previous || undefined }))
      .filter((e) => Number.isFinite(e.t) && (e.impact === 'High' || e.impact === 'Medium')) as CalEvent[];
  }).catch(() => []);
}
