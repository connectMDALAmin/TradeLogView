import { Trade, calcPnl } from './stats';

export type ImportState = {
  name: string;
  headers: string[];
  rows: string[][];
  delim: string;
  mode: 'trades' | 'fills';
  map: Record<string, number | null>;
  acct: string;
  utc: boolean;
  cur: 'usd' | 'usc';
  cent: boolean;
  strip: boolean;
  merge: boolean;
};
export type Built = Trade & { dupe?: boolean };

export const FIELDS: Record<'trades' | 'fills', [string, string, number][]> = {
  trades: [
    ['symbol', 'Symbol', 1], ['side', 'Side / type', 1], ['qty', 'Quantity', 1], ['entry', 'Entry price', 1], ['exit', 'Exit price', 1],
    ['openTime', 'Open time', 1], ['closeTime', 'Close time', 0], ['fees', 'Fees / commission', 0], ['swap', 'Swap (optional)', 0],
    ['pnl', 'Profit (optional)', 0], ['ticket', 'Ticket / position ID (optional)', 0],
    ['sl', 'Stop loss (optional)', 0], ['tp', 'Take profit (optional)', 0], ['setup', 'Setup (optional)', 0], ['mistakes', 'Mistakes (optional)', 0], ['notes', 'Notes (optional)', 0],
  ],
  fills: [['time', 'Date / time', 1], ['symbol', 'Symbol', 1], ['side', 'Buy / sell', 1], ['qty', 'Quantity', 1], ['price', 'Price', 1], ['fees', 'Fees / commission', 0]],
};
const SYN: Record<string, string[]> = {
  symbol: ['symbol', 'ticker', 'instrument', 'sym', 'underlying', 'contract', 'market', 'item'],
  side: ['side', 'type', 'direction', 'buy/sell', 'action', 'b/s', 'long/short'],
  qty: ['qty', 'quantity', 'volume', 'size', 'shares', 'lots', 'contracts', 'filled qty', 'amount'],
  entry: ['entry price', 'open price', 'opening price', 'entry', 'avg entry', 'price open', 'buy price', 'avg entry price'],
  exit: ['exit price', 'close price', 'closing price', 'exit', 'avg exit', 'price close', 'sell price', 'avg exit price'],
  openTime: ['open time', 'opening time utc', 'opening time', 'open time utc', 'entry time', 'opened', 'open date', 'date opened', 'entry date', 'time open'],
  closeTime: ['close time', 'closing time utc', 'closing time', 'close time utc', 'exit time', 'closed', 'close date', 'date closed', 'exit date', 'time close'],
  swap: ['swap', 'swaps', 'rollover', 'financing'],
  ticket: ['ticket', 'position', 'position id', 'order', 'deal', 'trade id', 'id'],
  fees: ['fees', 'commission', 'commissions', 'fee', 'comm', 'comm/fee', 'total fees'],
  pnl: ['profit', 'pnl', 'p&l', 'gross p&l', 'realized p&l', 'net p&l', 'realized pnl', 'net usd', 'net eur', 'net gbp', 'net aud', 'net jpy', 'gain'],
  time: ['date/time', 'datetime', 'time', 'date', 'execution time', 'trade time', 'filled time', 'timestamp', 'fill time'],
  price: ['price', 't. price', 'fill price', 'exec price', 'avg price', 'trade price', 'execution price'],
  sl: ['stop loss', 's/l', 's / l', 'stop loss price', 'stop'],
  tp: ['take profit', 't/p', 't / p', 'take profit price', 'target'],
  setup: ['setup', 'strategy', 'playbook'],
  mistakes: ['mistakes', 'mistake'],
  notes: ['notes', 'note', 'comment', 'comments'],
};

