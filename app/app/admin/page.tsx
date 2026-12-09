'use client';
import { AdminAi } from './adminai';
import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc, updateDoc, deleteDoc, query, orderBy, limit } from 'firebase/firestore';
import type { ErrorRec } from '@/lib/errors';
import { downloadJSON } from '@/lib/backup';
import { db } from '@/lib/firebase';
import { useApp, clean } from '@/lib/store';
import { access, Profile, SiteConfig, Sub, Plan, VIA, MAX_REF_DAYS } from '@/lib/plans';
import { DAY, fdate, fdt, money } from '@/lib/format';
import { useToast } from '@/components/ui';
import { useTickets } from '@/lib/tickets';
import { logAccess, useAccessLog } from '@/lib/history';
import { AccessTimeline } from '@/components/history';
import { Modal } from '@/components/ui';
import { flag, countryName, deviceOf, ipBlocked } from '@/lib/security';
import { VERIFY_FROM } from '@/lib/verify';
import { deleteMember } from '@/lib/admindelete';
import { initials } from '@/lib/format';
import { Ico } from '@/components/ui';
import { TicketThread, StatusTag } from '@/components/tickets';
import { AdminAds } from '@/components/adminads';
import { AdminFeedback } from '@/components/adminfeedback';
import { AdminOverview, OverviewNav } from '@/components/adminoverview';

type Req = { id: string; userId: string; userEmail?: string; userName?: string; type: 'pay' | 'ib'; plan: string; cycle?: string; usd?: number; amount?: string; method?: string; sender?: string; txn?: string; broker?: string; acct?: string; email?: string; status: string; note?: string; at: number };
const TABS = [['overview', 'Overview'], ['req', 'Requests'], ['support', 'Tickets'], ['feedback', 'Feedback'], ['refs', 'Referrals'], ['log', 'User log'], ['errors', 'Errors'], ['backup', 'Backup'], ['members', 'Members'], ['plans', 'Plans'], ['pay', 'Payment, IB & referral'], ['ads', 'Ads'], ['ai', 'AI'], ['site', 'Site content']] as const;

function grant(u: Profile, plan: string, via: Sub['via'], days: number, extra: Partial<Sub> = {}): Sub {
  const a = access(u), n = Date.now(), keep = u.sub || ({} as Sub);
  const base = a.active && a.plan === plan && a.via === via ? keep.endMs : n;
  return clean({ plan, via, startMs: n, endMs: base + days * DAY, lots: via === 'ib' && keep.via === 'ib' ? keep.lots || 0 : 0, broker: keep.broker || '', acct: keep.acct || '', renewals: keep.renewals || 0, ...extra });
}

export default function Admin() {
  const { config, profile, demo } = useApp(); const toast = useToast();
  const [tab, setTab] = useState<string>('overview'); const [memFilter, setMemFilter] = useState<MemFilter>('all'); const [users, setUsers] = useState<Profile[]>([]); const [reqs, setReqs] = useState<Req[]>([]); const [err, setErr] = useState('');
  const load = useCallback(async () => {
    if (demo || profile?.role !== 'admin') return;
    try {
      const [us, rs] = await Promise.all([getDocs(collection(db, 'users')), getDocs(query(collection(db, 'requests'), orderBy('at', 'desc'), limit(300)))]);
      const u: Profile[] = []; us.forEach((d) => u.push({ ...(d.data() as Profile), uid: d.id })); setUsers(u.sort((a, b) => (b.createdMs || 0) - (a.createdMs || 0)));
      const r: Req[] = []; rs.forEach((d) => r.push({ ...(d.data() as Req), id: d.id })); setReqs(r); setErr('');
    } catch (e: any) { setErr('Could not load admin data: ' + (e.message || e) + '. Check that the Firestore security rules are published.'); }
  }, [demo, profile?.role]);
  useEffect(() => { load(); }, [load]);
  if (profile?.role !== 'admin') return <div className="card"><p>Admins only.</p></div>;

  const byId = (id: string) => users.find((u) => u.uid === id);
  const pn = (id: string) => (config.plans.find((p) => p.id === id) || { name: id }).name;
  const setSub = async (uid: string, sub: Sub) => { await updateDoc(doc(db, 'users', uid), { sub }); };
  const act = async (fn: () => Promise<void>, msg: string) => { try { await fn(); toast(msg); await load(); } catch (e: any) { toast('Failed: ' + (e.message || e)); } };

  const me = profile?.name || 'Admin';
  const approve = (r: Req) => act(async () => {
    const u = byId(r.userId); if (!u) throw new Error('User not found');
    const sub = r.type === 'pay' ? grant(u, r.plan, 'paid', r.cycle === 'annual' ? 365 : 30) : grant(u, r.plan, 'ib', config.ib.days, { broker: r.broker, acct: r.acct });
    await setSub(u.uid, sub); await updateDoc(doc(db, 'requests', r.id), { status: 'approved', doneAt: Date.now() });
    await logAccess({ userId: u.uid, userEmail: u.email, action: 'approved', plan: r.plan, via: r.type === 'pay' ? 'paid' : 'ib', toEndMs: sub.endMs, fromPlan: access(u).active ? access(u).plan : undefined, fromEndMs: access(u).active ? u.sub?.endMs : undefined, requestId: r.id, by: me, at: Date.now() });
  }, `Approved. ${pn(r.plan)} is on.`);
  const reject = (r: Req) => { const note = prompt('Reason shown to the user (optional)'); if (note === null) return; act(async () => { await updateDoc(doc(db, 'requests', r.id), { status: 'rejected', note, doneAt: Date.now() }); await logAccess({ userId: r.userId, userEmail: r.userEmail, action: 'rejected', plan: r.plan, via: r.type === 'pay' ? 'paid' : 'ib', reason: note, requestId: r.id, by: me, at: Date.now() }); }, 'Request rejected'); };
  /** Cancel an approval: the request shows "Cancelled" with the reason, access from it ends, and the change is logged. */
  const cancelApproval = (r: Req) => {
    const reason = prompt('Why are you cancelling this approval? The user will see this reason.'); if (reason === null) return;
    if (!reason.trim()) { toast('Please write a reason'); return; }
    act(async () => {
      const u = byId(r.userId), s = u?.sub, via = r.type === 'pay' ? 'paid' : 'ib', n = Date.now();
      const fromThis = !!(u && s && s.via === via && s.plan === r.plan && s.endMs > n);
      if (fromThis && u) await updateDoc(doc(db, 'users', u.uid), { 'sub.endMs': n - 1000 });
      await updateDoc(doc(db, 'requests', r.id), { status: 'cancelled', note: reason.trim(), cancelledAt: n });
      await logAccess({ userId: r.userId, userEmail: r.userEmail, action: 'cancelled', plan: r.plan, via, reason: reason.trim(), toEndMs: fromThis ? n - 1000 : undefined, fromEndMs: fromThis ? s?.endMs : undefined, fromPlan: fromThis ? s?.plan : undefined, requestId: r.id, by: me, at: n });
    }, 'Approval cancelled');
  };

  const pend = reqs.filter((r) => r.status === 'pending'), mem = users.filter((u) => u.role !== 'admin').map((u) => ({ u, a: access(u) }));
  const kp: [string, number | string, string, MemFilter | 'req'][] = [
    ['Users', users.length, `${mem.filter((x) => x.a.active).length} with access`, 'all'], ['Active Pro', mem.filter((x) => x.a.active && x.a.plan === 'pro').length, 'Paid, IB or admin', 'pro'],
    ['Active Ultra', mem.filter((x) => x.a.active && x.a.plan === 'ultra').length, 'Paid, IB or admin', 'ultra'], ['IB members', mem.filter((x) => x.a.active && x.a.via === 'ib').length, 'Through the partner', 'ib'],
    ['Starter', mem.filter((x) => x.a.active && x.a.plan === 'free').length, 'Free forever', 'trial'], ['Pending', pend.length, 'Waiting for you', 'req'],
  ];
  const openKpi = (f: MemFilter | 'req') => { if (f === 'req') setTab('req'); else { setMemFilter(f); setTab('members'); } };
  const kpOn = (f: MemFilter | 'req') => (f === 'req' ? tab === 'req' : tab === 'members' && memFilter === f);

  return (<>
    {demo && <div className="trialbar"><span>The admin panel works only with a real admin account.</span></div>}
    {err && <div className="trialbar warn"><span>{err}</span></div>}
    {tab !== 'overview' && <div className="kpis">{kp.map((k) => <button type="button" className={'kpi kbtn' + (kpOn(k[3]) ? ' on' : '')} key={k[0]} onClick={() => openKpi(k[3])} title={k[3] === 'req' ? 'Open requests' : `Show ${k[0].toLowerCase()} in Members`}><span>{k[0]}</span><b>{k[1]}</b><small>{k[2]}</small></button>)}</div>}
    <div className="tabs" role="tablist" style={{ margin: '4px 0 14px' }}>{TABS.map((x) => <button key={x[0]} role="tab" aria-selected={tab === x[0]} className={tab === x[0] ? 'on' : ''} onClick={() => setTab(x[0])}>{x[1]}{x[0] === 'req' && pend.length ? ` (${pend.length})` : ''}</button>)}</div>

    {tab === 'overview' && <AdminOverview users={users} reqs={reqs} me={me} go={(to: OverviewNav) => { if (to === 'req') setTab('req'); else { setMemFilter(to === 'members' ? 'all' : to); setTab('members'); } }} />}
    {tab === 'req' && <div className="card"><h3>Requests<span className="mute small">Check the payment or the IB report, then approve</span></h3>
      {reqs.length ? <div className="scroll"><table className="stack"><thead><tr><th>Requested</th><th>User</th><th>Type</th><th>Plan</th><th>Details</th><th>Status</th></tr></thead><tbody>{reqs.map((r) => (
        <tr key={r.id}><td data-l="Requested">{fdt(r.at)}</td><td data-l="User"><b>{r.userName || byId(r.userId)?.name || '—'}</b><br /><span className="mute small">{r.userEmail}</span></td>
          <td data-l="Type"><span className="tag">{r.type === 'pay' ? 'Manual payment' : 'IB claim'}</span></td><td data-l="Plan">{pn(r.plan)}{r.type === 'pay' ? ' · ' + r.cycle : ''}</td>
          <td data-l="Details" className="small">{r.type === 'pay' ? <>{r.method} · from {r.sender}<br />Txn <b style={{ overflowWrap: 'anywhere' }}>{r.txn}</b> · {r.amount} ({money(r.usd || 0, 0)})</> : <>{r.broker} · account <b>{r.acct}</b><br />{r.email}</>}</td>
          <td data-l="Status" className="n" style={{ whiteSpace: 'nowrap' }}>{r.status === 'pending' ? <><button className="btn sm pri" onClick={() => approve(r)}>Approve</button> <button className="btn sm dng" onClick={() => reject(r)}>Reject</button></>
            : <><span className={'tag ' + (r.status === 'approved' ? 'ok' : 'bad')}>{r.status}</span>{r.status === 'approved' && <> <button className="btn sm dng" onClick={() => cancelApproval(r)}>Cancel approval</button></>}{r.note && <><br /><span className="mute small" style={{ whiteSpace: 'normal' }}>{r.note}</span></>}</>}</td></tr>))}</tbody></table></div>
        : <p className="empty">No requests yet.</p>}</div>}

    {tab === 'log' && <UserLog users={users} onAct={act} me={me} />}
    {tab === 'errors' && <AdminErrors />}
    {tab === 'backup' && <AdminBackup users={users} config={config} />}
    {tab === 'refs' && <AdminRefs users={users} onAct={act} />}
    {tab === 'support' && <AdminSupport me={profile.name} uid={profile.uid} />}
    {tab === 'members' && <Members users={users} config={config} onAct={act} me={profile.uid} meName={me} reqs={reqs} filter={memFilter} setFilter={setMemFilter} />}
    {tab === 'plans' && <PlansEditor config={config} onAct={act} />}
    {tab === 'pay' && <PayEditor config={config} onAct={act} />}
    {tab === 'ads' && <AdminAds config={config} save={saveCfg} />}
    {tab === 'ai' && <AdminAi config={config} save={saveCfg} />}
    {tab === 'feedback' && <AdminFeedback />}
    {tab === 'site' && <SiteEditor config={config} onAct={act} />}
  </>);
}

