// Live market strip for the public site header: forex, gold, indices and crypto.
// Prices come from Yahoo Finance's public quote feed, read on the server and cached for 30 seconds,
// so visitors never call Yahoo directly and the feed is hit at most twice a minute.
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type Def = [sym: string, label: string, dp?: number];
// XAUUSD and XAGUSD are spot prices from gold-api.com (see spot() below); the futures here give their daily % change.
const SYMS: Def[] = [
  ['GC=F', 'XAUUSD', 2], ['DX-Y.NYB', 'DXY', 3], ['SI=F', 'XAGUSD', 3], ['CL=F', 'OIL (WTI)', 2], ['BZ=F', 'BRENT', 2],
  ['EURUSD=X', 'EUR/USD', 4], ['GBPUSD=X', 'GBP/USD', 4], ['JPY=X', 'USD/JPY', 2],
  ['BTC-USD', 'BTC', 0], ['ETH-USD', 'ETH', 2], ['^GSPC', 'S&P 500', 2],
  ['^IXIC', 'NASDAQ', 2], ['AUDUSD=X', 'AUD/USD', 4], ['CAD=X', 'USD/CAD', 4], ['CHF=X', 'USD/CHF', 4],
  ['^DJI', 'DOW', 2], ['^GDAXI', 'DAX', 2], ['^FTSE', 'FTSE 100', 2], ['^N225', 'NIKKEI', 2],
  ['SOL-USD', 'SOL', 2], ['XRP-USD', 'XRP', 4], ['BNB-USD', 'BNB', 2], ['DOGE-USD', 'DOGE', 4],
];
export type Tick = { s: string; p: number; c: number; dp: number };

let cache: { at: number; body: string } | null = null;
async function batch(defs: Def[]): Promise<Tick[]> {
  const url = 'https://query1.finance.yahoo.com/v7/finance/spark?range=1d&interval=1d&symbols=' + encodeURIComponent(defs.map((d) => d[0]).join(','));
  const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (TradeLogView ticker)', Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error('yahoo ' + r.status);
  const j: any = await r.json();
  const by = new Map<string, any>((j?.spark?.result || []).map((x: any) => [x.symbol, x?.response?.[0]?.meta]));
  return defs.flatMap(([sym, s, dp]) => {
    const m = by.get(sym), p = Number(m?.regularMarketPrice), prev = Number(m?.chartPreviousClose);
    let c = Number(m?.regularMarketChangePercent);
    if (!Number.isFinite(c) && prev > 0) c = ((p - prev) / prev) * 100;
    return Number.isFinite(p) && p > 0 ? [{ s, p, c: Number.isFinite(c) ? c : 0, dp: dp ?? 2 }] : [];
  });
}

/** Spot gold and silver in USD; null if the feed is down (then the futures price is shown instead). */
async function spot(metal: 'XAU' | 'XAG'): Promise<number | null> {
  try {
    const r = await fetch('https://api.gold-api.com/price/' + metal, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
    const p = Number((await r.json())?.price);
    return r.ok && Number.isFinite(p) && p > 0 ? p : null;
  } catch { return null; }
}

export async function GET() {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' };
  if (cache && Date.now() - cache.at < 30e3) return new Response(cache.body, { headers });
  try {
    const [a, b, xau, xag] = await Promise.allSettled([batch(SYMS.slice(0, 11)), batch(SYMS.slice(11)), spot('XAU'), spot('XAG')]);
    const ticks = [a, b].flatMap((x) => (x.status === 'fulfilled' ? x.value : []));
    for (const [s, r] of [['XAUUSD', xau], ['XAGUSD', xag]] as const) {
      const v = r.status === 'fulfilled' ? r.value : null, t = ticks.find((x) => x.s === s);
      if (v && t) t.p = v;
    }
    if (!ticks.length) throw new Error('no quotes');
    const order = new Map(SYMS.map((d, i) => [d[1], i]));
    ticks.sort((a, b) => (order.get(a.s) ?? 0) - (order.get(b.s) ?? 0));
    const body = JSON.stringify({ at: Date.now(), ticks });
    cache = { at: Date.now(), body };
    return new Response(body, { headers });
  } catch (e: any) {
    console.error('ticker', e?.message || e);
    if (cache) return new Response(cache.body, { headers });
    return Response.json({ at: Date.now(), ticks: [] }, { status: 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
