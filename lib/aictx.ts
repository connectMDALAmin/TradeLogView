// Shared helpers for the AI API routes (server only).
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from './fbadmin';
import { access, mergeConfig } from './plans';
import { monthKey, usedThisMonth } from './ai';
import type { Trade } from './stats';

export const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
export const hasKey = (env: string) => !!process.env[env];

export async function ctx(req: Request) {
  const app = adminApp(); if (!app) return { err: json({ error: 'AI is not set up yet.' }, 503) } as const;
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  let uid = '';
  try { uid = (await getAuth(app).verifyIdToken(token)).uid; } catch { return { err: json({ error: 'Sign in again.' }, 401) } as const; }
  const db = getFirestore(app);
  const [prof, cfgSnap] = await Promise.all([db.doc(`users/${uid}`).get(), db.doc('config/site').get()]);
  if (!prof.exists) return { err: json({ error: 'Profile not found.' }, 404) } as const;
  const cfg = mergeConfig(cfgSnap.exists ? (cfgSnap.data() as any) : null);
  const p = prof.data() as any, a = access(p), admin = p.role === 'admin';
  const plan = cfg.plans.find((x) => x.id === (a.active ? a.plan : 'free'));
  const limit = admin ? Infinity : plan ? (plan.ai < 0 ? Infinity : plan.ai) : 0;
  const paidUser = admin || (a.active && a.plan !== 'free');
  return { db, uid, p, cfg, admin, limit, paidUser, used: usedThisMonth(p.ai, Date.now()) } as const;
}

export type Ctx = Exclude<Awaited<ReturnType<typeof ctx>>, { err: Response }>;

export async function tradesOf(db: FirebaseFirestore.Firestore, uid: string): Promise<Trade[]> {
  const q = await db.collection(`users/${uid}/trades`).get();
  const out: Trade[] = [];
  q.forEach((d) => { const items = d.get('items'); if (Array.isArray(items)) out.push(...(items as Trade[])); });
  return out;
}

/** Add `cost` credits to this month's counter (and optionally write a doc) in one transaction. */
export async function charge(c: Ctx, cost: number, write?: (tx: FirebaseFirestore.Transaction) => void) {
  const month = monthKey(Date.now());
  await c.db.runTransaction(async (tx) => {
    const pr = await tx.get(c.db.doc(`users/${c.uid}`));
    const ai = pr.get('ai') as { month?: string; used?: number } | undefined;
    tx.update(pr.ref, { ai: { month, used: (ai && ai.month === month ? ai.used || 0 : 0) + cost } });
    if (write) write(tx);
  });
  return { used: c.used + cost, limit: Number.isFinite(c.limit) ? c.limit : -1 };
}
/** Error to show when the user does not have enough credits. */
export const noCredits = (c: Ctx, cost: number, what: string) => ({ error: c.limit > 0 ? `You have ${Math.max(0, c.limit - c.used)} AI credits left this month; ${what} needs ${cost}. Credits reset on the 1st, or upgrade for more.` : 'AI is not included in your plan.', upgrade: true });