const saveCfg = (c: SiteConfig) => setDoc(doc(db, 'config', 'site'), clean(c));

type MemFilter = 'all' | 'pro' | 'ultra' | 'ib' | 'trial' | 'ended' | 'admin' | 'blocked';
const MF: [MemFilter, string][] = [['all', 'All'], ['pro', 'Pro'], ['ultra', 'Ultra'], ['ib', 'IB partner'], ['trial', 'Starter'], ['ended', 'Ended'], ['admin', 'Admins'], ['blocked', 'Suspended']];
const memMatch = (u: Profile, f: MemFilter) => {
  const a = access(u), isAdmin = u.role === 'admin';
  switch (f) {
    case 'pro': return !isAdmin && a.active && a.plan === 'pro';
    case 'ultra': return !isAdmin && a.active && a.plan === 'ultra';
    case 'ib': return !isAdmin && a.active && a.via === 'ib';
    case 'trial': return !isAdmin && a.active && a.plan === 'free';
    case 'ended': return !isAdmin && !a.active;
    case 'admin': return isAdmin;
    case 'blocked': return !!u.blocked;
    default: return true;
  }
};
const needsEmailOk = (u: Profile) => u.role !== 'admin' && !u.emailOk && (u as any).provider !== 'google' && (u.createdMs || 0) >= VERIFY_FROM;

