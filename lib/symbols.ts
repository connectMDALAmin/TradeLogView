// Common instruments for the symbol picker. cs = contract size of 1 standard lot (most brokers).
export type Sym = { s: string; n: string; k: 'Forex' | 'Metal' | 'Energy' | 'Index' | 'Crypto' | 'Stock' | 'ETF' | 'Agri'; cs: number };

const fx = (pairs: string, n = '') => pairs.split(' ').map((s) => ({ s, n: n || `${s.slice(0, 3)} / ${s.slice(3)}`, k: 'Forex' as const, cs: 100000 }));

export const SYMBOLS: Sym[] = [
  // Majors
  ...fx('EURUSD GBPUSD USDJPY USDCHF AUDUSD USDCAD NZDUSD'),
  // Minors / crosses
  ...fx('EURGBP EURJPY EURCHF EURAUD EURCAD EURNZD GBPJPY GBPCHF GBPAUD GBPCAD GBPNZD AUDJPY AUDCHF AUDCAD AUDNZD NZDJPY NZDCHF NZDCAD CADJPY CADCHF CHFJPY'),
  // Exotics
  ...fx('USDSGD USDHKD USDTRY USDZAR USDMXN USDNOK USDSEK USDDKK USDPLN USDHUF USDCZK USDCNH USDTHB USDINR EURTRY EURNOK EURSEK EURPLN GBPSGD'),
  // Metals
  { s: 'XAUUSD', n: 'Gold', k: 'Metal', cs: 100 }, { s: 'XAGUSD', n: 'Silver', k: 'Metal', cs: 5000 },
  { s: 'XPTUSD', n: 'Platinum', k: 'Metal', cs: 100 }, { s: 'XPDUSD', n: 'Palladium', k: 'Metal', cs: 100 },
  { s: 'XAUEUR', n: 'Gold / Euro', k: 'Metal', cs: 100 }, { s: 'XCUUSD', n: 'Copper', k: 'Metal', cs: 1000 },
  // Energy
  { s: 'USOIL', n: 'WTI crude oil', k: 'Energy', cs: 1000 }, { s: 'UKOIL', n: 'Brent crude oil', k: 'Energy', cs: 1000 },
  { s: 'XTIUSD', n: 'WTI crude oil', k: 'Energy', cs: 1000 }, { s: 'XBRUSD', n: 'Brent crude oil', k: 'Energy', cs: 1000 },
  { s: 'XNGUSD', n: 'Natural gas', k: 'Energy', cs: 10000 }, { s: 'NGAS', n: 'Natural gas', k: 'Energy', cs: 10000 },
  // Agriculture
  { s: 'COFFEE', n: 'Coffee', k: 'Agri', cs: 1 }, { s: 'COCOA', n: 'Cocoa', k: 'Agri', cs: 1 }, { s: 'SUGAR', n: 'Sugar', k: 'Agri', cs: 1 },
  { s: 'WHEAT', n: 'Wheat', k: 'Agri', cs: 1 }, { s: 'CORN', n: 'Corn', k: 'Agri', cs: 1 }, { s: 'SOYBEAN', n: 'Soybeans', k: 'Agri', cs: 1 },
  // Indices
  { s: 'US30', n: 'Dow Jones 30', k: 'Index', cs: 1 }, { s: 'US500', n: 'S&P 500', k: 'Index', cs: 1 }, { s: 'USTEC', n: 'Nasdaq 100', k: 'Index', cs: 1 },
  { s: 'NAS100', n: 'Nasdaq 100', k: 'Index', cs: 1 }, { s: 'SPX500', n: 'S&P 500', k: 'Index', cs: 1 }, { s: 'US2000', n: 'Russell 2000', k: 'Index', cs: 1 },
  { s: 'DE40', n: 'Germany 40 (DAX)', k: 'Index', cs: 1 }, { s: 'GER40', n: 'Germany 40 (DAX)', k: 'Index', cs: 1 }, { s: 'UK100', n: 'FTSE 100', k: 'Index', cs: 1 },
  { s: 'FR40', n: 'France 40 (CAC)', k: 'Index', cs: 1 }, { s: 'EU50', n: 'Euro Stoxx 50', k: 'Index', cs: 1 }, { s: 'JP225', n: 'Japan 225 (Nikkei)', k: 'Index', cs: 1 },
  { s: 'HK50', n: 'Hang Seng 50', k: 'Index', cs: 1 }, { s: 'AUS200', n: 'Australia 200', k: 'Index', cs: 1 }, { s: 'CHINA50', n: 'China A50', k: 'Index', cs: 1 },
  { s: 'VIX', n: 'Volatility index', k: 'Index', cs: 1 }, { s: 'DXY', n: 'US dollar index', k: 'Index', cs: 1 },
  // Crypto
  ...[['BTCUSD', 'Bitcoin'], ['ETHUSD', 'Ethereum'], ['SOLUSD', 'Solana'], ['XRPUSD', 'XRP'], ['BNBUSD', 'BNB'], ['ADAUSD', 'Cardano'], ['DOGEUSD', 'Dogecoin'],
    ['LTCUSD', 'Litecoin'], ['DOTUSD', 'Polkadot'], ['AVAXUSD', 'Avalanche'], ['LINKUSD', 'Chainlink'], ['TONUSD', 'Toncoin'], ['TRXUSD', 'TRON'], ['SHIBUSD', 'Shiba Inu'],
    ['BTCUSDT', 'Bitcoin / Tether'], ['ETHUSDT', 'Ethereum / Tether'], ['SOLUSDT', 'Solana / Tether'], ['BNBUSDT', 'BNB / Tether'], ['XRPUSDT', 'XRP / Tether']]
    .map(([s, n]) => ({ s, n, k: 'Crypto' as const, cs: 1 })),
  // US stocks and ETFs
  ...[['AAPL', 'Apple'], ['MSFT', 'Microsoft'], ['NVDA', 'NVIDIA'], ['AMZN', 'Amazon'], ['GOOGL', 'Alphabet'], ['META', 'Meta Platforms'], ['TSLA', 'Tesla'],
    ['AMD', 'AMD'], ['NFLX', 'Netflix'], ['AVGO', 'Broadcom'], ['INTC', 'Intel'], ['JPM', 'JPMorgan Chase'], ['BAC', 'Bank of America'], ['V', 'Visa'],
    ['MA', 'Mastercard'], ['DIS', 'Disney'], ['BA', 'Boeing'], ['KO', 'Coca-Cola'], ['PEP', 'PepsiCo'], ['WMT', 'Walmart'], ['COIN', 'Coinbase'],
    ['PLTR', 'Palantir'], ['UBER', 'Uber'], ['BABA', 'Alibaba'], ['ORCL', 'Oracle'], ['CRM', 'Salesforce'], ['SMCI', 'Super Micro'], ['MSTR', 'MicroStrategy']]
    .map(([s, n]) => ({ s, n, k: 'Stock' as const, cs: 1 })),
  ...[['SPY', 'S&P 500 ETF'], ['QQQ', 'Nasdaq 100 ETF'], ['IWM', 'Russell 2000 ETF'], ['DIA', 'Dow Jones ETF'], ['GLD', 'Gold ETF'], ['TLT', '20+ Year Treasury ETF']]
    .map(([s, n]) => ({ s, n, k: 'ETF' as const, cs: 1 })),
];

