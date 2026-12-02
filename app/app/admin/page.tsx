'use client';
import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDocs, setDoc, updateDoc, query, orderBy, limit } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useApp, clean } from '@/lib/store';
import { access, Profile, SiteConfig, Sub, Plan, VIA } from '@/lib/plans';
import { DAY, fdate, fdt, money } from '@/lib/format';
import { useToast } from '@/components/ui';
import { useTickets } from '@/lib/tickets';
import { TicketThread, StatusTag } from '@/components/tickets';

type Req = { id: string; userId: string; userEmail?: string; userName?: string; type: 'pay' | 'ib'; plan: string; cycle?: string; usd?: number; amount?: string; method?: string; sender?: string; txn?: string; broker?: string; acct?: string; email?: string; status: string; note?: string; at: number };
const TABS = [['req', 'Requests'], ['support', 'Support'], ['refs', 'Referrals'], ['members', 'Members'], ['plans', 'Plans'], ['pay', 'Payment & IB'], ['site', 'Site content']] as const;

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

  const approve = (r: Req) => act(async () => {
    const u = byId(r.userId); if (!u) throw new Error('User not found');
    const sub = r.type === 'pay' ? grant(u, r.plan, 'paid', r.cycle === 'annual' ? 365 : 30) : grant(u, r.plan, 'ib', config.ib.days, { broker: r.broker, acct: r.acct });
    await setSub(u.uid, sub); await updateDoc(doc(db, 'requests', r.id), { status: 'approved', doneAt: Date.now() });
  }, `Approved. ${pn(r.plan)} is on.`);
  const reject = (r: Req) => { const note = prompt('Reason shown to the user (optional)') ?? ''; act(async () => { await updateDoc(doc(db, 'requests', r.id), { status: 'rejected', note, doneAt: Date.now() }); }, 'Request rejected'); };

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
          <td data-l="Status" className="n" style={{ whiteSpace: 'nowrap' }}>{r.status === 'pending' ? <><button className="btn sm pri" onClick={() => approve(r)}>Approve</button> <button className="btn sm dng" onClick={() => reject(r)}>Reject</button></> : <span className={'tag ' + (r.status === 'approved' ? 'ok' : 'bad')}>{r.status}</span>}</td></tr>))}</tbody></table></div>
        : <p className="empty">No requests yet.</p>}</div>}

    {tab === 'refs' && <AdminRefs users={users} onAct={act} />}
    {tab === 'support' && <AdminSupport me={profile.name} uid={profile.uid} />}
    {tab === 'members' && <Members users={users} config={config} onAct={act} me={profile.uid} />}
    {tab === 'plans' && <PlansEditor config={config} onAct={act} />}
    {tab === 'pay' && <PayEditor config={config} onAct={act} />}
    {tab === 'site' && <SiteEditor config={config} onAct={act} />}
  </>);
}

const saveCfg = (c: SiteConfig) => setDoc(doc(db, 'config', 'site'), clean(c));

function Members({ users, config, onAct, me }: { users: Profile[]; config: SiteConfig; onAct: (f: () => Promise<void>, m: string) => void; me: string }) {
  const [q, setQ] = useState(''); const [lots, setLots] = useState<Record<string, string>>({});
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
        <td data-l="Ends">{u.role === 'admin' ? '—' : <>{fdate(s.endMs)}<br /><span className="mute small">{a.active ? Math.ceil(a.left) + ' days left' : 'Ended'}</span></>}</td>
        <td data-l="IB lots">{ib ? <form onSubmit={(e) => { e.preventDefault(); const v = +(lots[u.uid] ?? s.lots ?? 0); onAct(() => updateDoc(doc(db, 'users', u.uid), { 'sub.lots': v }), 'Lots saved'); }} style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <input className="tiny" type="number" step="0.01" min="0" value={lots[u.uid] ?? String(s.lots || 0)} onChange={(e) => setLots({ ...lots, [u.uid]: e.target.value })} aria-label="Lots this cycle" style={{ width: 90 }} /><button className="btn sm">Save</button>
          <span className={'tag ' + (ok ? 'ok' : 'bad')}>{ok ? 'On target' : `Target ${n}`}</span></form> : <span className="mute">—</span>}</td>
        <td data-l="Actions" style={{ whiteSpace: 'nowrap' }}>{u.uid !== me && <>
          {ib && <button className="btn sm pri" disabled={!ok} onClick={() => onAct(() => updateDoc(doc(db, 'users', u.uid), { sub: clean({ ...s, startMs: Math.max(Date.now(), s.endMs), endMs: Math.max(Date.now(), s.endMs) + config.ib.days * DAY, lots: 0, renewals: (s.renewals || 0) + 1 }) }), 'Renewed')}>Renew {config.ib.days}d</button>}{' '}
          <select aria-label="Grant plan" value="" onChange={(e) => { const [plan, days] = e.target.value.split(':'); if (!plan) return; onAct(() => updateDoc(doc(db, 'users', u.uid), { sub: grant(u, plan, plan === 'free' ? 'trial' : 'admin', +days) }), 'Access updated'); }} style={{ width: 'auto' }}>
            <option value="">Grant…</option><option value="free:7">Trial +7 days</option><option value="pro:30">Pro 30 days</option><option value="pro:365">Pro 1 year</option><option value="ultra:30">Ultra 30 days</option><option value="ultra:365">Ultra 1 year</option><option value="ultra:36500">Ultra lifetime (contributor)</option></select>{' '}
          <button className="btn sm dng" onClick={() => { if (confirm('End access now?')) onAct(() => updateDoc(doc(db, 'users', u.uid), { 'sub.endMs': Date.now() - 1000 }), 'Access ended'); }}>End</button>{' '}
          <button className="btn sm" onClick={() => { if (confirm(u.role === 'admin' ? 'Remove admin rights?' : 'Make this user an admin? They will be able to manage everything.')) onAct(() => updateDoc(doc(db, 'users', u.uid), { role: u.role === 'admin' ? 'user' : 'admin' }), 'Role updated'); }}>{u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button>
        </>}</td></tr>);
    })}</tbody></table></div></div>);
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
