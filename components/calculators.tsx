'use client';
// Interactive calculators for /tools pages. Math: lib/calc.ts.
import { useMemo, useState } from 'react';
import { ACCOUNT_CCYS, INSTRUMENTS, Inst, conversion, customInst, findInst, pipValue, positionSize, profit, riskReward } from '@/lib/calc';
import type { ToolKind } from '@/lib/tools';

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

function SizeCalc() {
  const m = useMarket('EURUSD');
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

function PipCalc() {
  const m = useMarket('EURUSD');
  const [lots, setLots] = useState('1');
  const v = pipValue(m.inst, num(lots), m.acct, m.price, m.rate);
  return (<div className="calc"><div className="cform">{m.ui()}<F label="Lot size" hint="1 = standard, 0.1 = mini, 0.01 = micro"><In v={lots} set={setLots} /></F></div>
    <Result label="Value of 1 pip" main={Number.isFinite(v) && v > 0 ? money(v, m.acct) : undefined} empty="Fill in the fields to see the pip value."
      rows={[['10 pips', money(v * 10, m.acct)], ['100 pips', money(v * 100, m.acct)], ['1 standard lot', money(pipValue(m.inst, 1, m.acct, m.price, m.rate), m.acct)]]} />
  </div>);
}

function RRCalc() {
  const m = useMarket('EURUSD');
  const [e, setE] = useState('1.1000'), [s, setS] = useState('1.0980'), [t, setT] = useState('1.1060'), [lots, setLots] = useState('');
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

function ProfitCalc() {
  const m = useMarket('EURUSD');
  const [side, setSide] = useState<'long' | 'short'>('long'), [lots, setLots] = useState('0.5'), [o, setO] = useState('1.1000'), [c, setC] = useState('1.1050');
  const r = profit(m.inst, side, num(lots), num(o), num(c), m.acct, m.rate);
  return (<div className="calc"><div className="cform">{m.ui({ needPrice: true })}
    <div className="cf"><span>Direction</span><div className="seg" role="group" aria-label="Direction">
      <button type="button" className={side === 'long' ? 'on' : ''} onClick={() => setSide('long')}>Buy</button>
      <button type="button" className={side === 'short' ? 'on' : ''} onClick={() => setSide('short')}>Sell</button></div></div>
    <F label="Lot size"><In v={lots} set={setLots} /></F><F label="Open price"><In v={o} set={setO} /></F><F label="Close price"><In v={c} set={setC} /></F></div>
    <Result label={r && r.pnl < 0 ? 'Loss' : 'Profit'} main={r ? money(r.pnl, m.acct) : undefined} empty="Fill in the fields to see the result."
      rows={r ? [['Pips', fmt(r.pips, 1)], ['Commission and swap', 'Not included']] : []} />
  </div>);
}

export function Calculator({ kind }: { kind: ToolKind }) {
  const C = useMemo(() => ({ size: SizeCalc, pip: PipCalc, rr: RRCalc, profit: ProfitCalc }[kind]), [kind]);
  return <C />;
}
