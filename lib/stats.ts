import { clamp, ymd, pad, sm, pct, dur, uid } from './format';

export type Trade = {
  id: string;
  account: string;
  symbol: string;
  side: 'long' | 'short';
  qty: number;
  entry: number;
  exit: number;
  openTime: string;
  closeTime: string;
  fees: number;
  pnl: number;
  setup?: string;
  tags?: string[];
  mistakes?: string[];
  notes?: string;
  rating?: number;
  importId?: string;
  ext?: string;
  unit?: string;
  tg?: Record<string, string[]>;
  sl?: number;
  tp?: number;
  chart?: string;
  charts?: string[];
  pb?: string;
  rules?: Record<string, boolean>;
  reviewed?: boolean;
  note?: string;
  aiT?: number; // when the AI tagger agent looked at this trade
};

export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const SETUPS = ['Breakout', 'Pullback', 'VWAP bounce', 'Gap and go', 'Reversal'];
export const MISTAKES = ['FOMO', 'Oversized', 'Early exit', 'Moved stop', 'Late entry', 'No plan'];

export const holdMin = (t: Trade) => (new Date(t.closeTime).getTime() - new Date(t.openTime).getTime()) / 60000;
export const byClose = (a: Trade, b: Trade) => new Date(a.closeTime).getTime() - new Date(b.closeTime).getTime();
export const calcPnl = (t: Pick<Trade, 'exit' | 'entry' | 'side' | 'qty' | 'fees'>) =>
  +((t.exit - t.entry) * (t.side === 'long' ? 1 : -1) * t.qty - (t.fees || 0)).toFixed(2);

export type Stats = ReturnType<typeof stats>;
export function stats(ts: Trade[]) {
  let net = 0, gw = 0, gl = 0, w = 0, l = 0, fees = 0, hold = 0, hW = 0, hL = 0, bw = 0, bl = 0, peak = 0, eq = 0, dd = 0, cw = 0, cl = 0, mcw = 0, mcl = 0;
  const days: Record<string, number> = {};
  for (const t of ts) {
    net += t.pnl; fees += t.fees || 0;
    const h = holdMin(t); hold += h;
    if (t.pnl > 0) { w++; gw += t.pnl; hW += h; cw++; cl = 0; bw = Math.max(bw, t.pnl); }
    else if (t.pnl < 0) { l++; gl += t.pnl; hL += h; cl++; cw = 0; bl = Math.min(bl, t.pnl); }
    mcw = Math.max(mcw, cw); mcl = Math.max(mcl, cl);
    eq += t.pnl; peak = Math.max(peak, eq); dd = Math.min(dd, eq - peak);
    const d = ymd(t.closeTime); days[d] = (days[d] || 0) + t.pnl;
  }
  const n = ts.length, dv = Object.values(days), avgW = w ? gw / w : 0, avgL = l ? gl / l : 0;
  return {
    n, net, gw, gl, w, l, fees, wr: n ? w / n : 0, pf: gl ? gw / -gl : gw ? Infinity : 0, avgW, avgL,
    rr: avgL ? avgW / -avgL : 0, exp: n ? net / n : 0, bw, bl, dd, mcw, mcl, hold: n ? hold / n : 0,
    hW: w ? hW / w : 0, hL: l ? hL / l : 0, days, dayN: dv.length,
    dayWr: dv.length ? dv.filter((v) => v > 0).length / dv.length : 0,
    bestDay: dv.length ? Math.max(...dv) : 0, worstDay: dv.length ? Math.min(...dv) : 0, rf: dd ? net / -dd : 0,
  };
}

export function edge(s: Stats) {
  const parts: [string, number][] = [
    ['Win %', clamp(s.wr / 0.6)],
    ['Profit factor', clamp((Math.min(s.pf, 9) - 0.5) / 2)],
    ['Win/loss', clamp(s.rr / 2)],
    ['Recovery', s.net > 0 ? clamp(s.rf / 4) : 0],
    ['Consistency', clamp(s.dayWr / 0.65)],
    ['Drawdown', s.net > 0 ? clamp(1 - -s.dd / (-s.dd + s.net)) : 0],
  ];
  return { parts, score: s.n ? Math.round((parts.reduce((a, p) => a + p[1], 0) / parts.length) * 100) : 0 };
}
export const scoreLabel = (s: number) => (s >= 80 ? 'Great' : s >= 60 ? 'Good' : s >= 40 ? 'Fair' : 'Needs work');

