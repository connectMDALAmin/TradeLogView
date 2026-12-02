import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcPnl, stats, edge, Trade } from '../lib/stats';

const T = (pnl: number, day: string, extra: Partial<Trade> = {}): Trade => ({
  id: Math.random().toString(36), account: 'Main', symbol: 'EURUSD', side: 'long', qty: 1, entry: 1, exit: 1, fees: 0, pnl,
  openTime: `${day}T10:00:00`, closeTime: `${day}T11:00:00`, ...extra,
});

test('calcPnl handles long, short and fees', () => {
  assert.equal(calcPnl({ side: 'long', qty: 10, entry: 100, exit: 105, fees: 2 }), 48);
  assert.equal(calcPnl({ side: 'short', qty: 10, entry: 100, exit: 105, fees: 0 }), -50);
});

test('stats: net, win rate, profit factor, drawdown and days', () => {
  const s = stats([T(100, '2026-11-02'), T(-50, '2026-11-02'), T(200, '2026-11-03'), T(-100, '2026-11-04')]);
  assert.equal(s.n, 4);
  assert.equal(s.net, 150);
  assert.equal(s.wr, 0.5);
  assert.equal(s.pf, 2);              // 300 won / 150 lost
  assert.equal(s.dd, -100);           // peak 250 → 150
  assert.equal(s.dayN, 3);
  assert.equal(s.dayWr, 2 / 3);
  assert.equal(s.mcl, 1);
});

test('stats: empty list and all-winners never divide by zero', () => {
  const e = stats([]);
  assert.equal(e.n, 0); assert.equal(e.wr, 0); assert.equal(e.pf, 0);
  const w = stats([T(10, '2026-11-02'), T(20, '2026-11-03')]);
  assert.equal(w.pf, Infinity); assert.equal(w.wr, 1);
});

test('edge score stays between 0 and 100', () => {
  for (const ts of [[], [T(-10, '2026-11-02')], [T(10, '2026-11-02'), T(-5, '2026-11-03')]]) {
    const e: any = edge(stats(ts));
    const score = typeof e === 'number' ? e : e.score;
    assert.ok(score >= 0 && score <= 100, 'score ' + score);
  }
});
