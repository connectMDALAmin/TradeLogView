import { test } from 'node:test';
import assert from 'node:assert/strict';
import { allDays, breaking, checkDay, circuit, cleanProgress, disciplineEdge, goalProgress, newRule, path, ruleStats, streaks, suggest } from '../lib/progress';
import { sampleTrades, type Trade } from '../lib/stats';

const T = (id: string, open: string, close: string, pnl: number, x: Partial<Trade> = {}): Trade => ({ id, account: 'A', symbol: 'EURUSD', side: 'long', qty: 1, entry: 1, exit: 1 + pnl / 1000, openTime: open, closeTime: close, fees: 0, pnl, setup: '', tags: [], mistakes: [], notes: '', rating: 0, importId: 'm', ...x } as Trade);
const d = '2026-11-10T';
const day = [T('a', d + '09:00:00', d + '09:20:00', -50, { sl: 0.99 }), T('b', d + '09:25:00', d + '09:40:00', -40, { sl: 0.99 }), T('c', d + '09:41:00', d + '10:00:00', 120), T('d', d + '11:00:00', d + '11:30:00', -30, { sl: 0.99, mistakes: ['FOMO'] })];

test('trade rules name the trades that broke them', () => {
  assert.deepEqual(breaking(newRule('stopLoss'), day).map((t) => t.id), ['c']);
  assert.deepEqual(breaking(newRule('maxTrades', 2), day).map((t) => t.id), ['c', 'd']);
  assert.deepEqual(breaking(newRule('stopAfterLosses', 2), day).map((t) => t.id), ['c']);
  assert.deepEqual(breaking(newRule('cooldown', 15), day).map((t) => t.id), ['b', 'c']);
  assert.deepEqual(breaking(newRule('noMistakes'), day).map((t) => t.id), ['d']);
  assert.equal(breaking(newRule('hours', 0, 24), day).length, 0);
});

test('day score, manual rules, today, circuit breaker', () => {
  const rules = [newRule('stopLoss'), newRule('dailyLoss', 100), newRule('plan'), newRule('manual', undefined, undefined, 'Slept well')];
  const r = checkDay('2026-11-10', day, { plan: 'x', pr: { [rules[3].id]: true } }, rules, '2026-12-01');
  assert.deepEqual(r.checks.map((c) => c.ok), [false, true, true, true]);
  assert.equal(r.score, 75);
  const past = checkDay('2026-11-10', day, {}, rules, '2026-12-01');
  assert.deepEqual(past.checks.map((c) => c.ok), [false, true, false, false]);
  const today = checkDay('2026-11-10', day.slice(0, 2), {}, rules, '2026-11-10');
  assert.equal(today.checks[3].ok, null, 'manual rule not ticked yet today is not a fail');
  const c = circuit(today, [newRule('stopAfterLosses', 2), newRule('dailyLoss', 80)]);
  assert.equal(c.stop, true); assert.equal(c.reasons.length, 2);
  assert.equal(checkDay('2026-11-11', [], undefined, rules).score, null);
});

test('stats, streaks, edge and path on sample data', () => {
  const ts = sampleTrades(), rules = [newRule('stopLoss'), newRule('dailyLoss', 300), newRule('maxTrades', 3), newRule('stopAfterLosses', 2)];
  const days = allDays(ts, {}, rules, '2099-01-01');
  assert.ok(days.length > 5);
  const s = streaks(days, 80); assert.ok(s.best >= s.cur);
  const rs = ruleStats(days, rules); assert.equal(rs.length, 4); rs.forEach((x) => { assert.ok(x.rate >= 0 && x.rate <= 1); assert.ok(x.cost >= 0); });
  const e = disciplineEdge(days, 80); assert.equal(e.goodDays + e.badDays, days.filter((x) => x.score !== null && x.trades.length).length);
  assert.ok(Math.abs(e.cleanNet + e.badNet - e.net) < 1e-6);
  const p = path(rules, days); assert.equal(p.levels.length, 5); assert.ok(p.current >= 0);
  assert.ok(p.levels[2].missing.includes('plan'));
  assert.ok(suggest(ts).length >= 3);
});

test('goals and config cleaning', () => {
  assert.equal(goalProgress('maxDD', 300, 500), 1);
  assert.equal(goalProgress('winRate', 25, 50), 0.5);
  const c = cleanProgress({ rules: [{ kind: 'maxTrades', n: 3 }, { kind: 'hack' }, { kind: 'manual', text: 'x'.repeat(300) }], goals: [{ kind: 'net', target: -5 }], pass: 20, done: { protect: '2026-11-01', x: 'y' } });
  assert.equal(c.rules.length, 2); assert.equal(c.rules[1].text!.length, 120); assert.equal(c.goals[0].target, 0); assert.equal(c.pass, 80); assert.deepEqual(c.done, { protect: '2026-11-01' });
});
