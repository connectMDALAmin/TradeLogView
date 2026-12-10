'use client';
// Admin → Billing: payment and IB requests, payment history and coupon codes.
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, deleteDoc, doc, getDocs, increment, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { access } from '@/lib/plans';
import { fdate, fdt, money } from '@/lib/format';
import { logAccess } from '@/lib/history';
import { useAdmin } from './shell';
import { grant, Req } from './core';
import { downloadCsv } from './users';

const atMs = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) || 0 : 0);

export function Requests() {
  const a = useAdmin(); const [f, setF] = useState<'pending' | 'all' | 'approved' | 'rejected'>('pending');
  const byId = (id: string) => a.users.find((u) => u.uid === id);
  const pn = (id: string) => (a.config.plans.find((p) => p.id === id) || { name: id }).name;
  const billing = a.can('billing');
  const approve = (r: Req) => a.act(async () => {
    const u = byId(r.userId); if (!u) throw new Error('User not found');
    const sub = r.type === 'pay' ? grant(u, r.plan, 'paid', r.cycle === 'annual' ? 365 : 30) : grant(u, r.plan, 'ib', a.config.ib.days, { broker: r.broker, acct: r.acct });
    await updateDoc(doc(db, 'users', u.uid), { sub }); await updateDoc(doc(db, 'requests', r.id), { status: 'approved', doneAt: Date.now() });
    if ((r as any).coupon) await updateDoc(doc(db, 'coupons', (r as any).coupon), { used: increment(1) }).catch(() => {});
    await logAccess({ userId: u.uid, userEmail: u.email, action: 'approved', plan: r.plan, via: r.type === 'pay' ? 'paid' : 'ib', toEndMs: sub.endMs, fromPlan: access(u).active ? access(u).plan : undefined, fromEndMs: access(u).active ? u.sub?.endMs : undefined, requestId: r.id, by: a.me, at: Date.now() });
  }, `Approved: ${pn(r.plan)} is on`, { uid: r.userId, name: r.userName });
  const reject = (r: Req) => { const note = prompt('Reason shown to the user (optional)'); if (note === null) return; a.act(async () => { await updateDoc(doc(db, 'requests', r.id), { status: 'rejected', note, doneAt: Date.now() }); await logAccess({ userId: r.userId, userEmail: r.userEmail, action: 'rejected', plan: r.plan, via: r.type === 'pay' ? 'paid' : 'ib', reason: note, requestId: r.id, by: a.me, at: Date.now() }); }, 'Request rejected', { uid: r.userId, name: r.userName }); };
  const cancelApproval = (r: Req) => {
    const reason = prompt('Why are you cancelling this approval? The user will see this reason.'); if (reason === null) return; if (!reason.trim()) { alert('Please write a reason'); return; }
    a.act(async () => {
      const u = byId(r.userId), s = u?.sub, via = r.type === 'pay' ? 'paid' : 'ib', n = Date.now(), fromThis = !!(u && s && s.via === via && s.plan === r.plan && s.endMs > n);
      if (fromThis && u) await updateDoc(doc(db, 'users', u.uid), { 'sub.endMs': n - 1000 });
      await updateDoc(doc(db, 'requests', r.id), { status: 'cancelled', note: reason.trim(), cancelledAt: n });
      await logAccess({ userId: r.userId, userEmail: r.userEmail, action: 'cancelled', plan: r.plan, via, reason: reason.trim(), toEndMs: fromThis ? n - 1000 : undefined, fromEndMs: fromThis ? s?.endMs : undefined, fromPlan: fromThis ? s?.plan : undefined, requestId: r.id, by: a.me, at: n });
    }, 'Approval cancelled', { uid: r.userId, name: r.userName });
  };
  const list = a.reqs.filter((r) => f === 'all' || (f === 'rejected' ? ['rejected', 'cancelled'].includes(r.status) : r.status === f));
  const count = (k: typeof f) => a.reqs.filter((r) => k === 'all' || (k === 'rejected' ? ['rejected', 'cancelled'].includes(r.status) : r.status === k)).length;
  return (<div className="card"><h3>Requests<span className="mute small">Check the payment or the IB report, then approve</span></h3>
    <div className="chips" style={{ marginBottom: 12 }}>{([['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected or cancelled'], ['all', 'All']] as const).map(([k, l]) => <button key={k} className={'chip' + (f === k ? ' on' : '')} onClick={() => setF(k)}>{l}<i>{count(k)}</i></button>)}</div>
    {list.length ? <div className="scroll"><table className="stack"><thead><tr><th>Requested</th><th>User</th><th>Type</th><th>Plan</th><th>Details</th><th>Status</th></tr></thead><tbody>{list.map((r) => (
      <tr key={r.id}><td data-l="Requested">{fdt(r.at)}</td><td data-l="User"><Link href={'/admin/users/' + r.userId}><b>{r.userName || byId(r.userId)?.name || '—'}</b></Link><br /><span className="mute small">{r.userEmail}</span></td>
        <td data-l="Type"><span className="tag">{r.type === 'pay' ? 'Manual payment' : 'IB claim'}</span></td><td data-l="Plan">{pn(r.plan)}{r.type === 'pay' ? ' · ' + r.cycle : ''}</td>
        <td data-l="Details" className="small">{r.type === 'pay' ? <>{r.method} · from {r.sender}<br />Txn <b style={{ overflowWrap: 'anywhere' }}>{r.txn}</b> · {r.amount} ({money(r.usd || 0, 2)}){(r as any).coupon && <><br />Coupon <b>{(r as any).coupon}</b> −{(r as any).pct}% (list {money((r as any).listUsd || 0, 0)})</>}</> : <>{r.broker} · account <b>{r.acct}</b><br />{r.email}</>}</td>
        <td data-l="Status" className="n" style={{ whiteSpace: 'nowrap' }}>{r.status === 'pending' ? (billing ? <><button className="btn sm pri" onClick={() => approve(r)}>Approve</button> <button className="btn sm dng" onClick={() => reject(r)}>Reject</button></> : <span className="tag warnt">Waiting for an admin</span>)
          : <><span className={'tag ' + (r.status === 'approved' ? 'ok' : 'bad')}>{r.status}</span>{r.status === 'approved' && billing && <> <button className="btn sm dng" onClick={() => cancelApproval(r)}>Cancel approval</button></>}{r.note && <><br /><span className="mute small" style={{ whiteSpace: 'normal' }}>{r.note}</span></>}</>}</td></tr>))}</tbody></table></div>
      : <p className="empty">{f === 'pending' ? 'Nothing waiting. All requests are handled.' : 'No requests here.'}</p>}
  </div>);
}

