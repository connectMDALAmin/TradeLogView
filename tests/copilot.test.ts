import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agg, analyse, fvgs, newsMoves, sessionOf, spoken, structure, swings, type Bar, type Idea } from '../lib/copilot';
import { explain, explainSpoken, forSpeech, spokenIn } from '../lib/cpi18n';

// A wave: uptrend with pullbacks, as 5-minute bars, ending on a Wednesday in London.
function path(points: [number, number][], step = 300, start = Date.UTC(2026, 11, 14, 0, 0) / 1000): Bar[] {
  const out: Bar[] = []; let prev = points[0][1];
  for (let k = 0; k < points.length - 1; k++) {
    const [a, pa] = points[k], [b, pb] = points[k + 1];
    for (let i = a; i < b; i++) { const c = pa + ((pb - pa) * (i - a + 1)) / (b - a); out.push({ t: start + i * step, o: prev, h: Math.max(prev, c) + 0.3, l: Math.min(prev, c) - 0.3, c }); prev = c; }
  }
  return out;
}

test('agg groups bars into longer buckets', () => {
  const m5 = path([[0, 100], [24, 112]]); const h1 = agg(m5, 3600);
  assert.equal(h1.length, 2); assert.equal(h1[0].o, m5[0].o); assert.equal(h1[0].c, m5[11].c);
  assert.equal(h1[0].h, Math.max(...m5.slice(0, 12).map((b) => b.h)));
});

test('swings and structure find an up trend', () => {
  const bars = path([[0, 100], [10, 110], [16, 105], [26, 116], [32, 110], [42, 122], [48, 117], [58, 128]]);
  const sw = swings(bars, 2);
  assert.ok(sw.some((s) => s.kind === 'high') && sw.some((s) => s.kind === 'low'));
  const st = structure(bars, 2);
  assert.equal(st.trend, 'bull');
  assert.ok(st.events.some((e) => e.dir === 'long' && e.type === 'BOS'));
});

test('structure flags a change of character when the trend turns', () => {
  const bars = path([[0, 100], [10, 110], [16, 105], [26, 116], [32, 110], [40, 98], [46, 103], [54, 92]]);
  const st = structure(bars, 2);
  assert.equal(st.trend, 'bear');
  assert.ok(st.events.some((e) => e.type === 'CHoCH' && e.dir === 'short'));
});

test('fvgs finds an unfilled bullish gap', () => {
  const bars: Bar[] = [
    { t: 0, o: 10, h: 10.5, l: 9.5, c: 10.2 }, { t: 1, o: 10.2, h: 12.5, l: 10.1, c: 12.4 }, { t: 2, o: 12.4, h: 13, l: 11, c: 12.8 }, { t: 3, o: 12.8, h: 13.2, l: 11.6, c: 13 },
  ];
  const z = fvgs(bars);
  assert.equal(z.length, 1); assert.equal(z[0].dir, 'long'); assert.equal(z[0].bot, 10.5); assert.equal(z[0].top, 11);
});

test('sessionOf uses UTC hours and closes at the weekend', () => {
  assert.equal(sessionOf(Date.UTC(2026, 11, 16, 3) / 1000), 'Asia');
  assert.equal(sessionOf(Date.UTC(2026, 11, 16, 9) / 1000), 'London');
  assert.equal(sessionOf(Date.UTC(2026, 11, 16, 15) / 1000), 'New York');
  assert.equal(sessionOf(Date.UTC(2026, 11, 19, 12) / 1000), 'Closed');
});

test('analyse builds a long idea with ordered targets and a plan B in an up market', () => {
  const pts: [number, number][] = [[0, 3500]];
  for (let k = 1; k <= 40; k++) pts.push([k * 24, 3500 + k * 6 + (k % 2 ? 9 : -9)]);
  const m5 = path(pts), h1 = agg(m5, 3600), d1 = path([[0, 3300], [30, 3420], [40, 3390], [60, 3500], [70, 3480], [90, m5[m5.length - 1].c]], 86400, m5[0].t - 90 * 86400);
  const now = m5[m5.length - 1].t + 300;
  const a = analyse({ sym: 'XAUUSD', tf: 'M15', m5, h1, d1, now, events: [] });
  assert.ok(a);
  assert.ok(a!.score > 0, 'score should be bullish');
  if (a!.idea) {
    const i = a!.idea!;
    assert.equal(i.dir, 'long');
    assert.ok(i.sl < i.entryBot, 'stop below the zone');
    assert.ok(i.tps[0].p > i.entry && i.tps[1].p > i.tps[0].p && i.tps[2].p > i.tps[1].p, 'targets rise');
    assert.ok(i.tps[0].r >= 1);
    assert.equal(a!.planB?.dir, 'short');
    assert.match(spoken(a!), /analysis only/i);
  } else assert.ok(a!.wait.length > 10);
});

test('newsMoves takes the median 15-minute range after past high-impact US releases', () => {
  const m5 = path([[0, 100], [12, 106], [24, 100]]), t0 = m5[0].t;
  const ev = (k: number) => ({ title: 'X', country: 'USD', t: t0 + k * 300, impact: 'High' as const });
  const r = newsMoves(m5, [ev(0), ev(6), ev(12), { ...ev(3), impact: 'Low' as const }], t0 + 24 * 300);
  assert.ok(r && r.n >= 1 && r.median > 0);
});

test('Copilot explains entry, stop and every target in English, Bangla and Hindi', () => {
  const pts: [number, number][] = [[0, 3500]];
  for (let k = 1; k <= 40; k++) pts.push([k * 24, 3500 + k * 6 + (k % 2 ? 9 : -9)]);
  const m5 = path(pts), h1 = agg(m5, 3600), d1 = path([[0, 3300], [30, 3420], [40, 3390], [60, 3500], [70, 3480], [90, m5[m5.length - 1].c]], 86400, m5[0].t - 90 * 86400);
  const a = analyse({ sym: 'XAUUSD', tf: 'M15', m5, h1, d1, now: m5[m5.length - 1].t + 300, events: [] })!;
  const ideas = [a.idea, a.planB].filter(Boolean) as Idea[];
  if (!ideas.length) return;
  for (const i of ideas) {
    assert.ok(i.slBasis, 'stop basis recorded');
    for (const l of ['en', 'bn', 'hi'] as const) {
      const rows = explain(a, i, l);
      assert.deepEqual(rows.map((r) => r.k), ['entry', 'sl', ...i.tps.map(() => 'tp'), 'plan']);
      for (const r of rows) assert.ok(r.text.length > 20 && !/undefined|NaN/.test(r.text), `${l} ${r.k}: ${r.text}`);
      assert.ok(!/undefined|NaN/.test(explainSpoken(a, i, l)) && !/undefined|NaN/.test(spokenIn(a, l)));
    }
  }
  assert.match(spokenIn(a, 'bn'), /অ্যানালাইসিস/); assert.match(spokenIn(a, 'hi'), /एनालिसिस/);
  assert.equal(forSpeech('3,651.52–3,660.10', 'en'), '3651.52 to 3660.10');
});
