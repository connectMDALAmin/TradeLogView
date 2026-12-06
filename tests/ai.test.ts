import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_AI, mergeAi, monthKey, providerChain, usedThisMonth } from '../lib/ai';
import { _resetCooldown, callAI, parseJsonAnswer } from '../lib/aiserver';
import { cleanReport, reportFacts } from '../lib/aireport';
import { sampleTrades } from '../lib/stats';

const keys = (...envs: string[]) => (e: string) => envs.includes(e);

test('AI settings and which providers run, in order', () => {
  const c = mergeAi({ order: ['groq', 'nope', 'gemini'], off: ['openrouter'], paidFor: 'weird' as any, models: { groq: 'x/y', gemini: 'bad model!' } });
  assert.deepEqual(c.order.slice(0, 2), ['groq', 'gemini']);
  assert.ok(c.order.includes('anthropic'));
  assert.equal(c.paidFor, 'pro');
  assert.deepEqual(c.models, { groq: 'x/y' });
  // Only providers with a key, not switched off; paid ones only for paying users when paidFor = 'pro'
  const has = keys('GEMINI_API_KEY', 'GROQ_API_KEY', 'OPENROUTER_API_KEY', 'ANTHROPIC_API_KEY');
  assert.deepEqual(providerChain(c, has, false).map((p) => p.id), ['groq', 'gemini']);
  assert.deepEqual(providerChain(c, has, true).map((p) => p.id), ['groq', 'gemini', 'anthropic']);
  assert.deepEqual(providerChain({ ...c, paidFor: 'none' }, has, true).map((p) => p.id), ['groq', 'gemini']);
  assert.deepEqual(providerChain({ ...c, paidFor: 'all' }, has, false).map((p) => p.id), ['groq', 'gemini', 'anthropic']);
  assert.equal(providerChain(c, has, true)[0].useModel, 'x/y');
  // OpenAI has no default model, so it is skipped until the admin sets one
  assert.deepEqual(providerChain(mergeAi({ paidFor: 'all' }), keys('OPENAI_API_KEY'), true), []);
  assert.equal(providerChain(mergeAi({ paidFor: 'all', models: { openai: 'gpt-x-mini' } }), keys('OPENAI_API_KEY'), true)[0].id, 'openai');
  assert.equal(usedThisMonth({ month: monthKey(Date.now()), used: 7 }, Date.now()), 7);
  assert.equal(usedThisMonth({ month: '2020-01', used: 7 }, Date.now()), 0);
  assert.equal(DEFAULT_AI.cost.report, 5);
});

test('callAI falls back to the next provider on a rate limit, and then skips the limited one', async () => {
  _resetCooldown();
  const chain = providerChain(mergeAi({}), keys('GEMINI_API_KEY', 'GROQ_API_KEY'), false);
  const seen: string[] = [];
  const fake = (async (url: string) => {
    seen.push(String(url));
    if (String(url).includes('generativelanguage')) return new Response('{"error":"quota"}', { status: 429 });
    return new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 });
  }) as typeof fetch;
  const r = await callAI(chain, { system: 's', prompt: 'p' }, () => 'k', fake);
  assert.equal(r.provider, 'groq'); assert.equal(r.text, '{"ok":true}');
  assert.deepEqual(r.attempts.map((a) => [a.id, a.ok, a.status ?? null]), [['gemini', false, 429], ['groq', true, null]]);
  const r2 = await callAI(chain, { system: 's', prompt: 'p' }, () => 'k', fake);
  assert.equal(r2.attempts.length, 1, 'Gemini is cooling down after its 429');
  // Every provider failing gives one clear error with the attempts
  _resetCooldown();
  const down = (async () => new Response('x', { status: 500 })) as typeof fetch;
  await assert.rejects(callAI(chain, { system: 's', prompt: 'p' }, () => 'k', down), (e: any) => e.attempts.length === 2);
  await assert.rejects(callAI([], { system: 's', prompt: 'p' }), /No AI provider/);
});

