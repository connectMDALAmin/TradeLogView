'use client';
// Interactive calculators for /tools pages. Math: lib/calc.ts.
import { useEffect, useMemo, useState } from 'react';
import { ACCOUNT_CCYS, INSTRUMENTS, Inst, conversion, customInst, findInst, pipValue, positionSize, profit, riskReward, margin, compound, doublingPeriods, recoveryGain, recoveryPeriods, streakDrawdown, riskOfRuin, fibLevels, pivots, maxDrawdown } from '@/lib/calc';
import type { ToolKind } from '@/lib/tools';
import { PRESETS, challenge } from '@/lib/prop';
import { CurrencyConverter } from '@/components/tools2';
import { MarketHours } from '@/components/markethours';

const GROUPS = [...new Set(INSTRUMENTS.map((i) => i.g))];
const num = (v: string) => { const n = parseFloat(v.replace(',', '.')); return Number.isFinite(n) ? n : NaN; };
const money = (n: number, c: string) => {
  if (!Number.isFinite(n)) return '–';
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < 0 ? '−' : '') + (c === 'USD' ? '$' + s : s + ' ' + c);
};
const fmt = (n: number, d = 2) => Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: d }) : '–';

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="cf"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
const In = ({ v, set, step = 'any', ph }: { v: string; set: (s: string) => void; step?: string; ph?: string }) =>
  <input type="number" inputMode="decimal" step={step} min="0" value={v} placeholder={ph} onChange={(e) => set(e.target.value)} />;

/** Instrument + account currency + whatever conversion the pair needs. */
function useMarket(defaultSym: string) {
  const [sym, setSym] = useState(defaultSym), [acct, setAcct] = useState('USD');
  const [price, setPrice] = useState(''), [rate, setRate] = useState('');
  const [ccs, setCcs] = useState('100000'), [cpip, setCpip] = useState('0.0001'), [cq, setCq] = useState('USD');
  const inst: Inst = sym === 'CUSTOM' ? customInst(num(ccs), num(cpip), cq) : findInst(sym)!;
  const conv = conversion(inst, acct);
  const ui = (opts: { needPrice?: boolean } = {}) => (<>
    <F label="Instrument" hint={sym === 'CUSTOM' ? undefined : `1 pip = ${inst.pip} · 1 lot = ${inst.cs.toLocaleString('en-US')} ${inst.g.startsWith('Forex') ? 'units' : 'contract units'}`}>
      <select value={sym} onChange={(e) => setSym(e.target.value)}>
        {GROUPS.map((g) => <optgroup key={g} label={g}>{INSTRUMENTS.filter((i) => i.g === g).map((i) => <option key={i.s} value={i.s}>{i.s}{i.g.startsWith('Forex') ? '' : ` – ${i.n}`}</option>)}</optgroup>)}
        <option value="CUSTOM">Custom instrument…</option>
      </select>
    </F>
    <F label="Account currency"><select value={acct} onChange={(e) => setAcct(e.target.value)}>{ACCOUNT_CCYS.map((c) => <option key={c}>{c}</option>)}</select></F>
    {sym === 'CUSTOM' && <>
      <F label="Contract size (1 lot)"><In v={ccs} set={setCcs} /></F>
      <F label="Pip size (price move)"><In v={cpip} set={setCpip} /></F>
      <F label="Quote currency"><input value={cq} maxLength={3} onChange={(e) => setCq(e.target.value.toUpperCase())} /></F>
    </>}
    {conv === 'price' && !opts.needPrice && <F label={`Current ${inst.s} price`} hint={`Needed to convert ${inst.quote} to ${acct}.`}><In v={price} set={setPrice} ph="e.g. 150.00" /></F>}
    {conv === 'rate' && <F label={`1 ${inst.quote} = ? ${acct}`} hint={`Exchange rate to convert ${inst.quote} to ${acct}.`}><In v={rate} set={setRate} ph="e.g. 1.27" /></F>}
  </>);
  return { inst, acct, conv, price: num(price), rate: num(rate), ui };
}

function Result({ main, label, rows, empty }: { main?: string; label: string; rows: [string, string][]; empty: string }) {
  return (<div className="cres" aria-live="polite">
    {main ? <><span className="mute small">{label}</span><b className="cmain">{main}</b>
      <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></> : <p className="mute">{empty}</p>}
  </div>);
}

/** Example prices for the default instrument (gold pages start on XAUUSD). */
const EX: Record<string, { o: string; c: string; s: string; t: string; lots: string }> = {
  EURUSD: { o: '1.1000', c: '1.1050', s: '1.0980', t: '1.1060', lots: '0.5' },
  XAUUSD: { o: '4000.00', c: '4012.50', s: '3995.00', t: '4015.00', lots: '0.10' },
};
type P = { sym?: string };

