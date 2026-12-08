// Links to free historical candle data on third-party sites. We only link: the trader downloads from the source and
// uploads the file, which stays in their own browser. Nothing is hosted or redistributed by TradeLogView.
export type FreeLink = { label: string; url: string };
export type FreeSource = { symbol: string; source: string; site: string; tf: string; tz: string; links: FreeLink[] };

const HD = 'https://www.histdata.com/download-free-forex-historical-data/?/ascii/1-minute-bar-quotes/';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const histdata = (pair: string, years: number[], months2026: number) => [
  ...years.map((y) => ({ label: `${y} · full year`, url: `${HD}${pair}/${y}` })),
  ...Array.from({ length: months2026 }, (_, i) => ({ label: `2026 · ${MONTHS[i]}`, url: `${HD}${pair}/2026/${i + 1}` })),
];

export const FREE_DATA: FreeSource[] = [
  { symbol: 'XAUUSD', source: 'HistData.com', site: 'https://www.histdata.com', tf: 'M1 (1-minute)', tz: 'EST without daylight saving (we convert it to UTC)', links: histdata('xauusd', [2025], 11) },
];
