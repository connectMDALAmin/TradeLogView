// Counts a page view into visits/{YYYYMMDD}. Stores only daily totals (pages, sources, countries, devices);
// no IP address, cookie or per-person record is kept. Bots are ignored and each IP is rate-limited.
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { adminApp } from '@/lib/fbadmin';
import { deviceKind, mapKey, pathKey, sourceOf } from '@/lib/visits';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const done = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|uptime|monitor|curl|wget|python|axios|node-fetch/i;
const hits = new Map<string, { n: number; t: number }>();
const limited = (ip: string) => {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > 60000) { hits.set(ip, { n: 1, t: now }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > 120;
};

export async function POST(req: Request) {
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return done();
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return done();
  let b: any; try { b = JSON.parse(await req.text()); } catch { return new Response('bad', { status: 400 }); }
  if (!b || typeof b.p !== 'string') return new Response('bad', { status: 400 });
  const app = adminApp(); if (!app) return done();
  const inc = FieldValue.increment(1), day = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const country = mapKey((req.headers.get('x-vercel-ip-country') || 'Unknown').toUpperCase().slice(0, 3));
  const data: Record<string, unknown> = {
    day, views: inc,
    paths: { [mapKey(pathKey(b.p))]: inc },
    devices: { [deviceKind(ua)]: inc },
  };
  // Source and country are counted once per visitor per day, on their first page.
  if (b.v === 1) { data.visitors = inc; data.sources = { [mapKey(sourceOf(typeof b.r === 'string' ? b.r : ''))]: inc }; data.countries = { [country]: inc }; }
  if (b.n === 1) data.newVisitors = inc;
  await getFirestore(app).doc(`visits/${day}`).set(data, { merge: true });
  return done();
}