function SizeCalc({ sym = 'EURUSD' }: P) {
  const m = useMarket(sym);
  const [bal, setBal] = useState('1000'), [mode, setMode] = useState<'pct' | 'amt'>('pct'), [risk, setRisk] = useState('1'), [stop, setStop] = useState('20');
  const r = positionSize({ i: m.inst, acct: m.acct, balance: num(bal), riskPct: mode === 'pct' ? num(risk) : undefined, riskAmt: mode === 'amt' ? num(risk) : undefined, stopPips: num(stop), price: m.price, rate: m.rate });
  return (<div className="calc"><div className="cform">
    {m.ui()}
    <F label={`Account balance (${m.acct})`}><In v={bal} set={setBal} /></F>
    <div className="cf"><span>Risk per trade</span>
      <div className="crow"><In v={risk} set={setRisk} /><div className="seg" role="group" aria-label="Risk type">
        <button type="button" className={mode === 'pct' ? 'on' : ''} onClick={() => setMode('pct')}>%</button>
        <button type="button" className={mode === 'amt' ? 'on' : ''} onClick={() => setMode('amt')}>{m.acct}</button></div></div></div>
    <F label="Stop loss (pips)"><In v={stop} set={setStop} /></F>
  </div>
    <Result label="Position size" main={r ? `${fmt(r.lots)} lots` : undefined} empty="Fill in the fields to see your lot size."
      rows={r ? [['Money at risk', money(r.risk, m.acct)], ['Risk at this size', money(r.actualRisk, m.acct)], ['Pip value (1 lot)', money(r.pipPerLot, m.acct)], ['Units', fmt(r.units, 0)],
        ...(r.lots === 0 ? [['Note', 'Below the 0.01 minimum lot'] as [string, string]] : [])] : []} />
  </div>);
}

function PipCalc({ sym = 'EURUSD' }: P) {
  const m = useMarket(sym);
  const [lots, setLots] = useState(sym === 'XAUUSD' ? '0.10' : '1');
  const v = pipValue(m.inst, num(lots), m.acct, m.price, m.rate);
  return (<div className="calc"><div className="cform">{m.ui()}<F label="Lot size" hint="1 = standard, 0.1 = mini, 0.01 = micro"><In v={lots} set={setLots} /></F></div>
    <Result label="Value of 1 pip" main={Number.isFinite(v) && v > 0 ? money(v, m.acct) : undefined} empty="Fill in the fields to see the pip value."
      rows={[['10 pips', money(v * 10, m.acct)], ['100 pips', money(v * 100, m.acct)], ['1 standard lot', money(pipValue(m.inst, 1, m.acct, m.price, m.rate), m.acct)]]} />
  </div>);
}

function RRCalc({ sym = 'EURUSD' }: P) {
  const m = useMarket(sym), x = EX[sym] || EX.EURUSD;
  const [e, setE] = useState(x.o), [s, setS] = useState(x.s), [t, setT] = useState(x.t), [lots, setLots] = useState('');
  const r = riskReward(num(e), num(s), num(t), m.inst.pip);
  const pv = num(lots) > 0 ? pipValue(m.inst, num(lots), m.acct, num(e), m.rate) : NaN;
  const rows: [string, string][] = r ? [['Direction', r.side === 'long' ? 'Buy (long)' : 'Sell (short)'], ['Risk', `${fmt(r.riskPips, 1)} pips`], ['Reward', `${fmt(r.rewardPips, 1)} pips`],
    ['Break-even win rate', `${fmt(r.breakeven * 100, 1)}%`], ...(Number.isFinite(pv) ? [['Money at risk', money(-r.riskPips * pv, m.acct)], ['Potential profit', money(r.rewardPips * pv, m.acct)]] as [string, string][] : [])] : [];
  return (<div className="calc"><div className="cform">{m.ui({ needPrice: true })}
    <F label="Entry price"><In v={e} set={setE} /></F><F label="Stop loss price"><In v={s} set={setS} /></F><F label="Take profit price"><In v={t} set={setT} /></F>
    <F label="Lot size (optional)" hint="Shows the trade in money."><In v={lots} set={setLots} /></F></div>
    <Result label="Risk-reward ratio" main={r ? `1 : ${fmt(r.rr)}` : undefined} empty="Enter entry, stop and target. The target must be on the profit side." rows={rows} />
  </div>);
}

