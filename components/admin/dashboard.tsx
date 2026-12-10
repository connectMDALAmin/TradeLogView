'use client';
// Admin → Dashboard: the whole business on one screen.
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { access, Profile } from '@/lib/plans';
import { countryName, flag } from '@/lib/security';
import { money } from '@/lib/format';
import { Ico } from '@/components/ui';
import { Avatar } from '@/components/avatar';
import { Donut, fmtN } from '@/components/admincharts';
import { useAdmin } from './shell';
import { Funnel, paying, retention, returned, useInsights, useVisits, visitorsSince } from './insights';
import { needsEmailOk } from './core';

const DAY = 86400000;
const startOfDay = (ms: number) => { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); };
const atMs = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) || 0 : 0);
const pct = (a: number, b: number) => (b ? (a - b) / b : a ? 1 : 0);

/** Small filled line for the coloured cards. */
function Wave({ values }: { values: number[] }) {
  const max = Math.max(1, ...values), n = values.length, W = 120, H = 34;
  const pts = values.map((v, i) => [(i / Math.max(1, n - 1)) * W, H - 3 - (v / max) * (H - 8)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
  return <svg className="akwave" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true"><path d={d + ` L${W},${H} L0,${H} Z`} fill="rgb(255 255 255/.18)" /><path d={d} fill="none" stroke="#fff" strokeWidth="2" strokeLinejoin="round" /></svg>;
}

function Kpi({ tone, icon, label, value, delta, sub, wave, href }: { tone: string; icon: string; label: string; value: string; delta?: number; sub: string; wave: number[]; href: string }) {
  return (<Link href={href} className={'akpi ' + tone}>
    <div className="akh"><span>{label}</span><i><Ico k={icon} /></i></div>
    <b>{value}</b>
    <small>{delta !== undefined && <em className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {Math.abs(Math.round(delta * 100))}%</em>} {sub}</small>
    <Wave values={wave} />
  </Link>);
}

/** Two-line chart with axis labels. */
function Lines({ labels, series }: { labels: string[]; series: { name: string; color: string; values: number[] }[] }) {
  const W = 600, H = 210, P = 28, max = Math.max(1, ...series.flatMap((s) => s.values)), n = labels.length;
  const x = (i: number) => P + (i / Math.max(1, n - 1)) * (W - P - 8), y = (v: number) => H - 22 - (v / max) * (H - 40);
  const path = (vs: number[]) => vs.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' ');
  const ticks = [0, 0.5, 1].map((f) => Math.round(max * f));
  return (<div className="alines">
    <div className="aleg">{series.map((s) => <span key={s.name}><i style={{ background: s.color }} />{s.name}</span>)}</div>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={series.map((s) => s.name).join(' and ') + ' per day'}>
      {ticks.map((t) => <g key={t}><line x1={P} x2={W - 8} y1={y(t)} y2={y(t)} className="agrid" /><text x={P - 6} y={y(t) + 4} textAnchor="end" className="atick">{t}</text></g>)}
      {labels.map((l, i) => (i % Math.ceil(n / 7) === 0 || i === n - 1) && <text key={i} x={x(i)} y={H - 4} textAnchor="middle" className="atick">{l}</text>)}
      {series.map((s) => <g key={s.name}><path d={path(s.values) + ` L${x(n - 1)},${H - 22} L${x(0)},${H - 22} Z`} fill={s.color} opacity=".1" /><path d={path(s.values)} fill="none" stroke={s.color} strokeWidth="2.5" strokeLinejoin="round" />
        {s.values.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="2.6" fill={s.color}><title>{labels[i]}: {v} {s.name.toLowerCase()}</title></circle>)}</g>)}
    </svg>
  </div>);
}

