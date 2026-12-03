// Counts sponsor-ad views and clicks: adstats/{adId}_{day} = { ad, day, imp, clk, places: { guide: { imp, clk }, … } }.
// Written only here (server), so visitors cannot edit stats directly. Bots are ignored and each IP is rate-limited.
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { adminApp } from '@/lib/fbadmin';
import { AD_ID, SPONSOR_PLACES, dayKey } from '@/lib/ads';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const ok = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse/i;
const hits = new Map<string, { n: number; t: number }>();
const known = new Map<string, number>(); // ad ids that exist, cached for 10 minutes

function limited(ip: string) {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > 60000) { hits.set(ip, { n: 1, t: now }); if (hits.size > 5000) hits.clear(); return false; }
  h.n++; return h.n > 60;
}

export async function POST(req: Request) {
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return ok();
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return ok();
  let b: any; try { b = JSON.parse(await req.text()); } catch { return new Response('bad', { status: 400 }); }
  const { id, place, ev } = b || {};
  if (typeof id !== 'string' || !AD_ID.test(id) || !(SPONSOR_PLACES as readonly string[]).includes(place) || (ev !== 'imp' && ev !== 'clk')) return new Response('bad', { status: 400 });
  const app = adminApp(); if (!app) return ok();
  const db = getFirestore(app);
  const seen = known.get(id);
  if (!seen || Date.now() - seen > 600000) {
    if (!(await db.doc(`ads/${id}`).get()).exists) return new Response('unknown ad', { status: 404 });
    known.set(id, Date.now());
  }
  const day = dayKey(Date.now()), inc = FieldValue.increment(1);
  await db.doc(`adstats/${id}_${day}`).set({ ad: id, day, [ev]: inc, places: { [place]: { [ev]: inc } } }, { merge: true });
  return ok();
}