export type Group = { label: string; net: number; n: number; w: number };
export function groupBy(ts: Trade[], fn: (t: Trade) => string | string[] | undefined | null): Group[] {
  const m: Record<string, Group> = {};
  for (const t of ts) {
    const ks = ([] as (string | undefined | null)[]).concat(fn(t) as any);
    for (const k of ks) {
      if (k == null || k === '') continue;
      const g = m[k] || (m[k] = { label: k, net: 0, n: 0, w: 0 });
      g.net += t.pnl; g.n++; if (t.pnl > 0) g.w++;
    }
  }
  return Object.values(m);
}

export function insights(ts: Trade[], s: Stats): [boolean, string][] {
  if (ts.length < 8) return [];
  const out: [boolean, string][] = [];
  const wd = groupBy(ts, (t) => DOW[new Date(t.openTime).getDay()]).sort((a, b) => b.net - a.net);
  if (wd.length > 1) out.push([wd[0].net > 0, `${wd[0].label} is your best day (${sm(wd[0].net)}); ${wd[wd.length - 1].label} is your weakest (${sm(wd[wd.length - 1].net)}).`]);
  const am = ts.filter((t) => new Date(t.openTime).getHours() < 12), pm = ts.filter((t) => new Date(t.openTime).getHours() >= 12);
  if (am.length && pm.length) {
    const a = am.reduce((x, t) => x + t.pnl, 0), p = pm.reduce((x, t) => x + t.pnl, 0);
    out.push([a > p ? a > 0 : p > 0, `Morning trades made ${sm(a)}; afternoon trades made ${sm(p)}. ${a > p ? 'Consider trading less after lunch.' : 'Your afternoons are stronger than your mornings.'}`]);
  }
  const mk = ts.filter((t) => t.mistakes && t.mistakes.length);
  if (mk.length) {
    const c = mk.reduce((x, t) => x + t.pnl, 0);
    const top = groupBy(mk, (t) => t.mistakes).sort((a, b) => a.net - b.net)[0];
    out.push([false, `Trades tagged with mistakes cost ${sm(c)} over ${mk.length} trades. The costliest is “${top.label}” (${sm(top.net)}).`]);
  }
  if (s.hW && s.hL && s.hL > s.hW * 1.2) out.push([false, `You hold losing trades ${(s.hL / s.hW).toFixed(1)}× longer than winners (${dur(s.hL)} vs ${dur(s.hW)}). Cut losers sooner.`]);
  const st = groupBy(ts, (t) => t.setup).filter((g) => g.n >= 5).sort((a, b) => b.net - a.net);
  if (st.length > 1) out.push([true, `Best setup: ${st[0].label} (${sm(st[0].net)}, ${pct(st[0].w / st[0].n, 0)} win). Weakest: ${st[st.length - 1].label} (${sm(st[st.length - 1].net)}).`]);
  return out;
}

