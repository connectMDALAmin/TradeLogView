import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access } from '../lib/plans';
import { bonusEnd, counts, REF_DAYS } from '../lib/referral';
import { DAY } from '../lib/format';

const now = Date.now();
const P = (sub: any, extra: any = {}): any => ({ uid: 'u', name: 'A', email: 'a@x', role: 'user', accounts: [], sub, ...extra });

test('no profile and ended plans have no access', () => {
  assert.equal(access(null).active, false);
  assert.equal(access(P({ plan: 'pro', via: 'paid', startMs: 0, endMs: now - DAY })).active, false);
});

test('admin always has Ultra', () => {
  const a = access(P({ plan: 'free', via: 'trial', startMs: 0, endMs: 0 }, { role: 'admin' }));
  assert.equal(a.active, true); assert.equal(a.plan, 'ultra');
});

test('a Pro trial from an invite is labelled invite', () => {
  const a = access(P({ plan: 'pro', via: 'trial', startMs: now, endMs: now + 30 * DAY }));
  assert.equal(a.via, 'invite'); assert.equal(a.active, true);
});

test('referral months give Pro, but a running Ultra plan wins', () => {
  const ended = access(P({ plan: 'free', via: 'trial', startMs: 0, endMs: now - DAY }, { refBonusEnd: now + 10 * DAY }));
  assert.equal(ended.plan, 'pro'); assert.equal(ended.via, 'referral');
  const ultra = access(P({ plan: 'ultra', via: 'paid', startMs: 0, endMs: now + 5 * DAY }, { refBonusEnd: now + 10 * DAY }));
  assert.equal(ultra.plan, 'ultra');
});

test('referrals count only when qualified, not revoked and not from the same IP', () => {
  const r = { qualifiedAt: now, ip: '1.1.1.1' } as any;
  assert.equal(counts(r, ['2.2.2.2']), true);
  assert.equal(counts(r, ['1.1.1.1']), false);
  assert.equal(counts({ ...r, revoked: true }, []), false);
  assert.equal(counts({ ...r, qualifiedAt: null }, []), false);
});

test('each referral adds one month, chained', () => {
  const refs = [{ qualifiedAt: now }, { qualifiedAt: now }] as any;
  assert.equal(bonusEnd(refs, [], 0), now + 2 * REF_DAYS * DAY);
  assert.equal(bonusEnd(refs, [], now + 5 * DAY), now + 5 * DAY + 2 * REF_DAYS * DAY);
  assert.equal(bonusEnd([], [], now), 0);
});
