import { test } from 'node:test';
import assert from 'node:assert/strict';
import { baseSymbol, findSym, usesLots } from '../lib/symbols';
import { riskOf } from '../lib/tags';
import { ipBlocked } from '../lib/security';
import { CHECKLIST, TIPS, TOUR } from '../lib/guide';
import { GT } from '../lib/guide-i18n';

test('broker suffixes are stripped for charts', () => {
  assert.equal(baseSymbol('XAUUSDm'), 'XAUUSD');
  assert.equal(baseSymbol('EURUSD.pro'), 'EURUSD');
  assert.ok(findSym('XAUUSD'));
  assert.equal(usesLots('EURUSD'), true);
});

test('R-multiple from stop loss', () => {
  const r = riskOf({ side: 'long', entry: 100, exit: 110, sl: 95, tp: 115, pnl: 10, qty: 1, symbol: 'ZZZ' } as any);
  assert.equal(r.risk, 5); assert.equal(r.planned, 3); assert.equal(r.r, 2);
  assert.equal(riskOf({ side: 'long', entry: 1, exit: 2, pnl: 1 } as any).r, null);
});

test('IP block list supports wildcards', () => {
  assert.equal(ipBlocked('10.0.0.5', ['10.0.*']), true);
  assert.equal(ipBlocked('10.1.0.5', ['10.0.*']), false);
});

test('onboarding content: checklist logic and Bangla translations are complete', () => {
  const ctx = { trades: [{ setup: 'Breakout', reviewed: true }] as any, journal: {}, playbooks: [], refs: [] };
  assert.deepEqual(CHECKLIST.filter((c) => c.done(ctx)).map((c) => c.k), ['acct', 'trades', 'tag', 'review']);
  assert.equal(CHECKLIST[0].done({ accounts: [], trades: [], journal: {}, playbooks: [], refs: [] }), false);
  assert.equal(CHECKLIST[0].done({ accounts: ['Exness Real'], trades: [], journal: {}, playbooks: [], refs: [] }), true);
  const need = [...TOUR.flatMap((s) => [s.title, s.body]), ...CHECKLIST.map((c) => c.label), ...Object.values(TIPS).flat()];
  const missing = need.filter((s) => !GT.bn[s]);
  assert.deepEqual(missing, []);
});

import { tradesCSV } from '../lib/backup';
test('trades CSV backup quotes commas and joins tag lists', () => {
  const csv = tradesCSV([{ account: 'Main', symbol: 'EURUSD', side: 'long', qty: 1, entry: 1, exit: 2, openTime: 'a', closeTime: 'b', fees: 0, pnl: 1, notes: 'good, clean', mistakes: ['FOMO', 'Late entry'] } as any]);
  const [head, row] = csv.split('\n');
  assert.ok(head.startsWith('account,symbol,side'));
  assert.ok(row.includes('"good, clean"'));
  assert.ok(row.includes('"FOMO; Late entry"'));
});

import { needsVerify, VERIFY_FROM } from '../lib/verify';
test('email verification is needed only for new, unverified email/password accounts', () => {
  const pw = (v: boolean) => ({ emailVerified: v, providerData: [{ providerId: 'password' }] }) as any;
  const g = { emailVerified: true, providerData: [{ providerId: 'google.com' }] } as any;
  const newP = { role: 'user', createdMs: VERIFY_FROM + 1 }, oldP = { role: 'user', createdMs: VERIFY_FROM - 1 };
  assert.equal(needsVerify(pw(false), newP), true);
  assert.equal(needsVerify(pw(true), newP), false);
  assert.equal(needsVerify(pw(false), oldP), false);
  assert.equal(needsVerify(g, newP), false);
  assert.equal(needsVerify(pw(false), { role: 'admin', createdMs: VERIFY_FROM + 1 }), false);
  assert.equal(needsVerify(pw(false), { ...newP, emailOk: true }), false);
  assert.equal(VERIFY_FROM, 1796198400000);
});