function Members({ users, config, onAct, me, meName, reqs, filter, setFilter }: { users: Profile[]; config: SiteConfig; onAct: (f: () => Promise<void>, m: string) => void; me: string; meName: string; reqs: Req[]; filter: MemFilter; setFilter: (f: MemFilter) => void }) {
  const [q, setQ] = useState(''); const [sort, setSort] = useState<'new' | 'ends' | 'name'>('new');
  const [lots, setLots] = useState<Record<string, string>>({}); const [hist, setHist] = useState<Profile | null>(null); const [menu, setMenu] = useState<string | null>(null);
  useEffect(() => {
    if (!menu) return;
    const close = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.mmenu')) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenu(null); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [menu]);
  /** When a paid/IB plan is replaced or ended, the request that gave it is marked cancelled. */
  const closeReq = async (u: Profile, reason: string) => {
    const s = u.sub; if (!s || !['paid', 'ib'].includes(s.via) || s.endMs < Date.now()) return undefined;
    const r = reqs.find((x) => x.userId === u.uid && x.status === 'approved' && x.plan === s.plan && (x.type === 'pay' ? 'paid' : 'ib') === s.via);
    if (r) await updateDoc(doc(db, 'requests', r.id), { status: 'cancelled', note: reason, cancelledAt: Date.now() });
    return r?.id;
  };
  const ask = (msg: string) => { const x = prompt(msg); return x === null ? null : x.trim(); };
  const need = (u: Profile) => (config.plans.find((p) => p.id === u.sub?.plan) || ({} as Plan)).ibLots || 0;
  const ipCount: Record<string, Set<string>> = {}; users.forEach((u) => [u.lastIp, u.signupIp].filter(Boolean).forEach((ip) => (ipCount[ip as string] = ipCount[ip as string] || new Set()).add(u.uid)));
  const dupIp = (u: Profile) => { const o = new Set<string>(); [u.lastIp, u.signupIp].filter(Boolean).forEach((ip) => ipCount[ip as string]?.forEach((x) => x !== u.uid && o.add(x))); return o.size; };
  const planName = (id: string) => (config.plans.find((p) => p.id === id) || { name: id }).name;
  const searched = users.filter((u) => !q || (u.name + ' ' + u.email + ' ' + (u.lastIp || '') + ' ' + (u.signupIp || '')).toLowerCase().includes(q.toLowerCase()));
  const list = searched.filter((u) => memMatch(u, filter)).sort((x, y) => sort === 'name' ? x.name.localeCompare(y.name) : sort === 'ends' ? (x.role === 'admin' ? 1 : y.role === 'admin' ? -1 : access(x).endMs - access(y).endMs) : (y.createdMs || 0) - (x.createdMs || 0));

  const doGrant = (u: Profile, plan: string, days: number) => {
    const s = u.sub || ({} as Sub), a = access(u);
    const reason = ask(`Reason for this change (shown to the user)${s.via === 'paid' || s.via === 'ib' ? ' — this replaces their current ' + s.via + ' plan' : ''}:`); if (reason === null) return;
    onAct(async () => { const sub = grant(u, plan, plan === 'free' ? 'trial' : 'admin', days); const rid = await closeReq(u, reason || 'Replaced by admin'); await updateDoc(doc(db, 'users', u.uid), { sub });
      await logAccess({ userId: u.uid, userEmail: u.email, action: 'granted', plan, via: sub.via, days, toEndMs: sub.endMs, fromPlan: a.active ? s.plan : undefined, fromEndMs: a.active ? s.endMs : undefined, reason, requestId: rid, by: meName, at: Date.now() }); }, 'Access updated');
  };
  const doEnd = (u: Profile) => {
    const s = u.sub || ({} as Sub);
    const reason = ask('End access now? Write the reason (the user will see it):'); if (reason === null) return; if (!reason) { alert('Please write a reason.'); return; }
    onAct(async () => { const n = Date.now(); const rid = await closeReq(u, reason); await updateDoc(doc(db, 'users', u.uid), { 'sub.endMs': n - 1000 });
      await logAccess({ userId: u.uid, userEmail: u.email, action: 'ended', plan: s.plan, via: s.via, toEndMs: n - 1000, fromEndMs: s.endMs, fromPlan: s.plan, reason, requestId: rid, by: meName, at: n }); }, 'Access ended');
  };
  const doRenew = (u: Profile) => {
    const s = u.sub || ({} as Sub);
    onAct(async () => { const n = Date.now(), end = Math.max(n, s.endMs) + config.ib.days * DAY; await updateDoc(doc(db, 'users', u.uid), { sub: clean({ ...s, startMs: Math.max(n, s.endMs), endMs: end, lots: 0, renewals: (s.renewals || 0) + 1 }) }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'renewed', plan: s.plan, via: 'ib', toEndMs: end, fromEndMs: s.endMs, reason: `Lot target met (${s.lots || 0} lots)`, by: meName, at: n }); }, 'Renewed');
  };
  const doVerify = (u: Profile) => { if (confirm(`Mark ${u.email} as verified? They can use the app without clicking the email link.`)) onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { emailOk: true }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'role', reason: 'Email marked verified by admin', by: meName, at: Date.now() }); }, 'Email marked verified'); };
  const doRole = (u: Profile) => { if (confirm(u.role === 'admin' ? 'Remove admin rights?' : 'Make this user an admin? They will be able to manage everything.')) onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { role: u.role === 'admin' ? 'user' : 'admin' }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'role', reason: u.role === 'admin' ? 'Admin rights removed' : 'Made admin', by: meName, at: Date.now() }); }, 'Role updated'); };
  const doBlock = (u: Profile) => { const blocked = !u.blocked; const reason = blocked ? prompt('Suspend this account? They will be signed out and cannot sign in or save data until you unsuspend. Reason (kept in history):') : ''; if (blocked && reason === null) return; onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { blocked, blockReason: reason || '' }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'role', reason: blocked ? 'Account suspended: ' + reason : 'Account unsuspended', by: meName, at: Date.now() }); }, blocked ? 'Account suspended' : 'Account unsuspended'); };
  const doDelete = (u: Profile) => {
    const typed = prompt(`Permanently delete ${u.email}?\n\nThis removes their sign-in, profile, trades, journal, referral code, logs, requests and tickets. It cannot be undone. Download a backup first if you may need it.\n\nType the email to confirm:`);
    if (typed === null) return; if (typed.trim().toLowerCase() !== (u.email || '').toLowerCase()) { alert('The email did not match. Nothing was deleted.'); return; }
    onAct(async () => {
      const r = await deleteMember(u.uid);
      await logAccess({ userId: 'deleted', userEmail: u.email, action: 'role', reason: `Account deleted (${r.docs} records${r.login === 'deleted' ? ', sign-in removed' : ''})`, by: meName, at: Date.now() });
      if (r.login !== 'deleted') alert(r.login === 'not_configured' ? `All data for ${u.email} was deleted.\n\nTheir sign-in still exists. Delete it in Firebase → Authentication, or add FIREBASE_SERVICE_ACCOUNT in Vercel so this happens automatically.` : `All data was deleted, but removing the sign-in failed: ${r.loginMsg}. Delete it in Firebase → Authentication.`);
    }, 'Account deleted');
  };
  const GRANTS: [string, number, string][] = [['free', 7, 'Trial +7 days'], ['pro', 30, 'Pro 30 days'], ['pro', 365, 'Pro 1 year'], ['ultra', 30, 'Ultra 30 days'], ['ultra', 365, 'Ultra 1 year'], ['ultra', 36500, 'Ultra lifetime (contributor)']];
  const act = (f: () => void) => () => { setMenu(null); f(); };

  return (<div className="card">
    <div className="mbar">
      <input type="search" placeholder="Search name, email or IP" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search members" />
      <select value={sort} onChange={(e) => setSort(e.target.value as any)} aria-label="Sort members"><option value="new">Newest first</option><option value="ends">Access ends soonest</option><option value="name">Name A–Z</option></select>
    </div>
    <div className="chips mchips" role="tablist" aria-label="Filter members">{MF.map(([k, l]) => { const n = searched.filter((u) => memMatch(u, k)).length; return <button key={k} role="tab" aria-selected={filter === k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}<i>{n}</i></button>; })}</div>
    {!list.length ? <p className="empty">No members match this filter.</p> : <div className="mlist">{list.map((u) => {
      const a = access(u), s = u.sub || ({} as Sub), ib = a.via === 'ib' || s.via === 'ib', n = need(u), ok = (s.lots || 0) >= n, isAdmin = u.role === 'admin', d = dupIp(u), self = u.uid === me;
      const total = Math.max(1, (s.endMs - (s.startMs || s.endMs - 30 * DAY)) / DAY), pctLeft = a.active ? Math.max(4, Math.min(100, (a.left / total) * 100)) : 0;
      return (<div className={'mrow' + (u.blocked ? ' blk' : '')} key={u.uid}>
        <div className="mwho">
          <span className="av">{initials(u.name)}</span>
          <div>
            <div className="mname"><b>{u.name}</b>{isAdmin && <span className="tag ok">Admin</span>}{u.blocked && <span className="tag bad" title={u.blockReason || ''}>Suspended</span>}</div>
            <div className="mute small">{u.email}</div>
            <div className="mute small mmeta">{u.createdMs ? <span>Joined {fdate(u.createdMs)}</span> : null}{u.ipCountry && <span>{flag(u.ipCountry)} {u.ipCountry}</span>}{u.lastSeenMs ? <span>Seen {fdate(u.lastSeenMs)}</span> : null}{(u.lastIp || u.signupIp) && <span title={`Sign-up IP: ${u.signupIp || '—'}`}>IP {u.lastIp || u.signupIp}</span>}</div>
            {d > 0 && <span className="tag bad" style={{ marginTop: 6 }} title="Other accounts used the same IP address">Same IP as {d} other{d > 1 ? 's' : ''}</span>}
          </div>
        </div>
        <div className="macc">
          {isAdmin ? <><span className="pp admin">Full access</span><span className="mute small">Admin account</span></> : <>
            <div><span className={'pp ' + (a.active ? a.plan : 'ended')}>{a.active ? planName(a.plan) : 'Ended'}</span> <span className="mute small">{VIA[a.via] || a.via}{ib && s.broker ? ` · ${s.broker} ${s.acct || ''}` : ''}</span></div>
            <div className="mute small">{a.via === 'free' ? <>No end date</> : a.active ? <>Until {fdate(a.endMs)} · <b style={{ color: 'var(--ink)' }}>{Math.ceil(a.left)} days left</b></> : <>Ended {fdate(s.endMs)}</>}</div>
            {a.active && a.via !== 'free' && <div className="mbarline"><i style={{ width: pctLeft + '%' }} className={a.left <= 3 ? 'low' : ''} /></div>}
            {ib && <form className="mlots" onSubmit={(e) => { e.preventDefault(); const v = +(lots[u.uid] ?? s.lots ?? 0); onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { 'sub.lots': v }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'lots', plan: s.plan, via: 'ib', days: v, by: meName, at: Date.now() }); }, 'Lots saved'); }}>
              <span className="mute small">Lots</span><input className="tiny" type="number" step="0.01" min="0" value={lots[u.uid] ?? String(s.lots || 0)} onChange={(e) => setLots({ ...lots, [u.uid]: e.target.value })} aria-label="Lots this cycle" /><span className="mute small">/ {n}</span><button className="btn sm">Save</button><span className={'tag ' + (ok ? 'ok' : 'bad')}>{ok ? 'On target' : 'Below target'}</span></form>}
          </>}
        </div>
        <div className="mact2">
          {ib && ok && !self && <button className="btn sm pri" onClick={() => doRenew(u)}>Renew {config.ib.days}d</button>}
          <button className="btn sm" onClick={() => setHist(u)}>History</button>
          {!self && <div className="mmenu">
            <button className="btn sm" aria-haspopup="menu" aria-expanded={menu === u.uid} onClick={() => setMenu(menu === u.uid ? null : u.uid)}>Manage <Ico k="chevd" /></button>
            {menu === u.uid && <div className="mdrop" role="menu">
              {!isAdmin && <><div className="mlab">Give access</div>{GRANTS.map(([pl, dd, l]) => <button key={l} role="menuitem" onClick={act(() => doGrant(u, pl, dd))}>{l}</button>)}
                {a.active && <button role="menuitem" className="dng" onClick={act(() => doEnd(u))}>End access now</button>}
                <div className="msep" /></>}
              {needsEmailOk(u) && <button role="menuitem" onClick={act(() => doVerify(u))}>Mark email verified</button>}
              <button role="menuitem" onClick={act(() => doRole(u))}>{isAdmin ? 'Remove admin rights' : 'Make admin'}</button>
              {!isAdmin && <><div className="msep" /><div className="mlab">Account</div><button role="menuitem" className={u.blocked ? '' : 'dng'} onClick={act(() => doBlock(u))}>{u.blocked ? 'Unsuspend account' : 'Suspend account'}</button>
                <button role="menuitem" className="dng" onClick={act(() => doDelete(u))}>Delete account permanently</button></>}
            </div>}
          </div>}
        </div>
      </div>);
    })}</div>}
    <p className="mute small" style={{ margin: '12px 0 0' }}>{list.length} of {users.length} members shown.</p>
    {hist && <MemberHistory u={hist} reqs={reqs.filter((r) => r.userId === hist.uid)} config={config} onClose={() => setHist(null)} />}
  </div>);
}

