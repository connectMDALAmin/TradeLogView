'use client';
import { Hd, Tip } from '@/components/guide';
const RT: Record<string, string> = { 'Expectancy per trade': 'expectancy', 'Max drawdown': 'drawdown', 'Green days': 'daywin' };
import { useApp } from '@/lib/store';
import { stats, groupBy, holdMin, DOW } from '@/lib/stats';
import { dur, money, pad, pct } from '@/lib/format';
import { BarChart, Breakdown } from '@/components/ui';
import { EmptyState } from '@/components/empty';
import { useState } from 'react';
import { catsOf, tagsOf, riskOf } from '@/lib/tags';
import { TagIcon } from '@/components/tagedit';
import { Group } from '@/lib/stats';
import { cls, sm } from '@/lib/format';

const DURB: [string, number][] = [['Under 5m', 5], ['5–15m', 15], ['15–30m', 30], ['30–60m', 60], ['1–2h', 120], ['2–24h', 1440], ['Over 1 day', 1e12]];
export default function Reports() {
  const { trades, visible: ts, profile } = useApp();
  const cats = catsOf(profile); const [cat, setCat] = useState(cats[0].id);
  if (!trades.length) return <EmptyState />;
  const s = stats(ts);
  const hours = groupBy(ts, (t) => pad(new Date(t.openTime).getHours()) + ':00').sort((a, b) => a.label.localeCompare(b.label));
  const wd = groupBy(ts, (t) => DOW[new Date(t.openTime).getDay()]).sort((a, b) => DOW.indexOf(a.label) - DOW.indexOf(b.label));
  const dg = groupBy(ts, (t) => { const h = holdMin(t); return (DURB.find((b) => h < b[1]) || DURB[DURB.length - 1])[0]; }).sort((a, b) => DURB.findIndex((x) => x[0] === a.label) - DURB.findIndex((x) => x[0] === b.label));
  const risk: [string, string | number][] = [['Total trades', s.n], ['Winning / losing', `${s.w} / ${s.l}`], ['Gross profit', money(s.gw)], ['Gross loss', money(s.gl)], ['Expectancy per trade', money(s.exp)], ['Largest win', money(s.bw)], ['Largest loss', money(s.bl)], ['Average hold', dur(s.hold)], ['Hold: winners / losers', `${dur(s.hW)} / ${dur(s.hL)}`], ['Max consecutive wins', s.mcw], ['Max consecutive losses', s.mcl], ['Trading days', s.dayN], ['Green days', pct(s.dayWr)], ['Best day', money(s.bestDay)], ['Worst day', money(s.worstDay)], ['Max drawdown', money(s.dd)], ['Recovery factor', s.rf.toFixed(2)], ['Total fees', money(s.fees)]];
  const tg = groupBy(ts, (t) => tagsOf(t, cat)); const c = cats.find((x) => x.id === cat) || cats[0];
  const tagged = ts.filter((t) => tagsOf(t, cat).length).length;
  const pick = (f: (a: Group, b: Group) => number, list = tg) => [...list].sort(f)[0];
  const tiles: [string, Group | undefined, string][] = [
    ['Best', pick((a, b) => b.net - a.net), 'net'], ['Worst', pick((a, b) => a.net - b.net), 'net'],
    ['Most used', pick((a, b) => b.n - a.n), 'n'], ['Highest win rate', pick((a, b) => b.w / b.n - a.w / a.n, tg.filter((g) => g.n >= 3)), 'wr'],
  ];
  const withR = ts.map((t) => riskOf(t).r).filter((r): r is number => r !== null);
  const avgR = withR.length ? withR.reduce((a, b) => a + b, 0) / withR.length : 0;
  return (<>
    <div className="row"><div className="card"><h3>Net P&L by hour opened</h3><BarChart data={hours.map((g) => ({ l: g.label.slice(0, 2), full: g.label + ' · ' + g.n + ' trades', v: g.net }))} /></div>
      <div className="card"><h3>Key statistics</h3><table className="kv"><tbody>{risk.map((r) => <tr key={r[0]}><td className="mute">{r[0]}{RT[r[0]] && <Tip k={RT[r[0]]} />}</td><td className="n"><b>{r[1]}</b></td></tr>)}</tbody></table></div></div>
    <div className="card" style={{ marginBottom: 14 }}>
      <h3><Hd k="tags">Tag reports</Hd><span className="mute small">{tagged} of {ts.length} trades tagged</span></h3>
      <div className="chips" style={{ marginBottom: 14 }}>{cats.map((x) => <button key={x.id} type="button" className={'chip ' + (x.id === cat ? 'on' : '')} onClick={() => setCat(x.id)} aria-pressed={x.id === cat} style={{ display: 'inline-flex', gap: 6, alignItems: 'center' }}><TagIcon color={x.color} />{x.name}</button>)}</div>
      {tg.length ? <>
        <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>{tiles.map(([l, g, k]) => (
          <div className="kpi" key={l}><span>{l} {c.name.toLowerCase()}</span><b style={{ fontSize: 18 }}>{g ? g.label : '—'}</b>
            <small>{g ? (k === 'n' ? `${g.n} trades` : k === 'wr' ? `${pct(g.w / g.n, 0)} win · ${g.n} trades` : <span className={cls(g.net)}>{sm(g.net)}</span>) : 'Needs 3+ trades'}</small></div>))}</div>
        <Breakdown rows={tg.sort((a, b) => b.net - a.net)} />
      </> : <p className="empty">No trades tagged with {c.name.toLowerCase()} yet. Open a trade and add tags in its Tags panel.</p>}
    </div>
    {withR.length > 0 && <div className="kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
      <div className="kpi"><span>Average R</span><b className={cls(avgR)}>{avgR >= 0 ? '+' : ''}{avgR.toFixed(2)}R</b><small>{withR.length} trades with a stop loss</small></div>
      <div className="kpi"><span>Total R</span><b className={cls(avgR)}>{(avgR * withR.length).toFixed(1)}R</b><small>Sum of realized R</small></div>
      <div className="kpi"><span>Best / worst R</span><b>{Math.max(...withR).toFixed(1)} / {Math.min(...withR).toFixed(1)}</b><small>Single trade</small></div>
    </div>}
    <div className="row even"><div className="card"><h3>By weekday</h3><Breakdown rows={wd} /></div><div className="card"><h3>By hold time</h3><Breakdown rows={dg} /></div></div>
    <div className="row even"><div className="card"><h3>By setup</h3><Breakdown rows={groupBy(ts, (t) => { const v = tagsOf(t, 'setups'); return v.length ? v : 'No setup'; }).sort((a, b) => b.net - a.net)} /></div>
      <div className="card"><h3>By mistake</h3><Breakdown rows={groupBy(ts, (t) => tagsOf(t, 'mistakes')).sort((a, b) => a.net - b.net)} empty="No mistakes tagged in this view." /></div></div>
    <div className="row even"><div className="card"><h3>By symbol<span className="mute small">Top 12 by trade count</span></h3><Breakdown rows={groupBy(ts, (t) => t.symbol).sort((a, b) => b.n - a.n).slice(0, 12).sort((a, b) => b.net - a.net)} /></div>
      <div className="card"><h3>Long vs short</h3><Breakdown rows={groupBy(ts, (t) => (t.side === 'long' ? 'Long' : 'Short'))} /><h3 style={{ margin: '22px 0 10px' }}>By account</h3><Breakdown rows={groupBy(ts, (t) => t.account || 'Main')} /></div></div>
  </>);
}
