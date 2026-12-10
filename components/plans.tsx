'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { access, daysText, planLines, Plan } from '@/lib/plans';
import { money } from '@/lib/format';
import { Ico, Modal, useToast } from './ui';

const SOON_RX = / \(coming soon\)$/;
// Live features first; planned ones follow with a small "Soon" badge.
const FList = ({ ls }: { ls: string[] }) => {
  // On phones only the first few features show, with a button for the rest (all stay in the page for search engines).
  const [open, setOpen] = useState(false), all = [...ls.filter((l) => !SOON_RX.test(l)), ...ls.filter((l) => SOON_RX.test(l))], SHOW = 5;
  return (<>
    <ul className={'flist' + (open ? ' open' : '')}>{all.map((l, i) => {
      const soon = SOON_RX.test(l);
      return <li key={l} className={(soon ? 'soon' : '') + (i >= SHOW ? ' fmore' : '')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 10" /></svg><span>{soon ? <>{l.replace(SOON_RX, '')} <em className="soonb">Soon</em></> : l}</span></li>;
    })}</ul>
    {all.length > SHOW && <button type="button" className="fall" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'Show fewer features' : `See all ${all.length} features`}</button>}
  </>);
};
const isUsd = (m: { cur?: string; name: string }) => (m.cur ? m.cur === 'USD' : /usdt|usd|binance|erc20|crypto/i.test(m.name));

export function PlanCards({ ctx, onDone }: { ctx: 'home' | 'billing'; onDone?: () => void }) {
  const { config, profile } = useApp(); const { t } = useT();
  const [cyc, setCyc] = useState<'monthly' | 'annual'>('annual');
  const [payP, setPayP] = useState<Plan | null>(null); const [ibP, setIbP] = useState<Plan | null>(null);
  const ps = config.plans.filter((p) => !p.hidden), a = profile && profile.role !== 'admin' ? access(profile) : null, ibd = config.ib.days;
  const sv = Math.max(0, ...ps.filter((p) => p.m).map((p) => Math.round((1 - p.a / p.m) * 100)));
  let prev: Plan | null = null;
  const cards = ps.map((p) => {
    const lines = planLines(p), pl = prev ? planLines(prev) : null, ex = pl ? lines.filter((l) => !pl.includes(l)) : [], pn = prev && prev.name; prev = p;
    const price = cyc === 'annual' ? p.a : p.m, cur = !!(a && a.active && a.plan === p.id);
    let btn;
    const free = !!(p.m && p.ibLots > 0); // free through the partner broker, or paid
    if (ctx === 'home') btn = p.m ? <Link className={'btn ' + (p.popular ? 'pri' : '')} href="/signup">{t(free ? `Get ${p.name} free` : 'Get ' + p.name)}</Link> : <Link className="btn" href="/signup">{t('Start free')}</Link>;
    else if (!p.m) btn = <button className="btn" disabled>{a && a.via === 'trial' && a.active ? `Trial active · ${Math.ceil(a.left)} days left` : a && a.plan === 'free' ? 'Your current plan' : p.trialDays ? 'Trial used' : 'Free forever'}</button>;
    else btn = (<div className="btn2">
      {p.ibLots > 0 && <button className={'btn ' + (p.popular ? 'pri' : '')} onClick={() => setIbP(p)}>{cur && a!.via === 'ib' ? 'IB partner details' : t('Get it free via partner broker')}</button>}
      <button className={'btn ' + (p.popular && !p.ibLots ? 'pri' : '')} onClick={() => setPayP(p)}>{cur && a!.via === 'paid' ? 'Extend with payment' : t('Pay for ' + p.name)}</button>
    </div>);
    return (
      <div key={p.id} className={`plan ${p.popular ? 'hl' : ''} ${cur ? 'cur' : ''}`}>
        {p.popular && <span className="pop">{t('Most popular')}</span>}{cur && <span className="pop curp">Your plan</span>}
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div><h3>{p.name}</h3><span className="mute small">{t(p.tag)}</span></div>
          <div style={{ textAlign: 'right' }}>{free
            ? <><div className="pr">{t('Free')}</div><span className="chipv">{t('with our partner broker')}</span></>
            : p.m
            ? <><div className="pr">${price}<small> /mo</small></div><span className="chipv">{cyc === 'annual' ? `$${(p.a * 12).toLocaleString()} billed yearly` : `Save ${Math.round((1 - p.a / p.m) * 100)}% on annual`}</span></>
            : <><div className="pr">$0</div><span className="chipv">{t('No card needed')}</span></>}</div>
        </div>
        {free && <div className="ibline"><Ico k="sync" /><span><b>{t('How it is free')}</b><br /><span className="mute small">Open your trading account under our partner code and trade {p.ibLots}+ lots every {ibd} days.</span><br /><span className="mute small">Or pay ${price}/mo{cyc === 'annual' ? ` ($${(p.a * 12).toLocaleString()} billed yearly)` : ''}.</span></span></div>}
        {!p.m && config.ref.rewardDays > 0 && <div className="ibline"><Ico k="gift" /><span><b>{t('Want Pro for free?')}</b><br /><span className="mute small">Invite a friend: you both get +{daysText(config.ref.rewardDays)} of Pro.</span></span></div>}
        <div style={{ marginTop: 14 }}>{btn}</div>
        {!pl && <FList ls={lines} />}
        {ex.length > 0 && <div className="excl"><b>Everything in {pn}, plus</b><FList ls={ex} /></div>}
      </div>
    );
  });
  return (<>
    <div style={{ display: 'flex', gap: 14, alignItems: 'center', justifyContent: 'flex-end', flexWrap: 'wrap', marginTop: 18 }}>
      {sv > 0 && <span className="save">Save up to {sv}% on annual</span>}
      <div className="cyc" role="group" aria-label="Billing period">
        <button className={cyc === 'monthly' ? 'on' : ''} onClick={() => setCyc('monthly')} aria-pressed={cyc === 'monthly'}>{t('Monthly')}</button>
        <button className={cyc === 'annual' ? 'on' : ''} onClick={() => setCyc('annual')} aria-pressed={cyc === 'annual'}>{t('Annual')}</button>
      </div>
    </div>
    <div className="plans">{cards}</div>
    {payP && <PayModal plan={payP} cyc={cyc} onClose={() => { setPayP(null); onDone && onDone(); }} />}
    {ibP && <IbModal plan={ibP} onClose={() => { setIbP(null); onDone && onDone(); }} />}
  </>);
}