const BY = new Map(SYMBOLS.map((x) => [x.s, x]));
export const findSym = (s: string) => BY.get(s.trim().toUpperCase()) || BY.get(s.trim().replace(/^([A-Za-z0-9]{3,}?)[a-z.#+]+$/, '$1').toUpperCase()) || BY.get(s.trim().toUpperCase().replace(/[.#+]+$/, '').replace(/(USD)C$/, '$1').replace(/M$/, ''));
export const usesLots = (s: string) => { const x = findSym(s); return !!x && !['Stock', 'ETF', 'Crypto'].includes(x.k); };

export function searchSymbols(q: string, extra: string[] = [], max = 12): Sym[] {
  const Q = q.trim().toUpperCase();
  const mine: Sym[] = extra.filter((s) => !BY.has(s)).map((s) => ({ s, n: 'Your symbol', k: 'Stock', cs: 1 }));
  const all = [...extra.map((s) => BY.get(s)).filter(Boolean) as Sym[], ...mine, ...SYMBOLS];
  const seen = new Set<string>(), out: Sym[] = [];
  const push = (x: Sym) => { if (!seen.has(x.s)) { seen.add(x.s); out.push(x); } };
  if (!Q) { all.slice(0, max).forEach(push); return out; }
  all.filter((x) => x.s.startsWith(Q)).forEach(push);
  all.filter((x) => x.s.includes(Q) || x.n.toUpperCase().includes(Q)).forEach(push);
  return out.slice(0, max);
}

/** Dollar P&L of a lot-based trade, before fees. Exact for USD-quoted symbols; for USD-based pairs it converts at the exit price. */
export function lotPnl(sym: string, side: 'long' | 'short', lots: number, entry: number, exit: number): { pnl: number; exact: boolean } {
  const x = findSym(sym), cs = x ? x.cs : 1, move = (exit - entry) * (side === 'long' ? 1 : -1) * lots * cs, S = (x ? x.s : sym).toUpperCase();
  if (x && x.k === 'Forex') {
    if (S.endsWith('USD')) return { pnl: move, exact: true };
    if (S.startsWith('USD')) return { pnl: exit ? move / exit : 0, exact: true };
    return { pnl: move, exact: false };
  }
  return { pnl: move, exact: !!x && ((x.k === 'Metal' && S.endsWith('USD')) || ['Crypto', 'Stock', 'ETF'].includes(x.k)) };
}

/** Broker symbols often carry account-type suffixes (XAUUSDm, EURUSD.pro, US30cash). Returns the plain symbol when we recognise it. */
export function baseSymbol(sym: string): string {
  const S = sym.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (BY.has(S)) return S;
  for (let k = 1; k <= 5 && S.length - k >= 3; k++) { const c = S.slice(0, S.length - k); if (BY.has(c)) return c; }
  const m = S.match(/^([A-Z]{6})[A-Z0-9]{1,4}$/);
  if (m && /(USD|EUR|GBP|JPY|CHF|AUD|CAD|NZD)/.test(m[1])) return m[1];
  return S;
}
