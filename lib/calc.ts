// Math for the free trading calculators (/tools). Pure functions, no browser APIs, so they are unit-tested.

export type Inst = {
  s: string;        // symbol, e.g. EURUSD
  n: string;        // display name
  g: string;        // group in the picker
  cs: number;       // contract size of 1 standard lot
  pip: number;      // price move that counts as 1 pip
  quote: string;    // currency the price is quoted in
  base?: string;    // base currency (forex only), used for conversion
  dp: number;       // decimals for prices
};

const fx = (pairs: string, g: string): Inst[] => pairs.split(' ').map((s) => {
  const base = s.slice(0, 3), quote = s.slice(3); const jpy = quote === 'JPY';
  return { s, n: `${base}/${quote}`, g, cs: 100000, pip: jpy ? 0.01 : 0.0001, quote, base, dp: jpy ? 3 : 5 };
});

export const INSTRUMENTS: Inst[] = [
  ...fx('EURUSD GBPUSD USDJPY USDCHF AUDUSD USDCAD NZDUSD', 'Forex majors'),
  ...fx('EURGBP EURJPY EURCHF EURAUD EURCAD GBPJPY GBPCHF GBPAUD GBPCAD AUDJPY AUDCAD AUDNZD NZDJPY CADJPY CHFJPY', 'Forex crosses'),
  { s: 'XAUUSD', n: 'Gold', g: 'Metals', cs: 100, pip: 0.1, quote: 'USD', dp: 2 },
  { s: 'XAGUSD', n: 'Silver', g: 'Metals', cs: 5000, pip: 0.01, quote: 'USD', dp: 3 },
  { s: 'USOIL', n: 'WTI crude oil', g: 'Energy', cs: 1000, pip: 0.01, quote: 'USD', dp: 2 },
  { s: 'US30', n: 'Dow Jones 30', g: 'Indices', cs: 1, pip: 1, quote: 'USD', dp: 1 },
  { s: 'NAS100', n: 'Nasdaq 100', g: 'Indices', cs: 1, pip: 1, quote: 'USD', dp: 1 },
  { s: 'US500', n: 'S&P 500', g: 'Indices', cs: 1, pip: 1, quote: 'USD', dp: 1 },
  { s: 'GER40', n: 'Germany 40 (DAX)', g: 'Indices', cs: 1, pip: 1, quote: 'EUR', dp: 1 },
  { s: 'UK100', n: 'FTSE 100', g: 'Indices', cs: 1, pip: 1, quote: 'GBP', dp: 1 },
  { s: 'BTCUSD', n: 'Bitcoin', g: 'Crypto', cs: 1, pip: 1, quote: 'USD', dp: 2 },
  { s: 'ETHUSD', n: 'Ethereum', g: 'Crypto', cs: 1, pip: 0.1, quote: 'USD', dp: 2 },
];

export const ACCOUNT_CCYS = ['USD', 'EUR', 'GBP', 'JPY', 'AUD', 'CAD', 'CHF'];

export const findInst = (s: string) => INSTRUMENTS.find((x) => x.s === s);

/** Custom instrument from user-entered specs. */
export const customInst = (cs: number, pip: number, quote: string): Inst => ({ s: 'CUSTOM', n: 'Custom instrument', g: 'Custom', cs, pip, quote: quote.toUpperCase(), dp: 5 });

/**
 * How a value in the instrument's quote currency becomes account currency:
 * 'none'  – quote currency is the account currency
 * 'price' – base currency is the account currency (divide by the current price, e.g. USDJPY on a USD account)
 * 'rate'  – anything else: the user gives how much 1 unit of the quote currency is worth in account currency
 */
export function conversion(i: Inst, acct: string): 'none' | 'price' | 'rate' {
  if (i.quote === acct) return 'none';
  if (i.base === acct) return 'price';
  return 'rate';
}

const ok = (n: number) => Number.isFinite(n) && n > 0;

/** Converts an amount in the quote currency to account currency. Returns NaN when a needed price or rate is missing. */
export function toAccount(amountQuote: number, i: Inst, acct: string, price: number, rate: number): number {
  const c = conversion(i, acct);
  if (c === 'none') return amountQuote;
  if (c === 'price') return ok(price) ? amountQuote / price : NaN;
  return ok(rate) ? amountQuote * rate : NaN;
}

/** Value of a 1-pip move for the given lot size, in account currency. */
export function pipValue(i: Inst, lots: number, acct: string, price: number, rate: number): number {
  return toAccount(i.cs * i.pip * lots, i, acct, price, rate);
}

export type SizeIn = { i: Inst; acct: string; balance: number; riskPct?: number; riskAmt?: number; stopPips: number; price: number; rate: number; step?: number };
export type SizeOut = { lots: number; rawLots: number; risk: number; actualRisk: number; pipPerLot: number; units: number } | null;

