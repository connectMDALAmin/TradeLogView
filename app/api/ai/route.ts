// AI features. Keys stay on the server (Vercel environment variables); providers are tried in the admin's order.
//
// GET  /api/ai                         → my AI reports, credits and whether AI is available (ID token)
// GET  /api/ai?status=1                → admin: which providers have keys
// POST /api/ai {action:'report', period:'week'|'month', acct?}   → a new AI report (uses credits)
// POST /api/ai {action:'test', id}     → admin: send a tiny prompt to one provider
// GET  /api/ai?trade=ID               → the saved AI review of one trade
// POST /api/ai {action:'review', tradeId, withNote}               → AI review of one trade (uses credits)
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '@/lib/fbadmin';
import { access, mergeConfig } from '@/lib/plans';
import { AI_PROVIDERS, monthKey, providerById, providerChain, usedThisMonth } from '@/lib/ai';
import { callAI, parseJsonAnswer } from '@/lib/aiserver';
import { MIN_TRADES, Period, REPORT_SYSTEM, cleanReport, reportFacts, reportPrompt } from '@/lib/aireport';
import type { Trade } from '@/lib/stats';
import { REVIEW_SYSTEM, cleanReview, reviewFacts, reviewPrompt } from '@/lib/aireview';
import { DEFAULT_CATS, rulesOf, tagsOf, type Playbook } from '@/lib/tags';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store' } });
const hasKey = (env: string) => !!process.env[env];

async function ctx(req: Request) {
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

export async function GET(req: Request) {
  const c = await ctx(req); if ('err' in c) return c.err;
  const url = new URL(req.url);
  if (url.searchParams.get('status') === '1') {
    if (!c.admin) return json({ error: 'Admins only.' }, 403);
    return json({ providers: AI_PROVIDERS.map((p) => ({ id: p.id, hasKey: hasKey(p.env) })) });
  }
  const credits = { used: c.used, limit: Number.isFinite(c.limit) ? c.limit : -1, cost: c.cfg.ai.cost };
  const available = providerChain(c.cfg.ai, hasKey, c.paidUser).length > 0;
  const tid = url.searchParams.get('trade');
  if (tid != null) {
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(tid)) return json({ error: 'Not found.' }, 404);
    const d = await c.db.doc(`users/${c.uid}/ai/rv_${tid}`).get();
    return json({ review: d.exists ? { id: d.id, ...d.data() } : null, credits, available });
  }
  // One ordered query (no composite index needed); trade reviews are filtered out here.
  const q = await c.db.collection(`users/${c.uid}/ai`).orderBy('createdMs', 'desc').limit(100).get();
  return json({
    reports: q.docs.filter((d) => d.get('kind') !== 'review').slice(0, 20).map((d) => ({ id: d.id, ...d.data() })),
    credits, available,
  });
}

async function tradesOf(db: FirebaseFirestore.Firestore, uid: string): Promise<Trade[]> {
  const q = await db.collection(`users/${uid}/trades`).get();
  const out: Trade[] = [];
  q.forEach((d) => { const items = d.get('items'); if (Array.isArray(items)) out.push(...(items as Trade[])); });
  return out;
}

