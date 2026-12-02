// Deletes a member's sign-in (Firebase Authentication). Needs FIREBASE_SERVICE_ACCOUNT in Vercel.
// Only a signed-in admin (role "admin" in Firestore) may call it.
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

function admin() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
  return getApps()[0] || initializeApp({ credential: cert(sa) });
}

export async function POST(req: Request) {
  let app;
  try { app = admin(); } catch { return json({ error: 'bad_config', message: 'FIREBASE_SERVICE_ACCOUNT is not valid JSON.' }, 500); }
  if (!app) return json({ error: 'not_configured', message: 'FIREBASE_SERVICE_ACCOUNT is not set in Vercel.' }, 503);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let caller: string;
  try { caller = (await getAuth(app).verifyIdToken(token)).uid; } catch { return json({ error: 'signin', message: 'Sign in again.' }, 401); }
  const me = await getFirestore(app).doc(`users/${caller}`).get();
  if (me.get('role') !== 'admin') return json({ error: 'forbidden', message: 'Admins only.' }, 403);
  const { uid } = await req.json().catch(() => ({}));
  if (!uid || typeof uid !== 'string' || uid === caller) return json({ error: 'bad_request', message: 'Choose another member.' }, 400);
  try { await getAuth(app).deleteUser(uid); }
  catch (e: any) { if (e?.code !== 'auth/user-not-found') return json({ error: 'failed', message: e?.message || 'Could not delete the sign-in.' }, 500); }
  return json({ ok: true });
}