export function parseCSV(text: string) {
  text = String(text).replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const delim = [',', ';', '\t'].reduce((a, c) => (first.split(c).length > first.split(a).length ? c : a), ',');
  const rows: string[][] = []; let row: string[] = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return { rows: rows.filter((r) => r.some((x) => x.trim() !== '')), delim };
}
export const num = (v: unknown) => {
  let s = String(v ?? '').trim(); if (!s) return NaN;
  const neg = /^\(.*\)$/.test(s);
  s = s.replace(/[()$€£\s]/g, '').replace(/,(?=\d{3}(\D|$))/g, '');
  if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
  const n = parseFloat(s); return neg ? -n : n;
};
export function pdate(s: unknown, utc?: boolean): Date | null {
  const str = String(s || '').trim(); if (!str) return null;
  const mk = (y: number, mo: number, d: number, hh: number, mi: number, se: number) => (utc ? new Date(Date.UTC(y, mo, d, hh, mi, se)) : new Date(y, mo, d, hh, mi, se));
  if (/[zZ]$|[+\-]\d{2}:?\d{2}$/.test(str) && !isNaN(Date.parse(str))) return new Date(Date.parse(str));
  let m = str.match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})[ T,]*(\d{1,2})?:?(\d{2})?:?(\d{2})?/);
  if (m) return mk(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})[ ,T]*(\d{1,2})?:?(\d{2})?:?(\d{2})?\s*(am|pm)?/i);
  if (m) {
    let y = +m[3]; if (y < 100) y += 2000; let h = +(m[4] || 0);
    if (m[7]) { const pm = /pm/i.test(m[7]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; }
    return mk(y, +m[1] - 1, +m[2], h, +(m[5] || 0), +(m[6] || 0));
  }
  const t = Date.parse(str); return isNaN(t) ? null : new Date(t);
}
export const sideOf = (v: unknown) => {
  const s = String(v || '').trim().toLowerCase();
  if (/^(b|buy|bot|bto|btc|long|bought)/.test(s)) return 'buy';
  if (/^(s|sell|sld|sto|stc|short|sold|ss)/.test(s)) return 'sell';
  return null;
};
export const normH = (h: string) => String(h).trim().toLowerCase().replace(/[_\-]+/g, ' ').replace(/\s+/g, ' ');
export function autoMap(headers: string[], mode: 'trades' | 'fills') {
  const H = headers.map(normH), used = new Set<number>(), map: Record<string, number | null> = {};
  for (const pass of [0, 1]) for (const [f] of FIELDS[mode]) {
    if (map[f] != null) continue;
    for (const syn of SYN[f]) {
      const i = H.findIndex((h, j) => !used.has(j) && (pass ? h.includes(syn) : h === syn));
      if (i >= 0) { map[f] = i; used.add(i); break; }
    }
  }
  return map;
}
export const detectMode = (headers: string[]): 'trades' | 'fills' =>
  /(exit|close|closing)\s*(price|time)/.test(headers.map(normH).join('|')) ? 'trades' : 'fills';

export function initImport(text: string, name: string, acct: string): ImportState | null {
  const { rows, delim } = parseCSV(text);
  if (rows.length < 2) return null;
  const headers = rows[0].map((h) => h.trim()), mode = detectMode(headers), body = rows.slice(1), map = autoMap(headers, mode), si = map.symbol;
  const cent = si != null && body.slice(0, 50).some((r) => /^[A-Z]{6}c$/.test(String(r[si as number] || '').trim()));
  return { name, headers, rows: body, delim, mode, map, acct, utc: /utc|gmt/i.test(headers.join(' ')), cur: cent ? 'usc' : 'usd', cent, strip: true, merge: false };
}

export const dkey = (t: Trade) =>
  t.ext ? 'x|' + t.symbol + '|' + t.ext : [t.symbol, new Date(t.openTime).toISOString().slice(0, 16), (+t.qty).toFixed(4), (+t.entry).toFixed(4)].join('|');