function PayModal({ plan, cyc, onClose }: { plan: Plan; cyc: 'monthly' | 'annual'; onClose: () => void }) {
  const { config, createRequest } = useApp(); const toast = useToast(); const { t } = useT();
  const usd = cyc === 'annual' ? plan.a * 12 : plan.m, bdt = Math.round(usd * (config.pay.rate || 0));
  const [mi, setMi] = useState(0); const [sender, setSender] = useState(''); const [txn, setTxn] = useState(''); const [busy, setBusy] = useState(false);
  const m = config.pay.methods[mi]; const usdm = m ? isUsd(m) : true;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true);
    try {
      // Taka (BDT) appears only inside this payment flow.
      await createRequest({ type: 'pay', plan: plan.id, cycle: cyc, usd, amount: usdm ? `${usd} USDT` : `৳${bdt.toLocaleString()}`, method: m.name, sender: sender.trim(), txn: txn.trim() });
      toast('Payment sent for checking'); onClose();
    } catch (err: any) { toast(err.message || 'Could not send'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={t('Pay for ' + plan.name)}>
      <div className="facts" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}><div><span>Billing</span><b>{cyc === 'annual' ? '1 year' : '1 month'}</b></div><div><span>Price</span><b>{money(usd, 0)}</b></div></div>
      <form onSubmit={submit}>
        <label className="f">{t('Payment method')}<select value={mi} onChange={(e) => setMi(+e.target.value)}>{config.pay.methods.map((x, i) => <option key={i} value={i}>{x.name}</option>)}</select></label>
        {m && <div className="payinfo">
          <div><span className="mute small">Send to</span><div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}><b className="code" style={{ fontSize: 15, overflowWrap: 'anywhere', flex: '1 1 220px' }}>{m.acct}</b>
            <button type="button" className="btn sm" onClick={() => navigator.clipboard.writeText(m.acct).then(() => toast('Copied'), () => toast(m.acct))}>Copy</button></div></div>
          {m.note && <p className="small" style={{ margin: '8px 0 0' }}>{m.note}</p>}
          <p className="small" style={{ margin: '8px 0 0' }}>Amount: <b>{usdm ? `${usd} USDT` : `৳${bdt.toLocaleString()}`}</b>{!usdm && <span className="mute"> (converted at the admin’s rate)</span>}</p>
        </div>}
        <label className="f">Your wallet, number or account you paid from<input value={sender} onChange={(e) => setSender(e.target.value)} required autoComplete="off" /></label>
        <label className="f">{t('Transaction ID')} (TxID / hash)<input value={txn} onChange={(e) => setTxn(e.target.value)} required autoComplete="off" /></label>
        <button className="btn pri" disabled={busy}>{t('Submit for checking')}</button>
        <p className="mute small" style={{ margin: 0 }}>This is a manual payment. Your plan turns on as soon as an admin confirms it.</p>
      </form>
    </Modal>
  );
}

