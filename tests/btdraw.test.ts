import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tToL, lToT, hit, moveHandle, positionTool, positionInfo, cleanDrawings, movingAvg, segDist, regression, handles, channelOffset, linePrice } from '../lib/btdraw';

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
  const m = moveHandle(d, 1, { t: 9000, p: 120 }); // stop dragged above entry → clamped to entry, time unchanged
  assert.equal(m.pts[1].p, 100); assert.equal(m.pts[1].t, d.pts[1].t);
  const r = moveHandle(d, 3, { t: 9000, p: 1 }); assert.equal(r.pts[1].t, 9000); assert.equal(r.pts[2].t, 9000); assert.equal(r.pts[2].p, d.pts[2].p);
  assert.equal(handles(d, [{ x: 0, y: 50 }, { x: 100, y: 80 }, { x: 100, y: 0 }]).length, 4);
  const e = moveHandle(d, 0, { t: 1000, p: 110 }); // moving entry moves the whole position
  assert.equal(e.pts[1].p, d.pts[1].p + 10);
});

test('stored drawings are cleaned and moving averages computed', () => {
  const c = cleanDrawings([{ id: 'a', kind: 'trend', pts: [{ t: 1, p: 2 }, { t: 3, p: 4 }] }, { id: 'b', kind: 'nope', pts: [] }, null]);
  assert.equal(c.length, 1); assert.equal(c[0].color, '#2962ff');
  const sma = movingAvg(bars, 3, false); assert.equal(sma.length, 8); assert.ok(Math.abs(sma[0].value - 1.1) < 1e-9);
  assert.equal(movingAvg(bars, 3, true).length, 8);
});

test('regression and channels', () => {
  const r = regression(bars, 0, 9)!; assert.ok(Math.abs(r.start - 1) < 1e-9 && Math.abs(r.end - 1.9) < 1e-9 && r.sd < 1e-9);
  assert.equal(channelOffset({ x: 0, y: 0 }, { x: 10, y: 10 }, { x: 5, y: 25 }), 20);
  const d = { id: 'c', kind: 'channel' as const, color: '#000', pts: [{ t: 0, p: 0 }, { t: 1, p: 1 }, { t: 2, p: 2 }] };
  assert.equal(hit(d, [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 50, y: 40 }], 50, 20, 500), 'body');
  assert.equal(cleanDrawings([{ id: 'p', kind: 'long', lots: 0.5, pts: [{ t: 1, p: 1 }, { t: 2, p: 0.9 }, { t: 2, p: 1.2 }] }])[0].lots, 0.5);
});

test('line prices for replay alerts', () => {
  const tr = { id: 't', kind: 'trend' as const, color: '#000', pts: [{ t: 0, p: 1 }, { t: 100, p: 2 }] };
  assert.equal(linePrice(tr, 50), 1.5); assert.equal(linePrice(tr, 150), null);
  assert.equal(linePrice({ ...tr, kind: 'ray' }, 150), 2.5);
  assert.equal(linePrice({ ...tr, kind: 'hray' }, -5), null);
  assert.equal(linePrice({ ...tr, kind: 'hline' }, 999), 1);
});