export function buildTrades(imp: ImportState, existingKeys: Set<string>): { trades: Built[]; errs: string[] } {
  const out: Built[] = [], errs: string[] = [];
  const g = (row: string[], f: string) => (imp.map[f] != null ? row[imp.map[f] as number] : '');
  const div = imp.cur === 'usc' ? 100 : 1, dp = div > 1 ? 4 : 2;
  const symOf = (v: unknown) => { let s = String(v || '').trim(); if (imp.strip !== false) s = s.replace(/^([A-Z0-9]{3,})[a-z.#+]+$/, '$1').replace(/[.#+]+$/, ''); return s.toUpperCase(); };
  const lotsUnit = imp.map.qty != null && /lot|volume/i.test(imp.headers[imp.map.qty as number] || '');
  if (imp.mode === 'trades') {
    imp.rows.forEach((row, i) => {
      const sd = sideOf(g(row, 'side')), qty = Math.abs(num(g(row, 'qty'))), entry = num(g(row, 'entry')), exit = num(g(row, 'exit'));
      const o = pdate(g(row, 'openTime'), imp.utc), c = pdate(g(row, 'closeTime'), imp.utc) || o, sym = symOf(g(row, 'symbol'));
      if (!sym || !sd || !(qty > 0) || isNaN(entry) || isNaN(exit) || !o) {
        errs.push(`Row ${i + 2}: missing or unreadable ${!sym ? 'symbol' : !sd ? 'side' : !(qty > 0) ? 'quantity' : isNaN(entry) || isNaN(exit) ? 'price' : 'time'}`); return;
      }
      const t: Built = { id: '', account: imp.acct, symbol: sym, side: sd === 'buy' ? 'long' : 'short', qty, entry, exit, openTime: o.toISOString(), closeTime: (c as Date).toISOString(), fees: +((Math.abs(num(g(row, 'fees'))) || 0) / div).toFixed(4), pnl: 0 };
      const sw = (num(g(row, 'swap')) || 0) / div, tk = String(g(row, 'ticket') || '').trim();
      if (tk) t.ext = tk; if (lotsUnit) t.unit = 'lots';
      const sl = num(g(row, 'sl')), tp = num(g(row, 'tp'));
      if (sl > 0) t.sl = sl; if (tp > 0) t.tp = tp;
      const su = String(g(row, 'setup') || '').trim(), no = String(g(row, 'notes') || '').trim(), mi = String(g(row, 'mistakes') || '').trim();
      if (su) t.setup = su.slice(0, 80); if (no) t.notes = no.slice(0, 2000);
      if (mi) t.mistakes = mi.split(/[;|,]/).map((x) => x.trim()).filter(Boolean).slice(0, 10);
      const gp = num(g(row, 'pnl'));
      t.pnl = isNaN(gp) ? +(calcPnl(t) + sw).toFixed(dp) : +(gp / div - t.fees + sw).toFixed(dp);
      out.push(t);
    });
  } else {
    const fills: { sym: string; sd: string; qty: number; price: number; tm: Date; fee: number }[] = [];
    imp.rows.forEach((row, i) => {
      const sd = sideOf(g(row, 'side')), qty = Math.abs(num(g(row, 'qty'))), price = num(g(row, 'price')), tm = pdate(g(row, 'time'), imp.utc), sym = symOf(g(row, 'symbol'));
      if (!sym || !sd || !(qty > 0) || isNaN(price) || !tm) { errs.push(`Row ${i + 2}: missing or unreadable ${!sym ? 'symbol' : !sd ? 'buy/sell' : !(qty > 0) ? 'quantity' : isNaN(price) ? 'price' : 'time'}`); return; }
      fills.push({ sym, sd, qty, price, tm, fee: (Math.abs(num(g(row, 'fees'))) || 0) / div });
    });
    fills.sort((a, b) => a.tm.getTime() - b.tm.getTime());
    const pos: Record<string, any> = {};
    for (const f of fills) {
      let p = pos[f.sym], rem = f.qty; const dir = f.sd === 'buy' ? 1 : -1; let feeLeft = f.fee;
      while (rem > 1e-9) {
        if (!p || p.q === 0) p = pos[f.sym] = { q: 0, dir, eq: 0, ev: 0, xq: 0, xv: 0, open: f.tm, fees: 0 };
        if (p.dir === dir) { p.q += rem; p.eq += rem; p.ev += rem * f.price; p.fees += feeLeft; feeLeft = 0; rem = 0; }
        else {
          const cq = Math.min(rem, p.q), share = (f.fee * cq) / f.qty;
          p.q -= cq; p.xq += cq; p.xv += cq * f.price; p.fees += share; feeLeft -= share; rem -= cq;
          if (p.q < 1e-9) {
            out.push({ id: '', account: imp.acct, symbol: f.sym, side: p.dir > 0 ? 'long' : 'short', qty: +p.eq.toFixed(6), entry: +(p.ev / p.eq).toFixed(5), exit: +(p.xv / p.xq).toFixed(5), openTime: p.open.toISOString(), closeTime: f.tm.toISOString(), fees: +p.fees.toFixed(2), pnl: +((p.xv - p.ev) * p.dir - p.fees).toFixed(2) });
            p.q = 0; delete pos[f.sym]; p = null;
          }
        }
      }
    }
    const open = Object.values(pos).filter((p: any) => p && p.q > 0).length;
    if (open) errs.push(`${open} position${open > 1 ? 's are' : ' is'} still open at the end of the file and ${open > 1 ? 'were' : 'was'} left out.`);
  }
  let res: Built[] = out;
  if (imp.merge) {
    const G: Record<string, any> = {}; res = [];
    out.forEach((t) => {
      const k = [t.symbol, t.side, t.openTime.slice(0, 16), t.closeTime.slice(0, 16)].join('|'), x = G[k];
      if (!x) { G[k] = Object.assign({}, t, { n: 1, ev: t.entry * t.qty, xv: t.exit * t.qty }); res.push(G[k]); }
      else { x.n++; x.qty += t.qty; x.ev += t.entry * t.qty; x.xv += t.exit * t.qty; x.pnl += t.pnl; x.fees += t.fees; if (t.openTime < x.openTime) x.openTime = t.openTime; if (t.closeTime > x.closeTime) x.closeTime = t.closeTime; x.ext = x.ext && t.ext ? x.ext + '+' : x.ext; }
    });
    res.forEach((t: any) => { t.entry = +(t.ev / t.qty).toFixed(5); t.exit = +(t.xv / t.qty).toFixed(5); t.qty = +t.qty.toFixed(4); t.pnl = +t.pnl.toFixed(4); t.fees = +t.fees.toFixed(4); if (t.n > 1) t.tags = ['batch of ' + t.n]; delete t.ev; delete t.xv; delete t.n; });
  }
  const seen = new Set<string>();
  res.forEach((t) => { const k = dkey(t); t.dupe = existingKeys.has(k) || (!!t.ext && seen.has(k)); seen.add(k); });
  return { trades: res, errs };
}

export const SAMPLE_FILLS = `Date/Time,Symbol,Buy/Sell,Quantity,T. Price,Comm/Fee
"2026-11-30, 09:41:12",NVDA,BUY,100,147.20,-1.00
"2026-11-30, 09:58:40",NVDA,SELL,50,148.05,-0.50
"2026-11-30, 10:12:03",NVDA,SELL,50,148.60,-0.50
"2026-11-30, 10:30:15",TSLA,SELL,40,345.10,-1.00
"2026-11-30, 10:47:51",TSLA,BUY,40,346.35,-1.00
"2026-11-30, 11:05:00",AAPL,BUY,150,229.40,-1.00
"2026-11-30, 11:39:27",AAPL,SELL,150,230.12,-1.00`;
export const SAMPLE_MT = `Open Time;Symbol;Type;Volume;Open Price;Close Time;Close Price;Commission;Profit
2026.11.27 09:15:02;EURUSD;buy;1.00;1.05620;2026.11.27 11:02:44;1.05790;-7.00;170.00
2026.11.27 12:40:10;GBPUSD;sell;0.50;1.26110;2026.11.27 13:55:31;1.26290;-3.50;-90.00
2026.11.27 14:05:48;XAUUSD;buy;0.20;2651.40;2026.11.27 15:20:05;2659.90;-2.00;170.00`;
