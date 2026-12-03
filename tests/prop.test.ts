import { test } from 'node:test';
import assert from 'node:assert/strict';
import { challenge, PRESETS } from '../lib/prop';

const ftmo = PRESETS.find((p) => p.id === 'ftmo2-1')!;

test('prop: floors, rooms and binding limit', () => {
  const r = challenge({ ...ftmo, size: 100000, balance: 103000, equity: 102000, dayStart: 104000, days: 2, riskPct: 1 })!;
  assert.equal(r.goal, 110000); assert.equal(r.toGo, 7000);
  assert.equal(r.dailyFloor, 99000); assert.equal(r.maxFloor, 90000);
  assert.equal(r.roomToday, 3000); assert.equal(r.roomTotal, 12000);
  assert.equal(r.binding, 'daily'); assert.equal(r.room, 3000); assert.equal(r.lossesLeft, 3);
  assert.equal(r.status, 'open'); assert.ok(Math.abs(r.progress - 0.3) < 1e-9);
});

test('prop: pass needs min days, breach wins', () => {
  assert.equal(challenge({ ...ftmo, size: 100000, balance: 110000, days: 3, riskPct: 1 })!.status, 'days');
  assert.equal(challenge({ ...ftmo, size: 100000, balance: 110000, days: 4, riskPct: 1 })!.status, 'passed');
  assert.equal(challenge({ ...ftmo, size: 100000, balance: 95000, equity: 89900, dayStart: 95000, days: 4, riskPct: 1 })!.status, 'breached');
  const s = challenge({ ...ftmo, size: 100000, balance: 92000, days: 9, riskPct: 0.5 })!;
  assert.equal(s.binding, 'max'); assert.equal(s.room, 2000); assert.equal(s.lossesLeft, 4);
  assert.equal(challenge({ ...ftmo, size: 0, balance: 1, days: 0, riskPct: 1 }), null);
});

test('prop: trailing max loss follows the highest end-of-day balance', () => {
  const p = PRESETS.find((x) => x.id === 'ftmo1')!;
  const r = challenge({ ...p, size: 100000, balance: 104000, peakEod: 106000, days: 3, riskPct: 1 })!;
  assert.equal(r.maxFloor, 96000); assert.equal(r.roomTotal, 8000);
  assert.equal(challenge({ ...p, size: 100000, balance: 99000, peakEod: 98000, days: 3, riskPct: 1 })!.maxFloor, 90000);
  assert.equal(challenge({ ...p, trailing: false, size: 100000, balance: 104000, peakEod: 106000, days: 3, riskPct: 1 })!.maxFloor, 90000);
});