function ProfitCalc({ sym = 'EURUSD' }: P) {
  const m = useMarket(sym), x = EX[sym] || EX.EURUSD;
  const [side, setSide] = useState<'long' | 'short'>('long'), [lots, setLots] = useState(x.lots), [o, setO] = useState(x.o), [c, setC] = useState(x.c);
  const pv = pipValue(m.inst, num(lots), m.acct, num(c), m.rate);
  const r = profit(m.inst, side, num(lots), num(o), num(c), m.acct, m.rate);
  return (<div className="calc"><div className="cform">{m.ui({ needPrice: true })}
    <div className="cf"><span>Direction</span><div className="seg" role="group" aria-label="Direction">
      <button type="button" className={side === 'long' ? 'on' : ''} onClick={() => setSide('long')}>Buy</button>
      <button type="button" className={side === 'short' ? 'on' : ''} onClick={() => setSide('short')}>Sell</button></div></div>
    <F label="Lot size"><In v={lots} set={setLots} /></F><F label="Open price"><In v={o} set={setO} /></F><F label="Close price"><In v={c} set={setC} /></F></div>
    <Result label={r && r.pnl < 0 ? 'Loss' : 'Profit'} main={r ? money(r.pnl, m.acct) : undefined} empty="Fill in the fields to see the result."
      rows={r ? [['Pips', fmt(r.pips, 1)], ['Price move', fmt(Math.abs(num(c) - num(o)), m.inst.dp ?? 5)], ...(Number.isFinite(pv) && pv > 0 ? [['Value of 1 pip', money(pv, m.acct)]] as [string, string][] : []), ['Commission and swap', 'Not included']] : []} />
  </div>);
}

function MarginCalc({ sym = 'EURUSD' }: P) {
  const m = useMarket(sym), x = EX[sym] || EX.EURUSD;
  const [lots, setLots] = useState(sym === 'XAUUSD' ? x.lots : '1'), [px, setPx] = useState(x.o), [lev, setLev] = useState('100'), [eq, setEq] = useState('');
  const r = margin(m.inst, num(lots), num(px), num(lev), m.acct, m.rate);
  const e = num(eq), lvl = r && e > 0 ? e / r.margin * 100 : NaN, maxLots = r && e > 0 ? Math.floor(e / (r.margin / num(lots)) * 100) / 100 : NaN;
  return (<div className="calc"><div className="cform">{m.ui({ needPrice: true })}
    <F label="Lot size"><In v={lots} set={setLots} /></F>
    <F label={`Current ${m.inst.s === 'CUSTOM' ? '' : m.inst.s + ' '}price`}><In v={px} set={setPx} /></F>
    <F label="Leverage (1:x)" hint="Your account leverage, e.g. 100 for 1:100. Some brokers use lower leverage for gold, indices and crypto."><In v={lev} set={setLev} /></F>
    <F label={`Equity (${m.acct}, optional)`} hint="Shows margin level and the largest position you could open."><In v={eq} set={setEq} /></F>
  </div>
    <Result label="Required margin" main={r ? money(r.margin, m.acct) : undefined} empty="Enter lot size, price and leverage (and an exchange rate if asked)."
      rows={r ? [['Position value', money(r.notional, m.acct)], ['Leverage', `1:${fmt(num(lev), 0)}`],
        ...(Number.isFinite(lvl) ? [['Margin level', `${fmt(lvl, 0)}%`], ['Free margin', money(e - r.margin, m.acct)], ['Max lots with this equity', fmt(maxLots)]] as [string, string][] : [])] : []} />
  </div>);
}

function CompoundCalc() {
  const [start, setStart] = useState('1000'), [rate, setRate] = useState('5'), [n, setN] = useState('12'), [add, setAdd] = useState('0'), [unit, setUnit] = useState('month');
  const r = compound(num(start), num(rate), num(n), num(add) || 0);
  const dbl = doublingPeriods(num(rate)), show = r ? (r.rows.length > 24 ? [...r.rows.slice(0, 12), null, ...r.rows.slice(-6)] : r.rows) : [];
  return (<><div className="calc"><div className="cform">
    <F label="Starting balance ($)"><In v={start} set={setStart} /></F>
    <F label="Gain per period (%)" hint="Average return each period. Use a realistic number: few traders make more than a few % a month consistently."><In v={rate} set={setRate} /></F>
    <div className="crow3">
      <F label="Number of periods"><In v={n} set={setN} step="1" /></F>
      <F label="Period"><select value={unit} onChange={(e) => setUnit(e.target.value)}><option value="day">Days</option><option value="week">Weeks</option><option value="month">Months</option><option value="year">Years</option></select></F>
      <F label="Deposit per period ($)"><In v={add} set={setAdd} /></F>
    </div>
  </div>
    <Result label="Final balance" main={r ? money(r.end, 'USD') : undefined} empty="Enter a balance, a gain per period and the number of periods."
      rows={r ? [['Trading profit', money(r.profit, 'USD')], ['Deposits', money(r.deposits, 'USD')], ['Growth', `${fmt((r.end / num(start) - 1) * 100, 1)}%`],
        ['Time to double', Number.isFinite(dbl) ? `${fmt(dbl, 1)} ${unit}s` : '–']] : []} />
  </div>
    {r && <div className="cmpwrap ctable"><table className="cmp"><thead><tr><th>{unit[0].toUpperCase() + unit.slice(1)}</th><th>Start</th><th>Gain</th><th>Deposit</th><th>End</th></tr></thead>
      <tbody>{show.map((x, i) => x ? <tr key={i}><td>{x.n}</td><td>{money(x.start, 'USD')}</td><td>{money(x.gain, 'USD')}</td><td>{money(x.add, 'USD')}</td><td><b>{money(x.end, 'USD')}</b></td></tr> : <tr key={i}><td colSpan={5} className="mute">…</td></tr>)}</tbody></table></div>}
  </>);
}

