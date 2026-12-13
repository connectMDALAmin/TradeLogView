import { test } from 'node:test';
import assert from 'node:assert/strict';
import { conversion, customInst, findInst, pipValue, positionSize, profit, riskReward, round } from '../lib/calc';

const I = (s: string) => findInst(s)!;
const near = (a: number, b: number, d = 0.01) => assert.ok(Math.abs(a - b) <= d, `${a} != ${b}`);

test('pip value: USD-quoted, USD-based and cross pairs', () => {
  near(pipValue(I('EURUSD'), 1, 'USD', 0, 0), 10);
  near(pipValue(I('EURUSD'), 0.1, 'USD', 0, 0), 1);
  near(pipValue(I('USDJPY'), 1, 'USD', 150, 0), 6.67);          // 1000 JPY / 150
  near(pipValue(I('EURGBP'), 1, 'USD', 0, 1.27), 12.7);         // 10 GBP at 1.27 USD each
  assert.ok(Number.isNaN(pipValue(I('EURGBP'), 1, 'USD', 0, 0))); // rate missing
  near(pipValue(I('XAUUSD'), 1, 'USD', 0, 0), 10);              // gold: 0.10 move x 100 oz
  near(pipValue(I('XAGUSD'), 1, 'USD', 0, 0), 50);
  near(pipValue(I('US30'), 1, 'USD', 0, 0), 1);
  assert.equal(conversion(I('USDJPY'), 'USD'), 'price');
  assert.equal(conversion(I('EURUSD'), 'EUR'), 'price');
  assert.equal(conversion(I('GER40'), 'USD'), 'rate');
});

test('position size: 1% of 1,000 with a 20-pip stop on EURUSD is 0.05 lots', () => {
  const r = positionSize({ i: I('EURUSD'), acct: 'USD', balance: 1000, riskPct: 1, stopPips: 20, price: 0, rate: 0 })!;
  near(r.lots, 0.05, 1e-9); near(r.risk, 10); near(r.actualRisk, 10); near(r.pipPerLot, 10);
});

test('position size rounds down so risk never exceeds the plan', () => {
  const r = positionSize({ i: I('XAUUSD'), acct: 'USD', balance: 5000, riskPct: 2, stopPips: 35, price: 0, rate: 0 })!;
  // 100 / (35 * 10) = 0.2857 -> 0.28
  near(r.lots, 0.28, 1e-9); assert.ok(r.actualRisk <= r.risk);
  const fixed = positionSize({ i: I('EURUSD'), acct: 'USD', balance: 0, riskAmt: 50, stopPips: 25, price: 0, rate: 0 })!;
  near(fixed.lots, 0.2, 1e-9);
  assert.equal(positionSize({ i: I('EURUSD'), acct: 'USD', balance: 1000, riskPct: 1, stopPips: 0, price: 0, rate: 0 }), null);
  assert.equal(positionSize({ i: I('USDJPY'), acct: 'USD', balance: 1000, riskPct: 1, stopPips: 20, price: 0, rate: 0 }), null); // price missing
});

test('risk-reward from prices, long and short', () => {
  const l = riskReward(1.1, 1.098, 1.106, 0.0001)!;
  assert.equal(l.side, 'long'); near(l.riskPips, 20, 1e-6); near(l.rewardPips, 60, 1e-6); near(l.rr, 3, 1e-9); near(l.breakeven, 0.25, 1e-9);
  const s = riskReward(2000, 2010, 1980, 0.1)!;
  assert.equal(s.side, 'short'); near(s.rr, 2, 1e-9); near(s.riskPips, 100, 1e-6);
  assert.equal(riskReward(1.1, 1.098, 1.09, 0.0001), null); // target on the wrong side
});

test('profit of a closed trade', () => {
  const a = profit(I('EURUSD'), 'long', 0.5, 1.1, 1.105, 'USD', 0)!;
  near(a.pnl, 250); near(a.pips, 50, 1e-6);
  const b = profit(I('XAUUSD'), 'short', 0.1, 2000, 2010, 'USD', 0)!;
  near(b.pnl, -100); near(b.pips, -100, 1e-6);
  const c = profit(I('USDJPY'), 'long', 1, 150, 151, 'USD', 0)!;
  near(c.pnl, 662.25); // 100,000 JPY / 151
  const d = profit(customInst(10, 0.01, 'USD'), 'long', 2, 50, 55, 'USD', 0)!;
  near(d.pnl, 100); near(round(d.pips), 500);
});

