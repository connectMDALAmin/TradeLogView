'use client';
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { access, VIA, planOf, daysText } from '@/lib/plans';
import { DAY, fdate } from '@/lib/format';
import { PlanCards } from '@/components/plans';
import { useAccessLog } from '@/lib/history';
import { AccessTimeline } from '@/components/history';

const REQST: Record<string, string> = { pending: 'Waiting for check', approved: 'Approved', rejected: 'Rejected', cancelled: 'Cancelled' };

export default function Billing() {
  const { profile, config, myRequests, trades, demo } = useApp(); const { t } = useT();
  const [reqs, setReqs] = useState<any[]>([]);
  const log = useAccessLog(demo ? null : profile?.uid);
  const load = useCallback(() => { myRequests().then(setReqs).catch(() => setReqs([])); }, [myRequests]);
  useEffect(() => { load(); }, [profile?.uid]); // eslint-disable-line
  if (!profile) return null;
  if (profile.role === 'admin') return <div className="card"><p style={{ margin: 0 }}>Admins have full access. Manage plans, payments and IB members in the <Link href="/app/admin">Admin panel</Link>.</p></div>;
  const a = access(profile), s = profile.sub, p = config.plans.find((x) => x.id === (a.via === 'free' ? 'free' : s.plan)) || config.plans[0], tot = Math.max(1, (s.endMs - s.startMs) / DAY);
  const pn = (id: string) => (config.plans.find((x) => x.id === id) || { name: id }).name;
  const need = p.ibLots || 0, f = need ? Math.min(1, (s.lots || 0) / need) : 1;
  const est = trades.filter((x) => x.unit === 'lots' && new Date(x.closeTime).getTime() >= s.startMs).reduce((n, x) => n + x.qty, 0);
  const L = (id: string) => (config.plans.find((x) => x.id === id) || ({} as any)).ibLots || 0;
  return (<>
    <div className="row">
      {!a.active ? <div className="card lockhero"><span className="tag bad">{s.via === 'trial' ? 'Trial ended' : 'Access ended'}</span>
        <h2 style={{ margin: '10px 0 6px' }}>{s.via === 'trial' ? 'Your free trial has ended' : `Your ${p.name} access ended on ${fdate(s.endMs)}`}</h2>
        <p className="mute" style={{ margin: 0 }}>Your trades and notes are safe. Choose how to continue below: pay for a plan, or get it free by trading through our IB partner.</p></div>
        : a.via === 'free' ? <div className="card"><h3>{t('Your access')}<span className="tag ok">{p.name} · Free forever</span></h3>
          <p className="mute" style={{ margin: 0 }}>Your {p.name} plan is free with no time limit. Upgrade to Pro for more trading accounts, higher limits and no ads. Pay below, or get it free by trading through our partner broker or inviting friends.</p></div>
        : <div className="card"><h3>{t('Your access')}<span className="tag ok">{p.name} · {VIA[s.via] || s.via}</span></h3>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><b style={{ font: '700 36px var(--font-tight),Inter,sans-serif' }}>{Math.ceil(a.left)}</b><span className="mute">day{Math.ceil(a.left) === 1 ? '' : 's'} left · until {fdate(s.endMs)}</span></div>
          <div className="bar"><i style={{ width: Math.max(3, Math.min(100, (a.left / tot) * 100)) + '%' }} /></div>
          {s.via === 'ib' && <div className="ibbox"><div className="meter" style={{ gridTemplateColumns: '8.5em minmax(0,1fr) 6.5em' }}><span>Lots this cycle</span><i><b style={{ width: f * 100 + '%', ...(f >= 1 ? {} : { background: 'var(--accent)' }) }} /></i><span className="mute">{(s.lots || 0).toFixed(2)} / {need}</span></div>
            <p className={'small ' + (f >= 1 ? 'pos' : '')} style={{ margin: '6px 0 0' }}>{f >= 1 ? `Target met. ${p.name} renews free when this cycle ends on ${fdate(s.endMs)}.` : `Trade ${(need - (s.lots || 0)).toFixed(2)} more lots before ${fdate(s.endMs)} to renew ${p.name} for free.`}</p>
            <p className="mute small" style={{ margin: '4px 0 0' }}>{s.broker}{s.acct ? ' · account ' + s.acct : ''} · lots are checked from the broker’s IB report</p>
            {est > 0 && <p className="small" style={{ margin: '6px 0 0' }}>Your imported trades this cycle: <b>{est.toFixed(2)} lots</b> (estimate; the broker’s report decides).</p>}</div>}
          {s.via === 'trial' && <p className="mute small" style={{ margin: '10px 0 0' }}>Nothing is charged automatically. When the trial ends, pay for Pro or claim it free through our IB partner.</p>}</div>}
      <div className="card"><h3>{t('Your requests')}</h3>
        {reqs.length ? <div className="scroll"><table className="stack"><thead><tr><th>Date</th><th>Request</th><th>Status</th></tr></thead><tbody>{reqs.map((r) => (
          <tr key={r.id}><td data-l="Date">{fdate(r.at)}</td><td data-l="Request">{r.type === 'pay' ? `${pn(r.plan)} · ${r.method} · ${r.txn}` : `${pn(r.plan)} via IB · ${r.broker} ${r.acct}`}</td>
            <td data-l="Status"><span className={'tag ' + (r.status === 'approved' ? 'ok' : r.status === 'rejected' || r.status === 'cancelled' ? 'bad' : '')}>{REQST[r.status] || r.status}</span>{r.note && <><br /><span className="small mute">{r.note}</span></>}</td></tr>))}</tbody></table></div>
          : <p className="empty">{demo ? 'Create an account to send payment or IB requests.' : 'No payment or IB requests yet.'}</p>}
      </div>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>Access history<span className="mute small">Every change to your plan, with the reason</span></h3><AccessTimeline list={log} plans={config.plans} /></div>
    <h2 style={{ margin: '18px 0 0' }}>{t('Choose your plan')}</h2>
    <PlanCards ctx="billing" onDone={load} />
    <div className="card refband" style={{ marginTop: 14 }}><span className="gift" aria-hidden="true">🎁</span><div><h3 style={{ margin: 0 }}>Get Pro free by inviting friends</h3><p className="mute" style={{ margin: '4px 0 0' }}>Each friend who joins with your link and adds a trade gives you another {daysText(config.ref.rewardDays)} of Pro.</p></div><Link className="btn pri" href="/app/referrals">Refer & earn</Link></div>
    <div className="card" style={{ marginTop: 14 }}><h3>How the IB partner option works</h3>
      <div className="steps" style={{ marginTop: 6 }}>{[['1', 'Open or move your account', 'Open a trading account with a partner broker using our partner code, or ask your broker to move your existing account under it.'], ['2', 'Send us your account number', `Submit the claim form. An admin checks the broker’s IB report and turns your plan on for ${config.ib.days} days.`], ['3', 'Trade to renew', `Trade the monthly lot target in each ${config.ib.days}-day cycle (Pro ${L('pro')} lots, Ultra ${L('ultra')} lots) and your plan renews for free.`]].map((x) => <div key={x[0]}><b>{x[0]}</b><h3>{x[1]}</h3><p className="mute" style={{ margin: '6px 0 0' }}>{x[2]}</p></div>)}</div>
      <p className="mute small" style={{ margin: '14px 0 0' }}>We never ask for your trading password. Partner brokers: {config.ib.brokers.map((b) => b.name).join(', ') || 'set by admin'}.</p>
    </div>
  </>);
}
