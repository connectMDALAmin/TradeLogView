// Share links and mentor invites. All reads of someone else's journal go through here (Firebase Admin),
// so the Firestore rules stay "owner only" and only what the owner allowed is sent.
//
// GET  /api/share?view=TOKEN          → read-only journal view (mentor links need the mentor's ID token)
// GET  /api/share                     → my links and the journals shared with me (ID token)
// POST /api/share {action:'create', kind:'public'|'mentor', opts}
//                 {action:'revoke', token}
//                 {action:'accept', token}   (a mentor opening an invite)
//                 {action:'comment', token, tradeId?, label?, text}   (owner or mentor, mentor links only)
//                 {action:'delcomment', token, id}
// Comments live in shares/{token}/comments; only the owner and that link's mentor can read or write them.
import { randomBytes } from 'node:crypto';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import { adminApp } from '@/lib/fbadmin';
import { access, mergeConfig } from '@/lib/plans';
import { COMMENT_MAX, SHARE_TRADES, ShareComment, ShareDoc, ShareKind, buildShareView, cleanComment, cleanOpts, mentorRoom } from '@/lib/share';
import type { Trade } from '@/lib/stats';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const json = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } });
const MAX_PUBLIC = 10, MAX_COMMENTS = 1000;
const commentsOf = async (ref: FirebaseFirestore.DocumentReference) =>
  (await ref.collection('comments').orderBy('createdMs').limit(MAX_COMMENTS).get()).docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ShareComment, 'id'>) }));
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
    let role: 'public' | 'owner' | 'mentor' = 'public';
    if (s.kind === 'mentor') {
      const me = await who(app, req);
      if (!me) return json({ error: 'signin', owner: s.name }, 401);
      if (me.uid === s.uid) role = 'owner'; // the owner previewing their own link
      else if (!s.mentorUid) return json({ error: 'accept', owner: s.name }, 409);
      else if (s.mentorUid !== me.uid) return json({ error: 'taken', owner: s.name }, 403);
      else role = 'mentor';
    } else if (url.searchParams.get('count') === '1') {
      snap.ref.update({ views: FieldValue.increment(1) }).catch(() => {});
    }
    const v = buildShareView(await tradesOf(db, s.uid), s.opts, s.name, s.kind);
    let comments: ShareComment[] | undefined;
    if (role !== 'public') {
      comments = await commentsOf(snap.ref);
      // Opening the journal marks the other side's comments as read.
      const other = role === 'owner' ? 'mentor' : 'owner', flag = role === 'owner' ? 'readOwner' : 'readMentor';
      const unread = comments.filter((c) => c.by === other && !c[flag]);
      if (unread.length) { const bt = db.batch(); unread.slice(0, 400).forEach((c) => bt.update(snap.ref.collection('comments').doc(c.id), { [flag]: true })); bt.commit().catch(() => {}); }
    }
    return json({ view: v, limit: SHARE_TRADES[s.kind], role, comments, mentor: role === 'owner' ? (s.mentorName || s.mentorEmail || '') : undefined });
  }

  const me = await who(app, req); if (!me) return json({ error: 'Sign in again.' }, 401);
  const [mine, shared] = await Promise.all([
    db.collection('shares').where('uid', '==', me.uid).get(),
    db.collection('shares').where('mentorUid', '==', me.uid).get(),
  ]);
  const list = (q: FirebaseFirestore.QuerySnapshot) => q.docs.map((d) => ({ token: d.id, ...(d.data() as ShareDoc) })).sort((a, b) => b.createdMs - a.createdMs);
  // Unread comments: from mentors on my links, and from owners on journals shared with me.
  const unreadOn = async (token: string, from: 'mentor' | 'owner') => {
    const q = await db.collection(`shares/${token}/comments`).where(from === 'mentor' ? 'readOwner' : 'readMentor', '==', false).limit(100).get();
    return q.docs.filter((d) => d.get('by') === from).length;
  };
  const mineL = list(mine), sharedL = list(shared);
  const [mu, su] = await Promise.all([
    Promise.all(mineL.map((x) => (x.kind === 'mentor' && x.mentorUid ? unreadOn(x.token, 'mentor') : Promise.resolve(0)))),
    Promise.all(sharedL.map((x) => unreadOn(x.token, 'owner'))),
  ]);
  return json({
    mine: mineL.map(({ uid, ...x }, i) => ({ ...x, unread: mu[i] })),
    shared: sharedL.map((x, i) => ({ token: x.token, name: x.name, acct: x.opts.acct, acceptedMs: x.acceptedMs || x.createdMs, unread: su[i] })),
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
    // Removing a link also removes its comments.
    if (s.uid === me.uid || s.mentorUid === me.uid) { await db.recursiveDelete(ref); return json({ ok: true }); }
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
  if (b.action === 'comment' || b.action === 'delcomment') {
    if (s.kind !== 'mentor') return json({ error: 'Comments are only on mentor links.' }, 400);
    const role = s.uid === me.uid ? 'owner' : s.mentorUid === me.uid ? 'mentor' : null;
    if (!role) return json({ error: 'Not your link.' }, 403);
    const col = ref.collection('comments');
    if (b.action === 'delcomment') {
      if (typeof b.id !== 'string' || !/^[A-Za-z0-9]{10,40}$/.test(b.id)) return json({ error: 'Comment not found.' }, 404);
      const c = await col.doc(b.id).get();
      if (!c.exists) return json({ ok: true });
      // People delete their own comments; the journal owner can delete any comment on their journal.
      if (c.get('by') !== role && role !== 'owner') return json({ error: 'You can only delete your own comments.' }, 403);
      await c.ref.delete(); return json({ ok: true });
    }
    const c = cleanComment(b);
    if (!c) return json({ error: `Write a comment of up to ${COMMENT_MAX} characters.` }, 400);
    const n = (await col.count().get()).data().count;
    if (n >= MAX_COMMENTS) return json({ error: 'This journal has reached the comment limit. Delete old comments first.' }, 403);
    const doc: Omit<ShareComment, 'id'> = { ...c, by: role, name: (role === 'owner' ? s.name : s.mentorName || s.mentorEmail || 'Mentor').slice(0, 60), createdMs: Date.now(), readOwner: role === 'owner', readMentor: role === 'mentor' };
    const added = await col.add(doc);
    return json({ comment: { id: added.id, ...doc } });
  }
  return json({ error: 'Unknown action.' }, 400);
}