function MemberHistory({ u, reqs, config, onClose }: { u: Profile; reqs: Req[]; config: SiteConfig; onClose: () => void }) {
  const log = useAccessLog(u.uid);
  return (<Modal open onClose={onClose} title={`${u.name} — access history`}>
    <p className="mute small" style={{ marginTop: 0 }}>{u.email} · now: {access(u).active ? `${(config.plans.find((p) => p.id === access(u).plan) || { name: access(u).plan }).name} until ${fdate(access(u).endMs)}` : 'no active plan'}</p>
    <h4 style={{ margin: '10px 0 10px' }}>Timeline</h4>
    <AccessTimeline list={log} plans={config.plans} admin />
    <h4 style={{ margin: '18px 0 8px' }}>Recent logins</h4>
    <LoginList uid={u.uid} />
    <h4 style={{ margin: '18px 0 8px' }}>Requests</h4>
    {reqs.length ? <div className="tlist">{reqs.map((r) => <div key={r.id} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{r.type === 'pay' ? `${r.plan} · ${r.method}` : `${r.plan} via IB · ${r.broker} ${r.acct}`}</b><span className="mute small">{fdt(r.at)}{r.note ? ' · ' + r.note : ''}</span></span><span className={'tag ' + (r.status === 'approved' ? 'ok' : r.status === 'pending' ? '' : 'bad')}>{r.status}</span></div>)}</div> : <p className="empty">No requests.</p>}
  </Modal>);
}

function PlansEditor({ config, onAct }: { config: SiteConfig; onAct: (f: () => Promise<void>, m: string) => void }) {
  const [ps, setPs] = useState<Plan[]>(config.plans); useEffect(() => setPs(config.plans), [config.plans]);
  const up = (i: number, k: keyof Plan, v: any) => setPs(ps.map((p, j) => (j === i ? { ...p, [k]: v } : p)));
  const N: [keyof Plan, string][] = [['m', 'Monthly price ($)'], ['a', 'Annual price per month ($)'], ['trialDays', 'Trial days'], ['ibLots', 'IB lots per cycle (0 = off)'], ['accounts', 'Accounts (−1 = unlimited)'], ['ai', 'AI credits / month'], ['strategies', 'Strategies (−1 = unlimited)'], ['sessions', 'Backtest sessions (−1 = unlimited)'], ['runs', 'Automated runs / month'], ['invites', 'Mentor invites (−1 = unlimited)']];
  return (<form onSubmit={(e) => { e.preventDefault(); onAct(() => saveCfg({ ...config, plans: ps }), 'Plans saved'); }}>
    <div className="row3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>{ps.map((p, i) => (<div className="card" key={p.id}><h3>{p.name}<span className="mute small">id: {p.id}</span></h3>
      <div className="grid2"><label className="f">Name<input value={p.name} onChange={(e) => up(i, 'name', e.target.value)} /></label><label className="f">Tagline<input value={p.tag} onChange={(e) => up(i, 'tag', e.target.value)} /></label></div>
      <div className="grid2">{N.map(([k, l]) => <label className="f" key={k}>{l}<input type="number" step="any" value={p[k] as number} onChange={(e) => up(i, k, +e.target.value)} /></label>)}</div>
      <label className="f">Extra feature lines (one per line)<textarea value={p.extra} onChange={(e) => up(i, 'extra', e.target.value)} /></label>
      <div className="chips">{(['seconds', 'replay', 'priority', 'popular', 'hidden'] as const).map((k) => <label className="chip" key={k}><input type="checkbox" checked={!!p[k]} onChange={(e) => up(i, k, e.target.checked)} />{({ seconds: 'Seconds-speed', replay: 'Trade replay', priority: 'Priority support', popular: 'Most popular', hidden: 'Hidden' } as any)[k]}</label>)}</div>
    </div>))}</div>
    <button className="btn pri" style={{ marginTop: 14 }}>Save plans</button>
  </form>);
}