import { margin, compound, doublingPeriods, recoveryGain, recoveryPeriods, streakDrawdown } from '../lib/calc';
test('margin: EURUSD and gold', () => {
  const m = margin(findInst('EURUSD')!, 1, 1.1, 100, 'USD', NaN)!; assert.equal(Math.round(m.margin), 1100); assert.equal(Math.round(m.notional), 110000);
  const j = margin(findInst('USDJPY')!, 1, 150, 500, 'USD', NaN)!; assert.equal(Math.round(j.margin), 200);
  const g = margin(findInst('XAUUSD')!, 0.1, 2000, 200, 'USD', NaN)!; assert.equal(Math.round(g.margin), 100);
  assert.equal(margin(findInst('EURUSD')!, 1, 0, 100, 'USD', NaN), null);
});
test('compound and recovery', () => {
  const c = compound(1000, 10, 2)!; assert.equal(Math.round(c.end), 1210); assert.equal(Math.round(c.profit), 210);
  const d = compound(1000, 0, 3, 100)!; assert.equal(d.end, 1300); assert.equal(d.profit, 0);
  assert.ok(Math.abs(doublingPeriods(10) - 7.27) < 0.01);
  assert.equal(Math.round(recoveryGain(50)), 100); assert.ok(Math.abs(recoveryGain(20) - 25) < 1e-9);
  assert.ok(Math.abs(recoveryPeriods(50, 10) - 7.27) < 0.01);
  assert.ok(Math.abs(streakDrawdown(2, 10) - 18.29) < 0.01);
});

import { riskOfRuin, fibLevels, pivots } from '../lib/calc';
test('risk of ruin: edges and sanity', () => {
  const sure = riskOfRuin(0, 2, 10, 50, 100)!; assert.equal(sure.ruin, 1);
  const safe = riskOfRuin(100, 2, 10, 50, 100)!; assert.equal(safe.ruin, 0);
  const a = riskOfRuin(50, 2, 1, 30, 200)!, b = riskOfRuin(50, 2, 5, 30, 200)!;
  assert.ok(a.ruin < b.ruin, 'more risk, more ruin'); assert.ok(Math.abs(a.breakevenWr - 1 / 3) < 1e-9); assert.equal(a.expectancyR, 0.5);
  assert.equal(riskOfRuin(50, 2, 1, 30, 200)!.ruin, a.ruin, 'deterministic');
  assert.equal(riskOfRuin(50, 0, 1, 30, 200), null);
});
test('fibonacci and pivots', () => {
  const f = fibLevels(100, 200)!;
  assert.equal(f.retrace.find((x) => x.ratio === 0.618)!.price.toFixed(1), '138.2');
  assert.equal(f.retrace.find((x) => x.ratio === 0.5)!.price, 150);
  assert.equal(f.extend.find((x) => x.ratio === 1.618)!.price.toFixed(1), '261.8');
  const dn = fibLevels(200, 100)!; assert.equal(dn.retrace.find((x) => x.ratio === 0.382)!.price.toFixed(1), '138.2');
  const p = pivots(110, 90, 100)!;
  const cl = Object.fromEntries(p[0].levels); assert.equal(cl.Pivot, 100); assert.equal(cl.R1, 110); assert.equal(cl.S1, 90); assert.equal(cl.R2, 120);
  const cam = Object.fromEntries(p[2].levels); assert.ok(Math.abs(cam.R3 - 105.5) < 1e-9);
  assert.equal(pivots(90, 110, 100), null);
});

test('max drawdown from trade results', async () => {
  const { maxDrawdown } = await import('../lib/calc');
  const r = maxDrawdown(10000, [400, -300, -400, 200, 700, -400, -250, 300]);
  near(r.mdd * 100, 6.73); near(r.mddAmt, 700); assert.equal(r.peakAt, 1); assert.equal(r.troughAt, 3); assert.equal(r.longest, 2); near(r.end, 10250);
  assert.equal(maxDrawdown(1000, [10, 20]).mdd, 0);
});
