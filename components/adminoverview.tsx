'use client';
// Admin → Overview: the first screen of the admin panel. Visitors, sign-ups, members by plan, revenue and traffic.
import { useEffect, useMemo, useState } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { access, Profile } from '@/lib/plans';
import { VisitDay, change, dayRange, sumVisits } from '@/lib/visits';
import { countryName, flag } from '@/lib/security';
import { fdate, money } from '@/lib/format';
import { Ico } from './ui';
import { Donut, PairBars, RingStat, Spark, fmtN } from './admincharts';

type Req = { type: 'pay' | 'ib'; status: string; usd?: number; at?: string | number };
export type OverviewNav = 'members' | 'req' | 'pro' | 'ultra' | 'ib' | 'trial' | 'ended';

const DAY = 86400000;
const keyOf = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
const joined = (u: Profile) => u.createdMs || u.sub?.startMs || 0;
const atMs = (v: unknown) => (typeof v === 'number' ? v : typeof v === 'string' ? Date.parse(v) || 0 : 0);
const short = (k: string) => { const d = new Date(Date.UTC(+k.slice(0, 4), +k.slice(4, 6) - 1, +k.slice(6, 8))); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }); };

function Delta({ v }: { v: number | null }) {
  if (v === null) return <span className="delta up">new</span>;
  if (v === 0) return <span className="delta">0%</span>;
  const up = v >= 0;
  return <span className={'delta ' + (v === 0 ? '' : up ? 'up' : 'down')}>{up ? '+' : ''}{(v * 100).toFixed(Math.abs(v) < 0.1 ? 1 : 0)}%<svg viewBox="0 0 10 10" aria-hidden="true"><path d={up ? 'M2 6.5 5 3.5 8 6.5' : 'M2 3.5 5 6.5 8 3.5'} /></svg></span>;
}

function Stat({ icon, tint, label, value, delta, children }: { icon: string; tint: string; label: string; value: string; delta: number | null; children: React.ReactNode }) {
  return (<div className="ostat">
    <div className="osh"><span className="oico" style={{ color: tint, background: `color-mix(in srgb, ${tint} 16%, transparent)` }}><Ico k={icon} /></span><Delta v={delta} /></div>
    <b className="oval">{value}</b><span className="olbl">{label}</span>
    <div className="ospark">{children}</div>
  </div>);
}

function TopList({ title, rows: all, total, render, empty, limit = 7 }: { title: string; rows: [string, number][]; total: number; render?: (k: string) => React.ReactNode; empty: string; limit?: number }) {
  const [more, setMore] = useState(false);
  const rows = more ? all : all.slice(0, limit);
  return (<div className="card otop"><h3>{title}{all.length > limit && <span className="mute small"> · {all.length}</span>}</h3>
    {!rows.length ? <p className="mute small">{empty}</p> : <ul className={more ? 'otall' : ''}>{rows.map(([k, v]) => <li key={k}>
      <div className="otrow"><span className="otk">{render ? render(k) : k}</span><b>{fmtN(v)}</b></div>
      <i className="otbar"><i style={{ width: `${Math.max(3, (v / Math.max(1, total)) * 100)}%` }} /></i>
    </li>)}</ul>}
    {all.length > limit && <button type="button" className="linkbtn small otmore" onClick={() => setMore(!more)}>{more ? 'Show less' : `Show all ${all.length}`}</button>}
  </div>);
}

