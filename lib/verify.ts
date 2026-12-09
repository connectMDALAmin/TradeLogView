'use client';
// Email verification for email/password sign-ups. Google sign-ins are already verified by Google.
import { sendEmailVerification, User } from 'firebase/auth';
import { SITE } from './referral';

/** Email/password accounts created before this moment were not asked to verify and keep working as before. */
export const VERIFY_FROM = Date.parse('2026-12-02T08:00:00Z');

export const isPasswordUser = (u: User | null) => !!u && u.providerData.some((p) => p.providerId === 'password') && !u.providerData.some((p) => p.providerId === 'google.com');

/** True when this signed-in user must confirm their email before using the app. */
export function needsVerify(u: User | null, profile: { role?: string; createdMs?: number; emailOk?: boolean } | null) {
  if (!u || !profile || profile.role === 'admin' || profile.emailOk || u.emailVerified || !isPasswordUser(u)) return false;
  return (profile.createdMs || 0) >= VERIFY_FROM;
}

/** Sends our designed email; falls back to Firebase's built-in email if that is not set up or fails. */
export async function sendVerify(u: User) {
  try {
    const r = await fetch('/api/auth/email', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await u.getIdToken()) }, body: JSON.stringify({ kind: 'verify' }) });
    if (r.ok) return;
    if (r.status === 429) throw Object.assign(new Error('Please wait a minute before asking for another email.'), { code: 'auth/too-many-requests' });
  } catch (e: any) { if (e?.code === 'auth/too-many-requests') throw e; }
  await sendEmailVerification(u, { url: SITE + '/app' });
}

/** Password reset email, same idea: our design first, Firebase's as a fallback. */
export async function sendReset(auth: import('firebase/auth').Auth, email: string) {
  try { const r = await fetch('/api/auth/email', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'reset', email }) }); if (r.ok) return; } catch { /* fall back */ }
  const { sendPasswordResetEmail } = await import('firebase/auth');
  await sendPasswordResetEmail(auth, email);
}