function WinRateCalc() {
  const [w, setW] = useState('40'), [l, setL] = useState('60'), [aw, setAw] = useState('150'), [al, setAl] = useState('75');
  const W = num(w), L = num(l), AW = num(aw), AL = Math.abs(num(al)), n = W + L, ok = W >= 0 && L >= 0 && n > 0;
  const wr = ok ? W / n : NaN, sizes = AW > 0 && AL > 0, be = sizes ? AL / (AW + AL) : NaN, ex = sizes && ok ? wr * AW - (1 - wr) * AL : NaN, pf = sizes && L > 0 ? (W * AW) / (L * AL) : NaN;
  const pct = (x: number) => `${fmt(x * 100, 1)}%`;
  return (<div className="calc"><div className="cform">
    <div className="crow3"><F label="Winning trades"><In v={w} set={setW} step="1" /></F><F label="Losing trades"><In v={l} set={setL} step="1" /></F></div>
    <div className="crow3"><F label="Average win ($)" hint="Optional."><In v={aw} set={setAw} /></F><F label="Average loss ($)" hint="Optional, as a positive number."><In v={al} set={setAl} /></F></div>
  </div>
    <Result label="Win rate" main={ok ? pct(wr) : undefined} empty="Enter how many trades you won and lost."
      rows={[
        ...(sizes ? [['Break-even win rate', pct(be)], ['Reward to risk (avg win ÷ avg loss)', `${fmt(AW / AL, 2)}`]] as [string, string][] : []),
        ...(Number.isFinite(ex) ? [['Expectancy per trade', `${ex >= 0 ? '+' : '−'}${money(Math.abs(ex), 'USD')}`], ['Profit factor', fmt(pf, 2)], ['Verdict', wr > be ? 'Profitable over this sample' : wr < be ? 'Losing over this sample' : 'Break-even']] as [string, string][] : []),
        ...(ok && n < 30 ? [['Sample size', `${n} trades: too few to judge, aim for 30+`]] as [string, string][] : []),
      ]} />
  </div>);
}

function ProfitFactorCalc() {
  const [gp, setGp] = useState('6000'), [gl, setGl] = useState('4500'), [n, setN] = useState('100');
  const GP = num(gp), GL = Math.abs(num(gl)), N = num(n), ok = GP >= 0 && GL > 0;
  const pf = ok ? GP / GL : NaN, net = GP - GL;
  const verdict = pf < 1 ? 'Losing: losses are bigger than profits' : pf < 1.2 ? 'Thin edge: costs or a few bad trades can erase it' : pf < 1.75 ? 'Solid for most retail strategies' : pf < 3 ? 'Strong; check the sample is large enough' : 'Very high; usually a small sample or very few losses';
  return (<div className="calc"><div className="cform">
    <F label="Gross profit ($)" hint="Total of all winning trades."><In v={gp} set={setGp} /></F>
    <F label="Gross loss ($)" hint="Total of all losing trades, as a positive number."><In v={gl} set={setGl} /></F>
    <F label="Number of trades (optional)" hint="Shows the net result per trade."><In v={n} set={setN} step="1" /></F>
  </div>
    <Result label="Profit factor" main={ok ? fmt(pf, 2) : undefined} empty="Enter your gross profit and gross loss."
      rows={[
        ['Net profit', `${net >= 0 ? '+' : '−'}${money(Math.abs(net), 'USD')}`],
        ...(N > 0 ? [['Net per trade', `${net >= 0 ? '+' : '−'}${money(Math.abs(net / N), 'USD')}`]] as [string, string][] : []),
        ['Reading', verdict],
        ...(N > 0 && N < 30 ? [['Sample size', `${fmt(N, 0)} trades: too few to judge, aim for 30+`]] as [string, string][] : []),
      ]} />
  </div>);
}

