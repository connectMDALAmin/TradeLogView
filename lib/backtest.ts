import { Drawing, cleanDrawings } from './btdraw';
// Backtesting engine: plain functions, no UI. Prices in the uploaded data are bid prices (as MT4/MT5 export them);
// buys fill at ask = bid + spread and close at bid, sells fill at bid and close at ask.

export type Bar = { t: number; o: number; h: number; l: number; c: number }; // t = seconds (UTC)

/* ---------------- Data files ---------------- */
/** Reads MT5/MT4 exports ("<DATE> <TIME> <OPEN>…", "2024.01.02,00:00,…") and plain CSV (time,open,high,low,close). */
export function parseBars(txt: string): Bar[] {
  const out: Bar[] = [];
  for (const raw of txt.split(/\r?\n/)) {
    const l = raw.trim(); if (!l || !/\d/.test(l[0] === '<' ? '' : l[0])) continue;
    const c = l.split(/[\t,;]/).map((x) => x.replace(/["<>]/g, '').trim()).filter((x, i, a) => x !== '' || i < a.length - 1);
    let iso: string, k: number;
    if (/^\d{4}[.\-/]\d{2}[.\-/]\d{2}$/.test(c[0]) && /^\d{1,2}:\d{2}/.test(c[1] || '')) { iso = c[0].replace(/[./]/g, '-') + 'T' + c[1].slice(0, 8).padEnd(8, ':00').slice(0, 8) + 'Z'; k = 2; }
    // HistData ASCII: "20261103 180000;O;H;L;C;V" in EST without daylight saving (UTC−5), so add 5 hours.
    else if (/^\d{8} \d{6}$/.test(c[0])) { const d = c[0]; iso = new Date(Date.parse(`${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}T${d.slice(9, 11)}:${d.slice(11, 13)}:${d.slice(13, 15)}Z`) + 5 * 3600e3).toISOString(); k = 1; }
    else if (/^\d{9,13}$/.test(c[0])) { const n = +c[0]; iso = new Date(n > 1e11 ? n : n * 1000).toISOString(); k = 1; }
    else { iso = c[0].replace(/^(\d{4})[./](\d{2})[./](\d{2})/, '$1-$2-$3').replace(' ', 'T'); if (iso.length <= 10) iso += 'T00:00:00'; if (!/Z|[+-]\d\d:?\d\d$/.test(iso)) iso += 'Z'; k = 1; }
    const t = Math.floor(Date.parse(iso) / 1000), [o, h, lo, cl] = c.slice(k, k + 4).map(Number);
    if (Number.isFinite(t) && [o, h, lo, cl].every((x) => Number.isFinite(x) && x > 0) && h >= lo) out.push({ t, o, h: Math.max(h, o, cl), l: Math.min(lo, o, cl), c: cl });
  }
  out.sort((a, b) => a.t - b.t);
  return out.filter((b, i) => i === 0 || b.t > out[i - 1].t);
}

/** Smallest gap between bars, in minutes (the file's timeframe). */
export function baseTf(bars: Bar[]) {
  let m = Infinity; for (let i = 1; i < Math.min(bars.length, 500); i++) m = Math.min(m, bars[i].t - bars[i - 1].t);
  return Number.isFinite(m) ? Math.max(1, Math.round(m / 60)) : 1;
}
export const TFS: [string, number][] = [['1m', 1], ['5m', 5], ['15m', 15], ['30m', 30], ['1h', 60], ['4h', 240], ['D', 1440], ['W', 10080]];
/** Start of the bar containing t. Weeks start on Monday 00:00 UTC (1 Jan 1970 was a Thursday, so shift by 4 days). */
export function bucketStart(t: number, minutes: number) {
  const s = minutes * 60;
  if (minutes === 10080) { const off = 4 * 86400; return Math.floor((t - off) / s) * s + off; }
  return Math.floor(t / s) * s;
}
/** Builds a higher timeframe from smaller bars (UTC-aligned buckets; weekly from Monday). */
export function resample(bars: Bar[], minutes: number): Bar[] {
  const out: Bar[] = [];
  for (const b of bars) {
    const k = bucketStart(b.t, minutes), last = out[out.length - 1];
    if (last && last.t === k) { last.h = Math.max(last.h, b.h); last.l = Math.min(last.l, b.l); last.c = b.c; }
    else out.push({ t: k, o: b.o, h: b.h, l: b.l, c: b.c });
  }
  return out;
}
/** Index of the last bar that starts at or before t. */
export function idxAt(bars: Bar[], t: number) {
  let lo = 0, hi = bars.length - 1, r = -1;
  while (lo <= hi) { const m = (lo + hi) >> 1; if (bars[m].t <= t) { r = m; lo = m + 1; } else hi = m - 1; }
  return r;
}

/* ---------------- Instruments ---------------- */
export type Spec = { symbol: string; contract: number; pip: number; digits: number };
/** Sensible defaults from the symbol name and price; the trader can change them. */
export function guessSpec(name: string, price: number): Spec {
  const s = name.toUpperCase().replace(/[^A-Z0-9]/g, '');
  // Known symbols anywhere in the file name win (e.g. HISTDATA_COM_ASCII_XAUUSD_M1_202611), then a currency pair, then the start of the name.
  const CUR = 'EUR|USD|GBP|JPY|AUD|NZD|CAD|CHF|SEK|NOK|DKK|SGD|HKD|ZAR|MXN|TRY|PLN|CNH';
  const sym = (s.match(/XAUUSD|XAGUSD|GOLD|SILVER|BTCUSD|ETHUSD|US30|NAS100|USTEC|US500|SPX500|GER40|DE40|UK100/) || s.match(new RegExp(`(${CUR})(${CUR})`)) || s.match(/[A-Z]{6}/) || [s.slice(0, 8) || 'SYMBOL'])[0];
  const dec = price < 10 ? 5 : price < 1000 ? 3 : 2;
  if (/XAU|GOLD/.test(sym)) return { symbol: 'XAUUSD', contract: 100, pip: 0.1, digits: 2 };
  if (/XAG|SILVER/.test(sym)) return { symbol: 'XAGUSD', contract: 5000, pip: 0.01, digits: 3 };
  if (/BTC|ETH/.test(sym)) return { symbol: sym, contract: 1, pip: 1, digits: 2 };
  if (/US30|NAS100|USTEC|US500|SPX500|GER40|DE40|UK100/.test(sym)) return { symbol: sym, contract: 1, pip: 1, digits: 2 };
  if (/^[A-Z]{6}$/.test(sym)) return { symbol: sym, contract: 100000, pip: /JPY/.test(sym) ? 0.01 : 0.0001, digits: /JPY/.test(sym) ? 3 : 5 };
  return { symbol: sym, contract: 1, pip: price < 10 ? 0.0001 : price < 1000 ? 0.01 : 1, digits: dec };
}

/* ---------------- Accounts ---------------- */
export type Side = 'buy' | 'sell';
export type Position = { id: string; side: Side; lots: number; entry: number; sl?: number; tp?: number; t: number; comm: number };
export type Order = { id: string; kind: 'limit' | 'stop'; side: Side; lots: number; price: number; sl?: number; tp?: number; t: number };
export type Closed = { id: string; side: Side; lots: number; entry: number; exit: number; sl?: number; tp?: number; t: number; xt: number; pnl: number; comm: number; why: 'SL' | 'TP' | 'Manual' | 'Partial' | 'Stop out' };
export type Ledger = { t: number; kind: 'deposit' | 'withdraw'; amount: number; note?: string };
export type BtAccount = {
  id: string; name: string; created: number;
  spec: Spec; spread: number; commission: number; leverage: number; // spread in price units; commission $ per lot round turn
  dataset: { key: string; name: string; bars: number; from: number; to: number };
  tf: number; cursor: number; // cursor = time (s) of the last visible base bar
  balance: number; ledger: Ledger[]; positions: Position[]; orders: Order[]; history: Closed[];
  marks?: number[]; // old horizontal lines (v1)
  draw?: Drawing[]; // chart drawings
};
const RID = () => Math.random().toString(36).slice(2, 10);

export function newAccount(p: { name: string; deposit: number; leverage: number; spread: number; commission: number; spec: Spec; dataset: BtAccount['dataset']; start: number; tf: number; now?: number }): BtAccount {
  return { id: RID(), name: p.name.slice(0, 60) || 'Backtest', created: p.now ?? Date.now(), spec: p.spec, spread: Math.max(0, p.spread), commission: Math.max(0, p.commission), leverage: Math.max(1, p.leverage),
    dataset: p.dataset, tf: p.tf, cursor: p.start, balance: p.deposit, ledger: [{ t: p.start, kind: 'deposit', amount: p.deposit, note: 'Opening deposit' }], positions: [], orders: [], history: [] };
}

/** Profit in account currency for moving from `from` to `to`. */
export const move = (a: BtAccount, side: Side, lots: number, from: number, to: number) => (side === 'buy' ? to - from : from - to) * lots * a.spec.contract;
export const ask = (a: BtAccount, bid: number) => bid + a.spread;
/** Close price for a position at the current bid. */
export const exitPx = (a: BtAccount, side: Side, bid: number) => (side === 'buy' ? bid : ask(a, bid));
export const margin = (a: BtAccount, lots: number, price: number) => (price * lots * a.spec.contract) / a.leverage;

export function snapshot(a: BtAccount, bid: number) {
  const floating = a.positions.reduce((s, p) => s + move(a, p.side, p.lots, p.entry, exitPx(a, p.side, bid)), 0);
  const used = a.positions.reduce((s, p) => s + margin(a, p.lots, p.entry), 0), equity = a.balance + floating;
  return { balance: a.balance, floating, equity, margin: used, free: equity - used, level: used ? (equity / used) * 100 : null };
}

const round2 = (x: number) => Math.round(x * 100) / 100;
function closePos(a: BtAccount, p: Position, px: number, t: number, why: Closed['why'], lots = p.lots) {
  const share = lots / p.lots, comm = round2(p.comm * share), pnl = round2(move(a, p.side, lots, p.entry, px));
  a.balance = round2(a.balance + pnl - comm);
  a.history.push({ id: p.id + (lots < p.lots ? '-' + RID().slice(0, 3) : ''), side: p.side, lots, entry: p.entry, exit: px, sl: p.sl, tp: p.tp, t: p.t, xt: t, pnl, comm, why: lots < p.lots ? 'Partial' : why });
  if (lots < p.lots) { p.lots = round2(p.lots - lots); p.comm = round2(p.comm - comm); } else a.positions = a.positions.filter((x) => x !== p);
}

export type Err = { error: string };
/** Opens a market position at the current bar close. */
export function marketOrder(a: BtAccount, side: Side, lots: number, bid: number, t: number, sl?: number, tp?: number): Position | Err {
  if (!(lots > 0)) return { error: 'Enter a lot size.' };
  const px = side === 'buy' ? ask(a, bid) : bid;
  const bad = checkStops(side, px, sl, tp); if (bad) return { error: bad };
  const s = snapshot(a, bid); if (margin(a, lots, px) > s.free) return { error: `Not enough free margin. This trade needs $${margin(a, lots, px).toFixed(2)}, you have $${s.free.toFixed(2)}.` };
  const p: Position = { id: RID(), side, lots: round2(lots), entry: px, sl, tp, t, comm: round2(a.commission * lots) };
  a.positions.push(p); return p;
}
export function pendingOrder(a: BtAccount, kind: Order['kind'], side: Side, lots: number, price: number, bid: number, t: number, sl?: number, tp?: number): Order | Err {
  if (!(lots > 0) || !(price > 0)) return { error: 'Enter a lot size and a price.' };
  const now = side === 'buy' ? ask(a, bid) : bid;
  const ok = kind === 'limit' ? (side === 'buy' ? price < now : price > now) : (side === 'buy' ? price > now : price < now);
  if (!ok) return { error: `A ${side} ${kind} must be ${(kind === 'limit') === (side === 'buy') ? 'below' : 'above'} the current price.` };
  const bad = checkStops(side, price, sl, tp); if (bad) return { error: bad };
  const o: Order = { id: RID(), kind, side, lots: round2(lots), price, sl, tp, t }; a.orders.push(o); return o;
}
export function checkStops(side: Side, entry: number, sl?: number, tp?: number) {
  if (sl !== undefined && (side === 'buy' ? sl >= entry : sl <= entry)) return `Stop loss must be ${side === 'buy' ? 'below' : 'above'} the entry.`;
  if (tp !== undefined && (side === 'buy' ? tp <= entry : tp >= entry)) return `Take profit must be ${side === 'buy' ? 'above' : 'below'} the entry.`;
  return '';
}
export function closeManual(a: BtAccount, id: string, bid: number, t: number, lots?: number) {
  const p = a.positions.find((x) => x.id === id); if (!p) return;
  closePos(a, p, exitPx(a, p.side, bid), t, 'Manual', lots && lots < p.lots ? round2(lots) : p.lots);
}
/** Lot size that risks `risk` dollars with a stop `stopDist` (price units) away. Rounded down to 0.01. */
export const lotsForRisk = (a: BtAccount, risk: number, stopDist: number) => (stopDist > 0 ? Math.floor((risk / (stopDist * a.spec.contract)) * 100) / 100 : 0);

/** Advances the account by one bar: fills pending orders, then stops and targets (stop first if both hit), then stop-out. */
export function stepBar(a: BtAccount, b: Bar) {
  const sp = a.spread, events: string[] = [];
  for (const o of [...a.orders]) {
    const hiAsk = b.h + sp, loAsk = b.l + sp, openAsk = b.o + sp;
    let fill: number | null = null;
    if (o.side === 'buy') { if (o.kind === 'limit' && loAsk <= o.price) fill = Math.min(o.price, openAsk); if (o.kind === 'stop' && hiAsk >= o.price) fill = Math.max(o.price, openAsk); }
    else { if (o.kind === 'limit' && b.h >= o.price) fill = Math.max(o.price, b.o); if (o.kind === 'stop' && b.l <= o.price) fill = Math.min(o.price, b.o); }
    if (fill !== null) { a.orders = a.orders.filter((x) => x !== o); a.positions.push({ id: o.id, side: o.side, lots: o.lots, entry: fill, sl: o.sl, tp: o.tp, t: b.t, comm: round2(a.commission * o.lots) }); events.push(`${o.side} ${o.kind} filled`); }
  }
  for (const p of [...a.positions]) {
    // Prices the position can close at during this bar.
    const lo = p.side === 'buy' ? b.l : b.l + sp, hi = p.side === 'buy' ? b.h : b.h + sp, op = p.side === 'buy' ? b.o : b.o + sp;
    const slHit = p.sl !== undefined && (p.side === 'buy' ? lo <= p.sl : hi >= p.sl), tpHit = p.tp !== undefined && (p.side === 'buy' ? hi >= p.tp : lo <= p.tp);
    if (slHit) { const px = p.side === 'buy' ? Math.min(p.sl!, op) : Math.max(p.sl!, op); closePos(a, p, px, b.t, 'SL'); events.push('Stop loss hit'); }
    else if (tpHit) { const px = p.side === 'buy' ? Math.max(p.tp!, op) : Math.min(p.tp!, op); closePos(a, p, px, b.t, 'TP'); events.push('Take profit hit'); }
  }
  // Stop-out: worst price of the bar pushes equity below 50% of used margin.
  if (a.positions.length) {
    const worst = a.positions.reduce((s, p) => s + move(a, p.side, p.lots, p.entry, p.side === 'buy' ? b.l : b.h + sp), 0);
    const used = a.positions.reduce((s, p) => s + margin(a, p.lots, p.entry), 0);
    if (a.balance + worst <= used * 0.5) { for (const p of [...a.positions]) closePos(a, p, exitPx(a, p.side, b.c), b.t, 'Stop out'); events.push('Stop out: margin level fell below 50%'); }
  }
  a.cursor = b.t;
  return events;
}

export function cash(a: BtAccount, kind: Ledger['kind'], amount: number, t: number, bid: number): Err | null {
  if (!(amount > 0)) return { error: 'Enter an amount.' };
  if (kind === 'withdraw' && amount > snapshot(a, bid).free) return { error: 'You can withdraw only free margin.' };
  a.balance = round2(a.balance + (kind === 'deposit' ? amount : -amount)); a.ledger.push({ t, kind, amount }); return null;
}

export function btStats(a: BtAccount) {
  const h = a.history, wins = h.filter((x) => x.pnl - x.comm > 0), losses = h.filter((x) => x.pnl - x.comm < 0);
  const net = h.reduce((s, x) => s + x.pnl - x.comm, 0), gw = wins.reduce((s, x) => s + x.pnl - x.comm, 0), gl = -losses.reduce((s, x) => s + x.pnl - x.comm, 0);
  const deposits = a.ledger.reduce((s, l) => s + (l.kind === 'deposit' ? l.amount : -l.amount), 0);
  let eq = a.ledger.find((l) => l.kind === 'deposit')?.amount || 0, peak = eq, dd = 0; const curve = [{ t: a.ledger[0]?.t || 0, v: eq }];
  const ev = [...a.ledger.slice(1).map((l) => ({ t: l.t, d: l.kind === 'deposit' ? l.amount : -l.amount, cash: true })), ...h.map((x) => ({ t: x.xt, d: x.pnl - x.comm, cash: false }))].sort((x, y) => x.t - y.t);
  for (const e of ev) { eq += e.d; if (e.cash) peak += e.d; peak = Math.max(peak, eq); dd = Math.max(dd, peak - eq); curve.push({ t: e.t, v: round2(eq) }); }
  return { trades: h.length, winRate: h.length ? wins.length / h.length : 0, net: round2(net), pf: gl ? gw / gl : wins.length ? Infinity : 0,
    avgWin: wins.length ? gw / wins.length : 0, avgLoss: losses.length ? -gl / losses.length : 0, maxDD: round2(dd), maxDDPct: peak ? dd / peak : 0, deposits: round2(deposits), returnPct: deposits ? net / deposits : 0, curve };
}

/** Validate an account read from storage. */
export function cleanAccount(x: any): BtAccount | null {
  if (!x || typeof x !== 'object' || typeof x.id !== 'string' || !x.spec || !x.dataset) return null;
  const n = (v: any, d: number) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
  return { id: x.id, name: String(x.name || 'Backtest').slice(0, 60), created: n(x.created, 0), spec: { symbol: String(x.spec.symbol || ''), contract: n(x.spec.contract, 1), pip: n(x.spec.pip, 0.0001), digits: n(x.spec.digits, 5) },
    spread: n(x.spread, 0), commission: n(x.commission, 0), leverage: n(x.leverage, 100), dataset: { key: String(x.dataset.key || ''), name: String(x.dataset.name || ''), bars: n(x.dataset.bars, 0), from: n(x.dataset.from, 0), to: n(x.dataset.to, 0) },
    tf: n(x.tf, 1), cursor: n(x.cursor, 0), balance: n(x.balance, 0), ledger: Array.isArray(x.ledger) ? x.ledger : [], positions: Array.isArray(x.positions) ? x.positions : [], orders: Array.isArray(x.orders) ? x.orders : [], history: Array.isArray(x.history) ? x.history : [], marks: Array.isArray(x.marks) ? x.marks.filter((v: any) => typeof v === 'number').slice(0, 50) : [], draw: cleanDrawings(x.draw) };
}
