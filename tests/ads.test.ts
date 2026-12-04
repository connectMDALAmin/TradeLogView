import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Ad, DEFAULT_POPUP, adProblems, adStatus, blankAd, dayKey, mergeAds, parseAdCode, pickAd, popupDue, isClosed, modeFor, parseQuotes, safeImage, safeLink, sumStats } from '../lib/ads';

const D = 86400000, now = Date.UTC(2026, 11, 3, 12);
const ad = (o: Partial<Ad>): Ad => ({ ...blankAd(), id: 'ad_' + Math.random().toString(36).slice(2, 8), name: 'A', image: 'https://x.com/a.gif', link: 'https://broker.com', startMs: now - D, ...o });

test('settings merge keeps defaults for missing places', () => {
  const a = mergeAds({ places: { tool: { mode: 'sponsor', slot: '' } } } as any);
  assert.equal(a.places.tool.mode, 'sponsor'); assert.equal(a.places.guide.mode, 'house'); assert.equal(a.hidePaid, true);
  assert.equal(mergeAds({ hidePaid: false } as any).hidePaid, false);
  assert.equal(mergeAds(null).places.app.mode, 'house');
});

test('status from active flag and dates', () => {
  assert.equal(adStatus(ad({}), now), 'live');
  assert.equal(adStatus(ad({ active: false }), now), 'paused');
  assert.equal(adStatus(ad({ startMs: now + D }), now), 'scheduled');
  assert.equal(adStatus(ad({ endMs: now - 1 }), now), 'ended');
});

test('only safe links and images are accepted', () => {
  assert.equal(safeLink('javascript:alert(1)'), ''); assert.equal(safeLink('https://exness.com/a?b=1'), 'https://exness.com/a?b=1');
  assert.equal(safeImage('http://x.com/a.png'), ''); assert.equal(safeImage('data:image/gif;base64,R0lGOD=='), 'data:image/gif;base64,R0lGOD==');
  assert.equal(safeImage('data:text/html;base64,PHNjcmlwdD4='), '');
  assert.ok(adProblems({ ...blankAd(), name: '', link: 'ftp://x' }).length >= 2);
  assert.deepEqual(adProblems({ ...blankAd(), name: 'X', link: 'https://x.com', image: 'https://x.com/a.png' }), []);
});

test('picking respects place, status and weight', () => {
  const a = ad({ places: ['guide'], weight: 1 }), b = ad({ places: ['guide', 'tool'], weight: 3 }), c = ad({ places: ['guide'], active: false });
  assert.equal(pickAd([a, b, c], 'app', now, 0.5), null);
  assert.equal(pickAd([a, b, c], 'tool', now, 0.99)?.id, b.id);
  assert.equal(pickAd([a, b, c], 'guide', now, 0.1)?.id, a.id);   // 0.1 * 4 = 0.4 < 1 -> a
  assert.equal(pickAd([a, b, c], 'guide', now, 0.5)?.id, b.id);   // 2.0 -> b
  assert.equal(pickAd([ad({ places: ['guide'], link: 'javascript:x' })], 'guide', now, 0), null);
});

test('daily stats add up per ad and window', () => {
  const today = dayKey(now), old = dayKey(now - 40 * D);
  const s = sumStats([{ ad: 'x', day: today, imp: 100, clk: 4 }, { ad: 'x', day: old, imp: 50, clk: 1 }, { ad: 'y', day: today, imp: 10, clk: 0 }], 30, now);
  assert.equal(s.x.imp, 100); assert.equal(s.x.clk, 4); assert.equal(s.x.ctr, 0.04); assert.equal(s.y.ctr, 0);
  assert.equal(sumStats([{ ad: 'x', day: today, imp: 100, clk: 4 }, { ad: 'x', day: old, imp: 50, clk: 1 }], 0, now).x.imp, 150);
  assert.equal(dayKey(now), '20261203');
});

test('banner code from a broker is read into link, image and size', () => {
  const code = `<a href="https://one.toexness.com/intl/en/a/vr253ebk">
        <img src="https://d3dpet1g0ty5ed.cloudfront.net/EN-42_Gold-AffiliatesQ4-320x100.jpg" width="320" height="100" alt="" />
    </a>`;
  const p = parseAdCode(code)!;
  assert.equal(p.link, 'https://one.toexness.com/intl/en/a/vr253ebk');
  assert.equal(p.image, 'https://d3dpet1g0ty5ed.cloudfront.net/EN-42_Gold-AffiliatesQ4-320x100.jpg');
  assert.equal(p.width, 320); assert.equal(p.height, 100); assert.equal(p.sponsor, 'Exness');
  // Scripts and unsafe links are ignored
  assert.equal(parseAdCode('<script>alert(1)</script>'), null);
  assert.equal(parseAdCode('<a href="javascript:alert(1)"><img src="http://x.com/a.png"></a>'), null);
  assert.equal(parseAdCode("<a href='https://x.com/?a=1&amp;b=2'><img src='https://x.com/b.gif'></a>")!.link, 'https://x.com/?a=1&b=2');
});

test('corner popup: where it shows, closing until next login, 90 days quiet after feedback', () => {
  const p = { ...DEFAULT_POPUP, mode: 'feedback' as const, version: 3 };
  assert.equal(popupDue({ ...p, mode: 'off' }, '/', false), false);
  assert.equal(popupDue(p, '/', false), true);
  assert.equal(popupDue(p, '/', true), false);
  assert.equal(popupDue(p, '/app/admin', false), false);
  assert.equal(popupDue(p, '/signup', false), false);
  assert.equal(popupDue({ ...p, where: 'app' }, '/pricing', false), false);
  assert.equal(popupDue({ ...p, where: 'public' }, '/app/trades', false), false);
  // Closed in this login: hidden; after a new login, or a newer popup: shown again
  const login = 'Fri, 04 Dec 2026 10:00:00 GMT';
  assert.equal(isClosed({ v: 3, s: login, at: now - 40 * D }, 3, login, now), true);
  assert.equal(isClosed({ v: 3, s: login, at: now }, 3, 'Sat, 05 Dec 2026 09:00:00 GMT', now), false);
  assert.equal(isClosed({ v: 2, s: login, at: now }, 3, login, now), false);
  // Not logged in: hidden for a day
  assert.equal(isClosed({ v: 3, s: 'anon', at: now - 2 * 3600000 }, 3, 'anon', now), true);
  assert.equal(isClosed({ v: 3, s: 'anon', at: now - 2 * D }, 3, 'anon', now), false);
  assert.equal(isClosed(null, 3, 'anon', now), false);
  // Feedback sent: the after-feedback choice for 90 days, then the question again
  assert.equal(modeFor(p, 0, now), 'feedback');
  assert.equal(modeFor(p, now - 10 * D, now), 'quote');
  assert.equal(modeFor({ ...p, afterFeedback: 'sponsor' }, now - 10 * D, now), 'sponsor');
  assert.equal(modeFor(p, now - 91 * D, now), 'feedback');
  assert.equal(modeFor({ ...p, mode: 'message' }, now - 10 * D, now), 'message');
  assert.deepEqual(parseQuotes('Plan your trade. — Proverb\n\nNo author here'), [{ q: 'Plan your trade.', a: 'Proverb' }, { q: 'No author here', a: '' }]);
  assert.equal(mergeAds({ popup: { mode: 'feedback' } } as any).popup.delaySec, DEFAULT_POPUP.delaySec);
  assert.equal(mergeAds({ popup: { mode: 'feedback', snoozeDays: 7 } } as any).popup.autoHideSec, 20);
});