function ExpectancyCalc() {
  const [wr, setWr] = useState('45'), [aw, setAw] = useState('150'), [al, setAl] = useState('100'), [n, setN] = useState('100'), [risk, setRisk] = useState('');
  const W = num(wr) / 100, AW = num(aw), AL = Math.abs(num(al)), N = num(n), R = num(risk), ok = W >= 0 && W <= 1 && AW >= 0 && AL > 0;
  const ex = ok ? W * AW - (1 - W) * AL : NaN, be = ok ? AL / (AW + AL) : NaN, exR = ok ? W * (AW / AL) - (1 - W) : NaN;
  return (<div className="calc"><div className="cform">
    <F label="Win rate (%)"><In v={wr} set={setWr} /></F>
    <div className="crow3"><F label="Average win ($)"><In v={aw} set={setAw} /></F><F label="Average loss ($)" hint="As a positive number."><In v={al} set={setAl} /></F></div>
    <div className="crow3"><F label="Trades to project"><In v={n} set={setN} step="1" /></F><F label="Risk per trade ($, optional)" hint="Shows expectancy in R."><In v={risk} set={setRisk} /></F></div>
  </div>
    <Result label="Expectancy per trade" main={ok ? `${ex >= 0 ? '+' : '−'}${money(Math.abs(ex), 'USD')}` : undefined} empty="Enter a win rate between 0 and 100% and your average win and loss."
      rows={[
        ...(R > 0 ? [['Expectancy in R', `${ex >= 0 ? '+' : '−'}${fmt(Math.abs(ex / R), 2)}R`]] as [string, string][] : [['Per 1 unit of average loss', `${exR >= 0 ? '+' : '−'}${fmt(Math.abs(exR), 2)}`]] as [string, string][]),
        ...(N > 0 && ok ? [[`Over ${fmt(N, 0)} trades`, `${ex >= 0 ? '+' : '−'}${money(Math.abs(ex * N), 'USD')} (before costs)`]] as [string, string][] : []),
        ['Break-even win rate', `${fmt(be * 100, 1)}%`],
        ['Verdict', ex > 0 ? 'Positive: an edge over this sample' : ex < 0 ? 'Negative: more trades means more losses' : 'Break-even'],
      ]} />
  </div>);
}

function MaxDDCalc() {
  const [start, setStart] = useState('10000'), [list, setList] = useState('400, -300, -400, 200, 700, -400, -250, 300');
  const S = num(start), rs = list.split(/[\s,;]+/).map((x) => num(x.replace(/[$€£]/g, ''))).filter((x) => Number.isFinite(x));
  const ok = S > 0 && rs.length > 0, r = ok ? maxDrawdown(S, rs) : null;
  return (<div className="calc"><div className="cform">
    <F label="Starting balance ($)"><In v={start} set={setStart} /></F>
    <label className="cf"><span>Trade results in order ($)</span><textarea rows={5} value={list} onChange={(e) => setList(e.target.value)} placeholder="400, -300, -400, 200" /><small>Profit or loss of each closed trade, oldest first, separated by commas, spaces or new lines. You can paste a column from Excel.</small></label>
  </div>
    <Result label="Maximum drawdown" main={r ? `${fmt(r.mdd * 100, 2)}%` : undefined} empty="Enter a starting balance and at least one trade result."
      rows={r ? [
        ['Largest fall in money', money(r.mddAmt, 'USD')],
        ['Peak → low', r.mdd > 0 ? `after trade ${r.peakAt || 'start'} → after trade ${r.troughAt}` : 'No drawdown'],
        ['Gain needed to recover', r.mdd > 0 && r.mdd < 1 ? `${fmt(r.mdd / (1 - r.mdd) * 100, 1)}%` : '–'],
        ['Longest losing streak', `${r.longest} trade${r.longest === 1 ? '' : 's'}`],
        ['Ending balance', money(r.end, 'USD')],
        ['Trades counted', String(rs.length)],
      ] : []} />
  </div>);
}

