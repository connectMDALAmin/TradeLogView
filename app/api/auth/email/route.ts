// Sends TradeLogView's own designed emails (verify email, reset password) through Resend.
// Needs FIREBASE_SERVICE_ACCOUNT and the Resend key (RESEND_API_KEY, or EmailResend) in Vercel; optional RESEND_FROM.
// When anything is missing the app falls back to Firebase's built-in emails, so sign-up never breaks.
import { createHash } from 'crypto';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { resetEmail, verifyEmail } from '@/lib/mailtpl';
import { SITE_URL } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const KEY = () => process.env.RESEND_API_KEY || process.env.EmailResend || '';
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
function admin() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  const sa = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
  return getApps()[0] || initializeApp({ credential: cert(sa) });
}
// Our own page handles the link, so users never see a firebaseapp.com address.
const ownLink = (fb: string, cont: string) => { const u = new URL(fb), p = new URLSearchParams({ mode: u.searchParams.get('mode') || '', oobCode: u.searchParams.get('oobCode') || '', continueUrl: cont }); return `${SITE_URL}/auth/action?${p}`; };

async function send(to: string, m: { subject: string; html: string; text: string }) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST', headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.RESEND_FROM || 'TradeLogView <hello@tradelogview.com>', to: [to], reply_to: 'support@tradelogview.com', ...m }),
  });
  if (!r.ok) throw new Error('resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
}

export async function POST(req: Request) {
  let app;
  try { app = admin(); } catch { return json({ error: 'bad_config' }, 500); }
  if (!app || !KEY()) return json({ error: 'not_configured' }, 503);
  const body = await req.json().catch(() => ({} as any)), kind = body?.kind, db = getFirestore(app);
  // One email of each kind per address per minute.
  const limit = async (key: string) => { const ref = db.doc(`mailLog/${createHash('sha256').update(key).digest('hex').slice(0, 40)}`), s = await ref.get();
    if (s.exists && Date.now() - (s.get('at') || 0) < 60e3) return false; await ref.set({ at: Date.now(), kind }); return true; };
  try {
    if (kind === 'verify') {
      const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      let u; try { u = await getAuth(app).getUser((await getAuth(app).verifyIdToken(token)).uid); } catch { return json({ error: 'signin' }, 401); }
      if (!u.email || u.emailVerified) return json({ ok: true, skipped: true });
      if (!(await limit('verify:' + u.email))) return json({ error: 'wait' }, 429);
      const link = ownLink(await getAuth(app).generateEmailVerificationLink(u.email, { url: SITE_URL + '/app' }), SITE_URL + '/app');
      await send(u.email, verifyEmail(SITE_URL, u.displayName || '', link));
      return json({ ok: true });
    }
    if (kind === 'reset') {
      const email = String(body?.email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) return json({ error: 'bad_email' }, 400);
      if (!(await limit('reset:' + email))) return json({ error: 'wait' }, 429);
      let fb: string;
      try { fb = await getAuth(app).generatePasswordResetLink(email, { url: SITE_URL + '/login' }); }
      catch (e: any) { if (e?.code === 'auth/user-not-found' || e?.code === 'auth/email-not-found') return json({ ok: true }); throw e; } // don't reveal who has an account
      await send(email, resetEmail(SITE_URL, ownLink(fb, SITE_URL + '/login')));
      return json({ ok: true });
    }
    return json({ error: 'bad_request' }, 400);
  } catch (e: any) { console.error('auth email', e?.message || e); return json({ error: 'failed' }, 502); }
}
