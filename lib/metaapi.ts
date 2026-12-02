// MetaApi (metaapi.cloud) broker sync: turns MetaTrader deals into TradeLogView trades.
// Pure functions only, so they run on the server, in the browser and in tests.
import type { Trade } from './stats';

export type MtDeal = {
  id: string; positionId?: string; symbol?: string; type: string; entryType?: string;
  volume?: number; price?: number; profit?: number; commission?: number; swap?: number; time: string;
};
export type MtAccount = { id: string; name: string; login: string; server: string; platform: string; state: string; connectionStatus?: string; region?: string };

const IN = new Set(['DEAL_ENTRY_IN']), OUT = new Set(['DEAL_ENTRY_OUT', 'DEAL_ENTRY_OUT_BY', 'DEAL_ENTRY_INOUT']);
const r = (n: number, d = 5) => +n.toFixed(d);

/**
 * Group deals by position and build one closed trade per fully closed position.
 * `div` is 100 for cent accounts (USC), so money values are shown in dollars.
 * Open positions and balance/credit deals are skipped.
 */
export function dealsToTrades(deals: MtDeal[], account: string, div = 1): Trade[] {
  const byPos: Record<string, MtDeal[]> = {};
  for (const d of deals) {
    if (!d.positionId || !d.symbol || !(d.type === 'DEAL_TYPE_BUY' || d.type === 'DEAL_TYPE_SELL')) continue;
    (byPos[d.positionId] ||= []).push(d);
  }
  const out: Trade[] = [];
  for (const [pos, ds] of Object.entries(byPos)) {
    ds.sort((a, b) => a.time.localeCompare(b.time));
    const ins = ds.filter((d) => IN.has(d.entryType || '')), outs = ds.filter((d) => OUT.has(d.entryType || ''));
    if (!ins.length || !outs.length) continue;
    const vin = ins.reduce((s, d) => s + (d.volume || 0), 0), vout = outs.reduce((s, d) => s + (d.volume || 0), 0);
    if (vin <= 0 || vout + 1e-9 < vin) continue; // still (partly) open
    const money = ds.reduce((s, d) => s + (d.profit || 0) + (d.commission || 0) + (d.swap || 0), 0);
    const fees = -ds.reduce((s, d) => s + (d.commission || 0) + (d.swap || 0), 0);
    out.push({
      id: '', account, symbol: ins[0].symbol as string, side: ins[0].type === 'DEAL_TYPE_BUY' ? 'long' : 'short',
      qty: r(vin, 4), entry: r(ins.reduce((s, d) => s + (d.price || 0) * (d.volume || 0), 0) / vin),
      exit: r(outs.reduce((s, d) => s + (d.price || 0) * (d.volume || 0), 0) / vout),
      openTime: new Date(ins[0].time).toISOString(), closeTime: new Date(outs[outs.length - 1].time).toISOString(),
      fees: r(Math.max(0, fees) / div, 2), pnl: r(money / div, 2), ext: 'mt' + pos, unit: 'lots',
    });
  }
  return out.sort((a, b) => a.closeTime.localeCompare(b.closeTime));
}

export const isCent = (currency?: string) => !!currency && /^(USC|EUC|USX|UScent|USc)$/i.test(currency.trim());