export const WHATIF: [string, string][] = [
  ['top2', 'Only my top 2 setups'],
  ['am', 'No trades after 12:00'],
  ['noworst', 'Skip my worst weekday'],
  ['nomk', 'No mistake-tagged trades'],
  ['stop2', 'Stop after 2 losses a day'],
];
export function whatIf(k: string, ts: Trade[]) {
  const s = stats(ts);
  let keep = ts, label = '';
  if (k === 'top2') {
    const g = groupBy(ts, (t) => t.setup).sort((a, b) => b.net - a.net).slice(0, 2).map((x) => x.label);
    keep = ts.filter((t) => g.includes(t.setup || '')); label = g.length ? 'Only ' + g.join(' and ') : 'Only tagged setups';
  } else if (k === 'am') { keep = ts.filter((t) => new Date(t.openTime).getHours() < 12); label = 'Mornings only'; }
  else if (k === 'noworst') {
    const w = groupBy(ts, (t) => DOW[new Date(t.openTime).getDay()]).sort((a, b) => a.net - b.net)[0];
    keep = w ? ts.filter((t) => DOW[new Date(t.openTime).getDay()] !== w.label) : ts; label = w ? `Skipping ${w.label}s` : 'Skipping your worst day';
  } else if (k === 'nomk') { keep = ts.filter((t) => !(t.mistakes && t.mistakes.length)); label = 'Without mistake-tagged trades'; }
  else if (k === 'stop2') {
    const c: Record<string, number> = {};
    keep = ts.filter((t) => { const d = ymd(t.openTime); c[d] = c[d] || 0; if (c[d] >= 2) return false; if (t.pnl < 0) c[d]++; return true; });
    label = 'Stopping after 2 losing trades a day';
  }
  const ks = stats(keep), d = +(ks.net - s.net).toFixed(2);
  let text = `${label}: ${ks.n} of ${s.n} trades for ${sm(ks.net)} instead of ${sm(s.net)}.`;
  if (k === 'top2' && s.net > 0 && ks.net > 0) text = `${label.replace('Only ', '')} made ${pct(ks.net / s.net, 0)} of your profit. Everything else netted ${sm(s.net - ks.net)}.`;
  return { d, text };
}
export const bestWhatIf = (ts: Trade[]) => WHATIF.map((x) => [x[0], whatIf(x[0], ts).d] as [string, number]).sort((a, b) => b[1] - a[1])[0][0];

/* Sample data for the public demo */
function rng(seed: number) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const SYMS: Record<string, number> = { AAPL: 228, TSLA: 342, NVDA: 146, SPY: 598, QQQ: 512, AMD: 138, MSFT: 432, META: 585, AMZN: 207 };
export function sampleTrades(): Trade[] {
  const r = rng(42), out: Trade[] = [], end = new Date(); end.setDate(end.getDate() - 1);
  const syms = Object.keys(SYMS);
  for (let i = 110; i >= 0; i--) {
    const d = new Date(end); d.setDate(end.getDate() - i); const wd = d.getDay(); if (wd === 0 || wd === 6) continue;
    const k = Math.floor(r() * 5);
    for (let j = 0; j < k; j++) {
      const sym = syms[Math.floor(r() * syms.length)], side = r() < 0.62 ? 'long' : 'short';
      const qty = [10, 20, 25, 50, 75, 100, 150, 200][Math.floor(r() * 8)];
      const setup = SETUPS[Math.floor(r() * SETUPS.length)];
      const open = new Date(d); open.setHours(9, 35 + Math.floor(r() * 350), Math.floor(r() * 60));
      const p = 0.53 + ({ Breakout: 0.06, Pullback: 0.1, 'VWAP bounce': 0.03, 'Gap and go': -0.05, Reversal: -0.09 } as any)[setup] + (wd === 1 ? -0.08 : wd === 2 ? 0.06 : 0) + (open.getHours() >= 13 ? -0.07 : 0.04);
      const win = r() < p, mv = win ? 0.004 + r() * 0.014 : -(0.003 + r() * 0.008);
      const entry = +(SYMS[sym] * (0.9 + r() * 0.2)).toFixed(2), exit = +(entry * (1 + (side === 'long' ? mv : -mv))).toFixed(2);
      const hold = win ? 3 + r() * 80 : 4 + r() * 150, close = new Date(open.getTime() + hold * 60000);
      const mistakes = (!win && r() < 0.45) || r() < 0.06 ? [MISTAKES[Math.floor(r() * MISTAKES.length)]] : [];
      const t: Trade = { id: uid(), account: 'Demo', symbol: sym, side: side as any, qty, entry, exit, openTime: open.toISOString(), closeTime: close.toISOString(), fees: +Math.max(1, qty * 0.01).toFixed(2), pnl: 0, setup, tags: [], mistakes, notes: '', rating: 0, importId: 'demo' };
      t.pnl = calcPnl(t); out.push(t);
    }
  }
  return out.sort(byClose);
}
export const hourKey = (t: Trade) => pad(new Date(t.openTime).getHours()) + ':00';
