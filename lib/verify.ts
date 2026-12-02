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

export const sendVerify = (u: User) => sendEmailVerification(u, { url: SITE + '/app' });
