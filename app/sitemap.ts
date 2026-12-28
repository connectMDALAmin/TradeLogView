import type { MetadataRoute } from 'next';
import { GUIDES } from '@/lib/guides';
import { LANDINGS } from '@/lib/landings';
import { TOOLS } from '@/lib/tools';
import { PLACES } from '@/lib/places';
import { COMPARES } from '@/lib/compare';
import { SITE_UPDATED, SITE_URL } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date(SITE_UPDATED + 'T00:00:00Z');
  const page = (path: string, priority: number, freq: 'weekly' | 'monthly' | 'yearly' = 'monthly', lastModified: Date = now) => ({ url: SITE_URL + path, lastModified, changeFrequency: freq, priority });
  return [
    page('', 1, 'weekly'),
    ...LANDINGS.map((l) => page('/' + l.slug, 0.9)),
    page('/pricing', 0.9),
    page('/tools', 0.8),
    page('/resources', 0.8),
    ...TOOLS.map((t) => page('/tools/' + t.slug, 0.8)),
    page('/forex-market-clock', 0.8),
    page('/forex-market-holidays', 0.8),
    page('/gold-market-hours', 0.8),
    ...PLACES.map((p) => page('/tools/forex-market-hours/' + p.slug, 0.7)),
    page('/id/jadwal-forex', 0.7),
    page('/compare', 0.8),
    ...COMPARES.map((c) => page('/compare/' + c.slug, 0.8)),
    page('/guides', 0.8, 'weekly'),
    ...GUIDES.map((g) => page('/guides/' + g.slug, 0.7, 'monthly', new Date(g.date + 'T00:00:00Z'))),
    page('/signup', 0.6),
    page('/terms', 0.2, 'yearly'), page('/privacy', 0.2, 'yearly'), page('/license', 0.2, 'yearly'),
  ];
}
