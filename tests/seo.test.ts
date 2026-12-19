import test from 'node:test';
import assert from 'node:assert/strict';
import { GUIDES } from '../lib/guides';
import { TOOLS } from '../lib/tools';
import { LANDINGS } from '../lib/landings';
import { COMPARES } from '../lib/compare';
import { CLUSTERS, EXTRA_PAGES } from '../lib/clusters';

const all = new Set([...GUIDES.map((g) => g.slug), ...TOOLS.map((t) => t.slug), ...LANDINGS.map((l) => l.slug), ...COMPARES.map((c) => c.slug)]);

test('every guide is in exactly one topic cluster', () => {
  for (const g of GUIDES) assert.equal(CLUSTERS.filter((c) => c.guides.includes(g.slug)).length, 1, g.slug);
});
test('cluster and related links point to real pages', () => {
  for (const c of CLUSTERS) for (const s of [...c.guides, ...c.tools, ...c.landings]) assert.ok(all.has(s), `${c.id}: ${s}`);
  const linkable = new Set([...all, ...EXTRA_PAGES.map((e) => e.slug)]);
  for (const p of [...GUIDES, ...TOOLS, ...LANDINGS, ...COMPARES]) for (const s of p.related) assert.ok(linkable.has(s), `${p.slug} → ${s}`);
});
test('slugs are unique and titles fit search results', () => {
  assert.equal(all.size, GUIDES.length + TOOLS.length + LANDINGS.length + COMPARES.length);
  for (const p of [...GUIDES, ...TOOLS]) assert.ok(p.title.length <= 65, `${p.slug} title ${p.title.length}`);
});
