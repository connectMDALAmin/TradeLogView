// Server-only Firebase Admin (bypasses rules and App Check). Needs FIREBASE_SERVICE_ACCOUNT in Vercel.
import { cert, getApps, initializeApp, App } from 'firebase-admin/app';

export function adminApp(): App | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw.trim().startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8'));
    return getApps()[0] || initializeApp({ credential: cert(sa) });
  } catch { return null; }
}