export function Payments() {
  const a = useAdmin(); const [year, setYear] = useState(new Date().getFullYear());
  const paid = useMemo(() => a.reqs.filter((r) => r.type === 'pay' && r.status === 'approved').sort((x, y) => atMs(y.at) - atMs(x.at)), [a.reqs]);
  const inYear = paid.filter((r) => new Date(atMs(r.at)).getFullYear() === year);
  const months = [...Array(12)].map((_, m) => inYear.filter((r) => new Date(atMs(r.at)).getMonth() === m).reduce((s, r) => s + (r.usd || 0), 0));
  const peak = Math.max(1, ...months), total = months.reduce((s, x) => s + x, 0), years = [...new Set(paid.map((r) => new Date(atMs(r.at)).getFullYear()))].sort();
  if (!years.includes(year)) years.push(year);
  return (<>
    <div className="aret" style={{ marginBottom: 14 }}><div><b>{money(total, 0)}</b><span>revenue in {year}</span></div><div><b>{inYear.length}</b><span>approved payments</span></div><div><b>{money(inYear.length ? total / inYear.length : 0, 0)}</b><span>average payment</span></div><div><b>{inYear.filter((r) => (r as any).coupon).length}</b><span>used a coupon</span></div></div>
    <div className="card"><h3>Revenue by month<select value={year} onChange={(e) => setYear(+e.target.value)} style={{ width: 'auto' }}>{years.map((y) => <option key={y}>{y}</option>)}</select></h3>
      <div className="amonths">{months.map((v, i) => <div key={i} title={money(v, 0)}><span><i style={{ height: (v / peak) * 100 + '%' }} /></span><small>{new Date(2000, i, 1).toLocaleDateString('en-GB', { month: 'short' })}</small></div>)}</div></div>
    <div className="card" style={{ marginTop: 14 }}><h3>Payment history<button className="btn sm" onClick={() => downloadCsv(`tradelogview-payments-${year}.csv`, [['Date', 'Name', 'Email', 'Plan', 'Cycle', 'USD', 'Method', 'Txn', 'Coupon'], ...inYear.map((r) => [fdate(atMs(r.at)), r.userName || '', r.userEmail || '', r.plan, r.cycle || '', r.usd || 0, r.method || '', r.txn || '', (r as any).coupon || ''])])}>Export CSV</button></h3>
      {inYear.length ? <div className="scroll"><table className="stack"><thead><tr><th>Date</th><th>Member</th><th>Plan</th><th>Amount</th><th>Method</th><th>Coupon</th></tr></thead><tbody>{inYear.map((r) => <tr key={r.id}>
        <td data-l="Date">{fdt(r.at)}</td><td data-l="Member"><Link href={'/admin/users/' + r.userId}><b>{r.userName}</b></Link><br /><span className="mute small">{r.userEmail}</span></td><td data-l="Plan">{r.plan} · {r.cycle}</td><td data-l="Amount"><b>{money(r.usd || 0, 2)}</b></td><td data-l="Method" className="small">{r.method}<br /><span className="mute" style={{ overflowWrap: 'anywhere' }}>{r.txn}</span></td><td data-l="Coupon">{(r as any).coupon || '—'}</td></tr>)}</tbody></table></div> : <p className="empty">No approved payments in {year}.</p>}
    </div>
  </>);
}

