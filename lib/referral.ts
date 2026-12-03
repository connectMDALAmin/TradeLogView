'use client';
import { doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import { DAY } from './format';
import { SITE_URL } from './seo';

/** Days for referrals made before the reward was configurable (they keep their original 30 days). */
export const LEGACY_REF_DAYS = 30;
export const SITE = SITE_URL;
export type Referral = { id: string; referrerUid: string; code: string; at: number; ip?: string; country?: string; refereeName?: string; qualifiedAt?: number | null; revoked?: boolean; days?: number };
export const refLink = (code: string) => `${SITE}/r/${code}`;

/** Remember an invite code for 30 days so it survives the sign-up flow. */
export function rememberRef(code: string) { try { localStorage.setItem('tlv.ref', JSON.stringify({ code: code.toUpperCase(), at: Date.now() })); } catch {} }
export function storedRef(): string | null {
  try { const x = JSON.parse(localStorage.getItem('tlv.ref') || 'null'); return x && Date.now() - x.at < 30 * DAY ? x.code : null; } catch { return null; }
}
export function clearRef() { try { localStorage.removeItem('tlv.ref'); } catch {} }

/** Who owns a code (null if unknown). */
export async function resolveRef(code: string): Promise<string | null> {
  try { const s = await getDoc(doc(db, 'refcodes', code.toUpperCase())); return s.exists() ? (s.data() as any).uid : null; } catch { return null; }
}
/** Make sure the user's code is registered (create once; later calls are ignored). */
export async function claimCode(code: string, uid: string) { try { await setDoc(doc(db, 'refcodes', code), { uid, at: Date.now() }); } catch {} }

/** Mark the signed-in user's own referral as successful (first real use). Only works once. */
export async function qualifyReferral(uid: string) { try { await updateDoc(doc(db, 'referrals', uid), { qualifiedAt: Date.now() }); } catch {} }

/** A referral counts when the invitee used the app, it was not revoked, and it did not come from the referrer's own network. */
export const counts = (r: Referral, myIps: string[]) => !!r.qualifiedAt && !r.revoked && !(r.ip && myIps.includes(r.ip));

export const refDaysOf = (r: Referral) => r.days || LEGACY_REF_DAYS;

/** Bonus Pro time: each counted referral adds its own number of days (saved when the friend joined), chained after the previous bonus or after the current plan ends. */
export function bonusEnd(refs: Referral[], myIps: string[], startAfter: number): number {
  const ok = refs.filter((r) => counts(r, myIps)).sort((a, b) => (a.qualifiedAt as number) - (b.qualifiedAt as number));
  let end = 0;
  for (const r of ok) end = Math.max(end, r.qualifiedAt as number, startAfter) + (r.days || LEGACY_REF_DAYS) * DAY;
  return end;
}
export const mask = (name = '') => { const n = name.trim() || 'Trader'; return n.length <= 2 ? n[0] + '*' : n.slice(0, 2) + '•'.repeat(Math.min(5, n.length - 2)); };
