'use client';
import { useApp } from '@/lib/store';
import { stats, groupBy, holdMin, DOW } from '@/lib/stats';
import { dur, money, pad, pct } from '@/lib/format';
import { BarChart, Breakdown } from '@/components/ui';
import { EmptyState } from '@/components/empty';

const DURB: [string, number][] = [['Under 5m', 5], ['5–15m', 15], ['15–30m', 30], ['30–60m', 60], ['1–2h', 120], ['2–24h', 1440], ['Over 1 day', 1e12]];
export default function Reports() {
  const { trades, visible: ts } = useApp();
  if (!trades.length) return <EmptyState />;
  const s = stats(ts);
  const hours = groupBy(ts, (t) => pad(new Date(t.openTime).getHours()) + ':00').sort((a, b) => a.label.localeCompare(b.label));
  const wd = groupBy(ts, (t) => DOW[new Date(t.openTime).getDay()]).sort((a, b) => DOW.indexOf(a.label) - DOW.indexOf(b.label));
  const dg = groupBy(ts, (t) => { const h = holdMin(t); return (DURB.find((b) => h < b[1]) || DURB[DURB.length - 1])[0]; }).sort((a, b) => DURB.findIndex((x) => x[0] === a.label) - DURB.findIndex((x) => x[0] === b.label));
  const risk: [string, string | number][] = [['Total trades', s.n], ['Winning / losing', `${s.w} / ${s.l}`], ['Gross profit', money(s.gw)], ['Gross loss', money(s.gl)], ['Expectancy per trade', money(s.exp)], ['Largest win', money(s.bw)], ['Largest loss', money(s.bl)], ['Average hold', dur(s.hold)], ['Hold: winners / losers', `${dur(s.hW)} / ${dur(s.hL)}`], ['Max consecutive wins', s.mcw], ['Max consecutive losses', s.mcl], ['Trading days', s.dayN], ['Green days', pct(s.dayWr)], ['Best day', money(s.bestDay)], ['Worst day', money(s.worstDay)], ['Max drawdown', money(s.dd)], ['Recovery factor', s.rf.toFixed(2)], ['Total fees', money(s.fees)]];
  return (<>
    <div className="row"><div className="card"><h3>Net P&L by hour opened</h3><BarChart data={hours.map((g) => ({ l: g.label.slice(0, 2), full: g.label + ' · ' + g.n + ' trades', v: g.net }))} /></div>
      <div className="card"><h3>Key statistics</h3><table className="kv"><tbody>{risk.map((r) => <tr key={r[0]}><td className="mute">{r[0]}</td><td className="n"><b>{r[1]}</b></td></tr>)}</tbody></table></div></div>
    <div className="row even"><div className="card"><h3>By weekday</h3><Breakdown rows={wd} /></div><div className="card"><h3>By hold time</h3><Breakdown rows={dg} /></div></div>
    <div className="row even"><div className="card"><h3>By setup</h3><Breakdown rows={groupBy(ts, (t) => t.setup || 'No setup').sort((a, b) => b.net - a.net)} /></div>
      <div className="card"><h3>By mistake</h3><Breakdown rows={groupBy(ts, (t) => t.mistakes).sort((a, b) => a.net - b.net)} empty="No mistakes tagged in this view." /></div></div>
    <div className="row even"><div className="card"><h3>By symbol<span className="mute small">Top 12 by trade count</span></h3><Breakdown rows={groupBy(ts, (t) => t.symbol).sort((a, b) => b.n - a.n).slice(0, 12).sort((a, b) => b.net - a.net)} /></div>
      <div className="card"><h3>Long vs short</h3><Breakdown rows={groupBy(ts, (t) => (t.side === 'long' ? 'Long' : 'Short'))} /><h3 style={{ margin: '22px 0 10px' }}>By account</h3><Breakdown rows={groupBy(ts, (t) => t.account || 'Main')} /></div></div>
  </>);
}
