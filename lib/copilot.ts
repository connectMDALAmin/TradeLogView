// AI Copilot analysis engine. Pure code, used on the server and in the browser: every level, zone and target here is
// calculated from candles, so the AI only talks about numbers this file produced. Analysis only: nothing here places trades.

export type Bar = { t: number; o: number; h: number; l: number; c: number }; // t = UTC seconds (bar open)
export type TF = 'M1' | 'M5' | 'M15' | 'H1' | 'H4' | 'D1';
export const TF_SEC: Record<TF, number> = { M1: 60, M5: 300, M15: 900, H1: 3600, H4: 14400, D1: 86400 };
export type Dir = 'long' | 'short';
export type Bias = 'bull' | 'bear' | 'neutral';

export type Sym = 'XAUUSD' | 'XAGUSD' | 'DXY' | 'OIL';
export const SYMS: Record<Sym, { name: string; dp: number }> = {
  XAUUSD: { name: 'Gold', dp: 2 }, XAGUSD: { name: 'Silver', dp: 3 }, DXY: { name: 'US Dollar Index', dp: 3 }, OIL: { name: 'WTI crude oil', dp: 2 },
};
export const isSym = (s: unknown): s is Sym => typeof s === 'string' && s in SYMS;
export const isTF = (s: unknown): s is TF => typeof s === 'string' && s in TF_SEC;

/** Group bars into a longer timeframe (UTC-aligned buckets). */
export function agg(bars: Bar[], sec: number): Bar[] {
  const out: Bar[] = [];
  for (const b of bars) {
    const t = Math.floor(b.t / sec) * sec, last = out[out.length - 1];
    if (last && last.t === t) { last.h = Math.max(last.h, b.h); last.l = Math.min(last.l, b.l); last.c = b.c; }
    else out.push({ t, o: b.o, h: b.h, l: b.l, c: b.c });
  }
  return out;
}

export function atr(bars: Bar[], n = 14): number {
  if (bars.length < 2) return bars.length ? bars[0].h - bars[0].l : 0;
  const s = bars.slice(-n - 1); let sum = 0;
  for (let i = 1; i < s.length; i++) sum += Math.max(s[i].h - s[i].l, Math.abs(s[i].h - s[i - 1].c), Math.abs(s[i].l - s[i - 1].c));
  return sum / (s.length - 1);
}

export type Swing = { i: number; t: number; p: number; kind: 'high' | 'low' };
/** Fractal swing points: a high (low) that is the extreme of k bars on each side. */
export function swings(bars: Bar[], k = 2): Swing[] {
  const out: Swing[] = [];
  for (let i = k; i < bars.length - k; i++) {
    let hi = true, lo = true;
    for (let j = i - k; j <= i + k; j++) { if (j === i) continue; const left = j < i; if (left ? bars[j].h >= bars[i].h : bars[j].h > bars[i].h) hi = false; if (left ? bars[j].l <= bars[i].l : bars[j].l < bars[i].l) lo = false; }
    if (hi) out.push({ i, t: bars[i].t, p: bars[i].h, kind: 'high' });
    if (lo) out.push({ i, t: bars[i].t, p: bars[i].l, kind: 'low' });
  }
  return out;
}

export type StructEvent = { i: number; t: number; type: 'BOS' | 'CHoCH'; dir: Dir; level: number };
/** Market structure: a close beyond the last swing high/low is a break. Against the current trend it is a change of character. */
export function structure(bars: Bar[], k = 2): { events: StructEvent[]; trend: Bias } {
  const sw = swings(bars, k), events: StructEvent[] = [];
  let trend: Bias = 'neutral', hi: Swing | null = null, lo: Swing | null = null, si = 0;
  for (let i = 0; i < bars.length; i++) {
    while (si < sw.length && sw[si].i + k <= i) { const s = sw[si++]; if (s.kind === 'high') hi = s; else lo = s; }
    const c = bars[i].c;
    if (hi && c > hi.p) { events.push({ i, t: bars[i].t, type: trend === 'bear' ? 'CHoCH' : 'BOS', dir: 'long', level: hi.p }); trend = 'bull'; hi = null; }
    else if (lo && c < lo.p) { events.push({ i, t: bars[i].t, type: trend === 'bull' ? 'CHoCH' : 'BOS', dir: 'short', level: lo.p }); trend = 'bear'; lo = null; }
  }
  return { events, trend };
}