test('Gemini and Anthropic answers are read', async () => {
  _resetCooldown();
  const gem = providerChain(mergeAi({}), keys('GEMINI_API_KEY'), false);
  const g = await callAI(gem, { system: 's', prompt: 'p', json: true }, () => 'k', (async () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'Hi ' }, { text: 'there' }] } }] }))) as typeof fetch);
  assert.equal(g.text, 'Hi there');
  const ant = providerChain(mergeAi({ paidFor: 'all' }), keys('ANTHROPIC_API_KEY'), false);
  const a = await callAI(ant, { system: 's', prompt: 'p' }, () => 'k', (async (_u: string, init: any) => {
    assert.equal(JSON.parse(init.body).system, 's');
    return new Response(JSON.stringify({ content: [{ type: 'text', text: 'Claude says hi' }] }));
  }) as typeof fetch);
  assert.equal(a.text, 'Claude says hi');
});

test('report facts and answer cleaning', () => {
  const ts = sampleTrades();
  const last = Math.max(...ts.map((t) => Date.parse(t.closeTime)));
  const f = reportFacts(ts, 'month', last + 1);
  assert.ok(f.current.trades > 0 && f.current.trades <= ts.length);
  assert.ok(f.symbols.length > 0 && f.weekdays.length > 0);
  assert.ok(!JSON.stringify(f).includes('"notes"'), 'notes are never sent');
  assert.deepEqual(parseJsonAnswer('Sure!\n```json\n{"headline":"Good week","summary":"x","good":["a"],"leaks":[],"actions":["1","2","3"],"mindset":"ok"}\n```'), { headline: 'Good week', summary: 'x', good: ['a'], leaks: [], actions: ['1', '2', '3'], mindset: 'ok' });
  assert.equal(parseJsonAnswer('no json here'), null);
  assert.equal(cleanReport({}), null);
  const c = cleanReport({ headline: 'H', summary: 'S', good: ['a', 'b', 'c', 'd'], leaks: 'nope', actions: [1, 'x'], mindset: 'm' })!;
  assert.equal(c.good.length, 3); assert.deepEqual(c.leaks, []); assert.deepEqual(c.actions, ['x']);
});

import { cleanReview, reviewFacts } from '../lib/aireview';
import { DEFAULT_CATS } from '../lib/tags';

test('trade review facts: history before the trade only, note only when chosen', () => {
  const ts = sampleTrades().map((t, i) => ({ ...t, notes: i === 10 ? 'Chased the move after news' : t.notes, sl: i === 10 ? (t.side === 'long' ? t.entry * 0.99 : t.entry * 1.01) : t.sl }));
  const t = ts[10];
  const f = reviewFacts(t, ts, DEFAULT_CATS, { withNote: false });
  assert.equal(f.trade.symbol, t.symbol);
  assert.ok(f.trade.riskUsd === null || f.trade.riskUsd > 0);
  assert.equal((f as any).traderNote, undefined);
  assert.ok(!JSON.stringify(f).includes('Chased'));
  const later = ts.filter((x) => x.closeTime > t.closeTime && x.account === t.account && x.symbol === t.symbol).length;
  const sameSym = ts.filter((x) => x.id !== t.id && x.account === t.account && x.symbol === t.symbol).length;
  assert.equal(f.history.sameSymbol?.trades ?? 0, sameSym - later, 'later trades are not counted');
  assert.equal(reviewFacts(t, ts, DEFAULT_CATS, { withNote: true }).traderNote, 'Chased the move after news');
  assert.ok(f.mistakeOptions.includes('Revenge trade'));
});

test('trade review answer cleaning', () => {
  const opts = ['FOMO', 'Moved stop', 'Revenge trade'];
  const r = cleanReview({ verdict: 'great', headline: 'Solid entry, early exit', good: ['a'], improve: ['b', 'c'], suggestMistakes: ['fomo', 'Made up', 'Moved stop'], lesson: 'Let it run' }, opts, ['Moved stop'])!;
  assert.equal(r.verdict, 'mixed');
  assert.deepEqual(r.suggestMistakes, ['FOMO']);
  assert.equal(cleanReview({}, opts, []), null);
});