export async function POST(req: Request) {
  const c = await ctx(req); if ('err' in c) return c.err;
  const b = await req.json().catch(() => ({}));

  if (b?.action === 'test') {
    if (!c.admin) return json({ error: 'Admins only.' }, 403);
    const p = providerById(String(b.id || '')); if (!p) return json({ error: 'Unknown provider.' }, 400);
    if (!hasKey(p.env)) return json({ ok: false, error: `${p.env} is not set in Vercel.` });
    const model = c.cfg.ai.models[p.id] || p.model;
    if (!model) return json({ ok: false, error: 'Set a model name first.' });
    try {
      const r = await callAI([{ ...p, useModel: model }], { system: 'Reply with the single word OK.', prompt: 'Say OK.', maxTokens: 300, timeoutMs: 20_000 });
      return json({ ok: true, model, ms: r.attempts[0]?.ms, sample: r.text.slice(0, 80) });
    } catch (e: any) { return json({ ok: false, model, error: (e?.attempts?.[0]?.error || e?.message || 'Failed').slice(0, 200), status: e?.attempts?.[0]?.status }); }
  }

  if (b?.action === 'report') {
    if (c.p.blocked) return json({ error: 'This account is blocked.' }, 403);
    const period: Period = b.period === 'month' ? 'month' : 'week';
    const cost = c.cfg.ai.cost.report;
    if (c.used + cost > c.limit) return json({ error: c.limit > 0 ? `You have ${Math.max(0, c.limit - c.used)} AI credits left this month; a report needs ${cost}. Credits reset on the 1st, or upgrade for more.` : 'AI reports are not included in your plan.', upgrade: true }, 403);
    const chain = providerChain(c.cfg.ai, hasKey, c.paidUser);
    if (!chain.length) return json({ error: 'AI is not available right now. Please try again later.' }, 503);
    const accounts: string[] = Array.isArray(c.p.accounts) ? c.p.accounts : [];
    const acct = typeof b.acct === 'string' && accounts.includes(b.acct) ? b.acct : '';
    const facts = reportFacts(await tradesOf(c.db, c.uid), period, Date.now(), acct);
    if (facts.current.trades < MIN_TRADES) return json({ error: `You need at least ${MIN_TRADES} closed trades in the ${period === 'week' ? 'last 7 days' : 'last 30 days'} for a report.` }, 400);
    let res;
    try { res = await callAI(chain, { system: REPORT_SYSTEM, prompt: reportPrompt(facts), maxTokens: 4000, json: true }); }
    catch (e: any) { return json({ error: 'The AI is busy right now. No credits were used; please try again in a minute.', ...(c.admin ? { attempts: e?.attempts } : {}) }, 503); }
    const out = cleanReport(parseJsonAnswer(res.text));
    if (!out) return json({ error: 'The AI answer could not be read. No credits were used; please try again.', ...(c.admin ? { provider: res.provider, sample: res.text.slice(0, 300) } : {}) }, 502);
    const doc = { kind: 'report', period, acct, from: facts.from, to: facts.to, createdMs: Date.now(), out, stats: { cur: facts.current, prev: facts.previous }, provider: res.provider, model: res.model, cost };
    const ref = c.db.collection(`users/${c.uid}/ai`).doc();
    const month = monthKey(Date.now());
    await c.db.runTransaction(async (tx) => {
      const pr = await tx.get(c.db.doc(`users/${c.uid}`));
      const ai = pr.get('ai') as { month?: string; used?: number } | undefined;
      tx.update(pr.ref, { ai: { month, used: (ai && ai.month === month ? ai.used || 0 : 0) + cost } });
      tx.set(ref, doc);
    });
    return json({ report: { id: ref.id, ...doc }, credits: { used: c.used + cost, limit: Number.isFinite(c.limit) ? c.limit : -1 } });
  }

  if (b?.action === 'review') {
    if (c.p.blocked) return json({ error: 'This account is blocked.' }, 403);
    const tradeId = String(b.tradeId || '');
    if (!/^[A-Za-z0-9_-]{1,64}$/.test(tradeId)) return json({ error: 'Trade not found.' }, 404);
    const cost = c.cfg.ai.cost.review;
    if (c.used + cost > c.limit) return json({ error: c.limit > 0 ? `You have ${Math.max(0, c.limit - c.used)} AI credits left this month; a trade review needs ${cost}. Credits reset on the 1st, or upgrade for more.` : 'AI reviews are not included in your plan.', upgrade: true }, 403);
    const chain = providerChain(c.cfg.ai, hasKey, c.paidUser);
    if (!chain.length) return json({ error: 'AI is not available right now. Please try again later.' }, 503);
    const all = await tradesOf(c.db, c.uid);
    const t = all.find((x) => x.id === tradeId); if (!t) return json({ error: 'Trade not found.' }, 404);
    const cats = Array.isArray(c.p.tagCats) && c.p.tagCats.length ? c.p.tagCats : DEFAULT_CATS;
    let rulesDone: number | undefined, rulesTotal: number | undefined;
    const pbId = (t as any).pb as string | undefined;
    if (pbId) {
      const pbs = await c.db.collection(`users/${c.uid}/playbooks`).get().catch(() => null);
      const pb = pbs?.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Playbook).find((x) => x.id === pbId);
      if (pb) { const rules = rulesOf(pb); rulesTotal = rules.length; rulesDone = rules.filter((r) => (t as any).rules?.[r.key]).length; }
    }
    const facts = reviewFacts(t, all, cats, { withNote: !!b.withNote, rulesDone, rulesTotal });
    let res;
    try { res = await callAI(chain, { system: REVIEW_SYSTEM, prompt: reviewPrompt(facts), maxTokens: 3000, json: true }); }
    catch (e: any) { return json({ error: 'The AI is busy right now. No credits were used; please try again in a minute.', ...(c.admin ? { attempts: e?.attempts } : {}) }, 503); }
    const out = cleanReview(parseJsonAnswer(res.text), facts.mistakeOptions, tagsOf(t, 'mistakes'));
    if (!out) return json({ error: 'The AI answer could not be read. No credits were used; please try again.', ...(c.admin ? { provider: res.provider, sample: res.text.slice(0, 300) } : {}) }, 502);
    const doc = { kind: 'review', tradeId, symbol: t.symbol, createdMs: Date.now(), withNote: !!b.withNote && !!t.notes, out, provider: res.provider, model: res.model, cost };
    const ref = c.db.doc(`users/${c.uid}/ai/rv_${tradeId}`), month = monthKey(Date.now());
    await c.db.runTransaction(async (tx) => {
      const pr = await tx.get(c.db.doc(`users/${c.uid}`));
      const ai = pr.get('ai') as { month?: string; used?: number } | undefined;
      tx.update(pr.ref, { ai: { month, used: (ai && ai.month === month ? ai.used || 0 : 0) + cost } });
      tx.set(ref, doc);
    });
    return json({ review: { id: ref.id, ...doc }, credits: { used: c.used + cost, limit: Number.isFinite(c.limit) ? c.limit : -1 } });
  }

  if (b?.action === 'delete') {
    if (typeof b.id !== 'string' || !/^(rv_[A-Za-z0-9_-]{1,64}|[A-Za-z0-9]{10,40})$/.test(b.id)) return json({ error: 'Not found.' }, 404);
    await c.db.doc(`users/${c.uid}/ai/${b.id}`).delete();
    return json({ ok: true });
  }
  return json({ error: 'Unknown action.' }, 400);
}