export type Zone = { kind: 'FVG' | 'OB'; dir: Dir; top: number; bot: number; t: number; i: number };
/** Fair value gaps not yet fully filled, newest first. */
export function fvgs(bars: Bar[], lookback = 80): Zone[] {
  const out: Zone[] = [], from = Math.max(2, bars.length - lookback);
  for (let i = from; i < bars.length; i++) {
    const a = bars[i - 2], c = bars[i];
    let z: Zone | null = null;
    if (a.h < c.l) z = { kind: 'FVG', dir: 'long', top: c.l, bot: a.h, t: bars[i - 1].t, i: i - 1 };
    else if (a.l > c.h) z = { kind: 'FVG', dir: 'short', top: a.l, bot: c.h, t: bars[i - 1].t, i: i - 1 };
    if (!z) continue;
    let filled = false;
    for (let j = i + 1; j < bars.length && !filled; j++) filled = z.dir === 'long' ? bars[j].l <= z.bot : bars[j].h >= z.top;
    if (!filled) out.push(z);
  }
  return out.reverse();
}

/** Order block: the last opposite-colour candle before the move that broke structure. */
export function orderBlocks(bars: Bar[], events: StructEvent[]): Zone[] {
  const out: Zone[] = [];
  for (const e of [...events].reverse().slice(0, 6)) {
    for (let j = e.i - 1; j >= Math.max(0, e.i - 15); j--) {
      const b = bars[j], down = b.c < b.o, up = b.c > b.o;
      if ((e.dir === 'long' && down) || (e.dir === 'short' && up)) {
        const z: Zone = { kind: 'OB', dir: e.dir, top: e.dir === 'long' ? Math.max(b.o, b.c) : b.h, bot: e.dir === 'long' ? b.l : Math.min(b.o, b.c), t: b.t, i: j };
        let broken = false;
        for (let k = e.i + 1; k < bars.length && !broken; k++) broken = e.dir === 'long' ? bars[k].c < z.bot : bars[k].c > z.top;
        if (!broken) out.push(z);
        break;
      }
    }
  }
  return out;
}

export type Levels = {
  asiaH?: number; asiaL?: number; lonH?: number; lonL?: number; nyH?: number; nyL?: number;
  pdH?: number; pdL?: number; h24: number; l24: number; session: 'Asia' | 'London' | 'New York' | 'Closed';
};
const hourUTC = (t: number) => new Date(t * 1000).getUTCHours();
export function sessionOf(t: number): Levels['session'] {
  const d = new Date(t * 1000), h = d.getUTCHours(), wd = d.getUTCDay();
  if (wd === 6 || (wd === 0 && h < 22) || (wd === 5 && h >= 21)) return 'Closed';
  return h >= 13 && h < 21 ? 'New York' : h >= 7 && h < 13 ? 'London' : 'Asia';
}
/** Session highs and lows of the current UTC day (Asia 00–07, London 07–13, New York 13–21 UTC), yesterday's range and the last 24 hours. */
export function levels(m5: Bar[], d1: Bar[], now: number): Levels {
  const day = Math.floor(now / 86400) * 86400, today = m5.filter((b) => b.t >= day), last24 = m5.filter((b) => b.t >= now - 86400);
  const hl = (bs: Bar[]) => (bs.length ? { h: Math.max(...bs.map((b) => b.h)), l: Math.min(...bs.map((b) => b.l)) } : null);
  const a = hl(today.filter((b) => hourUTC(b.t) < 7)), lo = hl(today.filter((b) => hourUTC(b.t) >= 7 && hourUTC(b.t) < 13)), ny = hl(today.filter((b) => hourUTC(b.t) >= 13 && hourUTC(b.t) < 21));
  const prev = d1.filter((b) => b.t < day).pop(), r = hl(last24.length ? last24 : m5.slice(-288)) || { h: NaN, l: NaN };
  return { asiaH: a?.h, asiaL: a?.l, lonH: lo?.h, lonL: lo?.l, nyH: ny?.h, nyL: ny?.l, pdH: prev?.h, pdL: prev?.l, h24: r.h, l24: r.l, session: sessionOf(now) };
}

