import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initImport, buildTrades, parseCSV, SAMPLE_MT, SAMPLE_FILLS, dkey } from '../lib/csv';

test('parseCSV detects ; and , delimiters and quoted fields', () => {
  assert.equal(parseCSV('a;b\n1;2').delim, ';');
  const r = parseCSV('a,b\n"1,5",2');
  assert.deepEqual(r.rows[1], ['1,5', '2']);
});

test('MT4/MT5 style export imports 3 trades with broker profit', () => {
  const imp = initImport(SAMPLE_MT, 'mt.csv', 'Main')!;
  assert.ok(imp, 'import state');
  assert.equal(imp.mode, 'trades');
  const { trades, errs } = buildTrades(imp, new Set());
  assert.equal(errs.length, 0, errs.join('\n'));
  assert.equal(trades.length, 3);
  assert.deepEqual(trades.map((t) => t.symbol), ['EURUSD', 'GBPUSD', 'XAUUSD']);
  assert.equal(trades.find((t) => t.symbol === 'GBPUSD')!.side, 'short');
});

test('re-importing the same file marks every trade as a duplicate', () => {
  const imp = initImport(SAMPLE_MT, 'mt.csv', 'Main')!;
  const first = buildTrades(imp, new Set()).trades;
  const again = buildTrades(imp, new Set(first.map((t: any) => dkey(t))));
  assert.equal(again.trades.length, 3);
  assert.ok(again.trades.every((t: any) => t.dupe));
  assert.ok(first.every((t: any) => !t.dupe));
});

test('fills export is paired into round-trip trades', () => {
  const imp = initImport(SAMPLE_FILLS, 'fills.csv', 'Main')!;
  assert.equal(imp.mode, 'fills');
  const { trades } = buildTrades(imp, new Set());
  assert.deepEqual([...new Set(trades.map((t) => t.symbol))].sort(), ['AAPL', 'NVDA', 'TSLA']);
});

test('cent account symbols are detected', () => {
  const imp = initImport(SAMPLE_MT.replace(/EURUSD/g, 'EURUSDc'), 'c.csv', 'Main')!;
  assert.equal(imp.cent, true);
  assert.equal(imp.cur, 'usc');
});
