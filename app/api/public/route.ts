// Public site settings and live sponsor ads for visitors who are not signed in.
// Read on the server so public pages need no Firebase App Check (and no reCAPTCHA script).
// Both are already public-read in Firestore; this only changes where they are read from.
import { getFirestore } from 'firebase-admin/firestore';
import { adminApp } from '@/lib/fbadmin';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

let cache: { at: number; body: string } | null = null;
export async function GET() {
  const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300' };
  if (cache && Date.now() - cache.at < 60e3) return new Response(cache.body, { headers });
  const app = adminApp();
  if (!app) return Response.json({ config: null, ads: [] }, { status: 503 });
  try {
    const db = getFirestore(app);
    const [cfg, ads] = await Promise.all([db.doc('config/site').get(), db.collection('ads').where('active', '==', true).get()]);
    const body = JSON.stringify({ config: cfg.exists ? cfg.data() : null, ads: ads.docs.map((d) => ({ ...d.data(), id: d.id })) });
    cache = { at: Date.now(), body };
    return new Response(body, { headers });
  } catch (e: any) { console.error('public', e?.message || e); return Response.json({ config: null, ads: [] }, { status: 502 }); }
}