export type Sweep = { dir: Dir; level: number; name: string; t: number };
/** A liquidity sweep: price went past a known high/low and closed back inside within a few bars. */
export function sweeps(bars: Bar[], lv: Levels, lookback = 24): Sweep[] {
  const out: Sweep[] = [], recent = bars.slice(-lookback);
  const lows: [string, number | undefined][] = [['Asia low', lv.asiaL], ["Previous day's low", lv.pdL], ['London low', lv.lonL]];
  const highs: [string, number | undefined][] = [['Asia high', lv.asiaH], ["Previous day's high", lv.pdH], ['London high', lv.lonH]];
  for (const [name, p] of lows) if (p != null) { const k = recent.findIndex((b) => b.l < p); if (k >= 0 && recent.slice(k).some((b) => b.c > p) && recent[recent.length - 1].c > p) out.push({ dir: 'long', level: p, name, t: recent[k].t }); }
  for (const [name, p] of highs) if (p != null) { const k = recent.findIndex((b) => b.h > p); if (k >= 0 && recent.slice(k).some((b) => b.c < p) && recent[recent.length - 1].c < p) out.push({ dir: 'short', level: p, name, t: recent[k].t }); }
  return out;
}

export type TfBias = { tf: TF; bias: Bias; why: string };
export function biasOf(bars: Bar[], tf: TF, dp: number): TfBias {
  if (bars.length < 12) return { tf, bias: 'neutral', why: 'Not enough data' };
  const { events, trend } = structure(bars, tf === 'D1' || tf === 'H4' ? 2 : 3), e = events[events.length - 1];
  if (!e) return { tf, bias: 'neutral', why: 'No clear structure yet' };
  return { tf, bias: trend, why: `${e.type} ${e.dir === 'long' ? 'up' : 'down'} at ${fmt(e.level, dp)}` };
}

export const fmt = (n: number | undefined, dp = 2) => (n == null || !Number.isFinite(n) ? '–' : n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp }));

export type Target = { p: number; r: number; why: string };
export type Idea = {
  dir: Dir; entryTop: number; entryBot: number; entry: number; sl: number; tps: Target[]; zone: Zone | null;
  why: string; invalidation: string; status: 'waiting' | 'in zone' | 'invalid'; confidence: 'low' | 'medium' | 'high'; key: string;
  /** Why the stop sits where it does: beyond the entry zone, beyond a recent swing, or the minimum distance (0.6 ATR). */
  slBasis?: { kind: 'zone' | 'swing' | 'min' | 'flip'; p: number };
};
export type Check = { ok: boolean | null; text: string };
export type CalEvent = { title: string; country: string; t: number; impact: 'High' | 'Medium' | 'Low'; forecast?: string; previous?: string };
export type Analysis = {
  sym: Sym; tf: TF; dp: number; now: number; price: number; atr: number;
  mtf: TfBias[]; score: number; lv: Levels; events: StructEvent[]; zones: Zone[]; sweeps: Sweep[];
  idea: Idea | null; planB: Idea | null; wait: string; checks: Check[]; nextEvent: CalEvent | null; newsMove: { median: number; n: number } | null;
};

