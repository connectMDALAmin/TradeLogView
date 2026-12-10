'use client';
// Admin → Users: the member list (search, filters, CSV export) and one page per user with everything about them.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { arrayUnion, collection, doc, getDoc, getDocs, onSnapshot, query, setDoc, where } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { access, Profile, VIA } from '@/lib/plans';
import { countryName, flag } from '@/lib/security';
import { fdate, fdt, money } from '@/lib/format';
import { useAccessLog } from '@/lib/history';
import { ROLE_NAME, Role } from '@/lib/roles';
import { AccessTimeline } from '@/components/history';
import { Avatar } from '@/components/avatar';
import { Modal, useToast } from '@/components/ui';
import { StatusTag } from '@/components/tickets';
import { logAdmin } from '@/lib/adminlog';
import { useAdmin } from './shell';
import { LoginList, MemFilter, MF, Members, needsEmailOk } from './core';
import { useInsights } from './insights';

const csvCell = (v: unknown) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export function downloadCsv(name: string, rows: (string | number)[][]) {
  const blob = new Blob(['﻿' + rows.map((r) => r.map(csvCell).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
const iso = (ms?: number) => (ms ? new Date(ms).toISOString().slice(0, 16).replace('T', ' ') : '');

export function UsersPage() {
  const a = useAdmin(); const sp = useSearchParams();
  const [f, setF] = useState<MemFilter>(() => { const x = sp.get('f'); return (MF.find((m) => m[0] === x)?.[0] || 'all') as MemFilter; });
  const exportCsv = (list: Profile[]) => downloadCsv(`tradelogview-users-${new Date().toISOString().slice(0, 10)}.csv`, [
    ['Name', 'Email', 'Role', 'Plan', 'Access', 'Via', 'Access ends', 'Joined', 'Last seen', 'Country', 'Email confirmed', 'Suspended', 'Signed up with'],
    ...list.map((u) => { const x = access(u); return [u.name, u.email, u.role || 'user', x.plan, x.active ? 'active' : 'ended', VIA[x.via] || x.via, x.endMs ? iso(x.endMs) : '', iso(u.createdMs), iso(u.lastSeenMs), countryName(u.ipCountry) || u.ipCountry || '', needsEmailOk(u) ? 'no' : 'yes', u.blocked ? 'yes' : 'no', u.provider || '']; }),
  ]);
  return (<Members users={a.users} config={a.config} onAct={a.act} me={a.uid} meName={a.me} reqs={a.reqs} filter={f} setFilter={setF} full={a.can('users.full')} light={a.can('users.light')}
    tools={(list) => <><span className="mute small">{a.users.length} accounts</span><button className="btn sm" onClick={() => exportCsv(list)}>Export {list.length} to CSV</button></>} />);
}

type Note = { by: string; text: string; at: number };

export function UserDetail({ uid }: { uid: string }) {
  const a = useAdmin(); const toast = useToast(); const u = a.users.find((x) => x.uid === uid);
  const log = useAccessLog(uid); const { data: ins } = useInsights();
  const [notes, setNotes] = useState<Note[]>([]), [note, setNote] = useState(''), [refs, setRefs] = useState<any[]>([]), [photo, setPhoto] = useState(''), [mail, setMail] = useState(false);
  useEffect(() => {
    const off = onSnapshot(doc(db, 'adminNotes', uid), (s) => setNotes(((s.data()?.notes || []) as Note[]).sort((x, y) => y.at - x.at)), () => setNotes([]));
    getDocs(query(collection(db, 'referrals'), where('referrerUid', '==', uid))).then((s) => setRefs(s.docs.map((d) => ({ id: d.id, ...d.data() })))).catch(() => {});
    getDoc(doc(db, 'users', uid, 'settings', 'profile')).then((s) => setPhoto(s.get('photo') || '')).catch(() => {});
    return off;
  }, [uid]);
  if (!a.loaded) return <div className="card"><p className="mute">Loading…</p></div>;
  if (!u) return <div className="card"><h3 style={{ marginTop: 0 }}>User not found</h3><p className="mute">This account may have been deleted.</p><Link className="btn" href="/admin/users">All users</Link></div>;
  const acc = access(u), plan = (a.config.plans.find((p) => p.id === acc.plan) || { name: acc.plan }).name, stats = ins?.find((x) => x.uid === uid);
  const reqs = a.reqs.filter((r) => r.userId === uid), tix = a.tickets.filter((t) => t.userId === uid), staff = !!u.role && u.role !== 'user';
  const addNote = async () => { const t = note.trim(); if (!t) return; try { await setDoc(doc(db, 'adminNotes', uid), { notes: arrayUnion({ by: a.me, text: t.slice(0, 1000), at: Date.now() }) }, { merge: true }); setNote(''); logAdmin(a.me, 'Added a note', { uid, name: u.name }); } catch (e: any) { toast('Could not save the note: ' + (e?.code || e?.message)); } };

  return (<div className="audet">
    <Link href="/admin/users" className="linkbtn small">‹ All users</Link>
    <div className="card auhead">
      <Avatar name={u.name} photo={photo} xl />
      <div className="auwho"><h2>{u.name}</h2><span className="mute">{u.email}</span>
        <div className="auchips">{staff && <span className="tag ok">{ROLE_NAME[u.role as Role]}</span>}<span className={'tag ' + (acc.active ? 'ok' : 'bad')}>{acc.active ? plan : 'Access ended'}</span><span className="tag">{VIA[acc.via] || acc.via}</span>
          {u.blocked && <span className="tag bad">Suspended</span>}{needsEmailOk(u) ? <span className="tag warnt">Email not confirmed</span> : <span className="tag">Email OK</span>}{u.provider && <span className="tag">{u.provider === 'google' ? 'Google sign-in' : 'Email & password'}</span>}</div></div>
      <div className="auact">{a.can('mail.one') && <button className="btn pri" onClick={() => setMail(true)}>Send email</button>}<Link className="btn" href={'/admin/tickets?u=' + uid}>Tickets ({tix.length})</Link></div>
    </div>

    <div className="aufacts">
      {([['Joined', u.createdMs ? fdate(u.createdMs) : '—'], ['Last seen', u.lastSeenMs ? fdt(u.lastSeenMs) : '—'], ['Country', u.ipCountry ? `${flag(u.ipCountry)} ${countryName(u.ipCountry)}` : '—'], ['Last IP', u.lastIp || u.signupIp || '—'],
        ['Access until', acc.via === 'free' || acc.via === 'admin' ? 'No end date' : acc.active ? fdate(acc.endMs) : 'Ended'], ['Trades (months)', stats ? String(stats.trades) : '…'], ['Journal entries (months)', stats ? String(stats.journal) : '…'], ['Playbooks', stats ? String(stats.playbooks) : '…'],
        ['Backtest accounts', stats ? String(stats.backtest) : '…'], ['Referred friends', String(refs.length)], ['Invited by', u.refBy || '—'], ['Partner code', u.code || '—']] as [string, string][]).map(([k, v]) => <div key={k}><span className="mute small">{k}</span><b>{v}</b></div>)}
    </div>

    {(a.can('users.full') || a.can('users.light')) && !staff && <div className="card"><h3>Manage access and account</h3>
      <Members users={[u]} config={a.config} onAct={a.act} me={a.uid} meName={a.me} reqs={a.reqs} filter="all" setFilter={() => {}} full={a.can('users.full')} light={a.can('users.light')} single /></div>}

    <div className="agrid2">
      <div className="card"><h3>Admin notes<span className="mute small">only staff can see these</span></h3>
        {a.can('support') && <div className="aunote"><textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Asked about IB on 12 Dec, VIP trader" maxLength={1000} /><button className="btn sm pri" onClick={addNote} disabled={!note.trim()}>Add note</button></div>}
        {notes.length ? <div className="aunotes">{notes.map((n, i) => <div key={i}><p>{n.text}</p><small className="mute">{n.by} · {fdt(n.at)}</small></div>)}</div> : <p className="mute small">No notes yet.</p>}
      </div>
      <div className="card"><h3>Payments and requests</h3>
        {reqs.length ? <div className="tlist">{reqs.map((r) => <div key={r.id} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{r.type === 'pay' ? `${r.plan} · ${r.cycle || ''} · ${money(r.usd || 0, 0)}` : `${r.plan} via IB · ${r.broker} ${r.acct}`}</b><span className="mute small">{fdt(r.at)} · {r.type === 'pay' ? r.method : 'IB claim'}{(r as any).coupon ? ' · coupon ' + (r as any).coupon : ''}{r.note ? ' · ' + r.note : ''}</span></span><span className={'tag ' + (r.status === 'approved' ? 'ok' : r.status === 'pending' ? 'warnt' : 'bad')}>{r.status}</span></div>)}</div> : <p className="mute small">No payments or IB claims.</p>}
      </div>
    </div>
    <div className="agrid2">
      <div className="card"><h3>Access history</h3><AccessTimeline list={log} plans={a.config.plans} admin /></div>
      <div className="card"><h3>Recent sign-ins</h3><LoginList uid={uid} /></div>
    </div>
    <div className="agrid2">
      <div className="card"><h3>Support tickets</h3>
        {tix.length ? <div className="tlist">{tix.map((t) => <Link key={t.id} href={'/admin/tickets?t=' + t.id} className={'trow ' + (t.unreadAdmin ? 'unread' : '')}><span className="tsub"><b>{t.subject}</b><span className="mute small">{t.category} · {fdt(t.updatedAt)}</span></span><StatusTag s={t.status} /></Link>)}</div> : <p className="mute small">No tickets.</p>}</div>
      <div className="card"><h3>Friends they invited</h3>
        {refs.length ? <div className="tlist">{refs.map((r) => <div key={r.id} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{r.refereeName || r.id.slice(0, 6)}</b><span className="mute small">{fdt(r.at)}</span></span><span className={'tag ' + (r.revoked ? 'bad' : r.qualifiedAt ? 'ok' : '')}>{r.revoked ? 'Revoked' : r.qualifiedAt ? 'Successful' : 'Waiting'}</span></div>)}</div> : <p className="mute small">No referrals.</p>}</div>
    </div>
    {mail && <MailOne u={u} onClose={() => setMail(false)} />}
  </div>);
}

/** Write a branded email to one member. It is sent from TradeLogView; replies go to support. */
export function MailOne({ u, onClose }: { u: Profile; onClose: () => void }) {
  const { me } = useAdmin(); const toast = useToast();
  const [subject, setSubject] = useState(''), [body, setBody] = useState(`Hi ${u.name.split(' ')[0]},\n\n\n\nBest regards,\n${me}\nTradeLogView support`), [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      const t = await auth.currentUser?.getIdToken();
      const r = await fetch('/api/admin/mail', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ mode: 'one', uid: u.uid, subject, body }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error || 'failed');
      toast('Email sent to ' + u.email); logAdmin(me, 'Emailed a member', { uid: u.uid, name: u.name }, subject); onClose();
    } catch (e: any) { toast('Could not send: ' + (e?.message || e)); } finally { setBusy(false); }
  };
  return (<Modal open onClose={onClose} title={`Email ${u.name}`}>
    <p className="mute small" style={{ marginTop: 0 }}>To {u.email}. Sent from TradeLogView; replies go to support@tradelogview.com.</p>
    <label className="f">Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} /></label>
    <label className="f">Message<textarea rows={9} value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} /></label>
    <button className="btn pri" onClick={send} disabled={busy || !subject.trim() || !body.trim()}>{busy ? 'Sending…' : 'Send email'}</button>
  </Modal>);
}