function PayEditor({ config, onAct }: { config: SiteConfig; onAct: (f: () => Promise<void>, m: string) => void }) {
  const [pay, setPay] = useState(config.pay); const [ib, setIb] = useState(config.ib); const [rf, setRf] = useState(config.ref);
  useEffect(() => { setPay(config.pay); setIb(config.ib); setRf(config.ref); }, [config.pay, config.ib, config.ref]);
  const rd = (v: string) => Math.max(1, Math.min(MAX_REF_DAYS, Math.round(+v) || 1));
  const um = (i: number, k: string, v: string) => setPay({ ...pay, methods: pay.methods.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  const ub = (i: number, k: string, v: string) => setIb({ ...ib, brokers: ib.brokers.map((b, j) => (j === i ? { ...b, [k]: v } : b)) });
  return (<form onSubmit={(e) => { e.preventDefault(); onAct(() => saveCfg({ ...config, pay, ib, ref: rf }), 'Payment, IB and referral settings saved'); }}>
    <div className="row even">
      <div className="card"><h3>Manual payment methods</h3>
        {pay.methods.map((m, i) => (<div key={i} className="payinfo" style={{ marginBottom: 10 }}>
          <div className="grid2"><label className="f">Name<input value={m.name} onChange={(e) => um(i, 'name', e.target.value)} /></label><label className="f">Currency<select value={m.cur} onChange={(e) => um(i, 'cur', e.target.value)}><option value="USD">USD / USDT</option><option value="BDT">BDT (taka)</option></select></label></div>
          <label className="f">Wallet / number / account<input value={m.acct} onChange={(e) => um(i, 'acct', e.target.value)} /></label>
          <label className="f">Note<textarea value={m.note} onChange={(e) => um(i, 'note', e.target.value)} /></label>
          <button type="button" className="btn sm dng" onClick={() => setPay({ ...pay, methods: pay.methods.filter((_, j) => j !== i) })}>Remove method</button></div>))}
        <button type="button" className="btn sm" onClick={() => setPay({ ...pay, methods: [...pay.methods, { name: 'Binance Pay', acct: '', note: 'Send USDT with Binance Pay to this Pay ID, then paste the order ID.', cur: 'USD' }] })}>+ Add method</button>
      </div>
      <div className="card"><h3>IB partner</h3>
        <label className="f">Cycle length (days)<input type="number" value={ib.days} onChange={(e) => setIb({ ...ib, days: +e.target.value })} /></label>
        {ib.brokers.map((b, i) => (<div key={i} className="payinfo" style={{ marginBottom: 10 }}>
          <div className="grid2"><label className="f">Broker<input value={b.name} onChange={(e) => ub(i, 'name', e.target.value)} /></label><label className="f">Partner code<input value={b.code} onChange={(e) => ub(i, 'code', e.target.value)} /></label></div>
          <label className="f">Partner sign-up link (https://…)<input value={b.link} onChange={(e) => ub(i, 'link', e.target.value)} /></label>
          <button type="button" className="btn sm dng" onClick={() => setIb({ ...ib, brokers: ib.brokers.filter((_, j) => j !== i) })}>Remove broker</button></div>))}
        <button type="button" className="btn sm" onClick={() => setIb({ ...ib, brokers: [...ib.brokers, { name: '', code: '', link: '' }] })}>+ Add broker</button>
      </div>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>Refer & earn</h3>
      <div className="grid2">
        <label className="f">New user with an invite link gets Pro for (days)<input type="number" min={1} max={MAX_REF_DAYS} step={1} value={rf.inviteDays} onChange={(e) => setRf({ ...rf, inviteDays: rd(e.target.value) })} /></label>
        <label className="f">Inviter gets per successful referral (days)<input type="number" min={1} max={MAX_REF_DAYS} step={1} value={rf.rewardDays} onChange={(e) => setRf({ ...rf, rewardDays: rd(e.target.value) })} /></label>
      </div>
      <p className="mute small" style={{ margin: 0 }}>1 to {MAX_REF_DAYS} days. A change applies to friends who join after you save; earlier referrals keep the days they were given. Website texts update automatically. In the announcement, write {'{invite}'} and {'{reward}'} to show these numbers.</p>
    </div>
    <button className="btn pri" style={{ marginTop: 14 }}>Save settings</button>
  </form>);
}

function SiteEditor({ config, onAct }: { config: SiteConfig; onAct: (f: () => Promise<void>, m: string) => void }) {
  const [c, setC] = useState(config.cms); const [signup, setSignup] = useState(config.allowSignup);
  useEffect(() => { setC(config.cms); setSignup(config.allowSignup); }, [config.cms, config.allowSignup]);
  const dv = (k: string, v: string) => setC({ ...c, dev: { ...c.dev, [k]: v } });
  return (<form onSubmit={(e) => { e.preventDefault(); onAct(() => saveCfg({ ...config, cms: c, allowSignup: signup }), 'Site content saved'); }}>
    <div className="row even">
      <div className="card"><h3>Home page</h3>
        <label className="f">Site name<input value={c.siteName} onChange={(e) => setC({ ...c, siteName: e.target.value })} /></label>
        <div className="chk"><input type="checkbox" id="ann" checked={c.announcement.on} onChange={(e) => setC({ ...c, announcement: { ...c.announcement, on: e.target.checked } })} /><label htmlFor="ann">Show announcement bar</label></div>
        <label className="f">Announcement<input value={c.announcement.text} onChange={(e) => setC({ ...c, announcement: { ...c.announcement, text: e.target.value } })} /></label>
        <label className="f">Headline<input value={c.hero.title} onChange={(e) => setC({ ...c, hero: { ...c.hero, title: e.target.value } })} /></label>
        <label className="f">Subheading<textarea value={c.hero.sub} onChange={(e) => setC({ ...c, hero: { ...c.hero, sub: e.target.value } })} /></label>
        <div className="grid2"><label className="f">Main button<input value={c.hero.cta} onChange={(e) => setC({ ...c, hero: { ...c.hero, cta: e.target.value } })} /></label><label className="f">Second button<input value={c.hero.cta2} onChange={(e) => setC({ ...c, hero: { ...c.hero, cta2: e.target.value } })} /></label></div>
        <label className="f">Footer text<input value={c.footer} onChange={(e) => setC({ ...c, footer: e.target.value })} /></label>
        <div className="chk"><input type="checkbox" id="su" checked={signup} onChange={(e) => setSignup(e.target.checked)} /><label htmlFor="su">Allow new sign-ups</label></div>
      </div>
      <div className="card"><h3>Developer info<span className="mute small">Shown on the Developer page</span></h3>
        {(['name', 'role', 'website', 'github', 'linkedin'] as const).map((k) => <label className="f" key={k}>{k[0].toUpperCase() + k.slice(1)}<input value={c.dev[k]} onChange={(e) => dv(k, e.target.value)} /></label>)}
        <label className="f">Bio<textarea value={c.dev.bio} onChange={(e) => dv('bio', e.target.value)} /></label>
      </div>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>Contributors wall<span className="mute small">Shown on the Developer page. Tick “Example” for placeholder cards.</span></h3>
      {(c.contributors || []).map((p, i) => { const up = (k: string, v: any) => setC({ ...c, contributors: c.contributors.map((x, j) => (j === i ? { ...x, [k]: v } : x)) }); return (
        <div key={i} className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))', alignItems: 'end', borderBottom: '1px dashed var(--line)', paddingBottom: 8, marginBottom: 8 }}>
          <label className="f">Name<input value={p.name} onChange={(e) => up('name', e.target.value)} /></label>
          <label className="f">GitHub username<input value={p.github} onChange={(e) => up('github', e.target.value)} placeholder="octocat" /></label>
          <label className="f">Area<input value={p.role} onChange={(e) => up('role', e.target.value)} placeholder="Broker import" /></label>
          <label className="f">What they built<input value={p.work} onChange={(e) => up('work', e.target.value)} /></label>
          <div className="chk" style={{ paddingBottom: 14 }}><input type="checkbox" id={'ex' + i} checked={!!p.example} onChange={(e) => up('example', e.target.checked)} /><label htmlFor={'ex' + i}>Example</label></div>
          <button type="button" className="btn sm dng" style={{ marginBottom: 14 }} onClick={() => setC({ ...c, contributors: c.contributors.filter((_, j) => j !== i) })}>Remove</button>
        </div>); })}
      <button type="button" className="btn sm" onClick={() => setC({ ...c, contributors: [{ name: '', github: '', role: '', work: '', example: false }, ...(c.contributors || [])] })}>+ Add contributor</button>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>FAQ</h3>
      {c.faq.map((f, i) => (<div key={i} className="grid2" style={{ alignItems: 'end' }}><label className="f">Question<input value={f.q} onChange={(e) => setC({ ...c, faq: c.faq.map((x, j) => (j === i ? { ...x, q: e.target.value } : x)) })} /></label>
        <label className="f">Answer<input value={f.a} onChange={(e) => setC({ ...c, faq: c.faq.map((x, j) => (j === i ? { ...x, a: e.target.value } : x)) })} /></label>
        <button type="button" className="btn sm dng" style={{ marginBottom: 14 }} onClick={() => setC({ ...c, faq: c.faq.filter((_, j) => j !== i) })}>Remove</button></div>))}
      <button type="button" className="btn sm" onClick={() => setC({ ...c, faq: [...c.faq, { q: '', a: '' }] })}>+ Add question</button>
    </div>
    <button className="btn pri" style={{ marginTop: 14 }}>Save site content</button>
  </form>);
}

function AdminSupport({ me, uid }: { me: string; uid: string }) {
  const { list, err } = useTickets(uid, true); const [open, setOpen] = useState<string | null>(null); const [f, setF] = useState<'active' | 'all' | 'closed'>('active');
  const cur = list.find((t) => t.id === open);
  if (cur) return <TicketThread t={cur} asAdmin me={me} onBack={() => setOpen(null)} />;
  const shown = list.filter((t) => (f === 'all' ? true : f === 'closed' ? t.status === 'closed' : t.status !== 'closed'));
  return (<div className="card"><h3>Support tickets<span className="mute small">{list.filter((t) => t.unreadAdmin).length} waiting for a reply</span></h3>
    <div className="chips" style={{ marginBottom: 12 }}>{([['active', 'Open & answered'], ['closed', 'Closed'], ['all', 'All']] as const).map(([k, l]) => <button key={k} className={'chip ' + (f === k ? 'on' : '')} onClick={() => setF(k)}>{l}</button>)}</div>
    {err && <p className="small neg">{err}. Publish the latest Firestore rules.</p>}
    {shown.length ? <div className="tlist">{shown.map((t) => (
      <button key={t.id} className={'trow ' + (t.unreadAdmin ? 'unread' : '')} onClick={() => setOpen(t.id)}>
        <span className="tsub"><b>{t.subject}</b><span className="mute small">{t.userName} · {t.userEmail} · {t.category} · {t.msgs.length} msg</span></span>
        <span className="mute small">{fdt(t.updatedAt)}</span>{t.unreadAdmin && <span className="tag bad">Needs reply</span>}<StatusTag s={t.status} /></button>))}</div>
      : <p className="empty">No tickets here.</p>}
  </div>);
}

function AdminRefs({ users, onAct }: { users: Profile[]; onAct: (f: () => Promise<void>, m: string) => void }) {
  const [list, setList] = useState<any[]>([]); const [err, setErr] = useState('');
  const load = useCallback(async () => { try { const s = await getDocs(collection(db, 'referrals')); const o: any[] = []; s.forEach((d) => o.push({ ...d.data(), id: d.id })); setList(o.sort((a, b) => b.at - a.at)); setErr(''); } catch (e: any) { setErr(e.message); } }, []);
  useEffect(() => { load(); }, [load]);
  const byId = (id: string) => users.find((u) => u.uid === id);
  const top: Record<string, number> = {}; list.forEach((r) => { if (r.qualifiedAt && !r.revoked) top[r.referrerUid] = (top[r.referrerUid] || 0) + 1; });
  const leaders = Object.entries(top).sort((a, b) => b[1] - a[1]).slice(0, 5);
  return (<div className="card"><h3>Referrals<span className="mute small">{list.length} sign-ups · {list.filter((r) => r.qualifiedAt && !r.revoked).length} successful</span></h3>
    {err && <p className="small neg">{err}. Publish the latest Firestore rules.</p>}
    {leaders.length > 0 && <p className="small">Top referrers: {leaders.map(([id, n]) => `${byId(id)?.name || id.slice(0, 6)} (${n})`).join(' · ')}</p>}
    {list.length ? <div className="scroll"><table className="stack"><thead><tr><th>Joined</th><th>New user</th><th>Invited by</th><th>Status</th><th>Check</th><th></th></tr></thead><tbody>{list.map((r) => {
      const ref = byId(r.referrerUid), me = byId(r.id), same = !!(r.ip && ref && [ref.signupIp, ref.lastIp].includes(r.ip));
      return (<tr key={r.id}><td data-l="Joined">{fdt(r.at)}</td><td data-l="New user"><b>{me?.name || r.refereeName}</b><br /><span className="mute small">{me?.email}</span></td>
        <td data-l="Invited by"><b>{ref?.name || '—'}</b><br /><span className="mute small">{ref?.email} · {r.code}</span></td>
        <td data-l="Status">{r.revoked ? <span className="tag bad">Revoked</span> : r.qualifiedAt ? <span className="tag ok">Successful</span> : <span className="tag">Waiting for first trade</span>}</td>
        <td data-l="Check">{same ? <span className="tag bad" title={r.ip}>Same IP as referrer — not counted</span> : <span className="mute small">{r.ip || '—'} {r.country}</span>}</td>
        <td>{r.revoked ? <button className="btn sm" onClick={() => onAct(async () => { await updateDoc(doc(db, 'referrals', r.id), { revoked: false }); await load(); }, 'Reward restored')}>Restore</button>
          : <button className="btn sm dng" onClick={() => { if (confirm('Revoke this referral reward?')) onAct(async () => { await updateDoc(doc(db, 'referrals', r.id), { revoked: true }); await load(); }, 'Referral revoked'); }}>Revoke</button>}</td></tr>);
    })}</tbody></table></div> : <p className="empty">No referrals yet.</p>}
  </div>);
}

type Login = { id: string; userId: string; email?: string; name?: string; kind?: string; ip?: string; country?: string; city?: string; ua?: string; device?: string; os?: string; browser?: string; at: number };
function UserLog({ users, onAct, me }: { users: Profile[]; onAct: (f: () => Promise<void>, m: string) => void; me: string }) {
  const [log, setLog] = useState<Login[]>([]); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const [kind, setKind] = useState('');
  const [ips, setIps] = useState<string[]>([]); const [newIp, setNewIp] = useState('');
  const load = useCallback(async () => {
    try {
      const [s, sec] = await Promise.all([getDocs(query(collection(db, 'loginLog'), orderBy('at', 'desc'), limit(1000))), getDocs(query(collection(db, 'config')))]);
      const o: Login[] = []; s.forEach((d) => o.push({ ...(d.data() as Login), id: d.id })); setLog(o);
      sec.forEach((d) => { if (d.id === 'security') setIps(((d.data() as any).ips || []) as string[]); }); setErr('');
    } catch (e: any) { setErr(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);
  const now = Date.now(), H = 3600000;
  const seen = (ms: number) => users.filter((u) => (u.lastSeenMs || 0) > now - ms).length;
  const newUsers = (ms: number) => users.filter((u) => (u.createdMs || 0) > now - ms).length;
  const byCountry: Record<string, Set<string>> = {}; users.forEach((u) => { const c = u.ipCountry || '??'; (byCountry[c] = byCountry[c] || new Set()).add(u.uid); });
  const countries = Object.entries(byCountry).map(([c, s]) => [c, s.size] as [string, number]).sort((a, b) => b[1] - a[1]);
  const devices: Record<string, number> = {}; users.forEach((u) => { const l = log.find((x) => x.userId === u.uid); const d = l ? (l.device || deviceOf(l.ua).device) : 'Unknown'; devices[d] = (devices[d] || 0) + 1; });
  const days = [...Array(14)].map((_, i) => { const d0 = new Date(); d0.setHours(0, 0, 0, 0); const a = d0.getTime() - (13 - i) * 24 * H, b = a + 24 * H; return { l: new Date(a).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), users: new Set(log.filter((x) => x.at >= a && x.at < b).map((x) => x.userId)).size, signups: users.filter((u) => (u.createdMs || 0) >= a && (u.createdMs || 0) < b).length }; });
  const peak = Math.max(1, ...days.map((d) => d.users + d.signups));
  const Q = q.trim().toLowerCase();
  const shown = log.filter((l) => (!kind || l.kind === kind) && (!Q || [l.email, l.name, l.ip, l.city, countryName(l.country)].join(' ').toLowerCase().includes(Q))).slice(0, 300);
  const saveIps = (next: string[], msg: string) => onAct(async () => { await setDoc(doc(db, 'config', 'security'), { ips: next, updatedAt: Date.now(), by: me }); setIps(next); }, msg);
  const userOf = (id: string) => users.find((u) => u.uid === id);
  return (<>
    {err && <div className="trialbar warn"><span>{err}. Publish the latest Firestore rules.</span></div>}
    <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      {([['Active now', seen(H), 'last hour'], ['Active today', seen(24 * H), 'last 24 hours'], ['Active this week', seen(7 * 24 * H), 'last 7 days'], ['Active this month', seen(30 * 24 * H), 'last 30 days'], ['New users', newUsers(7 * 24 * H), 'last 7 days'], ['Total users', users.length, `${countries.length} countries`]] as [string, number, string][]).map((k) => <div className="kpi" key={k[0]}><span>{k[0]}</span><b>{k[1]}</b><small>{k[2]}</small></div>)}
    </div>
    <div className="row even">
      <div className="card"><h3>Daily active users<span className="mute small">last 14 days · green = active, blue = new sign-ups</span></h3>
        <div className="dau">{days.map((d) => <div key={d.l} title={`${d.l}: ${d.users} active, ${d.signups} new`}><span className="bars"><i style={{ height: (d.users / peak) * 100 + '%' }} /><i className="nu" style={{ height: (d.signups / peak) * 100 + '%' }} /></span><small>{d.l.split(' ')[1]}</small></div>)}</div></div>
      <div className="card"><h3>Users by country</h3>
        {countries.slice(0, 10).map(([c, n]) => <div className="bd-r" key={c}><span className="bd-l">{flag(c)} {countryName(c)}</span><span className="bd-bar"><i className="pos" style={{ width: (n / users.length) * 100 + '%', marginLeft: 0 }} /></span><span className="bd-v">{n}</span></div>)}
        <p className="mute small" style={{ margin: '10px 0 0' }}>Devices: {Object.entries(devices).map(([d, n]) => `${d} ${n}`).join(' · ')}</p></div>
    </div>
    <div className="card" style={{ marginBottom: 14 }}><h3>IP protection<span className="mute small">Blocked IPs are signed out and cannot sign up. Use * for a range, e.g. 103.157.94.*</span></h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input value={newIp} onChange={(e) => setNewIp(e.target.value)} placeholder="IP address or prefix*" style={{ flex: '1 1 220px' }} />
        <button className="btn sm dng" onClick={() => { const v = newIp.trim(); if (!/^[0-9a-fA-F:.]+\*?$/.test(v)) { alert('Enter a valid IP, e.g. 1.2.3.4 or 1.2.3.*'); return; } if (!ips.includes(v)) saveIps([...ips, v], 'IP blocked'); setNewIp(''); }}>Block IP</button></div>
      <div className="chips" style={{ marginTop: 10 }}>{ips.length ? ips.map((ip) => <span className="tchip" key={ip}>{ip}<button aria-label={'Unblock ' + ip} onClick={() => { if (confirm('Unblock ' + ip + '?')) saveIps(ips.filter((x) => x !== ip), 'IP unblocked'); }}>×</button></span>) : <span className="mute small">No blocked IPs.</span>}</div>
    </div>
    <div className="card"><h3>Login history<span className="mute small">{log.length} records (latest 1,000)</span></h3>
      <div className="filters"><input type="search" placeholder="Search email, name, IP, city or country" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 240px' }} />
        <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Sign-ins and sign-ups</option><option value="signin">Sign-ins</option><option value="signup">Sign-ups</option></select>
        <button className="btn sm" onClick={load}>Refresh</button></div>
      {shown.length ? <div className="scroll"><table className="stack"><thead><tr><th>Time</th><th>User</th><th>Event</th><th>IP address</th><th>Location</th><th>Device</th><th></th></tr></thead><tbody>{shown.map((l) => {
        const d = l.device ? l : { ...l, ...deviceOf(l.ua) }, u = userOf(l.userId), blockedIp = ipBlocked(l.ip || '', ips);
        return (<tr key={l.id}><td data-l="Time">{fdt(l.at)}</td><td data-l="User"><b>{l.name || u?.name || '—'}</b>{(u as any)?.blocked && <> <span className="tag bad">Blocked</span></>}<br /><span className="mute small">{l.email || u?.email}</span></td>
          <td data-l="Event"><span className={'tag ' + (l.kind === 'signup' ? 'ok' : '')}>{l.kind === 'signup' ? 'Sign-up' : 'Sign-in'}</span></td>
          <td data-l="IP address"><span className="code">{l.ip || '—'}</span>{blockedIp && <> <span className="tag bad">Blocked</span></>}</td>
          <td data-l="Location">{flag(l.country)} {countryName(l.country)}{l.city ? <><br /><span className="mute small">{l.city}</span></> : null}</td>
          <td data-l="Device">{d.device} · {d.os}<br /><span className="mute small">{d.browser}</span></td>
          <td style={{ whiteSpace: 'nowrap' }}>{l.ip && !blockedIp && <button className="btn sm" onClick={() => { if (confirm(`Block IP ${l.ip}? Every account using it will be signed out.`)) saveIps([...ips, l.ip as string], 'IP blocked'); }}>Block IP</button>}{' '}
            {u && u.role !== 'admin' && <button className="btn sm dng" onClick={() => { const blocked = !(u as any).blocked; const reason = blocked ? prompt('Suspend this account? They will be signed out and cannot sign in or save data until you unsuspend. Reason (kept in history):') : ''; if (blocked && reason === null) return; onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { blocked, blockReason: reason || '' }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'role', reason: blocked ? 'Account blocked: ' + reason : 'Account unblocked', by: me, at: Date.now() }); }, blocked ? 'Account blocked' : 'Account unblocked'); }}>{(u as any).blocked ? 'Unblock user' : 'Block user'}</button>}</td></tr>);
      })}</tbody></table></div> : <p className="empty">No logins recorded yet. New sign-ins appear here from now on.</p>}
    </div>
  </>);
}

