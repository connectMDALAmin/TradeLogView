import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanQuery, features, journalFacts, runQuery, cleanAnswer } from '../lib/aiask';
import { planFacts, sessionFacts, cleanPlan, cleanSession } from '../lib/aiday';
import { applyRules, cleanTagRule, matches, preview } from '../lib/aitag';
import { cleanVoice } from '../lib/aivoice';
import { demoProgress } from '../lib/progress';
import { DEFAULT_CATS, tagsOf } from '../lib/tags';
import { sampleTrades } from '../lib/stats';

const ts = sampleTrades();

test('features use the trader time zone', () => {
  const t = { ...ts[0], openTime: '2026-11-10T23:30:00.000Z', closeTime: '2026-11-10T23:50:00.000Z' };
  assert.equal(features([t], 0).get(t.id)!.hour, 23);
  assert.equal(features([t], -360).get(t.id)!.hour, 5, 'Dhaka is UTC+6 → offset -360');
  assert.equal(features([t], -360).get(t.id)!.weekday, 3);
});

test('fact sheet and queries', () => {
  const f = journalFacts(ts, DEFAULT_CATS, 0);
  assert.equal(f.allTime.trades, ts.length);
  assert.ok(f.bySymbol.length > 0 && f.byWeekday.length > 0);
  assert.ok(JSON.stringify(f).length < 30000, 'fact sheet stays small');
  const q = cleanQuery({ symbol: 'aapl', weekday: [1, 9], groupBy: 'hour', hourFrom: 30, bad: 1 })!;
  assert.deepEqual(q, { symbol: 'AAPL', weekday: [1], groupBy: 'hour' });
  const r = runQuery(ts, { result: 'loss' }, features(ts), DEFAULT_CATS);
  assert.equal(r.summary.trades, ts.filter((t) => t.pnl < 0).length);
  assert.equal(cleanAnswer({ answer: '  ' }), null);
});

test('plan and session facts', () => {
  const day = ts[ts.length - 1].closeTime.slice(0, 10);
  const p = planFacts(ts, {}, demoProgress(), '2099-01-01', 0, DEFAULT_CATS);
  assert.ok(p.tradingDays > 3); assert.ok(p.progress);
  const s = sessionFacts(ts, { [day]: { plan: 'x', focus: 'No revenge' } }, demoProgress(), day, 0, false);
  assert.ok(s.trades.length > 0); assert.equal(s.focusRule, 'No revenge'); assert.ok(!JSON.stringify(s).includes('"note"'));
  assert.equal(cleanPlan({ focus: 'x', plan: [] }), null);
  const cs = cleanSession({ grade: 'Z', headline: 'ok', trades: [{ id: s.trades[0].id, note: 'fine' }, { id: 'nope', note: 'x' }], mistakes: [{ what: 'late', cost: -40 }] }, s.trades.map((t) => t.id))!;
  assert.equal(cs.grade, 'C'); assert.equal(cs.trades.length, 1); assert.equal(cs.mistakes[0].cost, 40);
});

test('tag rules compile, match and apply', () => {
  assert.equal(cleanTagRule({ cat: 'nope', value: 'x', all: [{ f: 'hour', op: '<', v: 9 }] }, DEFAULT_CATS, 't'), null);
  assert.equal(cleanTagRule({ cat: 'mistakes', value: 'x', all: [{ f: 'evil', op: '<', v: 9 }] }, DEFAULT_CATS, 't'), null);
  const r = cleanTagRule({ cat: 'Mistakes', value: 'Revenge trade', all: [{ f: 'minAfterLoss', op: '<', v: '15' }] }, DEFAULT_CATS, 'revenge')!;
  assert.equal(r.cat, 'mistakes'); assert.equal(r.all[0].v, 15);
  assert.equal(cleanTagRule({ cat: 'mistakes', value: 'FOMO', all: [{ f: 'hour', op: '<', v: 9 }] }, DEFAULT_CATS, 'Tag Early bird if I trade before 9')!.value, 'Early bird');
  assert.equal(cleanTagRule({ cat: 'mistakes', value: 'FOMO', all: [{ f: 'hour', op: '<', v: 9 }] }, DEFAULT_CATS, 'trades before 9 are fomo')!.value, 'FOMO');
  const f = features(ts);
  const hits = preview(r, ts, 0, f);
  hits.forEach((t) => assert.ok(f.get(t.id)!.minAfterLoss! < 15));
  const changed = applyRules([r], ts, 0);
  assert.equal(changed.length, hits.length);
  changed.forEach((t) => { assert.ok(tagsOf(t, 'mistakes').includes('Revenge trade')); assert.ok(t.mistakes.includes('Revenge trade')); });
  assert.equal(applyRules([r], ts.map((t) => changed.find((c) => c.id === t.id) || t), 0).length, 0, 'second run changes nothing');
  assert.ok(matches(ts[0], f.get(ts[0].id)!, [{ f: 'symbol', op: '=', v: ts[0].symbol.toLowerCase() }]));
});

test('voice note cleaning', () => {
  const v = cleanVoice({ idea: 'Breakout', lesson: 'Wait', tags: { emotions: ['fomo', 'Made up'], mistakes: ['Late entry'] } }, DEFAULT_CATS, { ...ts[0], tg: {}, mistakes: [] })!;
  assert.match(v.note, /Idea: Breakout/); assert.deepEqual(v.tags.emotions, ['FOMO']); assert.deepEqual(v.tags.mistakes, ['Late entry']);
});

import { buildChart, cleanActions } from '../lib/aiask';
import { cleanAutotag, cleanAgents } from '../lib/aiagents';
test('chat actions and charts are checked against real data', () => {
  const f = features(ts), facts = journalFacts(ts, DEFAULT_CATS, 0);
  const acts = cleanActions([
    { type: 'tag', cat: 'setups', value: 'Breakout', query: { result: 'win', last: 5 } },
    { type: 'tag', cat: 'nope', value: 'x', query: {} },
    { type: 'note', text: 'Recap', tradeId: 'missing' },
    { type: 'rule', kind: 'cooldown', n: 5 }, { type: 'rule', kind: 'evil' },
    { type: 'journal', day: '2026-12-01', field: 'review', text: 'Monthly recap' },
  ], ts, f, DEFAULT_CATS, ts[3].id);
  assert.deepEqual(acts.map((a) => a.type), ['tag', 'note', 'rule', 'journal']);
  assert.ok((acts[0] as any).tradeIds.length <= 5);
  assert.equal((acts[1] as any).tradeId, ts[3].id, 'falls back to the trade being viewed');
  const ch = buildChart({ source: 'byWeekday', metric: 'winRatePct', title: 'Win rate by day' }, facts)!;
  assert.equal(ch.rows.length, facts.byWeekday.length);
  assert.equal(buildChart({ source: 'secret', metric: 'net' }, facts), null);
});
test('AI tagger keeps real options only', () => {
  const b = ts.slice(0, 3).map((t) => ({ ...t, tg: {}, mistakes: [] }));
  const o = cleanAutotag({ trades: [{ id: b[0].id, tags: { mistakes: ['fomo', 'Long drawdown', 'Invented'] } }, { id: 'x', tags: { mistakes: ['FOMO'] } }] }, b, DEFAULT_CATS, 'tag Long drawdown when I sit in drawdown 15 min');
  assert.deepEqual(o, { [b[0].id]: { mistakes: ['FOMO', 'Long drawdown'] } });
  assert.deepEqual(cleanAgents({ brief: { on: 1, text: 'x' } }).session, { on: false, text: '' });
});