const DD_TABLE = [5, 10, 20, 30, 40, 50, 60, 75, 90];
function DrawdownCalc() {
  const [dd, setDd] = useState('20'), [rate, setRate] = useState('3'), [bal, setBal] = useState(''), [risk, setRisk] = useState('1'), [streak, setStreak] = useState('10');
  const g = recoveryGain(num(dd)), per = recoveryPeriods(num(dd), num(rate)), b = num(bal), sd = streakDrawdown(num(risk), num(streak));
  return (<><div className="calc"><div className="cform">
    <F label="Drawdown (%)" hint="How far the account is below its peak."><In v={dd} set={setDd} /></F>
    <F label="Account peak ($, optional)" hint="Shows the money lost and the money needed to recover."><In v={bal} set={setBal} /></F>
    <F label="Expected gain per month (%)" hint="Used to estimate how long recovery takes."><In v={rate} set={setRate} /></F>
    <div className="crow3">
      <F label="Risk per trade (%)"><In v={risk} set={setRisk} /></F>
      <F label="Losses in a row"><In v={streak} set={setStreak} step="1" /></F>
    </div>
  </div>
    <Result label="Gain needed to recover" main={Number.isFinite(g) ? `${fmt(g, 1)}%` : undefined} empty="Enter a drawdown between 0 and 100%."
      rows={[
        ...(Number.isFinite(per) ? [['Time to recover', `${fmt(per, 1)} months at ${fmt(num(rate), 1)}%/month`]] as [string, string][] : []),
        ...(b > 0 && Number.isFinite(g) ? [['Balance now', money(b * (1 - num(dd) / 100), 'USD')], ['Money to win back', money(b * num(dd) / 100, 'USD')]] as [string, string][] : []),
        ...(Number.isFinite(sd) ? [[`Drawdown after ${fmt(num(streak), 0)} losses at ${fmt(num(risk), 1)}%`, `${fmt(sd, 1)}%`]] as [string, string][] : []),
      ]} />
  </div>
    <div className="cmpwrap ctable"><table className="cmp"><thead><tr><th>Drawdown</th>{DD_TABLE.map((d) => <th key={d}>{d}%</th>)}</tr></thead>
      <tbody><tr><th scope="row">Gain needed</th>{DD_TABLE.map((d) => <td key={d}>{fmt(recoveryGain(d), 1)}%</td>)}</tr></tbody></table></div>
  </>);
}

const fx = (n: number, dp: number) => n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

function RuinCalc() {
  const [wr, setWr] = useState('45'), [rr, setRr] = useState('1.5'), [risk, setRisk] = useState('2'), [ruin, setRuin] = useState('50'), [n, setN] = useState('500');
  const r = useMemo(() => riskOfRuin(num(wr), num(rr), num(risk), num(ruin), num(n)), [wr, rr, risk, ruin, n]);
  const pct1 = (x: number) => `${fmt(x * 100, x < 0.01 && x > 0 ? 2 : 1)}%`;
  return (<div className="calc"><div className="cform">
    <F label="Win rate (%)"><In v={wr} set={setWr} /></F>
    <F label="Average win ÷ average loss (R)" hint="1.5 means your average winner is 1.5 times your average loser."><In v={rr} set={setRr} /></F>
    <F label="Risk per trade (%)" hint="Share of the current balance you risk on each trade."><In v={risk} set={setRisk} /></F>
    <F label="Ruin = drawdown of (%)" hint="The loss you could not come back from, e.g. 50% of the account, or 10% in a prop firm challenge."><In v={ruin} set={setRuin} /></F>
    <F label="Number of trades"><In v={n} set={setN} step="1" /></F>
  </div>
    <Result label="Risk of ruin" main={r ? pct1(r.ruin) : undefined} empty="Enter a win rate, a reward-to-risk ratio between 0 and 100, and your risk per trade."
      rows={r ? [['Breakeven win rate', pct1(r.breakevenWr)], ['Expectancy per trade', `${r.expectancyR >= 0 ? '+' : ''}${fmt(r.expectancyR, 2)}R`],
        ['Typical change in balance (median)', `${r.medianEnd >= 1 ? '+' : ''}${fmt((r.medianEnd - 1) * 100, 0)}%`], ['Longest losing streak in any simulation', `${r.worstStreak} trades`]] : []} />
  </div>);
}

function FibCalc() {
  const [a, setA] = useState('1.0800'), [b, setB] = useState('1.1000');
  const r = fibLevels(num(a), num(b));
  const dp = Math.min(6, Math.max(2, ...[a, b].map((x) => (x.split('.')[1] || '').length)));
  const up = num(b) > num(a);
  return (<><div className="calc"><div className="cform">
    <F label="Swing start price" hint="The low of an up move, or the high of a down move."><In v={a} set={setA} /></F>
    <F label="Swing end price" hint="Where the move ended: the high of an up move, or the low of a down move."><In v={b} set={setB} /></F>
  </div>
    <Result label="61.8% retracement" main={r ? fx(r.retrace.find((x) => x.ratio === 0.618)!.price, dp) : undefined} empty="Enter the start and end of a price swing."
      rows={r ? [['Direction', up ? 'Up move (levels are support)' : 'Down move (levels are resistance)'], ['Swing size', fx(Math.abs(num(b) - num(a)), dp)]] : []} />
  </div>
    {r && <div className="cmpwrap ctable"><table className="cmp"><thead><tr><th>Retracement</th><th>Price</th><th>Extension</th><th>Price</th></tr></thead>
      <tbody>{r.retrace.map((x, i) => <tr key={x.label}><td>{x.label}</td><td><b>{fx(x.price, dp)}</b></td><td>{r.extend[i]?.label || ''}</td><td>{r.extend[i] ? <b>{fx(r.extend[i].price, dp)}</b> : ''}</td></tr>)}</tbody></table></div>}
  </>);
}

