'use client';
// Admin → Insights: conversion funnel, retention, feature use and churn.
import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { access, Profile } from '@/lib/plans';
import type { VisitDay } from '@/lib/visits';
import { fmtN } from '@/components/admincharts';
import { useAdmin } from './shell';

const DAY = 86400000;
export type IUser = { uid: string; createdMs: number; lastSeenMs: number; trades: number; journal: number; playbooks: number; backtest: number; logins: number[] };

/** Per-user activity counts from the server (cached there for 10 minutes). */
export function useInsights() {
  const [data, setData] = useState<IUser[] | null>(null), [err, setErr] = useState('');
  const load = async (fresh = false) => {
    try {
      const t = await auth.currentUser?.getIdToken(); const r = await fetch('/api/admin/insights' + (fresh ? '?fresh=1' : ''), { headers: { Authorization: 'Bearer ' + t } });
      const j = await r.json(); if (!r.ok) throw new Error(j.error === 'not_configured' ? 'The server key (FIREBASE_SERVICE_ACCOUNT) is missing' : j.error || 'failed');
      setData(j.users); setErr('');
    } catch (e: any) { setErr(e?.message || String(e)); setData([]); }
  };
  useEffect(() => { load(); }, []);
  return { data, err, refresh: () => load(true) };
}

export function useVisits() {
  const [v, setV] = useState<Record<string, VisitDay> | null>(null);
  useEffect(() => { getDocs(collection(db, 'visits')).then((s) => setV(Object.fromEntries(s.docs.map((d) => [d.id, d.data() as VisitDay])))).catch(() => setV({})); }, []);
  return v;
}
export const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
export const visitorsSince = (v: Record<string, VisitDay> | null, ms: number) => Object.values(v || {}).filter((d) => d.day >= dayKey(ms)).reduce((s, d) => s + (d.visitors || 0), 0);

/** Came back at least `n` days after joining (any sign-in or visit to the app after that point). */
export function returned(u: IUser, n: number) {
  const after = u.createdMs + n * DAY;
  return u.lastSeenMs >= after || u.logins.some((t) => t >= after);
}
export function retention(list: IUser[], n: number, now = Date.now()) {
  const pool = list.filter((u) => u.createdMs && u.createdMs <= now - n * DAY);
  return { pool: pool.length, back: pool.filter((u) => returned(u, n)).length };
}
export const paying = (u: Profile) => { const a = access(u); return a.active && (a.plan === 'pro' || a.plan === 'ultra') && (a.via === 'paid' || a.via === 'ib'); };

export function Funnel({ steps }: { steps: [string, number, string?][] }) {
  const top = Math.max(1, steps[0]?.[1] || 1);
  return (<div className="afun">{steps.map(([l, n, hint], i) => { const prev = i ? steps[i - 1][1] : 0, pct = n / top;
    return (<div className="afrow" key={l}>
      <div className="aflab"><b>{l}</b>{hint && <small className="mute">{hint}</small>}</div>
      <div className="afbar"><i style={{ width: `${Math.max(2, pct * 100)}%` }} /></div>
      <div className="afval"><b>{fmtN(n)}</b>{i > 0 && <small>{prev ? Math.round((n / prev) * 100) : 0}% of previous</small>}</div>
    </div>); })}</div>);
}

