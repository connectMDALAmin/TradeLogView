'use client';
import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc, updateDoc, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useApp, clean } from '@/lib/store';
import { access, Profile, SiteConfig, Sub, Plan, VIA } from '@/lib/plans';
import { DAY, fdate, fdt, money } from '@/lib/format';
import { useToast } from '@/components/ui';
import { useTickets } from '@/lib/tickets';
import { logAccess, useAccessLog } from '@/lib/history';
import { AccessTimeline } from '@/components/history';
import { Modal } from '@/components/ui';
import { flag, countryName, deviceOf, ipBlocked } from '@/lib/security';
import { TicketThread, StatusTag } from '@/components/tickets';

type Req = { id: string; userId: string; userEmail?: string; userName?: string; type: 'pay' | 'ib'; plan: string; cycle?: string; usd?: number; amount?: string; method?: string; sender?: string; txn?: string; broker?: string; acct?: string; email?: string; status: string; note?: string; at: number };
const TABS = [['req', 'Requests'], ['support', 'Support'], ['refs', 'Referrals'], ['log', 'User log'], ['members', 'Members'], ['plans', 'Plans'], ['pay', 'Payment & IB'], ['site', 'Site content']] as const;

function grant(u: Profile, plan: string, via: Sub['via'], days: number, extra: Partial<Sub> = {}): Sub {
  const a = access(u), n = Date.now(), keep = u.sub || ({} as Sub);
  const base = a.active && a.plan === plan && a.via === via ? keep.endMs : n;
  return clean({ plan, via, startMs: n, endMs: base + days * DAY, lots: via === 'ib' && keep.via === 'ib' ? keep.lots || 0 : 0, broker: keep.broker || '', acct: keep.acct || '', renewals: keep.renewals || 0, ...extra });
}

export default function Admin() {
  const { config, profile, demo } = useApp(); const toast = useToast();
  const [tab, setTab] = useState<string>('req'); const [users, setUsers] = useState<Profile[]>([]); const [reqs, setReqs] = useState<Req[]>([]); const [err, setErr] = useState('');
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
  const kp: [string, number | string, string][] = [
    ['Users', users.length, `${mem.filter((x) => x.a.active).length} with access`], ['Active Pro', mem.filter((x) => x.a.active && x.a.plan === 'pro').length, 'Paid, IB or admin'],
    ['Active Ultra', mem.filter((x) => x.a.active && x.a.plan === 'ultra').length, 'Paid, IB or admin'], ['IB members', mem.filter((x) => x.a.active && x.a.via === 'ib').length, 'Through the partner'],
    ['Trials', mem.filter((x) => x.a.active && x.a.via === 'trial').length, mem.filter((x) => !x.a.active).length + ' ended'], ['Pending', pend.length, 'Waiting for you'],
  ];

  return (<>
    {demo && <div className="trialbar"><span>The admin panel works only with a real admin account.</span></div>}
    {err && <div className="trialbar warn"><span>{err}</span></div>}
    <div className="kpis">{kp.map((k) => <div className="kpi" key={k[0]}><span>{k[0]}</span><b>{k[1]}</b><small>{k[2]}</small></div>)}</div>
    <div className="tabs" role="tablist" style={{ margin: '4px 0 14px' }}>{TABS.map((x) => <button key={x[0]} role="tab" aria-selected={tab === x[0]} className={tab === x[0] ? 'on' : ''} onClick={() => setTab(x[0])}>{x[1]}{x[0] === 'req' && pend.length ? ` (${pend.length})` : ''}</button>)}</div>

    {tab === 'req' && <div className="card"><h3>Requests<span className="mute small">Check the payment or the IB report, then approve</span></h3>
      {reqs.length ? <div className="scroll"><table className="stack"><thead><tr><th>Requested</th><th>User</th><th>Type</th><th>Plan</th><th>Details</th><th>Status</th></tr></thead><tbody>{reqs.map((r) => (
        <tr key={r.id}><td data-l="Requested">{fdt(r.at)}</td><td data-l="User"><b>{r.userName || byId(r.userId)?.name || '—'}</b><br /><span className="mute small">{r.userEmail}</span></td>
          <td data-l="Type"><span className="tag">{r.type === 'pay' ? 'Manual payment' : 'IB claim'}</span></td><td data-l="Plan">{pn(r.plan)}{r.type === 'pay' ? ' · ' + r.cycle : ''}</td>
          <td data-l="Details" className="small">{r.type === 'pay' ? <>{r.method} · from {r.sender}<br />Txn <b style={{ overflowWrap: 'anywhere' }}>{r.txn}</b> · {r.amount} ({money(r.usd || 0, 0)})</> : <>{r.broker} · account <b>{r.acct}</b><br />{r.email}</>}</td>
          <td data-l="Status" className="n" style={{ whiteSpace: 'nowrap' }}>{r.status === 'pending' ? <><button className="btn sm pri" onClick={() => approve(r)}>Approve</button> <button className="btn sm dng" onClick={() => reject(r)}>Reject</button></>
            : <><span className={'tag ' + (r.status === 'approved' ? 'ok' : 'bad')}>{r.status}</span>{r.status === 'approved' && <> <button className="btn sm dng" onClick={() => cancelApproval(r)}>Cancel approval</button></>}{r.note && <><br /><span className="mute small" style={{ whiteSpace: 'normal' }}>{r.note}</span></>}</>}</td></tr>))}</tbody></table></div>
        : <p className="empty">No requests yet.</p>}</div>}

    {tab === 'log' && <UserLog users={users} onAct={act} me={me} />}
    {tab === 'refs' && <AdminRefs users={users} onAct={act} />}
    {tab === 'support' && <AdminSupport me={profile.name} uid={profile.uid} />}
    {tab === 'members' && <Members users={users} config={config} onAct={act} me={profile.uid} meName={me} reqs={reqs} />}
    {tab === 'plans' && <PlansEditor config={config} onAct={act} />}
    {tab === 'pay' && <PayEditor config={config} onAct={act} />}
    {tab === 'site' && <SiteEditor config={config} onAct={act} />}
  </>);
}