function liquidity(dir: Dir, entry: number, lv: Levels, sw: Swing[]): { p: number; why: string }[] {
  const c: [string, number | undefined][] = dir === 'long'
    ? [['Asia high', lv.asiaH], ['London high', lv.lonH], ['New York high', lv.nyH], ["Previous day's high", lv.pdH], ['24h high', lv.h24]]
    : [['Asia low', lv.asiaL], ['London low', lv.lonL], ['New York low', lv.nyL], ["Previous day's low", lv.pdL], ['24h low', lv.l24]];
  const out = c.filter(([, p]) => p != null && Number.isFinite(p)).map(([why, p]) => ({ p: p as number, why }));
  for (const s of sw.slice(-12)) if (s.kind === (dir === 'long' ? 'high' : 'low')) out.push({ p: s.p, why: dir === 'long' ? 'Swing high' : 'Swing low' });
  return out.filter((x) => (dir === 'long' ? x.p > entry : x.p < entry)).sort((a, b) => (dir === 'long' ? a.p - b.p : b.p - a.p));
}

/** Build an idea in one direction from the best zone near price. Returns null when there is no clean zone. */
export function buildIdea(dir: Dir, bars: Bar[], zones: Zone[], lv: Levels, A: number, dp: number, why: string, conf: Idea['confidence']): Idea | null {
  const price = bars[bars.length - 1].c, sw = swings(bars, 3);
  const z = zones.filter((x) => x.dir === dir && (dir === 'long' ? x.bot < price + A * 0.2 && x.top > price - A * 3 : x.top > price - A * 0.2 && x.bot < price + A * 3))
    .sort((a, b) => Math.abs((a.top + a.bot) / 2 - price) - Math.abs((b.top + b.bot) / 2 - price))[0];
  if (!z) return null;
  const entryTop = Math.max(z.top, z.bot), entryBot = Math.min(z.top, z.bot), entry = dir === 'long' ? Math.min(price, (entryTop + entryBot) / 2) : Math.max(price, (entryTop + entryBot) / 2);
  const recent = sw.filter((s) => s.kind === (dir === 'long' ? 'low' : 'high') && s.i > bars.length - 40).map((s) => s.p);
  const ext = dir === 'long' ? Math.min(entryBot, ...recent.filter((p) => p < entry && p > entry - A * 3)) : Math.max(entryTop, ...recent.filter((p) => p > entry && p < entry + A * 3));
  const sgn = dir === 'long' ? 1 : -1;
  let sl = dir === 'long' ? ext - A * 0.15 : ext + A * 0.15;
  let slBasis: NonNullable<Idea['slBasis']> = { kind: ext === (dir === 'long' ? entryBot : entryTop) ? 'zone' : 'swing', p: ext };
  if (Math.abs(entry - sl) < A * 0.6) { sl = entry - sgn * A * 0.6; slBasis = { kind: 'min', p: ext }; } // a stop inside normal noise gets hit for nothing
  const risk = Math.abs(entry - sl);
  if (!(risk > 0) || risk > A * 5) return null;
  // TP1: the nearest liquidity if it is 1–2.5R away, else 1.5R. TP2 and TP3: the next liquidity levels beyond, else R multiples.
  const liq = liquidity(dir, entry, lv, sw).map((x) => ({ ...x, r: Math.abs(x.p - entry) / risk })), tps: Target[] = [];
  const at = (r: number, why = `${r}R`): Target => ({ p: entry + sgn * risk * r, r, why });
  const l1 = liq.find((x) => x.r >= 1);
  tps.push(l1 && l1.r <= 2.5 ? { p: l1.p, r: l1.r, why: l1.why } : at(1.5));
  const l2 = liq.find((x) => x.r >= Math.max(2, tps[0].r + 0.5));
  tps.push(l2 && l2.r <= 6 ? { p: l2.p, r: l2.r, why: l2.why } : at(Math.max(2.5, Math.ceil((tps[0].r + 1) * 2) / 2)));
  const l3 = liq.find((x) => x.r >= tps[1].r + 0.8);
  tps.push(l3 && l3.r <= 10 ? { p: l3.p, r: l3.r, why: l3.why } : at(Math.max(4, Math.ceil((tps[1].r + 1.5) * 2) / 2)));
  for (const t of tps) t.r = Math.round(t.r * 10) / 10;
  const status: Idea['status'] = (dir === 'long' ? price < sl : price > sl) ? 'invalid' : price <= entryTop && price >= entryBot ? 'in zone' : 'waiting';
  const r = (n: number) => fmt(n, dp);
  return {
    dir, entryTop, entryBot, entry, sl, tps, zone: z, why, confidence: conf, status, slBasis,
    invalidation: `${dir === 'long' ? 'Close below' : 'Close above'} ${r(sl)}`,
    key: `${dir}:${r(entryBot)}:${r(sl)}`,
  };
}

