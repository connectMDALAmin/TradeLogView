'use client';
import { ShareResults } from '@/components/sharecard';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { stats, edge, insights, WHATIF, whatIf, bestWhatIf, Trade } from '@/lib/stats';
import { cls, fdate, money, pct, pfs, sm } from '@/lib/format';
import { BarChart, Calendar, EquityChart, Gauge, Ring, ScoreCard } from '@/components/ui';
import { TradeDrawer, TradeTable } from '@/components/trades';
import { EmptyState } from '@/components/empty';
import { GetStarted, Hd, Tip } from '@/components/guide';
import { AdSlot } from '@/components/adslot';
import { checkDay, circuit } from '@/lib/progress';
import { ymd } from '@/lib/format';

const Kpi = ({ label, tip, val, side, foot, pill }: any) => (
  <div className="kpi"><div className="kh"><span>{label}{tip && <Tip k={tip} />}</span>{pill}</div><div className="kb"><div>{val}</div>{side}</div><small>{foot}</small></div>
);

export default function Dashboard() {
  const { trades, visible: ts, journal, progress, acct } = useApp(); const { t } = useT(); const router = useRouter();
  const [open, setOpen] = useState<Trade | null>(null); const [wk, setWk] = useState<string | null>(null);
  if (!trades.length) return <EmptyState />;
  const s = stats(ts), e = edge(s), k = wk || (ts.length ? bestWhatIf(ts) : 'top2'), wi = whatIf(k, ts), ins = insights(ts, s);
  const daily = Object.entries(s.days).slice(-40).map(([d, v]) => ({ l: d.slice(5).replace('-', '/'), full: fdate(d + 'T12:00'), v }));
  const td = ymd(Date.now()), brk = progress?.rules?.length ? circuit(checkDay(td, trades.filter((x) => ymd(x.closeTime) === td && (acct === 'all' || x.account === acct)), journal[td], progress.rules, td), progress.rules) : null;
  return (<>
    <GetStarted />
    {brk?.stop && <Link href="/app/progress" className="breaker stop dashbrk"><b>⛔ Your rules say: stop trading for today</b><span>{brk.reasons.join(' ')} Open your Progress tracker →</span></Link>}
    <div className="sharebar"><ShareResults trades={ts} /></div>
    <div className="kpis k5">
      <Kpi label={t('Net P&L')} tip="netpnl" val={<b className={cls(s.net)}>{sm(s.net)}</b>} foot={`${s.w} wins · ${s.l} losses · fees ${money(s.fees, 0)}`} pill={<span className="pill">{s.n} trades</span>} />
      <Kpi label={t('Trade win %')} tip="winrate" val={<b>{pct(s.wr)}</b>} side={<Gauge f={s.wr} />} foot={`${s.w} won · ${s.l} lost`} />
      <Kpi label={t('Profit factor')} tip="pf" val={<b>{pfs(s.pf)}</b>} side={<Ring f={s.gw / (s.gw - s.gl || 1)} />} foot={`${money(s.gw, 0)} won · ${money(s.gl, 0)} lost`} />
      <Kpi label={t('Day win %')} tip="daywin" val={<b>{pct(s.dayWr)}</b>} side={<Gauge f={s.dayWr} />} foot={`${Math.round(s.dayWr * s.dayN)} green of ${s.dayN} days`} />
      <Kpi label={t('Avg win / loss')} tip="avgwl" val={<b>{s.rr.toFixed(2)}</b>} foot={<><span className="wl"><i style={{ flex: Math.max(0.01, s.avgW) }} /><i style={{ flex: Math.max(0.01, -s.avgL) }} /></span><span className="wlv"><span className="pos">{money(s.avgW, Math.abs(s.avgW) < 100 ? 2 : 0)}</span><span className="neg">{money(s.avgL, Math.abs(s.avgL) < 100 ? 2 : 0)}</span></span></>} />
    </div>
    <div className="row3">
      <div className="card"><h3><Hd k="edge">{t('Edge score')}</Hd></h3><ScoreCard e={e} /></div>
      <div className="card"><h3><Hd k="equity">{t('Cumulative net P&L')}</Hd><span className="mute small">Max drawdown {money(s.dd, 0)}</span></h3><EquityChart trades={ts} /></div>
      <div className="card"><h3><Hd k="daily">{t('Net daily P&L')}</Hd><span className="mute small">Last 40 trading days</span></h3><BarChart data={daily} /></div>
    </div>
    <div className="row rt">
      <div className="card"><h3>{t('Recent trades')}<Link className="btn sm" href="/app/trades">{t('View all')}</Link></h3><TradeTable trades={ts.slice(-9).reverse()} compact /></div>
      <div className="card"><Calendar trades={ts} journal={journal} onDay={(d) => router.push('/app/journal?d=' + d)} /></div>
    </div>
    <div className="row even">
      <div className="card"><h3><Hd k="whatif">{t('What if…')}</Hd><span className="tag">Free</span></h3>
        <div className="chat" style={{ minHeight: 0, maxHeight: 'none' }}><div className="msg u">What if: {WHATIF.find((x) => x[0] === k)![1].toLowerCase()}?</div><div className="msg a"><div className={'wibig ' + cls(wi.d)}>{sm(wi.d)}</div><p>{wi.text}</p></div></div>
        <div className="chips" style={{ marginTop: 12 }}>{WHATIF.map((x) => <button key={x[0]} className={'chip ' + (x[0] === k ? 'on' : '')} onClick={() => setWk(x[0])} aria-pressed={x[0] === k}>{x[1]}</button>)}</div>
      </div>
      <div className="card"><h3><Hd k="insights">{t('Insights')}</Hd></h3>{ins.length ? <ul className="ins">{ins.map((i, n) => <li key={n} className={i[0] ? 'g' : ''}>{i[1]}</li>)}</ul> : <p className="empty">Add at least 8 trades to see insights.</p>}</div>
    </div>
    <AdSlot place="app" />
  </>);
}