export function Insights() {
  const { users } = useAdmin(); const { data, err, refresh } = useInsights(); const visits = useVisits();
  const now = Date.now();
  const v = useMemo(() => {
    if (!data) return null;
    const members = users.filter((u) => u.role === 'user' || !u.role), in30 = (ms?: number) => (ms || 0) > now - 30 * DAY;
    const ids = new Set(members.map((u) => u.uid)), list = data.filter((d) => ids.has(d.uid));
    const recent = list.filter((d) => in30(d.createdMs));
    const usage: [string, number][] = [['Imported or added trades', list.filter((d) => d.trades > 0).length], ['Wrote in the journal', list.filter((d) => d.journal > 0).length], ['Made a playbook', list.filter((d) => d.playbooks > 0).length], ['Used backtesting', list.filter((d) => d.backtest > 0).length]];
    const endedPaid = members.filter((u) => u.sub && ['paid', 'ib'].includes(u.sub.via) && u.sub.endMs < now);
    const cohorts = [...Array(6)].map((_, i) => {
      const end = now - i * 7 * DAY, start = end - 7 * DAY, c = list.filter((d) => d.createdMs >= start && d.createdMs < end);
      return { label: new Date(start).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), n: c.length, w: [1, 7, 14, 30].map((n) => (now - n * DAY >= start ? (c.length ? c.filter((d) => returned(d, n)).length / c.length : null) : null)) };
    });
    return {
      funnel: [['Visitors', visitorsSince(visits, now - 30 * DAY), 'last 30 days'], ['Signed up', recent.length, 'joined in the last 30 days'], ['Added trades', recent.filter((d) => d.trades > 0).length, 'of those who joined'], ['Came back after 7 days', recent.filter((d) => returned(d, 7)).length], ['Paying', members.filter((u) => in30(u.createdMs) && paying(u)).length, 'Pro or Ultra, paid or IB']] as [string, number, string?][],
      ret: [1, 7, 30].map((n) => ({ n, ...retention(list, n, now) })), usage, total: list.length, cohorts,
      churn: { ended: endedPaid.length, ended30: endedPaid.filter((u) => (u.sub?.endMs || 0) > now - 30 * DAY).length, paying: members.filter(paying).length },
    };
  }, [data, users, visits, now]);

  if (!v) return <div className="card"><p className="mute">{err ? 'Could not load insights: ' + err : 'Counting activity for every member…'}</p></div>;
  return (<div className="ains">
    <div className="ahead"><div><h2>Insights</h2><span className="mute small">Where people drop off, who comes back and which features they use</span></div><button className="btn sm" onClick={refresh}>Refresh</button></div>
    {err && <div className="trialbar warn"><span>{err}</span></div>}
    <div className="agrid2">
      <div className="card"><h3>Conversion funnel<span className="mute small">last 30 days</span></h3><Funnel steps={v.funnel} /></div>
      <div className="card"><h3>Retention<span className="mute small">share of members who came back</span></h3>
        <div className="aret">{v.ret.map((r) => <div key={r.n}><b>{r.pool ? Math.round((r.back / r.pool) * 100) + '%' : '–'}</b><span>after {r.n} day{r.n > 1 ? 's' : ''}</span><small className="mute">{r.back} of {r.pool}</small></div>)}</div>
        <h4 style={{ margin: '16px 0 8px' }}>Weekly sign-up groups</h4>
        <div className="scroll"><table className="acoh"><thead><tr><th>Joined week of</th><th>People</th><th>Day 1</th><th>Day 7</th><th>Day 14</th><th>Day 30</th></tr></thead>
          <tbody>{v.cohorts.map((c) => <tr key={c.label}><td>{c.label}</td><td>{c.n}</td>{c.w.map((x, i) => <td key={i} style={x === null ? {} : { background: `color-mix(in srgb, var(--brand2) ${Math.round(x * 70)}%, transparent)` }}>{x === null ? '·' : Math.round(x * 100) + '%'}</td>)}</tr>)}</tbody></table></div>
      </div>
    </div>
    <div className="agrid2">
      <div className="card"><h3>Feature use<span className="mute small">of {v.total} members</span></h3>
        {v.usage.map(([l, n]) => <div className="bd-r" key={l}><span className="bd-l">{l}</span><span className="bd-bar"><i className="pos" style={{ width: (v.total ? (n / v.total) * 100 : 0) + '%', marginLeft: 0 }} /></span><span className="bd-v">{n} · {v.total ? Math.round((n / v.total) * 100) : 0}%</span></div>)}
      </div>
      <div className="card"><h3>Churn<span className="mute small">paid and IB plans</span></h3>
        <div className="aret"><div><b>{v.churn.paying}</b><span>paying now</span></div><div><b>{v.churn.ended30}</b><span>ended in 30 days</span></div><div><b>{v.churn.ended}</b><span>ended in total</span></div></div>
        <p className="mute small" style={{ marginBottom: 0 }}>A plan “ends” when its paid or IB period runs out without renewal. Open Users and filter “Ended” to contact them.</p>
      </div>
    </div>
  </div>);
}
