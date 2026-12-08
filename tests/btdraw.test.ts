import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tToL, lToT, hit, moveHandle, positionTool, positionInfo, cleanDrawings, movingAvg, segDist } from '../lib/btdraw';

const bars = Array.from({ length: 10 }, (_, i) => ({ t: 1000 + i * 300, o: 1, h: 2, l: 0.5, c: 1 + i * 0.1 }));

test('time and logical index map both ways, including the future', () => {
  assert.equal(tToL(bars, 1000, 300), 0);
  assert.equal(tToL(bars, 1000 + 4 * 300, 300), 4);
  assert.equal(tToL(bars, 1000 + 9 * 300 + 600, 300), 11);
  assert.equal(lToT(bars, 4.2, 300), 1000 + 4 * 300);
  assert.equal(lToT(bars, 12, 300), 1000 + 12 * 300);
});

test('hit testing lines, handles and boxes', () => {
  const d = { id: 'a', kind: 'trend' as const, color: '#000', pts: [{ t: 0, p: 0 }, { t: 1, p: 1 }] };
  const s = [{ x: 0, y: 0 }, { x: 100, y: 100 }];
  assert.equal(hit(d, s, 50, 52, 500), 'body');
  assert.equal(hit(d, s, 100, 101, 500), 1);
  assert.equal(hit(d, s, 50, 80, 500), null);
  assert.ok(segDist(0, 10, 0, 0, 100, 0) === 10);
  const h = { ...d, kind: 'hline' as const };
  assert.equal(hit(h, [{ x: 10, y: 40 }], 300, 43, 500), 'body');
});

test('long position keeps stop below and target above the entry', () => {
  const d = positionTool('long', { t: 1000, p: 100 }, 50, 300, 'x');
  assert.ok(d.pts[1].p < 100 && d.pts[2].p > 100);
  const i = positionInfo(d, 0.01); assert.equal(Math.round(i.rr * 100) / 100, 2);
  const m = moveHandle(d, 1, { t: 9000, p: 120 }); // stop dragged above entry → clamped to entry
  assert.equal(m.pts[1].p, 100); assert.equal(m.pts[2].t, 9000);
  const e = moveHandle(d, 0, { t: 1000, p: 110 }); // moving entry moves the whole position
  assert.equal(e.pts[1].p, d.pts[1].p + 10);
});

test('stored drawings are cleaned and moving averages computed', () => {
  const c = cleanDrawings([{ id: 'a', kind: 'trend', pts: [{ t: 1, p: 2 }, { t: 3, p: 4 }] }, { id: 'b', kind: 'nope', pts: [] }, null]);
  assert.equal(c.length, 1); assert.equal(c[0].color, '#2962ff');
  const sma = movingAvg(bars, 3, false); assert.equal(sma.length, 8); assert.ok(Math.abs(sma[0].value - 1.1) < 1e-9);
  assert.equal(movingAvg(bars, 3, true).length, 8);
});
