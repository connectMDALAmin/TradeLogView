import { test } from 'node:test';
import assert from 'node:assert/strict';
import { COMMENT_MAX, buildShareView, cleanComment, cleanOpts, mentorRoom, sample } from '../lib/share';
import { sampleTrades } from '../lib/stats';

const ts = sampleTrades().map((t, i) => ({ ...t, notes: i === 0 ? 'secret note' : t.notes, mistakes: i === 1 ? ['FOMO'] : t.mistakes }));

test('share view without amounts leaks no money figures or notes', () => {
  const v = buildShareView(ts, { acct: '', money: false, notes: false }, 'Sam', 'public');
  const json = JSON.stringify(v);
  assert.equal(v.amounts, undefined);
  assert.ok(!json.includes('"pnl"') && !json.includes('"entry"') && !json.includes('"net"') && !json.includes('secret note'));
  assert.ok(v.equity.every((x) => x >= -1 && x <= 1));
  assert.ok(Object.values(v.days).every((x) => x === 1 || x === -1 || x === 0));
  assert.ok(v.trades.length <= 50);
  assert.equal(v.setups.length, 0); assert.equal(v.mistakes.length, 0);
  assert.equal(v.total, ts.length);
});

test('share view with amounts and notes; account filter', () => {
  const v = buildShareView(ts, { acct: '', money: true, notes: true }, 'Sam', 'mentor');
  assert.ok(v.amounts && typeof v.amounts.net === 'number');
  assert.ok(JSON.stringify(v).includes('secret note'));
  const net = ts.reduce((a, t) => a + t.pnl, 0);
  assert.ok(Math.abs(v.amounts!.net - net) < 0.02);
  const other = buildShareView(ts, { acct: 'Nope', money: true, notes: true }, 'Sam', 'mentor');
  assert.equal(other.n, 0); assert.equal(other.trades.length, 0);
});

test('options and limits', () => {
  assert.deepEqual(cleanOpts({ acct: 'Main', money: 1, notes: 0 }, 'public', ['Main']), { acct: 'Main', money: true, notes: false });
  assert.deepEqual(cleanOpts({ acct: 'Hacked', money: false }, 'mentor', ['Main']), { acct: '', money: true, notes: true });
  assert.equal(mentorRoom(-1, 100), Infinity); assert.equal(mentorRoom(5, 2), 3); assert.equal(mentorRoom(0, 0), 0);
  assert.deepEqual(sample([1, 2, 3], 5), [1, 2, 3]);
  const s = sample(Array.from({ length: 1000 }, (_, i) => i), 10);
  assert.equal(s.length, 10); assert.equal(s[0], 0); assert.equal(s[9], 999);
});

test('comments: cleaned text, trade id and label', () => {
  assert.equal(cleanComment({ text: '   ' }), null);
  assert.equal(cleanComment({ text: 'x'.repeat(COMMENT_MAX + 1) }), null);
  assert.deepEqual(cleanComment({ text: ' Good entry \r\n' }), { text: 'Good entry' });
  assert.deepEqual(cleanComment({ text: 'Moved stop?', tradeId: 'abc_123', label: 'EURUSD · Dec 3' }), { text: 'Moved stop?', tradeId: 'abc_123', label: 'EURUSD · Dec 3' });
  assert.deepEqual(cleanComment({ text: 'hi', tradeId: '../../x', label: 'y' }), { text: 'hi' });
});
