import { test } from 'node:test';
import assert from 'node:assert/strict';
import { access } from '../lib/plans';
import { bonusEnd, counts, LEGACY_REF_DAYS } from '../lib/referral';
import { DEFAULT_CONFIG, daysText, fillRef, mergeConfig, refText } from '../lib/plans';
import { DAY } from '../lib/format';

const now = Date.now();
const P = (sub: any, extra: any = {}): any => ({ uid: 'u', name: 'A', email: 'a@x', role: 'user', accounts: [], sub, ...extra });

test('no profile has no access; an ended plan falls back to Starter (free forever)', () => {
  assert.equal(access(null).active, false);
  const a = access(P({ plan: 'pro', via: 'paid', startMs: 0, endMs: now - DAY }));
  assert.equal(a.active, true); assert.equal(a.plan, 'free'); assert.equal(a.via, 'free');
  const t = access(P({ plan: 'free', via: 'trial', startMs: 0, endMs: now - 90 * DAY }));
  assert.equal(t.plan, 'free'); assert.equal(t.left, Infinity);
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

test('each referral adds its own days, chained; old referrals keep 30 days', () => {
  const old = [{ qualifiedAt: now }, { qualifiedAt: now }] as any;
  assert.equal(bonusEnd(old, [], 0), now + 2 * LEGACY_REF_DAYS * DAY);
  assert.equal(bonusEnd(old, [], now + 5 * DAY), now + 5 * DAY + 2 * LEGACY_REF_DAYS * DAY);
  const mixed = [{ qualifiedAt: now, days: 7 }, { qualifiedAt: now, days: 7 }, { qualifiedAt: now - DAY }] as any;
  assert.equal(bonusEnd(mixed, [], 0), now - DAY + 30 * DAY + 14 * DAY);
  assert.equal(bonusEnd([], [], now), 0);
});

test('referral days come from site settings (default 30) and fill the texts', () => {
  const cfg = mergeConfig(null);
  assert.deepEqual(cfg.ref, { inviteDays: 30, rewardDays: 30 });
  assert.equal(mergeConfig({ ref: { inviteDays: 14 } } as any).ref.rewardDays, 30);
  assert.equal(daysText(7), '7 days'); assert.equal(daysText(30), '1 month'); assert.equal(daysText(1), '1 day');
  assert.equal(refText('Give {i}, get {r}', { ref: { inviteDays: 7, rewardDays: 14 } }), 'Give 7 days, get 14 days');
  assert.ok(!fillRef(cfg.cms.announcement.text, cfg).includes('{'));
  const old = mergeConfig({ cms: { announcement: { on: true, text: '🎁 Refer & earn: invite a friend — they get 1 month of Pro free, you get +1 month for every friend who joins.' } } } as any);
  assert.ok(fillRef(old.cms.announcement.text, old).includes('1 month'));
});

test('Starter: old trial configs move to free forever; an admin trial length still works', () => {
  const oldFree = { ...DEFAULT_CONFIG.plans[0], name: 'Free', tag: '7-day trial', trialDays: 7, accounts: 1, ai: 20, extra: 'CSV import and every report' };
  const cfg = mergeConfig({ plans: [oldFree, ...DEFAULT_CONFIG.plans.slice(1)] } as any);
  assert.equal(cfg.plans[0].name, 'Starter'); assert.equal(cfg.plans[0].tag, 'Free forever'); assert.equal(cfg.plans[0].trialDays, 0); assert.equal(cfg.plans[0].accounts, 2);
  const month = mergeConfig({ plans: [{ ...oldFree, name: 'Starter', tag: '1 month free', trialDays: 30 }, ...DEFAULT_CONFIG.plans.slice(1)] } as any);
  assert.equal(month.plans[0].trialDays, 0);
  // An admin-chosen trial is left alone, and then plans end as before
  const custom = mergeConfig({ plans: [{ ...oldFree, name: 'Basic', tag: 'Try it', trialDays: 14 }, ...DEFAULT_CONFIG.plans.slice(1)] } as any);
  assert.equal(custom.plans[0].name, 'Basic'); assert.equal(custom.plans[0].trialDays, 14);
  const start = Date.now() - 10 * 86400000;
  const p = { uid: 'u', name: 'A', email: 'a@x.com', role: 'user', accounts: [], sub: { plan: 'free', via: 'trial', startMs: start, endMs: start + 7 * 86400000, lots: 0 } } as any;
  assert.equal(access(p).active, true); assert.ok(access(p).left > 3 && access(p).left < 5);
  assert.equal(access({ ...p, sub: { ...p.sub, plan: 'pro', via: 'paid' } }).active, false);
  mergeConfig(null);
  assert.equal(access(p).via, 'free');
});
