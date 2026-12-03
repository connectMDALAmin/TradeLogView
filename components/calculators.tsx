'use client';
// Interactive calculators for /tools pages. Math: lib/calc.ts.
import { useEffect, useMemo, useState } from 'react';
import { ACCOUNT_CCYS, INSTRUMENTS, Inst, conversion, customInst, findInst, pipValue, positionSize, profit, riskReward } from '@/lib/calc';
import type { ToolKind } from '@/lib/tools';
import { PRESETS, challenge } from '@/lib/prop';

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

const FIRMS = [...new Set(PRESETS.map((p) => p.firm))];
const PROP_KEY = 'tlv.prop';
type PropForm = { preset: string; size: string; target: string; daily: string; max: string; minDays: string; balance: string; equity: string; dayStart: string; days: string; risk: string };
const PROP_DEFAULT: PropForm = { preset: 'ftmo2-1', size: '100000', target: '10', daily: '5', max: '10', minDays: '4', balance: '103000', equity: '', dayStart: '', days: '2', risk: '1' };
const Bar = ({ v, tone }: { v: number; tone: 'good' | 'warn' | 'bad' }) => <div className={'pbar ' + tone}><i style={{ width: Math.round(Math.min(1, Math.max(0, v)) * 100) + '%' }} /></div>;

function PropCalc() {
  const [f, setF] = useState<PropForm>(PROP_DEFAULT);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => { try { const s = JSON.parse(localStorage.getItem(PROP_KEY) || 'null'); if (s && typeof s === 'object') setF({ ...PROP_DEFAULT, ...s }); } catch { /* private mode */ } setLoaded(true); }, []);
  useEffect(() => { if (loaded) try { localStorage.setItem(PROP_KEY, JSON.stringify(f)); } catch { /* ignore */ } }, [f, loaded]);
  const set = (k: keyof PropForm) => (v: string) => setF((o) => ({ ...o, [k]: v, ...(['target', 'daily', 'max', 'minDays'].includes(k) ? { preset: 'custom' } : {}) }));
  const pick = (id: string) => { const p = PRESETS.find((x) => x.id === id); setF((o) => p ? { ...o, preset: id, target: String(p.target), daily: String(p.daily), max: String(p.max), minDays: String(p.minDays) } : { ...o, preset: 'custom' }); };
  const r = challenge({ size: num(f.size), balance: num(f.balance), equity: f.equity ? num(f.equity) : undefined, dayStart: f.dayStart ? num(f.dayStart) : undefined, target: num(f.target), daily: num(f.daily), max: num(f.max), minDays: num(f.minDays) || 0, days: num(f.days) || 0, riskPct: num(f.risk) });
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
      <div className="pmeter"><div><span>Left before max loss</span><b>{$(Math.max(0, r.roomTotal))}</b></div><Bar v={r.roomTotal / (size * num(f.max) / 100)} tone={tone(r.roomTotal, size * num(f.max) / 100)} /><small>Equity must never go below {$(r.maxFloor)}</small></div>
      <dl>
        <div><dt>Risk per trade</dt><dd>{$(r.riskAmt)}</dd></div>
        <div><dt>Losing trades in a row you can take</dt><dd>{Number.isFinite(r.lossesLeft) ? `${r.lossesLeft} (${r.binding === 'daily' ? 'daily' : 'max'} limit first)` : '–'}</dd></div>
        <div><dt>Trading days still needed</dt><dd>{r.daysLeft}</dd></div>
      </dl>
      <p className="mute psave">Saved in this browser so you can come back tomorrow.</p>
    </> : <p className="mute">Enter your account size and balance to see your challenge status.</p>}</div>
  </div>);
}

export function Calculator({ kind }: { kind: ToolKind }) {
  const C = useMemo(() => ({ size: SizeCalc, pip: PipCalc, rr: RRCalc, profit: ProfitCalc, prop: PropCalc }[kind]), [kind]);
  return <C />;
}
