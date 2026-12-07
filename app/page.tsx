'use client';
import { PHBadge } from '@/components/producthunt';
import { appLd, faqLd, ld } from '@/lib/seo';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Trade } from '@/lib/stats';
import { PublicShell, useDemo } from '@/components/public';
import { PlanCards } from '@/components/plans';
import { Ico, MiniRadar, EquityChart } from '@/components/ui';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { refText } from '@/lib/plans';
import { useG } from '@/components/guide';
import { sampleTrades, stats, edge, scoreLabel, whatIf, bestWhatIf, WHATIF } from '@/lib/stats';
import { cls, kf, pct, pfs, sm, ymd } from '@/lib/format';

const FEATURES = [
  ['import', 'CSV import from any broker', 'MetaTrader, Exness, IBKR and more. Cent accounts, swaps and commissions are handled for you, and duplicates are skipped.'],
  ['reports', 'Deep performance reports', 'Win rate, profit factor, expectancy and drawdown, broken down by setup, symbol, weekday, hour and hold time.'],
  ['cal', 'P&L calendar', 'See every trading day at a glance and jump straight into that day’s journal.'],
  ['journal', 'Daily journal', 'Write your pre-market plan and post-session review beside the numbers the day produced.'],
  ['target', 'Edge score and what-if', 'One score for your edge, plus instant what-if tests: only your best setups, no afternoon trades, stop after two losses.'],
  ['lock', 'Private and community-built', 'Your trade data stays yours, protected by database rules. The code is public on GitHub and improved by traders and developers.'],
];