export type Input = { sym: Sym; tf: TF; m5: Bar[]; m1?: Bar[]; h1: Bar[]; d1: Bar[]; now: number; events?: CalEvent[] };
/** The whole analysis for one symbol and chart timeframe. */
export function analyse(x: Input): Analysis | null {
  const dp = SYMS[x.sym].dp, m15 = agg(x.m5, 900), h4 = agg(x.h1, 14400);
  const exec: Bar[] = x.tf === 'M1' && x.m1?.length ? x.m1 : x.tf === 'M5' ? x.m5 : x.tf === 'H1' ? x.h1 : x.tf === 'H4' ? h4 : x.tf === 'D1' ? x.d1 : m15;
  if (exec.length < 20) return null;
  const price = exec[exec.length - 1].c, A = atr(exec), lv = levels(x.m5, x.d1, x.now);
  const mtf: TfBias[] = [biasOf(x.d1, 'D1', dp), biasOf(h4, 'H4', dp), biasOf(x.h1, 'H1', dp), biasOf(m15, 'M15', dp)];
  const W: Record<string, number> = { D1: 1, H4: 2, H1: 1.5, M15: 1 }, score = mtf.reduce((s, b) => s + (b.bias === 'bull' ? 1 : b.bias === 'bear' ? -1 : 0) * W[b.tf], 0);
  const st = structure(exec, 3), zones = [...fvgs(exec), ...orderBlocks(exec, st.events)], sw = sweeps(exec, lv);
  const next = (x.events || []).filter((e) => e.t > x.now - 60 && e.country === 'USD' && e.impact === 'High').sort((a, b) => a.t - b.t)[0] || null;
  const newsSoon = !!next && next.t - x.now < 30 * 60;
  const dir: Dir | null = score >= 2 ? 'long' : score <= -2 ? 'short' : null;
  const aligned = (d: Dir) => mtf.filter((b) => b.bias === (d === 'long' ? 'bull' : 'bear')).length;
  let idea: Idea | null = null, wait = '';
  if (dir) {
    const swp = sw.find((s) => s.dir === dir), n = aligned(dir), lastE = st.events[st.events.length - 1];
    const parts = [`${n} of 4 timeframes point ${dir === 'long' ? 'up' : 'down'}`];
    if (swp) parts.push(`${swp.name} at ${fmt(swp.level, dp)} was swept`);
    if (lastE && lastE.dir === dir) parts.push(`${x.tf} ${lastE.type} ${dir === 'long' ? 'up' : 'down'} at ${fmt(lastE.level, dp)}`);
    const conf: Idea['confidence'] = newsSoon ? 'low' : n >= 3 && swp ? 'high' : n >= 3 || swp ? 'medium' : 'low';
    idea = buildIdea(dir, exec, zones, lv, A, dp, parts.join('; ') + '.', conf);
    if (idea) idea.why = idea.why.replace(/\.$/, '') + `; entry from the ${idea.zone?.kind === 'FVG' ? 'fair value gap' : 'order block'} at ${fmt(idea.entryBot, dp)}–${fmt(idea.entryTop, dp)}.`;
    else wait = `Bias is ${dir} but there is no clean ${dir === 'long' ? 'demand' : 'supply'} zone near price. Waiting for a pullback into a zone.`;
  } else wait = 'Timeframes disagree, so there is no idea right now. Waiting for structure to line up.';
  let planB: Idea | null = null;
  if (idea) {
    const opp: Dir = idea.dir === 'long' ? 'short' : 'long';
    planB = buildIdea(opp, exec, zones, lv, A, dp, `If price ${opp === 'short' ? 'closes below' : 'closes above'} ${fmt(idea.sl, dp)}, the ${idea.dir} idea is invalid and this ${opp} plan takes over.`, 'low');
    if (!planB) {
      const e = idea.sl + (opp === 'short' ? -1 : 1) * A * 0.2, risk = Math.abs(idea.entry - idea.sl), s = e + (opp === 'short' ? 1 : -1) * risk, sg = opp === 'short' ? -1 : 1;
      planB = { dir: opp, entryTop: Math.max(e, idea.sl), entryBot: Math.min(e, idea.sl), entry: e, sl: s, zone: null, confidence: 'low', status: 'waiting', slBasis: { kind: 'flip', p: idea.sl },
        tps: [1.5, 2.5, 4].map((r) => ({ p: e + sg * risk * r, r, why: `${r}R` })), why: `If price closes ${opp === 'short' ? 'below' : 'above'} ${fmt(idea.sl, dp)}, the ${idea.dir} idea is invalid and a ${opp} becomes the plan.`,
        invalidation: `${opp === 'short' ? 'Close above' : 'Close below'} ${fmt(s, dp)}`, key: `B:${opp}:${fmt(e, dp)}` };
    }
  }
  const sess = lv.session, h = idea;
  const checks: Check[] = [
    { ok: sess === 'London' || sess === 'New York', text: `Active session (now: ${sess})` },
    { ok: h ? mtf[1].bias === (h.dir === 'long' ? 'bull' : 'bear') : null, text: 'H4 bias agrees with the idea' },
    { ok: h ? sw.some((s) => s.dir === h.dir) : null, text: 'Liquidity swept before entry' },
    { ok: h ? h.tps[1].r >= 2 : null, text: 'At least 1:2 risk to TP2' },
    { ok: !newsSoon, text: 'No high-impact US news in the next 30 min' },
  ];
  return { sym: x.sym, tf: x.tf, dp, now: x.now, price, atr: A, mtf, score, lv, events: st.events.slice(-8), zones: zones.slice(0, 6), sweeps: sw, idea, planB, wait, checks, nextEvent: next, newsMove: newsMoves(x.m5, x.events || [], x.now) };
}