function LoginList({ uid }: { uid: string }) {
  const [l, setL] = useState<any[]>([]);
  useEffect(() => { getDocs(query(collection(db, 'users', uid, 'logins'), orderBy('at', 'desc'), limit(20))).then((s) => { const o: any[] = []; s.forEach((d) => o.push(d.data())); setL(o); }).catch(() => setL([])); }, [uid]);
  return l.length ? <div className="tlist">{l.map((x, i) => { const d = deviceOf(x.ua); return <div key={i} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{fdt(x.at)}</b><span className="mute small">{x.ip} · {flag(x.country)} {countryName(x.country)}{x.city ? ', ' + x.city : ''} · {d.device} {d.os} {d.browser}</span></span></div>; })}</div> : <p className="empty">No logins recorded.</p>;
}

/* Errors users hit in their browser (reported automatically). Grouped by message. */
// Plain-language names for errors we know, so the list reads at a glance.
const ERR_HINTS: [RegExp, string, string][] = [
  [/React error #418/, 'Page didn’t match between server and browser', 'React #418: something on the page (often a time or date, or a browser extension) looked different in the browser than in the server HTML.'],
  [/React error #(423|425)/, 'Page had to be redrawn in the browser', 'React hydration problem, usually follows #418.'],
  [/reCAPTCHA/i, 'reCAPTCHA (App Check) problem', 'The anti-bot check could not start or timed out. Usually the network, an ad blocker, or the page being redrawn.'],
  [/is not a function/, 'Code error: called something that isn’t a function', 'If the stack mentions webpack, it is old page code after a new deploy; the app now reloads once by itself.'],
  [/Cannot read properties of (null|undefined)/, 'Code error: something was missing', 'The code expected an element or value that was not there (often after leaving a page quickly).'],
  [/ChunkLoadError|Loading chunk/i, 'Old page code after a deploy', 'The tab was opened before a new version went live; the app now reloads once by itself.'],
];
const ago = (t: number) => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const CUR_V = process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'dev';

function AdminErrors() {
  const toast = useToast(); const [list, setList] = useState<ErrorRec[] | null>(null); const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState(''), [f, setF] = useState<'all' | 'day' | 'users'>('all');
  const load = useCallback(async () => {
    try { const r = await getDocs(query(collection(db, 'errorLog'), orderBy('at', 'desc'), limit(300))); setList(r.docs.map((d) => ({ ...(d.data() as ErrorRec), id: d.id }))); }
    catch (e: any) { setList([]); toast('Could not load errors: ' + (e?.code || e?.message || e)); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);
  if (!list) return <div className="card"><p className="mute">Loading errors…</p></div>;
  const groups = Object.values(list.reduce((m, e) => { (m[e.msg] ||= { msg: e.msg, items: [] as ErrorRec[] }).items.push(e); return m; }, {} as Record<string, { msg: string; items: ErrorRec[] }>));
  const day = list.filter((e) => e.at > Date.now() - DAY).length, users = new Set(list.filter((e) => e.uid).map((e) => e.uid)).size;
  const clear = async (items: ErrorRec[]) => { await Promise.all(items.map((e) => deleteDoc(doc(db, 'errorLog', e.id as string)).catch(() => {}))); toast(`Removed ${items.length} error${items.length === 1 ? '' : 's'}`); load(); };
  const shown = groups.filter((g) => (f !== 'day' || g.items[0].at > Date.now() - DAY) && (f !== 'users' || g.items.some((e) => e.uid))
    && (!q || (g.msg + ' ' + g.items.map((e) => e.url).join(' ')).toLowerCase().includes(q.toLowerCase()))).sort((a, b) => b.items[0].at - a.items[0].at);
  return (<>
    <div className="kpis" style={{ marginBottom: 14 }}>
      <div className="kpi"><span>Last 24 hours</span><b>{day}</b><small>errors reported</small></div>
      <div className="kpi"><span>Different errors</span><b>{groups.length}</b><small>in the last {list.length} reports</small></div>
      <div className="kpi"><span>Users affected</span><b>{users}</b><small>signed-in users</small></div>
    </div>
    <div className="card errs">
      <div className="errbar">
        <h3 style={{ margin: 0 }}>Errors</h3>
        <input className="errq" placeholder="Search message or page" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="seg">{([['all', 'All'], ['day', 'Last 24 h'], ['users', 'Signed-in users']] as const).map(([k, n]) => <button key={k} className={f === k ? 'on' : ''} onClick={() => setF(k)}>{n}</button>)}</span>
        <span className="errbtns"><button className="btn sm" onClick={load}>Refresh</button>{list.length > 0 && <button className="btn sm" onClick={() => { if (confirm('Remove all ' + list.length + ' error reports?')) clear(list); }}>Clear all</button>}</span>
      </div>
      {!groups.length ? <p className="empty">No errors reported. When a user’s browser hits an error, it shows up here automatically.</p> : !shown.length ? <p className="empty">No errors match.</p> :
      <div className="errlist">{shown.map((g) => {
        const last = g.items[0], first = g.items[g.items.length - 1], hint = ERR_HINTS.find(([r]) => r.test(g.msg)), pages = [...new Set(g.items.map((e) => e.url))];
        const vers = [...new Set(g.items.map((e) => e.v))], dev = deviceOf(last.ua), uids = new Set(g.items.filter((e) => e.uid).map((e) => e.uid)).size, old = last.v !== CUR_V && CUR_V !== 'dev';
        return (<div key={g.msg} className={'errc' + (open === g.msg ? ' open' : '')}>
          <div className="errn"><b>{g.items.length}</b><span>{g.items.length === 1 ? 'time' : 'times'}</span></div>
          <div className="errm">
            <div className="errt"><b>{hint ? hint[1] : g.msg}</b>{old && <span className="errtag" title={`Last seen on version ${last.v}; the site now runs ${CUR_V}`}>Old version</span>}</div>
            {hint && <div className="errraw" title={g.msg}>{g.msg}</div>}
            <div className="errmeta">Last {ago(last.at)}{g.items.length > 1 && <> · first {ago(first.at)}</>} · {dev.browser} on {dev.os}{uids > 0 && <> · {uids} user{uids > 1 ? 's' : ''}</>}</div>
            <div className="errpages">{pages.slice(0, 4).map((u) => <code key={u}>{u}</code>)}{pages.length > 4 && <span className="mute small">+{pages.length - 4} more</span>}</div>
            {open === g.msg && <div className="errdet">
              {hint && <p className="mute small" style={{ margin: '0 0 8px' }}>{hint[2]}</p>}
              <div className="mute small">Versions {vers.join(', ')} · source {last.where} · {fdt(new Date(last.at).toISOString())}</div>
              <pre>{last.stack || 'No stack trace'}</pre>
            </div>}
          </div>
          <div className="erract"><button className="btn sm" onClick={() => setOpen(open === g.msg ? null : g.msg)}>{open === g.msg ? 'Hide' : 'Details'}</button><button className="btn sm" onClick={() => clear(g.items)}>Mark fixed</button></div>
        </div>);
      })}</div>}
    </div>
  </>);
}

/* Download a backup of everything an admin can read. */
function AdminBackup({ users, config }: { users: Profile[]; config: SiteConfig }) {
  const toast = useToast(); const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const out: Record<string, unknown> = { exportedAt: new Date().toISOString(), config, users };
      for (const c of ['requests', 'refcodes', 'referrals', 'accessLog', 'loginLog', 'tickets', 'errorLog']) {
        try { const q = await getDocs(collection(db, c)); out[c] = q.docs.map((d) => ({ id: d.id, ...d.data() })); } catch { out[c] = 'not readable'; }
      }
      downloadJSON(out, `tradelogview-admin-backup-${new Date().toISOString().slice(0, 10)}.json`); toast('Backup downloaded');
    } finally { setBusy(false); }
  };
  return (<div className="card"><h3>Backup</h3>
    <p className="mute" style={{ marginTop: 0 }}>Download site settings, members, requests, referrals, access history, login log, support tickets and error log as one JSON file. Keep it somewhere safe, like Google Drive. Do this once a week.</p>
    <button className="btn pri" onClick={run} disabled={busy}>{busy ? 'Preparing…' : 'Download admin backup'}</button>
    <p className="mute small">Users’ trades and journals are private to each user, so they are not in this file. Each user can download their own data from Account → Download my data. A full automatic database backup needs Firebase’s paid Blaze plan.</p>
  </div>);
}