function HeroCal({ ts }: { ts: ReturnType<typeof sampleTrades> }) {
  const days: Record<string, number> = {}; ts.forEach((t) => { const k = ymd(t.closeTime); days[k] = (days[k] || 0) + t.pnl; });
  const l = new Date(ts[ts.length - 1].closeTime), M = l.getMonth(), first = new Date(l.getFullYear(), M, 1), st = new Date(first); st.setDate(1 - first.getDay());
  const cells = Array.from({ length: 35 }, (_, i) => { const d = new Date(st); d.setDate(st.getDate() + i); const v = days[ymd(d)], inM = d.getMonth() === M;
    return <div key={i} className={`c ${v == null ? '' : v >= 0 ? 'gain' : 'loss'} ${inM ? '' : 'out'}`}><span className="dd">{d.getDate()}</span>{v != null && inM && <b>{kf(v)}</b>}</div>; });
  return (<><div className="mute small" style={{ marginBottom: 6 }}>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</div>
    <div className="cal mini" style={{ gridTemplateColumns: 'repeat(7,minmax(0,1fr))' }}>{['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((x, i) => <div className="h" key={i}>{x}</div>)}{cells}</div></>);
}

export default function Home() {
  const { config } = useApp(); const { t } = useT(); const g = useG(); const demo = useDemo(); const c = config.cms;
  // Sample trades depend on today's date and the visitor's time zone, so they are built in the
  // browser only. Building them on the server made its HTML disagree with the page (React error 418).
  const [ts, setTs] = useState<Trade[]>([]);
  useEffect(() => { setTs(sampleTrades()); }, []);
  const ready = ts.length > 0;
  const s = ready ? stats(ts) : null, e = s ? edge(s) : null, wk = ready ? bestWhatIf(ts) : null, wi = wk ? whatIf(wk, ts) : null;
  return (
    <PublicShell>
      <section className="hero2"><div className="wrap">
        <div className="htext">
          <span className="kick">{t('Trading journal · Community-built')}</span>
          <script type="application/ld+json" dangerouslySetInnerHTML={ld([appLd, ...(c.faq.length ? [faqLd(c.faq.map((f) => ({ q: t(f.q), a: t(f.a) })))] : [])])} />
          <h1>{t(c.hero.title)}</h1>
          <p className="sub">{t(c.hero.sub)}</p>
          <div className="ctas"><Link className="btn pri lg" href="/signup">{t(c.hero.cta)} →</Link><button className="btn lg" onClick={demo}>{t(c.hero.cta2)}</button></div>
          <p className="mute small" style={{ marginTop: 14 }}>{t('Free forever · Import any broker CSV · No card needed')}</p>
          <PHBadge className="hero-ph" />
        </div>
        <div className="shot" aria-label="Product preview with sample data">
          <div className="device">
            <div className="drail">{['dash', 'journal', 'flask', 'spark', 'users'].map((k, i) => <span key={k} className={i ? '' : 'on'}><Ico k={k} /></span>)}</div>
            <div className="dmain">
              <div className="dtop"><b>{t('Dashboard')}</b><span className="mute small">Sample account</span></div>
              {s ? <><div className="dk">{[[t('Net P&L'), sm(s.net), cls(s.net)], ['Win rate', pct(s.wr), ''], [t('Profit factor'), pfs(s.pf), '']].map((k) => <div key={k[0]}><span>{k[0]}</span><b className={k[2]}>{k[1]}</b></div>)}</div>
              <HeroCal ts={ts} /></> : <div className="demo-wait" aria-hidden="true" />}
            </div>
          </div>
          {wi && e && <><div className="float f-ai"><div className="msg u">What if: {WHATIF.find((x) => x[0] === wk)![1].toLowerCase()}?</div><div className="msg a"><div className={'wibig ' + cls(wi.d)}>{sm(wi.d)}</div><p>{wi.text}</p></div></div>
          <div className="float f-score"><div className="fsrow"><MiniRadar e={e} /><div><span className="mute small">{t('Edge score')}</span><div className="score sm">{e.score}</div></div><span className="tag ok">{t(scoreLabel(e.score))}</span></div><div className="scale"><i style={{ left: e.score + '%' }} /></div></div></>}
        </div>
      </div><p className="wrap mute small" style={{ marginTop: 18 }}>{t('Preview uses sample data from the demo account.')}</p></section>

      <section className="strip"><div className="wrap"><span className="mute small">{t('Everything in one place')}</span>{['CSV and MT4/MT5 import', 'Reports', 'Calendar', 'Playbooks', 'Share cards', 'Mentor mode', 'Free calculators', 'Prop firm tracker', 'AI coach', 'Ask AI', 'Progress tracker', 'Backtesting (soon)', 'Trade replay (soon)'].map((x) => <span className="chip" key={x}>{t(x)}</span>)}</div></section>

      <section className="band facts4"><div className="wrap">{[['$0', 'to start, no card'], ['25+', 'statistics and breakdowns'], ['10', 'languages'], ['3', 'ways to get Pro']].map((f) => <div key={f[1]}><b>{f[0]}</b><span>{t(f[1])}</span></div>)}</div></section>

      <section className="band" id="features" style={{ paddingTop: 10 }}><div className="wrap">
        <h2>{t('Journal & analytics')}</h2>
        <div className="row even" style={{ marginTop: 18 }}>
          <div className="card"><h3>{t('Cumulative net P&L')}<span className="mute small">Sample data</span></h3>{ready ? <EquityChart trades={ts} id="heq" /> : <div className="demo-wait eq" aria-hidden="true" />}</div>
          <div>{FEATURES.map((f) => (<div className="lrow" key={f[1]} style={{ alignItems: 'flex-start', justifyContent: 'flex-start', gap: 14 }}><span className="aic"><Ico k={f[0]} /></span><div><b>{f[1]}</b><p className="mute small" style={{ margin: '2px 0 0' }}>{f[2]}</p></div></div>))}</div>
        </div>
      </div></section>

      <section className="band" id="ai-coach" style={{ paddingTop: 10 }}><div className="wrap">
        <h2>{t('An AI coach and a Progress tracker that work on your own trades')}</h2>
        <p className="mute" style={{ fontSize: 17, margin: '8px 0 0', maxWidth: 760 }}>{t('Most losses come from broken rules, not a bad strategy. TradeLogView finds the habits that cost you money and helps you stop them, one day at a time.')}</p>
        <div className="row even" style={{ marginTop: 18 }}>
          <div className="card"><h3>{t('AI coach')}</h3><ul className="clean">{['Ask AI: chat with your journal from any page and get answers, with charts, from your real numbers', 'Start my day: one focus rule and a short plan built from your own history', 'Review my day: a graded session review that prices every mistake', 'Auto-tag rules in plain English, and agents that plan, review and tag for you'].map((x) => <li key={x}>{t(x)}</li>)}</ul><Link className="linkbtn" href="/ai-trading-journal">{t('About the AI trading journal')} →</Link></div>
          <div className="card"><h3>{t('Progress tracker')}</h3><ul className="clean">{['Your own rules checked on every trade: stop loss, daily loss limit, max trades, stop after losses', 'A “stop trading for today” alert the moment a rule is hit', 'A discipline score, streaks and a calendar of the days you kept your rules', 'What breaking each rule cost you, and a 5-level path to better habits'].map((x) => <li key={x}>{t(x)}</li>)}</ul><Link className="linkbtn" href="/prop-firm-trading-journal">{t('Built for prop firm challenges')} →</Link></div>
        </div>
      </div></section>

      <section className="band os"><div className="wrap"><h2>{t('Built by the trading community')}</h2><p>{t('The code is public on GitHub. Anyone can improve TradeLogView — and every developer whose work is merged gets lifetime Ultra free and their name on our website.')}</p><p style={{ marginTop: 14 }}><Link className="btn pri" href="/developer">{t('Become a contributor')} →</Link></p></div></section>

      <section className="band" id="pricing"><div className="wrap">
        <h2>{t('Find the plan that fits your trading')}</h2>
        <p className="mute" style={{ fontSize: 17, margin: '8px 0 0' }}>{t('Starter is free forever. Get Pro free through our partner broker or by inviting friends, or pay monthly.')}</p>
        <PlanCards ctx="home" />
      </div></section>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap"><div className="card refband">
        <span className="gift" aria-hidden="true">🎁</span>
        <div><h2 style={{ margin: 0 }}>{t('Invite friends, trade with Pro for free')}</h2>
          <p className="mute" style={{ margin: '6px 0 0', fontSize: 16 }}>{refText(g('Every new trader who joins with your link gets {i} of Pro free — and you get another {r} of Pro for each friend who starts journaling. No limit.'), config)}</p></div>
        <Link className="btn pri lg" href="/signup">{t('Get your invite link')} →</Link>
      </div></div></section>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap"><h2>{t('Free tools and guides')}</h2>
        <div className="reshub">
          <div><h3>{t('Calculators')}</h3><ul>{[['/tools/position-size-calculator', 'Position size calculator'], ['/tools/prop-firm-challenge-tracker', 'Prop firm challenge tracker'], ['/tools/margin-calculator', 'Margin calculator'], ['/tools/risk-of-ruin-calculator', 'Risk of ruin calculator'], ['/tools', 'All 11 free tools →']].map(([h, n]) => <li key={h}><Link href={h}>{n}</Link></li>)}</ul></div>
          <div><h3>{t('Prop firm traders')}</h3><ul>{[['/guides/how-to-pass-ftmo-challenge', 'How to pass the FTMO Challenge'], ['/guides/prop-firm-daily-drawdown-explained', 'Daily drawdown explained'], ['/guides/ftmo-vs-fundednext-vs-the5ers', 'FTMO vs FundedNext vs The5ers'], ['/guides', 'All guides →']].map(([h, n]) => <li key={h}><Link href={h}>{n}</Link></li>)}</ul></div>
          <div><h3>{t('Journaling')}</h3><ul>{[['/trading-journal-template', 'Free trading journal template (Excel)'], ['/guides/how-to-keep-a-trading-journal', 'How to keep a trading journal'], ['/guides/export-mt5-trade-history', 'Export your MT5 history'], ['/compare/best-trading-journal', 'Best trading journals compared']].map(([h, n]) => <li key={h}><Link href={h}>{n}</Link></li>)}</ul></div>
        </div>
      </div></section>
      {c.faq.length > 0 && <section className="band glassband"><div className="wrap" style={{ maxWidth: 820 }}><h2>{t('Frequently asked questions')}</h2>
        <div className="faq">{c.faq.map((f, i) => <details key={i}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div></div></section>}
    </PublicShell>
  );
}