function PivotCalc() {
  const [h, setH] = useState('1.1050'), [l, setL] = useState('1.0950'), [c, setC] = useState('1.1020'), [o, setO] = useState('');
  const r = pivots(num(h), num(l), num(c), o ? num(o) : undefined);
  const dp = Math.min(6, Math.max(2, ...[h, l, c].map((x) => (x.split('.')[1] || '').length)));
  const cl = r ? Object.fromEntries(r[0].levels) : null;
  return (<><div className="calc"><div className="cform">
    <F label="Previous high"><In v={h} set={setH} /></F>
    <F label="Previous low"><In v={l} set={setL} /></F>
    <F label="Previous close"><In v={c} set={setC} /></F>
    <F label="Today's open (optional)" hint="Only needed for DeMark pivots."><In v={o} set={setO} /></F>
  </div>
    <Result label="Classic pivot" main={cl ? fx(cl.Pivot, dp) : undefined} empty="Enter yesterday's high, low and close (high ≥ close ≥ low)."
      rows={cl ? [['R1 / S1', `${fx(cl.R1, dp)} / ${fx(cl.S1, dp)}`], ['R2 / S2', `${fx(cl.R2, dp)} / ${fx(cl.S2, dp)}`], ['R3 / S3', `${fx(cl.R3, dp)} / ${fx(cl.S3, dp)}`]] : []} />
  </div>
    {r && <div className="pivgrid">{r.map((set) => <div key={set.name} className="cmpwrap"><table className="cmp"><thead><tr><th colSpan={2}>{set.name}</th></tr></thead>
      <tbody>{set.levels.map(([k, v]) => <tr key={k} className={k === 'Pivot' ? 'pivrow' : ''}><td>{k}</td><td><b>{fx(v, dp)}</b></td></tr>)}</tbody></table></div>)}</div>}
  </>);
}

const FIRMS = [...new Set(PRESETS.map((p) => p.firm))];
const PROP_KEY = 'tlv.prop';
type PropForm = { preset: string; size: string; target: string; daily: string; max: string; minDays: string; trailing?: boolean; peak?: string; balance: string; equity: string; dayStart: string; days: string; risk: string };
const PROP_DEFAULT: PropForm = { preset: 'ftmo2-1', size: '100000', target: '10', daily: '5', max: '10', minDays: '4', balance: '103000', equity: '', dayStart: '', days: '2', risk: '1' };
const Bar = ({ v, tone }: { v: number; tone: 'good' | 'warn' | 'bad' }) => <div className={'pbar ' + tone}><i style={{ width: Math.round(Math.min(1, Math.max(0, v)) * 100) + '%' }} /></div>;