export function AdminOverview({ users, reqs, me, go }: { users: Profile[]; reqs: Req[]; me: string; go: (to: OverviewNav) => void }) {
  const [range, setRange] = useState(14);
  const [visits, setVisits] = useState<Record<string, VisitDay> | null>(null);
  const [now] = useState(() => Date.now());
  useEffect(() => {
    // All days (one small document per day), so lifetime totals are exact.
    getDocs(collection(db, 'visits'))
      .then((s) => setVisits(Object.fromEntries(s.docs.map((d) => [d.id, d.data() as VisitDay]))))
      .catch(() => setVisits({}));
  }, [now]);

  const v = useMemo(() => {
    const V = visits || {};
    const days = dayRange(now, range), prevDays = dayRange(now - range * DAY, range);
    const get = (k: string) => V[k] || ({ day: k, views: 0, visitors: 0, newVisitors: 0 } as VisitDay);
    const cur = days.map(get), prev = prevDays.map(get);
    const members = users.filter((u) => u.role !== 'admin');
    const signups = (ks: string[]) => ks.map((k) => members.filter((u) => joined(u) && keyOf(joined(u)) === k).length);
    const su = signups(days), suPrev = signups(prevDays);
    const sum = (a: number[]) => a.reduce((s, x) => s + x, 0);
    const visitors = cur.map((d) => d.visitors || 0), views = cur.map((d) => d.views || 0);
    const rate = days.map((_, i) => (visitors[i] ? su[i] / visitors[i] : 0));
    const sVis = sum(visitors), sVisP = sum(prev.map((d) => d.visitors || 0)), sViews = sum(views), sViewsP = sum(prev.map((d) => d.views || 0));
    const sSu = sum(su), sSuP = sum(suPrev);
    const rateNow = sVis ? sSu / sVis : 0, ratePrev = sVisP ? sSuP / sVisP : 0;
    // Month and year
    const d0 = new Date(now), mStart = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), 1), pmStart = Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth() - 1, 1), yStart = Date.UTC(d0.getUTCFullYear(), 0, 1);
    const visIn = (a: number, b: number) => Object.values(V).filter((d) => d.day >= keyOf(a) && d.day < keyOf(b)).reduce((s, d) => s + (d.visitors || 0), 0);
    const monthVis = visIn(mStart, now + DAY), lastMonthVis = visIn(pmStart, mStart);
    const paid = reqs.filter((r) => r.type === 'pay' && r.status === 'approved');
    const rev = (a: number, b: number) => paid.filter((r) => atMs(r.at) >= a && atMs(r.at) < b).reduce((s, r) => s + (r.usd || 0), 0);
    const monthSu = members.filter((u) => joined(u) >= mStart).length, lastMonthSu = members.filter((u) => joined(u) >= pmStart && joined(u) < mStart).length;
    // Plans
    const acc = members.map((u) => access(u));
    const plan = { starter: acc.filter((a) => a.active && a.plan === 'free').length, pro: acc.filter((a) => a.active && a.plan === 'pro').length, ultra: acc.filter((a) => a.active && a.plan === 'ultra').length, ended: acc.filter((a) => !a.active).length };
    const top = sumVisits(cur);
    const recent = [...members].sort((a, b) => joined(b) - joined(a)).slice(0, 6);
    // Lifetime: every stored day. New visitors = first visit from that browser, so their sum is the lifetime count of people.
    const all = Object.values(V), firstDay = all.map((d) => d.day).sort()[0] || '';
    const life = { people: all.reduce((s, d) => s + (d.newVisitors || 0), 0), visits: all.reduce((s, d) => s + (d.visitors || 0), 0), views: all.reduce((s, d) => s + (d.views || 0), 0), since: firstDay, members: members.length };
    return { life, days, su, visitors, views, rate, sVis, sVisP, sViews, sViewsP, sSu, sSuP, rateNow, ratePrev, monthVis, lastMonthVis, revYear: rev(yStart, now + DAY), revMonth: rev(mStart, now + DAY), monthSu, lastMonthSu, members: members.length, plan, top, recent, acc };
  }, [visits, users, reqs, range, now]);

  const withAccess = v.plan.starter + v.plan.pro + v.plan.ultra;
  const first = (me || 'Admin').split(' ')[0];
  const noVisits = visits !== null && !Object.keys(visits).length;

  return (<div className="aov">
    <div className="aovhead">
      <div><h2>Overview</h2><span className="mute small">Last {range} days compared with the {range} days before</span></div>
      <div className="seg" role="group" aria-label="Period">{[7, 14, 30].map((n) => <button key={n} type="button" className={range === n ? 'on' : ''} onClick={() => setRange(n)}>{n} days</button>)}</div>
    </div>
    {!noVisits && visits !== null && <div className="aovlife" aria-label="Lifetime totals">
      <span className="mute small">Lifetime{v.life.since ? ` · since ${v.life.since.slice(6, 8)}/${v.life.since.slice(4, 6)}/${v.life.since.slice(0, 4)}` : ''}</span>
      <div><b>{fmtN(v.life.people)}</b><span title="Different browsers that visited, counted once on their first visit">Unique visitors</span></div>
      <div><b>{fmtN(v.life.visits)}</b><span title="Each visitor counted once per day">Visits</span></div>
      <div><b>{fmtN(v.life.views)}</b><span>Page views</span></div>
      <div><b>{fmtN(v.life.members)}</b><span>Members</span></div>
    </div>}
    {noVisits && <div className="trialbar"><span>Visitor counting started with this update. Visits show up here as people open the site.</span></div>}

    <div className="aovtop">
      <div className="ohero">
        <div className="ohtext">
          <h3>Welcome back, {first}</h3>
          <p className="mute">New members this month</p>
          <b className="ohbig">{v.monthSu.toLocaleString()}</b>
          <span className="mute small">{v.lastMonthSu ? `${v.monthSu >= v.lastMonthSu ? '+' : ''}${Math.round(((v.monthSu - v.lastMonthSu) / v.lastMonthSu) * 100)}% vs last month · ` : ''}{v.members.toLocaleString()} members in total</span>
          <button type="button" className="btn ohbtn" onClick={() => go('members')}>View members</button>
        </div>
        <svg className="ohart" viewBox="0 0 120 110" aria-hidden="true">
          <defs><linearGradient id="ohg" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#0b7a62" /><stop offset="1" stopColor="#34c29a" /></linearGradient></defs>
          <rect x="10" y="62" width="18" height="38" rx="5" fill="url(#ohg)" opacity=".55" /><rect x="36" y="44" width="18" height="56" rx="5" fill="url(#ohg)" opacity=".7" />
          <rect x="62" y="28" width="18" height="72" rx="5" fill="url(#ohg)" opacity=".85" /><rect x="88" y="10" width="18" height="90" rx="5" fill="url(#ohg)" />
          <path d="M14 56 L44 38 L70 24 L100 6" stroke="#f59e0b" strokeWidth="3" fill="none" strokeLinecap="round" /><circle cx="100" cy="6" r="4" fill="#f59e0b" />
        </svg>
      </div>
      <Stat icon="users" tint="#3b82f6" label="Visitors" value={fmtN(v.sVis)} delta={change(v.sVis, v.sVisP)}><Spark values={v.visitors} color="#3b82f6" label="Visitors per day" /></Stat>
      <Stat icon="reports" tint="#22c55e" label="Page views" value={fmtN(v.sViews)} delta={change(v.sViews, v.sViewsP)}><Spark values={v.views} color="#84cc16" kind="line" label="Page views per day" /></Stat>
      <Stat icon="user" tint="#06b6d4" label="Sign-ups" value={fmtN(v.sSu)} delta={change(v.sSu, v.sSuP)}><Spark values={v.su} color="#06b6d4" label="Sign-ups per day" /></Stat>
      <Stat icon="target" tint="#f59e0b" label="Sign-up rate" value={(v.rateNow * 100).toFixed(1) + '%'} delta={v.ratePrev ? change(v.rateNow, v.ratePrev) : v.rateNow ? null : 0}><Spark values={v.rate} color="#f59e0b" kind="bars" label="Sign-up rate per day" /></Stat>
    </div>

    <div className="aovmid">
      <div className="card odonut"><h3>Members by plan<button type="button" className="linkbtn small" onClick={() => go('members')}>Open</button></h3>
        <Donut big={v.members ? Math.round((withAccess / v.members) * 100) + '%' : '–'} small="have access" segs={[
          { label: 'Starter', value: v.plan.starter, color: '#3b82f6' }, { label: 'Pro', value: v.plan.pro, color: '#ec4899' },
          { label: 'Ultra', value: v.plan.ultra, color: '#22c55e' }, { label: 'Ended', value: v.plan.ended, color: '#94a3b8' }]} />
        <ul className="dleg">{([['Starter', v.plan.starter, '#3b82f6', 'trial'], ['Pro', v.plan.pro, '#ec4899', 'pro'], ['Ultra', v.plan.ultra, '#22c55e', 'ultra'], ['Ended', v.plan.ended, '#94a3b8', 'ended']] as [string, number, string, OverviewNav][]).map(([l, n, c, to]) =>
          <li key={l}><button type="button" onClick={() => go(to)}><i style={{ borderColor: c }} />{l}<b>{n}</b><span className="mute">{v.members ? Math.round((n / v.members) * 100) : 0}%</span></button></li>)}</ul>
      </div>
      <div className="card obars"><h3>Visitors & sign-ups<span className="mute small">per day</span></h3>
        <PairBars labels={v.days.map(short)} a={{ name: 'Visitors', values: v.visitors, color: ['#f59e0b', '#f97316'] }} b={{ name: 'Sign-ups', values: v.su, color: ['#3b82f6', '#1d4ed8'] }} />
        <div className="osum">
          <div><RingStat f={v.lastMonthVis ? Math.min(1, v.monthVis / v.lastMonthVis) : v.monthVis ? 1 : 0} color="#3b82f6" />
            <div><span className="mute small">This month</span><b>{v.monthVis.toLocaleString()}</b><span className="small"><Delta v={change(v.monthVis, v.lastMonthVis)} /> visitors vs last month</span></div></div>
          <div><RingStat f={v.members ? (v.plan.pro + v.plan.ultra) / v.members : 0} color="#f5b40b" />
            <div><span className="mute small">Revenue this year</span><b>{money(v.revYear, 0)}</b><span className="small"><span className="delta up">{money(v.revMonth, 0)}</span> this month · approved payments</span></div></div>
        </div>
      </div>
    </div>

    <div className="aovlists">
      <TopList title="Top pages" rows={v.top.top(v.top.paths, 500)} total={v.top.views} empty="No page views yet." render={(k) => k === '/' ? 'Home' : k === '/app' ? 'App (signed in)' : k} />
      <TopList title="Traffic sources" rows={v.top.top(v.top.sources, 500)} total={v.top.visitors} empty="No visitors yet." />
      <TopList title="Countries" rows={v.top.top(v.top.countries, 500)} total={v.top.visitors} empty="No visitors yet." render={(k) => <>{flag(k)} {countryName(k) || k}</>} />
      <TopList title="Devices" rows={v.top.top(v.top.devices, 500)} limit={3} total={v.top.views} empty="No page views yet." />
    </div>

    <div className="card" style={{ marginTop: 14 }}><h3>Newest members<button type="button" className="linkbtn small" onClick={() => go('members')}>All members</button></h3>
      {!v.recent.length ? <p className="mute small">No members yet.</p> :
        <div className="scroll"><table className="stack"><thead><tr><th>Member</th><th>Plan</th><th>Country</th><th>Joined</th></tr></thead><tbody>
          {v.recent.map((u) => { const a = access(u); return (<tr key={u.uid}>
            <td data-l="Member"><b>{u.name}</b><br /><span className="mute small">{u.email}</span></td>
            <td data-l="Plan"><span className={'tag ' + (a.active ? 'ok' : '')}>{a.active ? (a.plan === 'free' ? 'Starter' : a.plan === 'pro' ? 'Pro' : 'Ultra') : 'Ended'}</span></td>
            <td data-l="Country">{u.ipCountry ? <>{flag(u.ipCountry)} {countryName(u.ipCountry) || u.ipCountry}</> : '—'}</td>
            <td data-l="Joined">{joined(u) ? fdate(new Date(joined(u)).toISOString()) : '—'}</td>
          </tr>); })}
        </tbody></table></div>}
    </div>
  </div>);
}
