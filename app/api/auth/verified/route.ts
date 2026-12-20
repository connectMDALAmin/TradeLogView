// Marks a profile as "email confirmed" once Firebase says the address is verified.
// Clicking the link only sets Firebase Auth's emailVerified; the profile flag (read by Admin → Users) can only be
// written by the server, so the app calls this right after it sees a verified user.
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
  try { app = admin(); } catch { return json({ error: 'bad_config' }, 500); }
  if (!app) return json({ error: 'not_configured' }, 503);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'no_token' }, 401);
  try {
    const t = await getAuth(app).verifyIdToken(token);
    // The token can be older than the click, so ask Auth for the current state.
    const u = await getAuth(app).getUser(t.uid);
    if (!u.emailVerified) return json({ ok: false });
    const ref = getFirestore(app).doc('users/' + u.uid), s = await ref.get();
    if (s.exists && !s.get('emailOk')) await ref.update({ emailOk: true });
    return json({ ok: true });
  } catch { return json({ error: 'bad_token' }, 401); }
}