/** Gold's range in the 15 minutes after this week's high-impact US releases (from 5-minute bars). */
export function newsMoves(m5: Bar[], events: CalEvent[], now: number): { median: number; n: number } | null {
  const moves: number[] = [];
  for (const e of events) {
    if (e.country !== 'USD' || e.impact !== 'High' || e.t > now - 900) continue;
    const w = m5.filter((b) => b.t >= e.t && b.t < e.t + 900);
    if (w.length >= 2) moves.push(Math.max(...w.map((b) => b.h)) - Math.min(...w.map((b) => b.l)));
  }
  const ts = [...new Set(moves.map((m) => Math.round(m * 100) / 100))].sort((a, b) => a - b);
  return ts.length ? { median: ts[Math.floor((ts.length - 1) / 2)], n: ts.length } : null;
}

/** What Copilot says on an automatic update. Plain sentences for text-to-speech; no AI call needed. */
export function spoken(a: Analysis, prevKey?: string | null): string {
  const p = (n: number) => fmt(n, a.dp), name = SYMS[a.sym].name, out: string[] = [];
  const i = a.idea;
  if (prevKey !== undefined && prevKey !== (i?.key ?? null)) out.push(i ? (prevKey ? 'Update: the idea has changed.' : 'New idea.') : prevKey ? 'Update: the previous idea is cancelled.' : '');
  out.push(`${name} is at ${p(a.price)}.`);
  if (i) {
    out.push(`${i.dir === 'long' ? 'Long' : 'Short'} idea on ${a.tf}: ${i.why}`);
    out.push(`Entry zone ${p(i.entryBot)} to ${p(i.entryTop)}, stop ${p(i.sl)}, targets ${i.tps.map((t) => p(t.p)).join(', ')}.`);
    out.push(i.status === 'in zone' ? 'Price is inside the entry zone now.' : i.status === 'invalid' ? 'Price is past the stop, so this idea is no longer valid.' : 'Waiting for price to reach the zone.');
  } else out.push(a.wait);
  if (a.nextEvent && a.nextEvent.t - a.now < 3600 && a.nextEvent.t > a.now) out.push(`${a.nextEvent.title} is out in ${Math.round((a.nextEvent.t - a.now) / 60)} minutes, so expect a fast move.`);
  out.push('This is analysis only. Practise on a demo account.');
  return out.filter(Boolean).join(' ');
}