const saveCfg = (c: SiteConfig) => setDoc(doc(db, 'config', 'site'), clean(c));

function Members({ users, config, onAct, me, meName, reqs }: { users: Profile[]; config: SiteConfig; onAct: (f: () => Promise<void>, m: string) => void; me: string; meName: string; reqs: Req[] }) {
  const [q, setQ] = useState(''); const [lots, setLots] = useState<Record<string, string>>({}); const [hist, setHist] = useState<Profile | null>(null);
  /** When a paid/IB plan is replaced or ended, the request that gave it is marked cancelled. */
  const closeReq = async (u: Profile, reason: string) => {
    const s = u.sub; if (!s || !['paid', 'ib'].includes(s.via) || s.endMs < Date.now()) return undefined;
    const r = reqs.find((x) => x.userId === u.uid && x.status === 'approved' && x.plan === s.plan && (x.type === 'pay' ? 'paid' : 'ib') === s.via);
    if (r) await updateDoc(doc(db, 'requests', r.id), { status: 'cancelled', note: reason, cancelledAt: Date.now() });
    return r?.id;
  };
  const ask = (msg: string) => { const x = prompt(msg); return x === null ? null : x.trim(); };
  const list = users.filter((u) => !q || (u.name + ' ' + u.email + ' ' + (u.lastIp || '') + ' ' + (u.signupIp || '')).toLowerCase().includes(q.toLowerCase()));
  const need = (u: Profile) => (config.plans.find((p) => p.id === u.sub?.plan) || ({} as Plan)).ibLots || 0;
  const ipCount: Record<string, Set<string>> = {}; users.forEach((u) => [u.lastIp, u.signupIp].filter(Boolean).forEach((ip) => (ipCount[ip as string] = ipCount[ip as string] || new Set()).add(u.uid)));
  const dupIp = (u: Profile) => { const o = new Set<string>(); [u.lastIp, u.signupIp].filter(Boolean).forEach((ip) => ipCount[ip as string]?.forEach((x) => x !== u.uid && o.add(x))); return o.size; };
  return (<div className="card">
    <div className="filters"><input type="search" placeholder="Search name, email or IP" value={q} onChange={(e) => setQ(e.target.value)} style={{ flex: '1 1 220px' }} /><span className="mute small">{list.length} users</span></div>
    <div className="scroll"><table className="stack"><thead><tr><th>User</th><th>Access</th><th>Ends</th><th>IB lots</th><th>Actions</th></tr></thead><tbody>{list.map((u) => {
      const a = access(u), s = u.sub || ({} as Sub), ib = s.via === 'ib', n = need(u), ok = (s.lots || 0) >= n;
      return (<tr key={u.uid}>
        <td data-l="User"><b>{u.name}</b>{u.role === 'admin' && <> <span className="tag ok">Admin</span></>}<br /><span className="mute small">{u.email}</span>{u.createdMs ? <><br /><span className="mute small">Joined {fdate(u.createdMs)}</span></> : null}
          {(u.lastIp || u.signupIp) && <><br /><span className="mute small" title={`Sign-up IP: ${u.signupIp || '—'}`}>IP {u.lastIp || u.signupIp}{u.ipCountry ? ' · ' + u.ipCountry : ''}{u.lastSeenMs ? ' · seen ' + fdate(u.lastSeenMs) : ''}</span></>}
          {dupIp(u) > 0 && <><br /><span className="tag bad" title="Other accounts used the same IP address">Same IP as {dupIp(u)} other{dupIp(u) > 1 ? 's' : ''}</span></>}</td>
        <td data-l="Access">{u.role === 'admin' ? 'Full' : <><span className={'tag ' + (a.active ? 'ok' : 'bad')}>{(config.plans.find((p) => p.id === s.plan) || { name: s.plan }).name}</span> <span className="mute small">{VIA[s.via] || s.via}</span>{ib && <><br /><span className="mute small">{s.broker} {s.acct}</span></>}</>}</td>
        <td data-l="Ends" style={{ whiteSpace: 'nowrap' }}>{u.role === 'admin' ? '—' : <>{fdate(s.endMs)}<br /><span className="mute small">{a.active ? Math.ceil(a.left) + ' days left' : 'Ended'}</span></>}</td>
        <td data-l="IB lots">{ib ? <form onSubmit={(e) => { e.preventDefault(); const v = +(lots[u.uid] ?? s.lots ?? 0); onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { 'sub.lots': v }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'lots', plan: s.plan, via: 'ib', days: v, by: meName, at: Date.now() }); }, 'Lots saved'); }} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input className="tiny" type="number" step="0.01" min="0" value={lots[u.uid] ?? String(s.lots || 0)} onChange={(e) => setLots({ ...lots, [u.uid]: e.target.value })} aria-label="Lots this cycle" style={{ width: 90 }} /><button className="btn sm">Save</button>
          <span className={'tag ' + (ok ? 'ok' : 'bad')}>{ok ? 'On target' : `Target ${n}`}</span></form> : <span className="mute">—</span>}</td>
        <td data-l="Actions"><div className="mact"><button className="btn sm" onClick={() => setHist(u)}>History</button>{u.uid !== me && <>
          {ib && <button className="btn sm pri" disabled={!ok} onClick={() => onAct(async () => { const n = Date.now(), end = Math.max(n, s.endMs) + config.ib.days * DAY; await updateDoc(doc(db, 'users', u.uid), { sub: clean({ ...s, startMs: Math.max(n, s.endMs), endMs: end, lots: 0, renewals: (s.renewals || 0) + 1 }) }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'renewed', plan: s.plan, via: 'ib', toEndMs: end, fromEndMs: s.endMs, reason: `Lot target met (${s.lots || 0} lots)`, by: meName, at: n }); }, 'Renewed')}>Renew {config.ib.days}d</button>}{' '}
          <select aria-label="Grant plan" value="" onChange={(e) => {
            const [plan, days] = e.target.value.split(':'); if (!plan) return;
            const reason = ask(`Reason for this change (shown to the user)${s.via === 'paid' || s.via === 'ib' ? ' — this replaces their current ' + s.via + ' plan' : ''}:`); if (reason === null) return;
            onAct(async () => { const sub = grant(u, plan, plan === 'free' ? 'trial' : 'admin', +days); const rid = await closeReq(u, reason || 'Replaced by admin'); await updateDoc(doc(db, 'users', u.uid), { sub });
              await logAccess({ userId: u.uid, userEmail: u.email, action: 'granted', plan, via: sub.via, days: +days, toEndMs: sub.endMs, fromPlan: a.active ? s.plan : undefined, fromEndMs: a.active ? s.endMs : undefined, reason, requestId: rid, by: meName, at: Date.now() }); }, 'Access updated'); }} style={{ width: 'auto' }}>
            <option value="">Grant…</option><option value="free:7">Trial +7 days</option><option value="pro:30">Pro 30 days</option><option value="pro:365">Pro 1 year</option><option value="ultra:30">Ultra 30 days</option><option value="ultra:365">Ultra 1 year</option><option value="ultra:36500">Ultra lifetime (contributor)</option></select>{' '}
          <button className="btn sm dng" onClick={() => { const reason = ask('End access now? Write the reason (the user will see it):'); if (reason === null) return; if (!reason) { alert('Please write a reason.'); return; }
            onAct(async () => { const n = Date.now(); const rid = await closeReq(u, reason); await updateDoc(doc(db, 'users', u.uid), { 'sub.endMs': n - 1000 });
              await logAccess({ userId: u.uid, userEmail: u.email, action: 'ended', plan: s.plan, via: s.via, toEndMs: n - 1000, fromEndMs: s.endMs, fromPlan: s.plan, reason, requestId: rid, by: meName, at: n }); }, 'Access ended'); }}>End</button>{' '}
          <button className="btn sm" onClick={() => { if (confirm(u.role === 'admin' ? 'Remove admin rights?' : 'Make this user an admin? They will be able to manage everything.')) onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { role: u.role === 'admin' ? 'user' : 'admin' }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'role', reason: u.role === 'admin' ? 'Admin rights removed' : 'Made admin', by: meName, at: Date.now() }); }, 'Role updated'); }}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
        </>}</div></td></tr>);
    })}</tbody></table></div>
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
  const [pay, setPay] = useState(config.pay); const [ib, setIb] = useState(config.ib);
  useEffect(() => { setPay(config.pay); setIb(config.ib); }, [config.pay, config.ib]);
  const um = (i: number, k: string, v: string) => setPay({ ...pay, methods: pay.methods.map((m, j) => (j === i ? { ...m, [k]: v } : m)) });
  const ub = (i: number, k: string, v: string) => setIb({ ...ib, brokers: ib.brokers.map((b, j) => (j === i ? { ...b, [k]: v } : b)) });
  return (<form onSubmit={(e) => { e.preventDefault(); onAct(() => saveCfg({ ...config, pay, ib }), 'Payment and IB settings saved'); }}>
    <div className="row even">
      <div className="card"><h3>Manual payment methods</h3>
        <label className="f">Taka rate (BDT per 1 USD) — used only for Bangladesh methods<input type="number" step="any" value={pay.rate} onChange={(e) => setPay({ ...pay, rate: +e.target.value })} /></label>
        {pay.methods.map((m, i) => (<div key={i} className="payinfo" style={{ marginBottom: 10 }}>
          <div className="grid2"><label className="f">Name<input value={m.name} onChange={(e) => um(i, 'name', e.target.value)} /></label><label className="f">Currency<select value={m.cur} onChange={(e) => um(i, 'cur', e.target.value)}><option value="USD">USD / USDT</option><option value="BDT">BDT (taka)</option></select></label></div>
          <label className="f">Wallet / number / account<input value={m.acct} onChange={(e) => um(i, 'acct', e.target.value)} /></label>
          <label className="f">Note<textarea value={m.note} onChange={(e) => um(i, 'note', e.target.value)} /></label>
          <button type="button" className="btn sm dng" onClick={() => setPay({ ...pay, methods: pay.methods.filter((_, j) => j !== i) })}>Remove method</button></div>))}
        <button type="button" className="btn sm" onClick={() => setPay({ ...pay, methods: [...pay.methods, { name: 'Bank transfer (Bangladesh)', acct: '', note: '', cur: 'BDT' }] })}>+ Add method</button>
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
            {u && u.role !== 'admin' && <button className="btn sm dng" onClick={() => { const blocked = !(u as any).blocked; const reason = blocked ? prompt('Block this account? Reason (kept in history):') : ''; if (blocked && reason === null) return; onAct(async () => { await updateDoc(doc(db, 'users', u.uid), { blocked, blockReason: reason || '' }); await logAccess({ userId: u.uid, userEmail: u.email, action: 'role', reason: blocked ? 'Account blocked: ' + reason : 'Account unblocked', by: me, at: Date.now() }); }, blocked ? 'Account blocked' : 'Account unblocked'); }}>{(u as any).blocked ? 'Unblock user' : 'Block user'}</button>}</td></tr>);
      })}</tbody></table></div> : <p className="empty">No logins recorded yet. New sign-ins appear here from now on.</p>}
    </div>
  </>);
}

function LoginList({ uid }: { uid: string }) {
  const [l, setL] = useState<any[]>([]);
  useEffect(() => { getDocs(query(collection(db, 'users', uid, 'logins'), orderBy('at', 'desc'), limit(20))).then((s) => { const o: any[] = []; s.forEach((d) => o.push(d.data())); setL(o); }).catch(() => setL([])); }, [uid]);
  return l.length ? <div className="tlist">{l.map((x, i) => { const d = deviceOf(x.ua); return <div key={i} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{fdt(x.at)}</b><span className="mute small">{x.ip} · {flag(x.country)} {countryName(x.country)}{x.city ? ', ' + x.city : ''} · {d.device} {d.os} {d.browser}</span></span></div>; })}</div> : <p className="empty">No logins recorded.</p>;
}