function IbModal({ plan, onClose }: { plan: Plan; onClose: () => void }) {
  const { config, createRequest, profile } = useApp(); const toast = useToast();
  const c = config.ib, a = access(profile), s = profile?.sub;
  const [v, setV] = useState({ plan: plan.id, broker: c.brokers[0]?.name || '', acct: '', email: profile?.email || '' }); const [ok, setOk] = useState(false); const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!ok) return; setBusy(true);
    try { await createRequest({ type: 'ib', plan: v.plan, broker: v.broker, acct: v.acct.trim(), email: v.email.trim() }); toast('Claim sent. We will check the IB report.'); onClose(); }
    catch (err: any) { toast(err.message || 'Could not send'); } finally { setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Get ${plan.name} free via IB`}>
      {a.active && a.via === 'ib' && <p className="small" style={{ marginTop: 0 }}>You’re an IB member with {s?.broker} account {s?.acct}. Submit again only to change plan or account.</p>}
      <ol className="ibsteps">
        <li><b>Use our partner code.</b> Open a new account with a partner broker, or ask your broker to move your account under our code.
          {c.brokers.map((b) => (<div className="brk" key={b.name}><span><b>{b.name}</b><br /><span className="mute small">Partner code</span> <b className="code" style={{ fontSize: 15 }}>{b.code}</b></span>{b.link && /^https?:\/\//.test(b.link) && <a className="btn sm pri" href={b.link} target="_blank" rel="noopener noreferrer">Open account</a>}</div>))}</li>
        <li><b>Send your account number</b> with the form below.</li>
        <li><b>Trade {plan.ibLots}+ lots every {c.days} days</b> to keep {plan.name} free. Below the target, the plan ends at the end of the cycle; your data stays safe.</li>
      </ol>
      <form onSubmit={submit}>
        <div className="grid2">
          <label className="f">Plan<select value={v.plan} onChange={(e) => setV({ ...v, plan: e.target.value })}>{config.plans.filter((x) => x.ibLots).map((x) => <option key={x.id} value={x.id}>{x.name} · {x.ibLots} lots / {c.days} days</option>)}</select></label>
          <label className="f">Broker<select value={v.broker} onChange={(e) => setV({ ...v, broker: e.target.value })}>{c.brokers.map((b) => <option key={b.name}>{b.name}</option>)}</select></label>
        </div>
        <label className="f">Trading account number (login ID)<input value={v.acct} onChange={(e) => setV({ ...v, acct: e.target.value })} required inputMode="numeric" autoComplete="off" /></label>
        <label className="f">Email used at the broker<input type="email" value={v.email} onChange={(e) => setV({ ...v, email: e.target.value })} required /></label>
        <div className="chk"><input type="checkbox" id="ibok" checked={ok} onChange={(e) => setOk(e.target.checked)} required /><label htmlFor="ibok" className="small">I agree that the broker shares this account’s trading volume with TradeLogView so my lots can be checked.</label></div>
        <button className="btn pri" disabled={busy}>Send claim</button>
      </form>
    </Modal>
  );
}