/** Short facts for the AI's prompt. */
export function factSheet(a: Analysis) {
  const p = (n: number | undefined) => (n == null ? null : Number(n.toFixed(a.dp)));
  const idea = (i: Idea | null) => i && { dir: i.dir, entryZone: [p(i.entryBot), p(i.entryTop)], stop: p(i.sl), targets: i.tps.map((t) => ({ price: p(t.p), r: t.r, reason: t.why })), reason: i.why, invalidation: i.invalidation, status: i.status, confidence: i.confidence };
  return {
    symbol: a.sym, name: SYMS[a.sym].name, chartTimeframe: a.tf, timeUTC: new Date(a.now * 1000).toISOString().slice(0, 16), price: p(a.price), atr: p(a.atr), session: a.lv.session,
    bias: a.mtf.map((b) => ({ tf: b.tf, bias: b.bias, why: b.why })),
    levels: { asiaHigh: p(a.lv.asiaH), asiaLow: p(a.lv.asiaL), londonHigh: p(a.lv.lonH), londonLow: p(a.lv.lonL), newYorkHigh: p(a.lv.nyH), newYorkLow: p(a.lv.nyL), prevDayHigh: p(a.lv.pdH), prevDayLow: p(a.lv.pdL), high24h: p(a.lv.h24), low24h: p(a.lv.l24) },
    recentStructure: a.events.slice(-4).map((e) => `${e.type} ${e.dir === 'long' ? 'up' : 'down'} at ${p(e.level)}`),
    zones: a.zones.slice(0, 4).map((z) => `${z.dir === 'long' ? 'bullish' : 'bearish'} ${z.kind} ${p(z.bot)}–${p(z.top)}`),
    sweeps: a.sweeps.map((s) => `${s.name} ${p(s.level)} swept (${s.dir === 'long' ? 'bullish' : 'bearish'})`),
    idea: idea(a.idea), planB: idea(a.planB), noIdeaReason: a.idea ? null : a.wait,
    checks: a.checks.map((c) => `${c.ok === null ? 'n/a' : c.ok ? 'pass' : 'fail'}: ${c.text}`),
    nextHighImpactUSNews: a.nextEvent ? { title: a.nextEvent.title, minutesAway: Math.round((a.nextEvent.t - a.now) / 60), forecast: a.nextEvent.forecast, previous: a.nextEvent.previous } : null,
  };
}

export const copilotSystem = (lang = 'Speak in plain English, like a calm analyst') => `You are TradeLogView Copilot, a live market analysis assistant speaking out loud to a trader who is looking at a chart.
Rules:
- Analysis and education only. Never tell the trader to place, enter or close a real trade, and never say you will trade for them. If they ask whether to buy or sell, explain what the chart shows and suggest practising the idea on a demo account.
- Use only the numbers in the facts below. Never invent prices, news, levels or statistics. If something is not in the facts, say you don't have it.
- ${lang}: short sentences, no markdown, no lists, no emojis. 40 to 110 words.
- When you mention an idea, say the entry zone, stop and targets, and what would invalidate it. Mention risk (for example, risk 1% or less on demo) when you discuss a setup.
- If high-impact news is within 30 minutes, warn that price can move fast.
- End with a brief reminder that this is not financial advice when you discuss a setup.`;
export const COPILOT_SYSTEM = copilotSystem();

export const copilotPrompt = (facts: unknown, question: string) => `Facts (calculated by code just now):\n${JSON.stringify(facts)}\n\nTrader asks: ${question.slice(0, 600)}`;
