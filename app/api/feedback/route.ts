// Saves feedback from the corner popup into feedback/{id}. Anyone can send it (signed in or not);
// only admins can read it. The server adds the country and device; bots and floods are dropped.
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '@/lib/fbadmin';
import { FEEDBACK_MAX } from '@/lib/ads';
import { deviceKind, pathKey } from '@/lib/visits';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const BOT = /bot|crawl|spider|headless|curl|wget|python|axios|node-fetch/i;
const hits = new Map<string, { n: number; t: number }>();
const limited = (ip: string) => {
  const now = Date.now(), h = hits.get(ip);
  if (!h || now - h.t > 3600000) { hits.set(ip, { n: 1, t: now }); if (hits.size > 5000) hits.clear(); return false; }
  return ++h.n > 10;
};

export async function POST(req: Request) {
  const ua = req.headers.get('user-agent') || '';
  if (!ua || BOT.test(ua)) return json({ ok: true });
  const ip = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'x';
  if (limited(ip)) return json({ error: 'Too many messages. Please try again later.' }, 429);
  const b = await req.json().catch(() => null);
  const rating = Math.round(Number(b?.rating));
  const text = typeof b?.text === 'string' ? b.text.trim().slice(0, FEEDBACK_MAX) : '';
  if (!(rating >= 1 && rating <= 5)) return json({ error: 'Choose a rating from 1 to 5.' }, 400);
  const app = adminApp(); if (!app) return json({ error: 'Feedback is not set up yet.' }, 503);
  // Signed-in users send their ID token, so the name and email come from Firebase, not from the browser.
  let who: Record<string, string> = {};
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (token) { try { const t = await getAuth(app).verifyIdToken(token); who = { uid: t.uid, email: t.email || '', name: (t.name as string) || '' }; } catch {} }
  await getFirestore(app).collection('feedback').add({
    rating, text, page: pathKey(typeof b?.page === 'string' ? b.page : '/'), at: Date.now(), ...who,
    country: (req.headers.get('x-vercel-ip-country') || '').toUpperCase().slice(0, 2), device: deviceKind(ua),
  });
  return json({ ok: true });
}
