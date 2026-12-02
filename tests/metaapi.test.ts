import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dealsToTrades, isCent } from '../lib/metaapi';
import { dkey } from '../lib/csv';

const D = (o: any) => ({ id: Math.random().toString(36), time: '2026-11-02T10:00:00.000Z', commission: 0, swap: 0, profit: 0, ...o });

test('a buy opened and closed becomes one long trade with broker P&L', () => {
  const t = dealsToTrades([
    D({ positionId: '1', symbol: 'XAUUSD', type: 'DEAL_TYPE_BUY', entryType: 'DEAL_ENTRY_IN', volume: 0.1, price: 2000, commission: -0.7 }),
    D({ positionId: '1', symbol: 'XAUUSD', type: 'DEAL_TYPE_SELL', entryType: 'DEAL_ENTRY_OUT', volume: 0.1, price: 2010, profit: 100, swap: -1, time: '2026-11-02T12:00:00.000Z' }),
  ], 'Exness Real');
  assert.equal(t.length, 1);
  assert.deepEqual([t[0].side, t[0].qty, t[0].entry, t[0].exit, t[0].pnl, t[0].fees, t[0].account, t[0].ext], ['long', 0.1, 2000, 2010, 98.3, 1.7, 'Exness Real', 'mt1']);
  assert.equal(t[0].closeTime, '2026-11-02T12:00:00.000Z');
});

test('partial closes are averaged; still-open positions and balance deals are skipped', () => {
  const t = dealsToTrades([
    D({ positionId: '2', symbol: 'EURUSD', type: 'DEAL_TYPE_SELL', entryType: 'DEAL_ENTRY_IN', volume: 1, price: 1.1 }),
    D({ positionId: '2', symbol: 'EURUSD', type: 'DEAL_TYPE_BUY', entryType: 'DEAL_ENTRY_OUT', volume: 0.5, price: 1.09, profit: 50 }),
    D({ positionId: '2', symbol: 'EURUSD', type: 'DEAL_TYPE_BUY', entryType: 'DEAL_ENTRY_OUT', volume: 0.5, price: 1.08, profit: 100 }),
    D({ positionId: '3', symbol: 'GBPUSD', type: 'DEAL_TYPE_BUY', entryType: 'DEAL_ENTRY_IN', volume: 1, price: 1.3 }),
    D({ positionId: '3', symbol: 'GBPUSD', type: 'DEAL_TYPE_SELL', entryType: 'DEAL_ENTRY_OUT', volume: 0.4, price: 1.31, profit: 40 }),
    D({ type: 'DEAL_TYPE_BALANCE', profit: 1000 }),
  ], 'Main');
  assert.equal(t.length, 1);
  assert.deepEqual([t[0].symbol, t[0].side, t[0].exit, t[0].pnl], ['EURUSD', 'short', 1.085, 150]);
});

test('cent accounts are shown in dollars and re-syncing is detected as duplicate', () => {
  const deals = [
    D({ positionId: '9', symbol: 'EURUSD', type: 'DEAL_TYPE_BUY', entryType: 'DEAL_ENTRY_IN', volume: 1, price: 1.1 }),
    D({ positionId: '9', symbol: 'EURUSD', type: 'DEAL_TYPE_SELL', entryType: 'DEAL_ENTRY_OUT', volume: 1, price: 1.101, profit: 1000 }),
  ];
  assert.equal(isCent('USC'), true); assert.equal(isCent('USD'), false);
  const a = dealsToTrades(deals, 'Cent', 100), b = dealsToTrades(deals, 'Cent', 100);
  assert.equal(a[0].pnl, 10);
  assert.equal(dkey(a[0]), dkey(b[0]));
});
