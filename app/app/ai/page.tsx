'use client';
// AI coach: weekly and monthly AI reports on the trader's journal, paid for with monthly AI credits.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { fdate, fdt, pct, sm } from '@/lib/format';
import { Ico, useToast } from '@/components/ui';
import type { ReportOut } from '@/lib/aireport';
import { AboutTab, LeakHero, TagRulesTab, TodayTab } from '@/components/aicoach';
import { askAI } from '@/components/askai';
import { AgentsTab } from '@/components/agents';

type Stat = { trades: number; net: number; winRate: number; profitFactor: number | null };
type Report = { id: string; period: 'week' | 'month'; acct: string; from: string; to: string; createdMs: number; out: ReportOut; stats: { cur: Stat; prev: Stat }; provider: string; cost: number };
type Credits = { used: number; limit: number; cost?: { report: number } };

function ReportCard({ r, onDel }: { r: Report; onDel: () => void }) {
  const o = r.out, cur = r.stats?.cur, prev = r.stats?.prev;
  const d = (a?: number, b?: number) => (a == null || b == null ? null : a - b);
  return (<article className="card aicard">
    <div className="aihead">
      <div><span className="tag">{r.period === 'week' ? 'Weekly report' : 'Monthly report'}</span> <span className="mute small">{fdate(r.from)} – {fdate(r.to)}{r.acct ? ` · ${r.acct}` : ''}</span></div>
      <button className="linkbtn small" onClick={onDel}>Delete</button>
    </div>
    <h3 className="aititle">{o.headline}</h3>
    {cur && <div className="facts auto aifacts">
      <div><span>Trades</span><b>{cur.trades}</b>{prev && <em className="mute">{prev.trades} before</em>}</div>
      <div><span>Net P&L</span><b className={cur.net >= 0 ? 'pos' : 'neg'}>{sm(cur.net)}</b>{prev && <em className={(d(cur.net, prev.net) || 0) >= 0 ? 'pos' : 'neg'}>{sm(d(cur.net, prev.net) || 0)} vs before</em>}</div>
      <div><span>Win rate</span><b>{pct(cur.winRate)}</b>{prev && prev.trades > 0 && <em className="mute">{pct(prev.winRate)} before</em>}</div>
      <div><span>Profit factor</span><b>{cur.profitFactor == null ? '∞' : cur.profitFactor.toFixed(2)}</b></div>
    </div>}
    <p className="aisum">{o.summary}</p>
    <div className="aigrid">
      {o.good.length > 0 && <div className="aibox good"><h4>✅ What worked</h4><ul>{o.good.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      {o.leaks.length > 0 && <div className="aibox leak"><h4>⚠️ Where money leaked</h4><ul>{o.leaks.map((x) => <li key={x}>{x}</li>)}</ul></div>}
    </div>
    {o.actions.length > 0 && <div className="aibox act"><h4>🎯 Your rules for the next {r.period === 'week' ? 'week' : 'month'}</h4><ol>{o.actions.map((x) => <li key={x}>{x}</li>)}</ol></div>}
    {o.mindset && <p className="aimind">“{o.mindset}”</p>}
    <p className="mute small" style={{ margin: 0 }}>Made {fdt(r.createdMs)} · numbers come from your journal; the AI explains them. Not financial advice.</p>
  </article>);
}

function ReportsTab() {
  const { user, profile, demo } = useApp(); const toast = useToast();
  const [reports, setReports] = useState<Report[] | null>(null), [credits, setCredits] = useState<Credits | null>(null), [available, setAvailable] = useState(true);
  const [period, setPeriod] = useState<'week' | 'month'>('week'), [acct, setAcct] = useState(''), [busy, setBusy] = useState(false);
  const accounts = profile?.accounts || [];

  const call = async (method: 'GET' | 'POST', body?: unknown) => {
    const r = await fetch('/api/ai', { method, cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user!.getIdToken()) }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { if (d.attempts || d.sample) console.warn('AI debug (admins only):', d.attempts || d.sample); throw Object.assign(new Error(d.error || 'Something went wrong.'), { upgrade: d.upgrade }); }
    return d;
  };
  useEffect(() => {
    if (!user || demo) { setReports([]); return; }
    call('GET').then((d) => { setReports(d.reports); setCredits(d.credits); setAvailable(d.available); }).catch((e) => { toast(e.message); setReports([]); });
  }, [user?.uid, demo]); // eslint-disable-line

  const make = async () => {
    if (demo) { toast('Sign up to get AI reports on your own trades.'); return; }
    setBusy(true);
    try { const d = await call('POST', { action: 'report', period, acct }); setReports((r) => [d.report, ...(r || [])]); setCredits((c) => ({ ...(c || { cost: undefined }), ...d.credits })); toast('Your AI report is ready'); }
    catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const del = async (id: string) => {
    if (!confirm('Delete this report? Credits are not refunded.')) return;
    try { await call('POST', { action: 'delete', id }); setReports((r) => (r || []).filter((x) => x.id !== id)); } catch (e: any) { toast(e.message); }
  };

  const cost = credits?.cost?.report ?? 5, unlimited = credits?.limit === -1;
  const left = credits ? (unlimited ? Infinity : Math.max(0, credits.limit - credits.used)) : 0;
  return (<>
    <div className="card aimake">
      <div>
        <h3 style={{ marginBottom: 4 }}><span><Ico k="spark" /> AI coach</span></h3>
        <p className="mute small" style={{ margin: 0 }}>Get an AI review of your trading: what worked, where money leaked and three rules for next time. Your numbers are worked out from your journal; only totals are sent to the AI, never your notes or account names.</p>
      </div>
      <div className="aictrl">
        <div className="seg" role="tablist">{(['week', 'month'] as const).map((p) => <button key={p} className={period === p ? 'on' : ''} onClick={() => setPeriod(p)}>{p === 'week' ? 'Last 7 days' : 'Last 30 days'}</button>)}</div>
        {accounts.length > 1 && <select value={acct} onChange={(e) => setAcct(e.target.value)} aria-label="Account"><option value="">All accounts</option>{accounts.map((a) => <option key={a}>{a}</option>)}</select>}
        <button className="btn pri" disabled={busy || !available || left < cost} onClick={make}>{busy ? 'Writing your report…' : `Create AI report · ${cost} credits`}</button>
      </div>
      {credits && <p className="small" style={{ margin: 0 }}><b>{unlimited ? 'Unlimited' : `${left} of ${credits.limit}`}</b> <span className="mute">AI credits left this month{unlimited ? '' : ' · resets on the 1st'}</span>
        {!unlimited && left < cost && <> · <Link href="/app/billing" style={{ textDecoration: 'underline' }}>Get Pro for 1,500 credits a month</Link></>}</p>}
      {!available && <p className="small warnbox" style={{ margin: 0 }}>The AI coach is being set up. Please check back soon.</p>}
    </div>
    {reports === null ? <div className="card"><p className="mute">Loading…</p></div>
      : !reports.length ? <div className="card"><p className="empty">No AI reports yet. Pick a period and create your first one.</p></div>
        : reports.map((r) => <ReportCard key={r.id} r={r} onDel={() => del(r.id)} />)}
  </>);
}

const TABS = [['today', 'Today'], ['ask', 'Ask'], ['agents', 'Agents'], ['reports', 'Reports'], ['rules', 'Auto-tag'], ['about', 'About me']] as const;
type Tab = (typeof TABS)[number][0];
export default function AiCoach() {
  const [tab, setTab] = useState<Tab>('today');
  useEffect(() => { const t = new URLSearchParams(location.search).get('tab') as Tab; if (TABS.some((x) => x[0] === t)) setTab(t); }, []);
  const go = (t: Tab) => { if (t === 'ask') { askAI(); return; } setTab(t); history.replaceState(null, '', t === 'today' ? '/app/ai' : '/app/ai?tab=' + t); };
  return (<div className="aicoach">
    <LeakHero />
    <div className="aitabs" role="tablist">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => go(k)}>{l}{k === 'ask' && <kbd>⌘K</kbd>}</button>)}</div>
    {tab === 'today' && <TodayTab />}
    {tab === 'agents' && <AgentsTab />}
    {tab === 'reports' && <ReportsTab />}
    {tab === 'rules' && <TagRulesTab />}
    {tab === 'about' && <AboutTab />}
  </div>);
}
