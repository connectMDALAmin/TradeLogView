import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sessionStates, volume, weekendClosed, weekendEdge, zonedToUtc, dayBars } from '../lib/sessions';

const U = (s: string) => Date.parse(s);
const open = (ms: number) => sessionStates(ms).filter((x) => x.open).map((x) => x.s.id).sort();

test('London and New York overlap on a winter weekday', () => {
  const t = U('2026-12-09T14:00:00Z');
  assert.deepEqual(open(t), ['london', 'newyork']); assert.equal(volume(sessionStates(t)), 'High');
});
test('Asian session and daylight saving', () => {
  assert.deepEqual(open(U('2026-12-09T02:00:00Z')), ['sydney', 'tokyo']); // Sydney AEDT 13:00, Tokyo 11:00
  assert.deepEqual(open(U('2026-07-08T12:00:00Z')), ['london', 'newyork']); // summer: NY opens 12:00 UTC (EDT)
  assert.deepEqual(open(U('2026-07-08T07:30:00Z')), ['london', 'tokyo']); // BST: London opens 07:00 UTC
});
test('weekend', () => {
  assert.equal(weekendClosed(U('2026-12-12T12:00:00Z')), true); // Saturday
  assert.equal(weekendClosed(U('2026-12-11T21:59:00Z')), false); // Friday 16:59 New York
  assert.equal(weekendClosed(U('2026-12-11T22:01:00Z')), true);
  assert.deepEqual(open(U('2026-12-12T12:00:00Z')), []);
  const e = weekendEdge(U('2026-12-12T12:00:00Z')); assert.equal(e.closed, true); assert.equal(new Date(e.at).toISOString(), '2026-12-13T22:00:00.000Z');
  assert.equal(volume(sessionStates(U('2026-12-12T12:00:00Z'))), 'Closed');
});
test('zoned conversion and day bars', () => {
  assert.equal(new Date(zonedToUtc(2026, 12, 9, 8, 'America/New_York')).toISOString(), '2026-12-09T13:00:00.000Z');
  const ds = zonedToUtc(2026, 12, 9, 0, 'Asia/Dhaka'), bars = dayBars(ds, ds + 864e5);
  const ldn = bars.find((b) => b.s.id === 'london')!; assert.deepEqual(ldn.segs, [{ a: 14, b: 23 }]); // 08–17 UTC = 14–23 Dhaka
});

import { volumeScore, upcoming, gmtLabel, hhmm } from '../lib/sessions';
test('volume, upcoming events and labels', () => {
  assert.ok(volumeScore(U('2026-12-09T14:00:00Z')) > volumeScore(U('2026-12-09T03:00:00Z')));
  assert.equal(volumeScore(U('2026-12-12T12:00:00Z')), 0);
  const ev = upcoming(U('2026-12-09T12:06:00Z'), 3);
  assert.equal(ev[0].s.id, 'newyork'); assert.equal(ev[0].kind, 'opens'); assert.equal(new Date(ev[0].at).toISOString(), '2026-12-09T13:00:00.000Z');
  const wk = upcoming(U('2026-12-12T12:00:00Z'), 1)[0]; assert.equal(new Date(wk.at).toISOString(), '2026-12-13T22:00:00.000Z'); // Sydney opens when the week opens
  assert.equal(gmtLabel(U('2026-12-09T00:00:00Z'), 'Asia/Kolkata'), 'GMT+5:30');
  assert.equal(hhmm(U('2026-12-09T13:05:00Z'), 'UTC', true), '1:05 pm');
});