/** Lot size that loses about `risk` when the stop is hit. Rounded DOWN to the broker's lot step so you never risk more than planned. */
export function positionSize(x: SizeIn): SizeOut {
  const risk = x.riskAmt != null && x.riskAmt > 0 ? x.riskAmt : (x.balance * (x.riskPct || 0)) / 100;
  const pipPerLot = pipValue(x.i, 1, x.acct, x.price, x.rate);
  if (!ok(risk) || !ok(x.stopPips) || !ok(pipPerLot)) return null;
  const rawLots = risk / (x.stopPips * pipPerLot), step = x.step || 0.01;
  const lots = Math.floor(rawLots / step + 1e-9) * step;
  return { lots: round(lots, 2), rawLots, risk, actualRisk: lots * x.stopPips * pipPerLot, pipPerLot, units: lots * x.i.cs };
}

export type RROut = { side: 'long' | 'short'; riskPips: number; rewardPips: number; rr: number; breakeven: number } | null;

/** Risk-reward from entry, stop and target prices. Direction comes from where the stop sits. */
export function riskReward(entry: number, stop: number, target: number, pip: number): RROut {
  if (!ok(entry) || !ok(stop) || !ok(target) || !ok(pip) || stop === entry) return null;
  const side = stop < entry ? 'long' : 'short';
  const risk = Math.abs(entry - stop), reward = side === 'long' ? target - entry : entry - target;
  if (reward <= 0) return null;
  const rr = reward / risk;
  return { side, riskPips: risk / pip, rewardPips: reward / pip, rr, breakeven: 1 / (1 + rr) };
}

/** Profit or loss of a closed trade in account currency (before commission and swap). */
export function profit(i: Inst, side: 'long' | 'short', lots: number, open: number, close: number, acct: string, rate: number): { pips: number; pnl: number } | null {
  if (!ok(lots) || !ok(open) || !ok(close)) return null;
  const move = (close - open) * (side === 'long' ? 1 : -1);
  const pnl = toAccount(move * lots * i.cs, i, acct, close, rate);
  if (!Number.isFinite(pnl)) return null;
  return { pips: move / i.pip, pnl };
}

export const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Margin needed to open a position: notional / leverage, in account currency. */
export function margin(i: Inst, lots: number, price: number, leverage: number, acct: string, rate: number): { notional: number; margin: number } | null {
  if (!ok(lots) || !ok(price) || !ok(leverage)) return null;
  const notionalQ = lots * i.cs * price;
  const notional = toAccount(notionalQ, i, acct, price, rate), m = toAccount(notionalQ / leverage, i, acct, price, rate);
  return Number.isFinite(m) ? { notional, margin: m } : null;
}

export type CompRow = { n: number; start: number; gain: number; add: number; end: number };
/** Compounds a balance at a fixed % per period, with an optional deposit at the end of every period. */
export function compound(start: number, ratePct: number, periods: number, add = 0): { end: number; profit: number; deposits: number; rows: CompRow[] } | null {
  if (!ok(start) || !Number.isFinite(ratePct) || ratePct <= -100 || !(periods >= 1) || periods > 1200) return null;
  const n = Math.floor(periods), r = ratePct / 100, a = Number.isFinite(add) ? add : 0; let b = start; const rows: CompRow[] = [];
  for (let k = 1; k <= n; k++) { const g = b * r, e = b + g + a; rows.push({ n: k, start: b, gain: g, add: a, end: e }); b = e; }
  const deposits = a * n;
  return { end: b, profit: b - start - deposits, deposits, rows };
}

/** Periods needed to double at r% per period (exact, not the rule of 72). */
export const doublingPeriods = (ratePct: number) => ratePct > 0 ? Math.log(2) / Math.log(1 + ratePct / 100) : NaN;

/** Gain needed to get back to the peak after a drawdown of d%. */
export const recoveryGain = (ddPct: number) => ddPct > 0 && ddPct < 100 ? ddPct / (100 - ddPct) * 100 : NaN;

/** Periods to recover a d% drawdown at r% per period. */
export const recoveryPeriods = (ddPct: number, ratePct: number) => ddPct > 0 && ddPct < 100 && ratePct > 0 ? Math.log(100 / (100 - ddPct)) / Math.log(1 + ratePct / 100) : NaN;

/** Drawdown after n losing trades in a row, each risking r% of the current balance. */
export const streakDrawdown = (riskPct: number, n: number) => riskPct > 0 && riskPct < 100 && n >= 0 ? (1 - (1 - riskPct / 100) ** n) * 100 : NaN;