type Coupon = { code: string; pct: number; plans: string[]; cycle: 'any' | 'monthly' | 'annual'; maxUses: number; used: number; endsMs: number; active: boolean; note: string; at: number };
export function Coupons() {
  const a = useAdmin(); const [list, setList] = useState<Coupon[] | null>(null);
  const [f, setF] = useState({ code: '', pct: '20', plans: [] as string[], cycle: 'any', maxUses: '', ends: '', note: '' });
  const load = useCallback(async () => { try { const s = await getDocs(collection(db, 'coupons')); setList(s.docs.map((d) => d.data() as Coupon).sort((x, y) => y.at - x.at)); } catch { setList([]); } }, []);
  useEffect(() => { load(); }, [load]);
  const create = (e: React.FormEvent) => {
    e.preventDefault(); const code = f.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code) { alert('Write a code, e.g. LAUNCH20'); return; } if (list?.some((c) => c.code === code)) { alert('That code already exists'); return; }
    const c: Coupon = { code, pct: Math.max(1, Math.min(100, +f.pct || 0)), plans: f.plans, cycle: f.cycle as Coupon['cycle'], maxUses: Math.max(0, +f.maxUses || 0), used: 0, endsMs: f.ends ? new Date(f.ends + 'T23:59:59').getTime() : 0, active: true, note: f.note.trim(), at: Date.now() };
    a.act(async () => { await setDoc(doc(db, 'coupons', code), c); setF({ code: '', pct: '20', plans: [], cycle: 'any', maxUses: '', ends: '', note: '' }); await load(); }, `Coupon ${code} created`);
  };
  const paidPlans = a.config.plans.filter((p) => p.m > 0);
  return (<div className="agrid2">
    <form className="card" onSubmit={create}><h3>New coupon</h3>
      <div className="grid2"><label className="f">Code<input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase() })} placeholder="LAUNCH20" maxLength={30} required /></label>
        <label className="f">Discount (%)<input type="number" min={1} max={100} value={f.pct} onChange={(e) => setF({ ...f, pct: e.target.value })} required /></label></div>
      <div className="f"><span className="small" style={{ fontWeight: 600 }}>Plans (none ticked = all paid plans)</span><div className="chips" style={{ marginTop: 6 }}>{paidPlans.map((p) => { const on = f.plans.includes(p.id); return <button type="button" key={p.id} className={'chip' + (on ? ' on' : '')} onClick={() => setF({ ...f, plans: on ? f.plans.filter((x) => x !== p.id) : [...f.plans, p.id] })}>{p.name}</button>; })}</div></div>
      <div className="grid2"><label className="f">Billing<select value={f.cycle} onChange={(e) => setF({ ...f, cycle: e.target.value })}><option value="any">Monthly or annual</option><option value="monthly">Monthly only</option><option value="annual">Annual only</option></select></label>
        <label className="f">Max uses (empty = unlimited)<input type="number" min={0} value={f.maxUses} onChange={(e) => setF({ ...f, maxUses: e.target.value })} /></label></div>
      <div className="grid2"><label className="f">Ends on (optional)<input type="date" value={f.ends} onChange={(e) => setF({ ...f, ends: e.target.value })} /></label>
        <label className="f">Note for staff<input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="e.g. YouTube promo" maxLength={120} /></label></div>
      <button className="btn pri">Create coupon</button>
      <p className="mute small">Members type the code when they pay. A use is counted when you approve their payment.</p>
    </form>
    <div className="card"><h3>Coupons</h3>
      {!list ? <p className="mute">Loading…</p> : list.length ? <div className="tlist">{list.map((c) => { const ended = (c.endsMs && c.endsMs < Date.now()) || (c.maxUses && c.used >= c.maxUses);
        return <div key={c.code} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b className="code">{c.code}</b><span className="mute small">{c.pct}% off · {c.plans.length ? c.plans.join(', ') : 'all plans'} · {c.cycle === 'any' ? 'any billing' : c.cycle} · used {c.used}{c.maxUses ? ' / ' + c.maxUses : ''}{c.endsMs ? ' · ends ' + fdate(c.endsMs) : ''}{c.note ? ' · ' + c.note : ''}</span></span>
          <span className={'tag ' + (c.active && !ended ? 'ok' : 'bad')}>{!c.active ? 'Paused' : ended ? 'Ended' : 'Active'}</span>
          <button className="btn sm" onClick={() => a.act(async () => { await updateDoc(doc(db, 'coupons', c.code), { active: !c.active }); await load(); }, c.active ? `Coupon ${c.code} paused` : `Coupon ${c.code} turned on`)}>{c.active ? 'Pause' : 'Turn on'}</button>
          <button className="btn sm dng" onClick={() => { if (confirm(`Delete coupon ${c.code}?`)) a.act(async () => { await deleteDoc(doc(db, 'coupons', c.code)); await load(); }, `Coupon ${c.code} deleted`); }}>Delete</button></div>; })}</div>
        : <p className="empty">No coupons yet.</p>}
    </div>
  </div>);
}
