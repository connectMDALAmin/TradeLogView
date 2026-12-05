// Share links and mentor invites. All reads of someone else's journal go through here (Firebase Admin),
// so the Firestore rules stay "owner only" and only what the owner allowed is sent.
//
// GET  /api/share?view=TOKEN          → read-only journal view (mentor links need the mentor's ID token)
// GET  /api/share                     → my links and the journals shared with me (ID token)
// POST /api/share {action:'create', kind:'public'|'mentor', opts}
//                 {action:'revoke', token}
//                 {action:'accept', token}   (a mentor opening an invite)
import { randomBytes } from 'node:crypto';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '@/lib/fbadmin';
import { access, mergeConfig } from '@/lib/plans';
import { SHARE_TRADES, ShareDoc, ShareKind, buildShareView, cleanOpts, mentorRoom } from '@/lib/share';
import type { Trade } from '@/lib/stats';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
const MAX_PUBLIC = 10;
const okToken = (t: unknown): t is string => typeof t === 'string' && /^[A-Za-z0-9_-]{16,40}$/.test(t);

async function who(app: NonNullable<ReturnType<typeof adminApp>>, req: Request) {
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return null;
  try { const t = await getAuth(app).verifyIdToken(token); return { uid: t.uid, email: t.email || '', name: (t.name as string) || '' }; } catch { return null; }
}

async function tradesOf(db: FirebaseFirestore.Firestore, uid: string): Promise<Trade[]> {
  const q = await db.collection(`users/${uid}/trades`).get();
  const out: Trade[] = [];
  q.forEach((d) => { const items = d.get('items'); if (Array.isArray(items)) out.push(...(items as Trade[])); });
  return out;
}

export async function GET(req: Request) {
  const app = adminApp(); if (!app) return json({ error: 'Sharing is not set up yet.' }, 503);
  const db = getFirestore(app), url = new URL(req.url), view = url.searchParams.get('view');

  if (view != null) {
    if (!okToken(view)) return json({ error: 'not_found' }, 404);
    const snap = await db.doc(`shares/${view}`).get();
    if (!snap.exists) return json({ error: 'not_found' }, 404);
    const s = snap.data() as ShareDoc;
    if (s.kind === 'mentor') {
      const me = await who(app, req);
      if (!me) return json({ error: 'signin', owner: s.name }, 401);
      if (me.uid === s.uid) { /* the owner previewing their own link */ }
      else if (!s.mentorUid) return json({ error: 'accept', owner: s.name }, 409);
      else if (s.mentorUid !== me.uid) return json({ error: 'taken', owner: s.name }, 403);
    } else if (url.searchParams.get('count') === '1') {
      snap.ref.update({ views: FieldValue.increment(1) }).catch(() => {});
    }
    const v = buildShareView(await tradesOf(db, s.uid), s.opts, s.name, s.kind);
    return json({ view: v, limit: SHARE_TRADES[s.kind] });
  }

  const me = await who(app, req); if (!me) return json({ error: 'Sign in again.' }, 401);
  const [mine, shared] = await Promise.all([
    db.collection('shares').where('uid', '==', me.uid).get(),
    db.collection('shares').where('mentorUid', '==', me.uid).get(),
  ]);
  const list = (q: FirebaseFirestore.QuerySnapshot) => q.docs.map((d) => ({ token: d.id, ...(d.data() as ShareDoc) })).sort((a, b) => b.createdMs - a.createdMs);
  return json({
    mine: list(mine).map(({ uid, mentorEmail, ...x }) => ({ ...x, mentorEmail })),
    shared: list(shared).map((x) => ({ token: x.token, name: x.name, acct: x.opts.acct, acceptedMs: x.acceptedMs || x.createdMs })),
  });
}

export async function POST(req: Request) {
  const app = adminApp(); if (!app) return json({ error: 'Sharing is not set up yet.' }, 503);
  const me = await who(app, req); if (!me) return json({ error: 'Sign in again.' }, 401);
  const db = getFirestore(app), b = await req.json().catch(() => ({}));

  if (b?.action === 'create') {
    const kind: ShareKind = b.kind === 'mentor' ? 'mentor' : 'public';
    const [profSnap, cfgSnap, mine] = await Promise.all([db.doc(`users/${me.uid}`).get(), db.doc('config/site').get(), db.collection('shares').where('uid', '==', me.uid).get()]);
    if (!profSnap.exists) return json({ error: 'Profile not found.' }, 404);
    const prof = profSnap.data() as any;
    if (prof.blocked) return json({ error: 'This account is blocked.' }, 403);
    const cfg = mergeConfig(cfgSnap.exists ? (cfgSnap.data() as any) : null);
    const used = mine.docs.filter((d) => d.get('kind') === kind).length;
    if (kind === 'mentor') {
      const a = access(prof), plan = cfg.plans.find((p) => p.id === (a.active ? a.plan : 'free'));
      const room = mentorRoom(plan ? plan.invites : 0, used);
      if (!(room > 0)) return json({ error: plan && plan.invites > 0 ? `Your plan allows ${plan.invites} mentors. Remove one to invite another.` : 'Inviting a mentor is part of Pro. You can still be someone else’s mentor for free.', upgrade: true }, 403);
    } else if (used >= MAX_PUBLIC) return json({ error: `You can have up to ${MAX_PUBLIC} share links. Remove an old one first.` }, 403);
    const token = randomBytes(16).toString('base64url');
    const doc: ShareDoc = { uid: me.uid, kind, opts: cleanOpts(b.opts, kind, Array.isArray(prof.accounts) ? prof.accounts : []), name: String(prof.name || me.name || 'A trader').slice(0, 60), createdMs: Date.now(), views: 0 };
    await db.doc(`shares/${token}`).set(doc);
    return json({ token, ...doc });
  }

  if (!okToken(b?.token)) return json({ error: 'Link not found.' }, 404);
  const ref = db.doc(`shares/${b.token}`), snap = await ref.get();
  if (!snap.exists) return json({ error: 'This link was removed.' }, 404);
  const s = snap.data() as ShareDoc;

  if (b.action === 'revoke') {
    // The owner removes a link; a mentor can also leave a journal shared with them.
    if (s.uid === me.uid) { await ref.delete(); return json({ ok: true }); }
    if (s.mentorUid === me.uid) { await ref.delete(); return json({ ok: true }); }
    return json({ error: 'Not your link.' }, 403);
  }
  if (b.action === 'accept') {
    if (s.kind !== 'mentor') return json({ error: 'This is not a mentor invite.' }, 400);
    if (s.uid === me.uid) return json({ error: 'This is your own invite. Send the link to your mentor.' }, 400);
    const ok = await db.runTransaction(async (tx) => {
      const cur = (await tx.get(ref)).data() as ShareDoc | undefined;
      if (!cur) return 'gone';
      if (cur.mentorUid && cur.mentorUid !== me.uid) return 'taken';
      if (!cur.mentorUid) tx.update(ref, { mentorUid: me.uid, mentorName: me.name.slice(0, 60), mentorEmail: me.email.slice(0, 120), acceptedMs: Date.now() });
      return 'ok';
    });
    if (ok === 'taken') return json({ error: 'Someone else already accepted this invite. Ask for a new link.' }, 409);
    if (ok === 'gone') return json({ error: 'This link was removed.' }, 404);
    return json({ ok: true });
  }
  return json({ error: 'Unknown action.' }, 400);
}