export function Dashboard() {
  const { users, reqs, tickets, me, config } = useAdmin(); const { data: ins } = useInsights(); const visits = useVisits();
  const [logins, setLogins] = useState<{ userId: string; at: number }[]>([]), [errs, setErrs] = useState(0);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    getDocs(query(collection(db, 'loginLog'), where('at', '>', now - 31 * DAY), orderBy('at', 'desc'), limit(3000))).then((s) => setLogins(s.docs.map((d) => d.data() as any))).catch(() => {});
    getDocs(query(collection(db, 'errorLog'), where('at', '>', now - DAY))).then((s) => setErrs(s.size)).catch(() => {});
  }, [now]);

  const v = useMemo(() => {
    const members = users.filter((u) => !u.role || u.role === 'user'), joined = (u: Profile) => u.createdMs || 0;
    const days = [...Array(30)].map((_, i) => startOfDay(now) - (29 - i) * DAY);
    const label = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
    const su = days.map((d) => members.filter((u) => joined(u) >= d && joined(u) < d + DAY).length);
    const act = days.map((d) => new Set(logins.filter((l) => l.at >= d && l.at < d + DAY).map((l) => l.userId)).size);
    const total = days.map((d) => members.filter((u) => joined(u) && joined(u) < d + DAY).length);
    const d0 = new Date(now), mStart = new Date(d0.getFullYear(), d0.getMonth(), 1).getTime(), pmStart = new Date(d0.getFullYear(), d0.getMonth() - 1, 1).getTime();
    const paid = reqs.filter((r) => r.type === 'pay' && r.status === 'approved'), rev = (a: number, b: number) => paid.filter((r) => atMs(r.at) >= a && atMs(r.at) < b).reduce((s, r) => s + (r.usd || 0), 0);
    const revDays = days.map((d) => rev(d, d + DAY));
    const newM = members.filter((u) => joined(u) >= mStart).length, newPm = members.filter((u) => joined(u) >= pmStart && joined(u) < mStart).length;
    const su7 = su.slice(-7).reduce((a, b) => a + b, 0), su7p = su.slice(-14, -7).reduce((a, b) => a + b, 0);
    const activeToday = members.filter((u) => (u.lastSeenMs || 0) > now - DAY).length, activePrev = act[act.length - 2] || 0;
    const acc = members.map((u) => access(u)), plan = { starter: acc.filter((a) => a.active && a.plan === 'free').length, pro: acc.filter((a) => a.active && a.plan === 'pro').length, ultra: acc.filter((a) => a.active && a.plan === 'ultra').length, ended: acc.filter((a) => !a.active).length };
    const countries: Record<string, number> = {}; members.forEach((u) => { if (u.ipCountry) countries[u.ipCountry] = (countries[u.ipCountry] || 0) + 1; });
    return { members, days: days.map(label), su, act, total, revM: rev(mStart, now + DAY), revPm: rev(pmStart, mStart), revDays, newM, newPm, su7, su7p, activeToday, activePrev, plan, payingN: members.filter(paying).length,
      countries: Object.entries(countries).sort((a, b) => b[1] - a[1]).slice(0, 6), recent: [...members].sort((a, b) => joined(b) - joined(a)).slice(0, 6),
      unverified: members.filter(needsEmailOk).length };
  }, [users, reqs, logins, now]);

  const pend = reqs.filter((r) => r.status === 'pending'), tix = tickets.filter((t) => t.unreadAdmin), attention = pend.length + tix.length + (errs ? 1 : 0);
  const insList = ins && ins.filter((d) => v.members.some((u) => u.uid === d.uid)), recent30 = insList?.filter((d) => d.createdMs > now - 30 * DAY) || [];
  const r7 = insList ? retention(insList, 7, now) : null;
  const alerts: [string, string, string, string][] = [
    ...(pend.length ? [['card', `${pend.length} request${pend.length > 1 ? 's' : ''} to approve`, 'Payments and IB claims', '/admin/requests'] as [string, string, string, string]] : []),
    ...(tix.length ? [['ticket', `${tix.length} ticket${tix.length > 1 ? 's' : ''} need a reply`, 'Oldest first is a good habit', '/admin/tickets'] as [string, string, string, string]] : []),
    ...(errs ? [['alert', `${errs} browser error${errs > 1 ? 's' : ''} today`, 'Check what broke', '/admin/errors'] as [string, string, string, string]] : []),
    ...(v.unverified ? [['mail', `${v.unverified} member${v.unverified > 1 ? 's' : ''} have not confirmed their email`, 'You can mark them verified', '/admin/users?f=unverified'] as [string, string, string, string]] : []),
    ...(config.maint?.on ? [['toggle', 'Maintenance mode is ON', 'Members cannot use the app', '/admin/system'] as [string, string, string, string]] : []),
  ];
  const first = me.split(' ')[0];

  return (<div className="adash">
    <div className="ahead"><div><h2>Welcome back, {first}</h2><span className="mute small">Here is what is happening with TradeLogView today.</span></div></div>
    <div className="akpis">
      <Kpi tone="t1" icon="users" label="Total members" value={fmtN(v.members.length)} delta={pct(v.newM, v.newPm)} sub={`${v.newM} new this month`} wave={v.total} href="/admin/users" />
      <Kpi tone="t2" icon="activity" label="Active today" value={fmtN(v.activeToday)} delta={pct(v.activeToday, v.activePrev)} sub="vs yesterday" wave={v.act} href="/admin/activity" />
      <Kpi tone="t3" icon="user" label="New sign-ups" value={fmtN(v.su7)} delta={pct(v.su7, v.su7p)} sub="last 7 days" wave={v.su} href="/admin/users" />
      <Kpi tone="t4" icon="target" label="Paying members" value={fmtN(v.payingN)} sub={`${v.plan.pro} Pro · ${v.plan.ultra} Ultra active`} wave={v.total.map(() => v.payingN)} href="/admin/users?f=pro" />
      <Kpi tone="t5" icon="money" label="Revenue this month" value={money(v.revM, 0)} delta={pct(v.revM, v.revPm)} sub="approved payments" wave={v.revDays} href="/admin/payments" />
      <Kpi tone="t6" icon="bell" label="Needs attention" value={String(attention)} sub={attention ? 'open the list below' : 'all clear'} wave={[0, 1, 0, 1, 0]} href={pend.length ? '/admin/requests' : '/admin/tickets'} />
    </div>

    <div className="agrid3">
      <div className="card aspan2"><h3>Sign-ups and active members<span className="mute small">last 30 days</span></h3>
        <Lines labels={v.days} series={[{ name: 'Active members', color: '#2f6bff', values: v.act }, { name: 'Sign-ups', color: '#16a34a', values: v.su }]} /></div>
      <div className="card"><h3>Members by plan<Link className="linkbtn small" href="/admin/users">Open</Link></h3>
        <Donut big={String(v.members.length)} small="members" segs={[{ label: 'Starter', value: v.plan.starter, color: '#3b82f6' }, { label: 'Pro', value: v.plan.pro, color: '#ec4899' }, { label: 'Ultra', value: v.plan.ultra, color: '#22c55e' }, { label: 'Ended', value: v.plan.ended, color: '#94a3b8' }]} />
        <ul className="dleg">{([['Starter', v.plan.starter, '#3b82f6'], ['Pro', v.plan.pro, '#ec4899'], ['Ultra', v.plan.ultra, '#22c55e'], ['Ended', v.plan.ended, '#94a3b8']] as [string, number, string][]).map(([l, n, c]) => <li key={l}><span><i style={{ borderColor: c }} />{l}<b>{n}</b><span className="mute">{v.members.length ? Math.round((n / v.members.length) * 100) : 0}%</span></span></li>)}</ul>
      </div>
    </div>

    <div className="agrid3">
      <div className="card"><h3>Needs attention</h3>
        {alerts.length ? <div className="aalerts">{alerts.map(([i, t, s, h]) => <Link key={t} href={h}><span className="aai"><Ico k={i} /></span><span><b>{t}</b><small className="mute">{s}</small></span><Ico k="chevr" /></Link>)}</div> : <p className="empty">Nothing waiting. All clear.</p>}</div>
      <div className="card"><h3>Conversion<Link className="linkbtn small" href="/admin/insights">Insights</Link></h3>
        {insList ? <Funnel steps={[['Visitors', visitorsSince(visits, now - 30 * DAY), '30 days'], ['Sign-ups', recent30.length], ['Added trades', recent30.filter((d) => d.trades > 0).length], ['Paying', v.members.filter((u) => (u.createdMs || 0) > now - 30 * DAY && paying(u)).length]]} /> : <p className="mute small">Counting…</p>}
        {r7 && r7.pool > 0 && <p className="small" style={{ margin: '10px 0 0' }}><b>{Math.round((r7.back / r7.pool) * 100)}%</b> of members came back after 7 days ({r7.back} of {r7.pool}).</p>}</div>
      <div className="card"><h3>Top countries</h3>
        {v.countries.length ? v.countries.map(([c, n]) => <div className="bd-r" key={c}><span className="bd-l">{flag(c)} {countryName(c) || c}</span><span className="bd-bar"><i className="pos" style={{ width: (n / Math.max(1, v.members.length)) * 100 + '%', marginLeft: 0 }} /></span><span className="bd-v">{n}</span></div>) : <p className="mute small">No data yet.</p>}</div>
    </div>

    <div className="agrid2">
      <div className="card"><h3>Newest members<Link className="linkbtn small" href="/admin/users">All users</Link></h3>
        <div className="alist">{v.recent.map((u) => { const a = access(u); return <Link key={u.uid} href={'/admin/users/' + u.uid}><Avatar name={u.name} /><span><b>{u.name}</b><small className="mute">{u.email}</small></span><span className={'tag ' + (a.active ? 'ok' : '')}>{a.active ? (a.plan === 'free' ? 'Starter' : a.plan === 'pro' ? 'Pro' : 'Ultra') : 'Ended'}</span><small className="mute">{u.ipCountry ? flag(u.ipCountry) : ''} {u.createdMs ? new Date(u.createdMs).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : ''}</small></Link>; })}</div></div>
      <div className="card"><h3>Latest requests<Link className="linkbtn small" href="/admin/requests">All requests</Link></h3>
        {reqs.length ? <div className="alist">{reqs.slice(0, 6).map((r) => <Link key={r.id} href="/admin/requests"><span className="aai"><Ico k={r.type === 'pay' ? 'money' : 'sync'} /></span><span><b>{r.userName || r.userEmail}</b><small className="mute">{r.type === 'pay' ? `${r.plan} · ${r.method} · ${money(r.usd || 0, 0)}` : `${r.plan} via IB · ${r.broker}`}</small></span><span className={'tag ' + (r.status === 'approved' ? 'ok' : r.status === 'pending' ? 'warnt' : 'bad')}>{r.status}</span></Link>)}</div> : <p className="empty">No requests yet.</p>}</div>
    </div>
  </div>);
}
