'use client';
// /s/TOKEN: a shared journal. Public links open for anyone; mentor links ask the mentor to sign in and accept once.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import type { ShareComment, ShareView } from '@/lib/share';
import { ShareJournal, type Talk } from './sharejournal';
import { Logo, useToast } from './ui';

type State = { k: 'loading' } | { k: 'ok'; v: ShareView; limit: number; role: 'public' | 'owner' | 'mentor'; mentor?: string } | { k: 'err'; code: string; owner?: string; msg?: string };

export default function SharePage({ token }: { token: string }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [st, setSt] = useState<State>({ k: 'loading' });
  const [busy, setBusy] = useState(false);
  const [comments, setComments] = useState<ShareComment[]>([]);
  const toast = useToast();
  useEffect(() => onAuthStateChanged(auth, (u) => setUser(u)), []);

  const load = async (u: User | null) => {
    setSt({ k: 'loading' });
    try {
      const h: Record<string, string> = u ? { Authorization: 'Bearer ' + (await u.getIdToken()) } : {};
      const counted = sessionStorage.getItem('tlv.sv.' + token) ? '' : '&count=1';
      const r = await fetch(`/api/share?view=${encodeURIComponent(token)}${counted}`, { headers: h, cache: 'no-store' });
      const d = await r.json().catch(() => ({}));
      if (r.ok && d.view) { try { sessionStorage.setItem('tlv.sv.' + token, '1'); } catch {} setComments(d.comments || []); setSt({ k: 'ok', v: d.view, limit: d.limit, role: d.role || 'public', mentor: d.mentor }); }
      else setSt({ k: 'err', code: d.error || 'failed', owner: d.owner });
    } catch { setSt({ k: 'err', code: 'failed' }); }
  };
  useEffect(() => { if (user !== undefined) load(user); }, [user?.uid, user === undefined]); // eslint-disable-line

  const accept = async () => {
    if (!user) return; setBusy(true);
    try {
      const r = await fetch('/api/share', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user.getIdToken()) }, body: JSON.stringify({ action: 'accept', token }) });
      const d = await r.json().catch(() => ({}));
      if (r.ok) await load(user); else setSt({ k: 'err', code: 'msg', msg: d.error || 'Could not accept the invite.' });
    } finally { setBusy(false); }
  };

  const post = async (body: unknown) => {
    const r = await fetch('/api/share', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user!.getIdToken()) }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { toast(d.error || 'Something went wrong.'); return null; }
    return d;
  };
  const talk: Talk | undefined = st.k === 'ok' && st.role !== 'public' && user ? {
    role: st.role, comments,
    add: async (text, tradeId, label) => { const d = await post({ action: 'comment', token, text, tradeId, label }); if (d?.comment) { setComments((c) => [...c, d.comment]); return true; } return false; },
    del: async (id) => { if (await post({ action: 'delcomment', token, id })) setComments((c) => c.filter((x) => x.id !== id)); },
  } : undefined;
  const next = encodeURIComponent('/s/' + token);
  return (<div className="shpage">
    <header className="shtop"><Logo /><div className="shtopr">{user ? <Link className="btn sm" href="/app">My journal</Link> : <Link className="btn sm pri" href={'/signup?utm_source=share&utm_medium=link'}>Start free</Link>}</div></header>
    <main className="shmain">
      {st.k === 'loading' && <div className="card"><p className="mute">Loading the journal…</p></div>}
      {st.k === 'ok' && st.role === 'owner' && <div className="trialbar">This is the mentor view of your journal{st.mentor ? <> shared with <b>{st.mentor}</b></> : ' (no mentor has accepted yet)'}. You can reply to their comments here.</div>}
      {st.k === 'ok' && <ShareJournal v={st.v} limit={st.limit} talk={talk} />}
      {st.k === 'err' && <div className="card shmsg">
        {st.code === 'not_found' && <><h2>This link doesn’t work</h2><p className="mute">The owner may have removed it. Ask them for a new link.</p></>}
        {st.code === 'signin' && <><h2>{st.owner || 'A trader'} invited you to be their mentor</h2><p className="mute">Log in or create a free account to see their journal. Only you will have access through this link.</p>
          <div className="shbtns"><Link className="btn pri" href={`/login?next=${next}`}>Log in</Link><Link className="btn" href={`/signup?next=${next}`}>Create free account</Link></div></>}
        {st.code === 'accept' && <><h2>Be {st.owner || 'this trader'}’s mentor?</h2><p className="mute">You’ll see their full journal, including amounts and notes, read-only. They can remove you at any time, and you can leave too.</p>
          <div className="shbtns"><button className="btn pri" disabled={busy} onClick={accept}>{busy ? 'Accepting…' : 'Accept invite'}</button><Link className="btn" href="/app">Not now</Link></div></>}
        {st.code === 'taken' && <><h2>This invite was already accepted</h2><p className="mute">Each mentor link works for one person. Ask {st.owner || 'the trader'} to send you a new one.</p></>}
        {st.code === 'msg' && <><h2>Couldn’t open the invite</h2><p className="mute">{st.msg}</p></>}
        {!['not_found', 'signin', 'accept', 'taken', 'msg'].includes(st.code) && <><h2>Couldn’t load the journal</h2><p className="mute">Please try again in a moment.</p><button className="btn" onClick={() => load(user || null)}>Try again</button></>}
      </div>}
      <div className="card shcta"><div><b>Keep your own trading journal</b><p className="mute small" style={{ margin: 0 }}>Import MT4/MT5 or CSV history and see your win rate, profit factor and costly mistakes. Free forever, no card needed.</p></div>
        <Link className="btn pri" href="/?utm_source=share&utm_medium=link">Try TradeLogView free</Link></div>
    </main>
  </div>);
}
