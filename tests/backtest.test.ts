import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseBars, resample, baseTf, idxAt, guessSpec, newAccount, marketOrder, pendingOrder, stepBar, snapshot, closeManual, lotsForRisk, cash, btStats, cleanAccount } from '../lib/backtest';

const mt5 = `<DATE>\t<TIME>\t<OPEN>\t<HIGH>\t<LOW>\t<CLOSE>\t<TICKVOL>
2026.12.01\t00:00:00\t3700.00\t3702.00\t3699.00\t3701.00\t100
2026.12.01\t00:05:00\t3701.00\t3703.50\t3700.50\t3703.00\t100
2026.12.01\t00:10:00\t3703.00\t3704.00\t3690.00\t3692.00\t100`;
const acc = (dep = 10000) => newAccount({ name: 'Gold test', deposit: dep, leverage: 100, spread: 0.2, commission: 7, spec: guessSpec('XAUUSDm', 3700), dataset: { key: 'k', name: 'x', bars: 3, from: 0, to: 0 }, start: 0, tf: 5, now: 1 });

test('parses MT5 and plain CSV, resamples', () => {
  const b = parseBars(mt5);
  assert.equal(b.length, 3); assert.equal(b[0].t, Date.UTC(2026, 11, 1) / 1000); assert.equal(baseTf(b), 5);
  const r = resample(b, 15); assert.equal(r.length, 1); assert.deepEqual([r[0].o, r[0].h, r[0].l, r[0].c], [3700, 3704, 3690, 3692]);
  const p = parseBars('time,open,high,low,close\n2026-12-01 00:00,1.1,1.2,1.0,1.15\n2026-12-01 00:01,1.15,1.16,1.14,1.15');
  assert.equal(p.length, 2); assert.equal(idxAt(p, p[1].t + 30), 1); assert.equal(idxAt(p, 0), -1);
  assert.deepEqual(guessSpec('EURUSD.r', 1.08), { symbol: 'EURUSD', contract: 100000, pip: 0.0001, digits: 5 });
  assert.equal(guessSpec('XAUUSDm', 3700).contract, 100);
});

test('buy fills at ask, stop loss hit first, commission charged', () => {
  const a = acc(), b = parseBars(mt5);
  const p = marketOrder(a, 'buy', 0.1, 3701, b[0].t, 3695, 3710) as any;
  assert.equal(p.entry, 3701.2);
  assert.equal(snapshot(a, 3701).floating.toFixed(2), '-2.00', 'spread cost shows at once');
  stepBar(a, b[1]); assert.equal(a.positions.length, 1);
  stepBar(a, b[2]); assert.equal(a.positions.length, 0);
  const h = a.history[0]; assert.equal(h.why, 'SL'); assert.equal(h.exit, 3695); assert.equal(h.pnl, -62); assert.equal(h.comm, 0.7);
  assert.equal(a.balance, 10000 - 62 - 0.7);
});

test('sell targets, pending orders, partial close, risk sizing, cash', () => {
  const a = acc(), b = parseBars(mt5);
  assert.ok('error' in (marketOrder(a, 'sell', 0.1, 3703, 0, 3690) as any), 'sell stop loss must be above');
  marketOrder(a, 'sell', 0.2, 3703, b[1].t, 3710, 3693);
  stepBar(a, b[2]); assert.equal(a.history[0].why, 'TP'); assert.equal(a.history[0].pnl, 200);
  assert.ok('error' in (pendingOrder(a, 'limit', 'buy', 0.1, 3700, 3692, 0) as any), 'buy limit above price is refused');
  pendingOrder(a, 'limit', 'buy', 0.1, 3689, 3692, 0);
  stepBar(a, { t: 99999, o: 3692, h: 3693, l: 3688.5, c: 3690 }); assert.equal(a.positions.length, 1); assert.equal(a.positions[0].entry, 3689);
  closeManual(a, a.positions[0].id, 3695, 100000, 0.05); assert.equal(a.positions[0].lots, 0.05); assert.equal(a.history.at(-1)!.why, 'Partial');
  assert.equal(lotsForRisk(a, 100, 5), 0.2);
  assert.ok(cash(a, 'withdraw', 1e9, 0, 3695)); assert.equal(cash(a, 'deposit', 500, 0, 3695), null);
  const s = btStats(a); assert.equal(s.trades, 2); assert.ok(s.curve.length >= 3);
  assert.equal(cleanAccount(JSON.parse(JSON.stringify(a)))!.positions.length, 1);
});

test('margin check and stop out', () => {
  const a = acc(1000);
  assert.ok('error' in (marketOrder(a, 'buy', 1, 3700, 0) as any), '1 lot gold needs $3,700 margin at 1:100');
  marketOrder(a, 'buy', 0.2, 3700, 0);
  const ev = stepBar(a, { t: 60, o: 3700, h: 3701, l: 3660, c: 3665 });
  assert.ok(ev.some((e) => e.startsWith('Stop out'))); assert.equal(a.positions.length, 0);
});

test('HistData ASCII lines and file-name symbols', () => {
  const b = parseBars('20261102 180000;2745.120;2746.000;2744.500;2745.800;0\n20261102 180100;2745.800;2747.000;2745.100;2746.500;0');
  assert.equal(b.length, 2);
  assert.equal(new Date(b[0].t * 1000).toISOString(), '2026-11-02T23:00:00.000Z'); // EST (no DST) + 5h
  assert.equal(guessSpec('HISTDATA_COM_ASCII_XAUUSD_M1_202611', 2745).symbol, 'XAUUSD');
  assert.equal(guessSpec('DAT_ASCII_EURUSD_M1_2025', 1.08).symbol, 'EURUSD');
  assert.equal(guessSpec('GBPJPY_M5', 190).symbol, 'GBPJPY');
});

test('weekly candles start on Monday', () => {
  const day = 86400, mon = Date.UTC(2026, 10, 30) / 1000; // Monday 30 Nov 2026
  const bars = [0, 1, 4, 6, 7].map((d) => ({ t: mon + d * day + 3600, o: 1, h: 2, l: 0.5, c: 1 + d }));
  const w = resample(bars, 10080);
  assert.equal(w.length, 2); assert.equal(w[0].t, mon); assert.equal(w[0].c, 7); assert.equal(w[1].t, mon + 7 * day);
});