function PropCalc() {
  const [f, setF] = useState<PropForm>(PROP_DEFAULT);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(PROP_KEY) || 'null'); if (s && typeof s === 'object') setF({ ...PROP_DEFAULT, ...s, trailing: s.trailing ?? !!PRESETS.find((p) => p.id === s.preset)?.trailing }); } catch { /* private mode */ } setLoaded(true); }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(PROP_KEY, JSON.stringify(f)); } catch { /* ignore */ } }, [f, loaded]);
  const set = (k: keyof PropForm) => (v: string) => setF((o) => ({ ...o, [k]: v, ...(['target', 'daily', 'max', 'minDays'].includes(k) ? { preset: 'custom' } : {}) }));
  const pick = (id: string) => { const p = PRESETS.find((x) => x.id === id); setF((o) => p ? { ...o, preset: id, target: String(p.target), daily: String(p.daily), max: String(p.max), minDays: String(p.minDays), trailing: !!p.trailing } : { ...o, preset: 'custom' }); };
  const r = challenge({ size: num(f.size), balance: num(f.balance), equity: f.equity ? num(f.equity) : undefined, dayStart: f.dayStart ? num(f.dayStart) : undefined, target: num(f.target), daily: num(f.daily), max: num(f.max), minDays: num(f.minDays) || 0, days: num(f.days) || 0, riskPct: num(f.risk), trailing: !!f.trailing, peakEod: f.peak ? num(f.peak) : undefined });
  const size = num(f.size), $ = (n: number) => money(n, 'USD');
  const label = r ? { passed: 'Target reached — challenge passed', days: `Target reached — ${r.daysLeft} more trading day${r.daysLeft === 1 ? '' : 's'} needed`, breached: 'Loss limit breached', open: `${$(r.toGo)} to the profit target` }[r.status] : undefined;
  const tone = (room: number, lim: number) => room <= 0 ? 'bad' : room < lim * 0.35 ? 'warn' : 'good';
  return (<div className="calc"><div className="cform">
    <F label="Challenge" hint="Rules change often. Check your firm's dashboard and edit the numbers if they differ.">
      <select value={f.preset} onChange={(e) => pick(e.target.value)}>
        {FIRMS.map((g) => <optgroup key={g} label={g}>{PRESETS.filter((p) => p.firm === g).map((p) => <option key={p.id} value={p.id}>{p.firm} {p.name}</option>)}</optgroup>)}
        <option value="custom">Custom rules…</option>
      </select></F>
    <F label="Account size ($)"><In v={f.size} set={set('size')} /></F>
    <div className="crow3">
      <F label="Profit target %"><In v={f.target} set={set('target')} /></F>
      <F label="Daily loss %"><In v={f.daily} set={set('daily')} /></F>
      <F label="Max loss %"><In v={f.max} set={set('max')} /></F>
    </div>
    <label className="sharechk"><input type="checkbox" checked={!!f.trailing} onChange={(e) => setF((o) => ({ ...o, trailing: e.target.checked, preset: PRESETS.find((p) => p.id === o.preset && !!p.trailing === e.target.checked) ? o.preset : 'custom' }))} /> Max loss trails the highest end-of-day balance</label>
    {f.trailing && <F label="Highest end-of-day balance ($)" hint="The highest balance your account closed a day at. The max loss floor moves up with it and never comes down."><In v={f.peak || ''} set={set('peak')} /></F>}
    <F label="Balance now ($)" hint="Closed balance, without open trades."><In v={f.balance} set={set('balance')} /></F>
    <F label="Equity now ($, optional)" hint="Balance plus open profit or loss. Leave empty if you have no open trades."><In v={f.equity} set={set('equity')} /></F>
    <F label="Balance at start of today ($, optional)" hint="Daily loss counts from here. Leave empty if you haven't traded today."><In v={f.dayStart} set={set('dayStart')} /></F>
    <div className="crow3">
      <F label="Trading days done"><In v={f.days} set={set('days')} step="1" /></F>
      <F label="Min. trading days"><In v={f.minDays} set={set('minDays')} step="1" /></F>
      <F label="Risk per trade %"><In v={f.risk} set={set('risk')} /></F>
    </div>
  </div>
    <div className="cres" aria-live="polite">{r ? <>
      <span className="mute small">Status</span>
      <b className={'cmain prop-' + r.status}>{label}</b>
      <div className="pmeter"><div><span>Profit target</span><b>{Math.round(r.progress * 100)}%</b></div><Bar v={r.progress} tone="good" /><small>Goal balance {$(r.goal)}</small></div>
      <div className="pmeter"><div><span>Left before daily limit</span><b>{$(Math.max(0, r.roomToday))}</b></div><Bar v={r.roomToday / (size * num(f.daily) / 100)} tone={tone(r.roomToday, size * num(f.daily) / 100)} /><small>Equity must stay above {$(r.dailyFloor)} today</small></div>
      <div className="pmeter"><div><span>Left before max loss</span><b>{$(Math.max(0, r.roomTotal))}</b></div><Bar v={r.roomTotal / (size * num(f.max) / 100)} tone={tone(r.roomTotal, size * num(f.max) / 100)} /><small>Equity must never go below {$(r.maxFloor)}{f.trailing ? ' (moves up with your best end-of-day balance)' : ''}</small></div>
      <dl>
        <div><dt>Risk per trade</dt><dd>{$(r.riskAmt)}</dd></div>
        <div><dt>Losing trades in a row you can take</dt><dd>{Number.isFinite(r.lossesLeft) ? `${r.lossesLeft} (${r.binding === 'daily' ? 'daily' : 'max'} limit first)` : '–'}</dd></div>
        <div><dt>Trading days still needed</dt><dd>{r.daysLeft}</dd></div>
      </dl>
      <p className="mute psave">Saved in this browser so you can come back tomorrow.</p>
    </> : <p className="mute">Enter your account size and balance to see your challenge status.</p>}</div>
  </div>);
}

export function Calculator({ kind, sym }: { kind: ToolKind; sym?: string }) {
  const C = useMemo(() => ({ size: SizeCalc, pip: PipCalc, rr: RRCalc, profit: ProfitCalc, prop: PropCalc, margin: MarginCalc, compound: CompoundCalc, drawdown: DrawdownCalc, ruin: RuinCalc, fib: FibCalc, pivot: PivotCalc, hours: MarketHours, convert: CurrencyConverter, winrate: WinRateCalc, pf: ProfitFactorCalc, expectancy: ExpectancyCalc, maxdd: MaxDDCalc }[kind]), [kind]);
  const CC = C as React.ComponentType<{ sym?: string }>;
  return <CC {...(sym ? { sym } : {})} />;
}
