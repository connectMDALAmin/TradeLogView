'use client';
// Backtesting: replay your own candle data, trade it with a practice account, and keep score.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { Modal, useToast } from '@/components/ui';
import { BtChart, BtLine, BtMarker } from '@/components/btchart';
import {
  Bar, BtAccount, Side, Spec, TFS, baseTf, btStats, cash, checkStops, closeManual, guessSpec, idxAt, lotsForRisk, marketOrder, newAccount, parseBars,
  pendingOrder, resample, snapshot, stepBar,
} from '@/lib/backtest';
import { DataMeta, dataKey, listData, loadAccounts, loadData, removeAccount, sampleBars, saveAccount, saveData } from '@/lib/btdata';

const SPEEDS = [1, 3, 10, 30];
const fmtT = (t: number) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const usd = (v: number) => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sgn = (v: number) => (v >= 0 ? '+' : '−') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function BacktestPage() {
  const { user, demo, profile, config } = useApp(); const toast = useToast();
  const [accts, setAccts] = useState<BtAccount[] | null>(null), [aid, setAid] = useState('');
  const [base, setBase] = useState<Bar[] | null>(null), [missing, setMissing] = useState(false);
  const [tf, setTf] = useState(5), [play, setPlay] = useState(false), [speed, setSpeed] = useState(1), [tool, setTool] = useState<'cross' | 'hline'>('cross');
  const [rev, setRev] = useState(0), [jump, setJump] = useState(0), [creating, setCreating] = useState(false), [tab, setTab] = useState<'pos' | 'ord' | 'hist' | 'acct' | 'stats'>('pos');
  const a = accts?.find((x) => x.id === aid) || null;
  const ac = access(profile), lim = config.plans.find((p) => p.id === (ac.active ? ac.plan : 'free'))?.sessions ?? 3, limit = lim < 0 ? Infinity : lim;

  // Load accounts.
  useEffect(() => {
    if (demo || !user) { setAccts([]); return; }
    loadAccounts(user.uid).then((l) => { setAccts(l); const last = localStorage.getItem('tlv.bt.acct'); setAid(l.find((x) => x.id === last)?.id || l[0]?.id || ''); }).catch(() => { setAccts([]); toast('Could not load your backtests.'); });
  }, [user?.uid, demo]); // eslint-disable-line
  useEffect(() => { if (aid) try { localStorage.setItem('tlv.bt.acct', aid); } catch { /* ignore */ } }, [aid]);
  // Load the account's candles from this browser.
  useEffect(() => {
    setBase(null); setMissing(false); setPlay(false);
    if (!a) return;
    if (a.dataset.key === 'sample') { setBase(sampleBars()); setTf(a.tf); return; }
    loadData(a.dataset.key).then((b) => { if (b && b.length) { setBase(b); setTf(a.tf); } else setMissing(true); });
  }, [a?.id]); // eslint-disable-line

  // Save (debounced) after every change.
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const commit = useCallback((acc: BtAccount) => {
    setRev((r) => r + 1);
    if (demo || !user) return;
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = setTimeout(() => saveAccount(user.uid, acc).catch(() => toast('Could not save. Check your connection.')), 800);
  }, [demo, user, toast]);

  const ci = a && base ? Math.max(0, idxAt(base, a.cursor)) : 0;
  const bid = base?.[ci]?.c ?? 0;
  const bTf = useMemo(() => (base ? baseTf(base) : 1), [base]);
  const tfAll = useMemo(() => (base ? (tf <= bTf ? base : resample(base, tf)) : []), [base, tf, bTf]);
  const visible = useMemo(() => {
    if (!base || !a) return [];
    if (tf <= bTf) return base.slice(0, ci + 1);
    const k = idxAt(tfAll, base[ci].t); if (k < 0) return [];
    const from = idxAt(base, tfAll[k].t - 1) + 1, part = resample(base.slice(from, ci + 1), tf)[0];
    return [...tfAll.slice(0, k), part];
  }, [base, tfAll, ci, tf, bTf, a?.id]); // eslint-disable-line

  // Replay.
  const step = useCallback((n = 1) => {
    if (!a || !base) return;
    let i = idxAt(base, a.cursor); const ev: string[] = [];
    for (let k = 0; k < n && i < base.length - 1; k++) { i++; ev.push(...stepBar(a, base[i])); }
    if (i >= base.length - 1) { setPlay(false); toast('End of your data.'); }
    [...new Set(ev)].forEach((e) => toast(e));
    commit(a);
  }, [a, base, commit, toast]);
  const nextCandle = () => {
    if (!a || !base) return; setPlay(false);
    const s = tf * 60, b0 = Math.floor(base[ci].t / s); let n = 0;
    while (ci + n + 1 < base.length && Math.floor(base[ci + n + 1].t / s) === b0) n++;
    step(n + 1);
  };
  useEffect(() => { if (!play) return; const h = setInterval(() => step(Math.max(1, Math.round((speed * tf) / bTf / 3))), 350); return () => clearInterval(h); }, [play, speed, step, tf, bTf]);

  // Ticket.
  const [kind, setKind] = useState<'market' | 'limit' | 'stop'>('market'), [sizing, setSizing] = useState<'lots' | 'risk'>('lots');
  const [lots, setLots] = useState('0.10'), [risk, setRisk] = useState('100'), [slp, setSlp] = useState('20'), [tpp, setTpp] = useState('40'), [px, setPx] = useState('');
  const trade = (side: Side) => {
    if (!a || !base) return;
    const pip = a.spec.pip, ent = kind === 'market' ? (side === 'buy' ? bid + a.spread : bid) : +px;
    if (kind !== 'market' && !(ent > 0)) { toast('Enter the order price.'); return; }
    const sd = +slp > 0 ? +slp * pip : 0, td = +tpp > 0 ? +tpp * pip : 0;
    const sl = sd ? +(side === 'buy' ? ent - sd : ent + sd).toFixed(a.spec.digits) : undefined, tp = td ? +(side === 'buy' ? ent + td : ent - td).toFixed(a.spec.digits) : undefined;
    const size = sizing === 'risk' ? lotsForRisk(a, +risk, sd) : +lots;
    if (sizing === 'risk' && !sd) { toast('Set a stop loss to size by risk.'); return; }
    if (!(size > 0)) { toast(sizing === 'risk' ? 'Risk is too small for this stop: less than 0.01 lot.' : 'Enter a lot size.'); return; }
    const r = kind === 'market' ? marketOrder(a, side, size, bid, base[ci].t, sl, tp) : pendingOrder(a, kind, side, size, ent, bid, base[ci].t, sl, tp);
    if ('error' in r) { toast(r.error); return; }
    toast(kind === 'market' ? `${side === 'buy' ? 'Bought' : 'Sold'} ${size} lot at ${ent.toFixed(a.spec.digits)}` : `${side} ${kind} placed`);
    commit(a);
  };

  // Chart lines and markers.
  const lines = useMemo<BtLine[]>(() => {
    if (!a) return [];
    const L: BtLine[] = [];
    a.positions.forEach((p) => {
      L.push({ id: `p:${p.id}:e`, price: p.entry, color: '#8a96a3', title: `${p.side === 'buy' ? 'Buy' : 'Sell'} ${p.lots}`, dashed: true });
      if (p.sl !== undefined) L.push({ id: `p:${p.id}:sl`, price: p.sl, color: '#e5484d', title: 'SL', drag: true });
      if (p.tp !== undefined) L.push({ id: `p:${p.id}:tp`, price: p.tp, color: '#16a34a', title: 'TP', drag: true });
    });
    a.orders.forEach((o) => {
      L.push({ id: `o:${o.id}:px`, price: o.price, color: '#3b82f6', title: `${o.side} ${o.kind} ${o.lots}`, drag: true });
      if (o.sl !== undefined) L.push({ id: `o:${o.id}:sl`, price: o.sl, color: '#e5484d', title: 'SL', drag: true, dashed: true });
      if (o.tp !== undefined) L.push({ id: `o:${o.id}:tp`, price: o.tp, color: '#16a34a', title: 'TP', drag: true, dashed: true });
    });
    (a.marks || []).forEach((m, i) => L.push({ id: `m:${i}`, price: m, color: '#c6ff3d', title: '', drag: true, dashed: true }));
    return L;
  }, [a, rev]); // eslint-disable-line
  const markers = useMemo<BtMarker[]>(() => {
    if (!a || !visible.length) return [];
    const s = tf * 60, b = (t: number) => Math.floor(t / s) * s, lastT = visible[visible.length - 1].t;
    const M: BtMarker[] = [];
    a.history.slice(-150).forEach((h) => {
      M.push({ time: b(h.t), position: h.side === 'buy' ? 'belowBar' : 'aboveBar', color: h.side === 'buy' ? '#16a34a' : '#e5484d', shape: h.side === 'buy' ? 'arrowUp' : 'arrowDown', text: '' });
      M.push({ time: b(h.xt), position: 'aboveBar', color: h.pnl >= 0 ? '#16a34a' : '#e5484d', shape: 'circle', text: sgn(h.pnl - h.comm).replace('.00', '') });
    });
    a.positions.forEach((p) => M.push({ time: b(p.t), position: p.side === 'buy' ? 'belowBar' : 'aboveBar', color: p.side === 'buy' ? '#16a34a' : '#e5484d', shape: p.side === 'buy' ? 'arrowUp' : 'arrowDown', text: p.side === 'buy' ? 'Buy' : 'Sell' }));
    const seen = new Set(visible.map((v) => v.t));
    return M.filter((m) => m.time <= lastT && seen.has(m.time));
  }, [a, rev, visible, tf]); // eslint-disable-line
  const onDrag = (id: string, price: number) => {
    if (!a) return; const [k, ref, f] = id.split(':');
    if (k === 'm') { const m = [...(a.marks || [])]; m[+ref] = price; a.marks = m; commit(a); return; }
    if (k === 'p') { const p = a.positions.find((x) => x.id === ref); if (!p) return; const bad = checkStops(p.side, p.side === 'buy' ? bid : bid + a.spread, f === 'sl' ? price : p.sl, f === 'tp' ? price : p.tp); if (bad) { toast(bad); setRev((r) => r + 1); return; } if (f === 'sl') p.sl = price; else p.tp = price; }
    if (k === 'o') { const o = a.orders.find((x) => x.id === ref); if (!o) return; const nx = { ...o, [f === 'px' ? 'price' : f]: price }; const bad = checkStops(o.side, nx.price, nx.sl, nx.tp); if (bad) { toast(bad); setRev((r) => r + 1); return; } Object.assign(o, nx); }
    commit(a);
  };
  const onPlace = (price: number) => { if (!a) return; a.marks = [...(a.marks || []), price].slice(-50); setTool('cross'); commit(a); };

  // Keyboard: Space play/pause, → next candle, B buy, S sell.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input,select,textarea,[contenteditable]') || !a || !base) return;
      if (e.code === 'Space') { e.preventDefault(); setPlay((p) => !p); } else if (e.key === 'ArrowRight') { e.preventDefault(); nextCandle(); }
      else if (e.key === 'b' || e.key === 'B') trade('buy'); else if (e.key === 's' || e.key === 'S') trade('sell');
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  if (accts === null) return <div className="card"><p className="mute">Loading your backtests…</p></div>;
  const snap = a && base ? snapshot(a, bid) : null;
  const pip = a?.spec.pip || 0.0001;

  return (<div className="bt">
    {/* ===== Top bar ===== */}
    <div className="bttop">
      <select className="btacct" value={aid} onChange={(e) => (e.target.value === '+' ? setCreating(true) : setAid(e.target.value))} aria-label="Backtest account">
        {!accts.length && <option value="">No backtest yet</option>}
        {accts.map((x) => <option key={x.id} value={x.id}>{x.name} · {x.spec.symbol}</option>)}
        <option value="+">+ New backtest…</option>
      </select>
      {a && <span className="btsym">{a.spec.symbol}</span>}
      <div className="bttf" role="group" aria-label="Timeframe">{TFS.filter(([, m]) => m >= bTf).map(([l, m]) => <button key={l} className={tf === m ? 'on' : ''} onClick={() => { setTf(m); setJump((j) => j + 1); if (a) { a.tf = m; commit(a); } }}>{l}</button>)}</div>
      <span className="btsep" />
      <div className="btplay">
        <button className="btn sm" title="Play / pause (Space)" disabled={!base} onClick={() => setPlay(!play)}>{play ? '❚❚' : '▶'}</button>
        <button className="btn sm" title="Next candle (→)" disabled={!base} onClick={nextCandle}>⏭</button>
        <select value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Speed">{SPEEDS.map((s) => <option key={s} value={s}>{s}×</option>)}</select>
        {a && base && <input type="datetime-local" className="btjump" aria-label="Jump to date" value={new Date(a.cursor * 1000).toISOString().slice(0, 16)} min={new Date(base[0].t * 1000).toISOString().slice(0, 16)} max={new Date(base[base.length - 1].t * 1000).toISOString().slice(0, 16)}
          onChange={(e) => { const t = Date.parse(e.target.value + 'Z') / 1000; if (!Number.isFinite(t) || !a) return; if (a.positions.length || a.orders.length) { toast('Close open trades and orders before jumping.'); return; } if (t < a.cursor) { toast('You can only jump forward, so the past stays unseen.'); return; } a.cursor = base[Math.max(0, idxAt(base, t))].t; setJump((j) => j + 1); commit(a); }} />}
      </div>
      {a && base && <span className="btclock mute small">{fmtT(base[ci].t)} UTC · {Math.round((ci / (base.length - 1)) * 100)}%</span>}
    </div>

    {!a ? <Empty onNew={() => setCreating(true)} /> : missing ? <Missing a={a} onLoaded={(b) => { setBase(b); setMissing(false); }} /> : !base ? <div className="card"><p className="mute">Loading candles…</p></div> : <>
      <div className="btmain">
        {/* ===== Drawing tools ===== */}
        <div className="bttools" role="toolbar" aria-label="Drawing tools">
          <button className={tool === 'cross' ? 'on' : ''} title="Crosshair" onClick={() => setTool('cross')}>✛</button>
          <button className={tool === 'hline' ? 'on' : ''} title="Horizontal line: click on the chart" onClick={() => setTool('hline')}>―</button>
          <button title="Remove all lines" onClick={() => { a.marks = []; commit(a); }}>🗑</button>
        </div>

        {/* ===== Chart ===== */}
        <div className="btchartwrap">
          <div className="btquick">
            <button className="btsell" onClick={() => trade('sell')}><b>{bid.toFixed(a.spec.digits)}</b><span>SELL</span></button>
            <span className="btspread">{(a.spread / pip).toFixed(1)}</span>
            <button className="btbuy" onClick={() => trade('buy')}><b>{(bid + a.spread).toFixed(a.spec.digits)}</b><span>BUY</span></button>
          </div>
          <BtChart bars={visible} reset={`${a.id}|${tf}|${jump}`} lines={lines} markers={markers} digits={a.spec.digits} tool={tool} onDrag={onDrag} onPlace={onPlace} />
        </div>

        {/* ===== Order ticket + account ===== */}
        <aside className="btside">
          <div className="btseg">{(['market', 'limit', 'stop'] as const).map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); if (k !== 'market' && !px) setPx(bid.toFixed(a.spec.digits)); }}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
          {kind !== 'market' && <label className="f">Order price<input type="number" step="any" value={px} onChange={(e) => setPx(e.target.value)} /></label>}
          <div className="btseg sm"><button className={sizing === 'lots' ? 'on' : ''} onClick={() => setSizing('lots')}>Lots</button><button className={sizing === 'risk' ? 'on' : ''} onClick={() => setSizing('risk')}>Risk $</button></div>
          {sizing === 'lots' ? <label className="f">Lot size<input type="number" step="0.01" min="0.01" value={lots} onChange={(e) => setLots(e.target.value)} /></label>
            : <label className="f">Risk ($)<input type="number" step="1" min="1" value={risk} onChange={(e) => setRisk(e.target.value)} /><small className="mute">{+slp > 0 ? `= ${lotsForRisk(a, +risk, +slp * pip)} lot` : 'Needs a stop loss'}</small></label>}
          <div className="btrow2"><label className="f">SL (pips)<input type="number" step="any" min="0" value={slp} onChange={(e) => setSlp(e.target.value)} /></label><label className="f">TP (pips)<input type="number" step="any" min="0" value={tpp} onChange={(e) => setTpp(e.target.value)} /></label></div>
          <div className="btbs"><button className="btsell" onClick={() => trade('sell')}>Sell {kind !== 'market' ? kind : ''}</button><button className="btbuy" onClick={() => trade('buy')}>Buy {kind !== 'market' ? kind : ''}</button></div>
          <p className="mute small" style={{ margin: 0 }}><kbd>B</kbd>/<kbd>S</kbd> trade · <kbd>Space</kbd> play · <kbd>→</kbd> next candle. Drag SL/TP lines on the chart.</p>
          {snap && <dl className="btacc">
            <dt>Balance</dt><dd>{usd(snap.balance)}</dd>
            <dt>Equity</dt><dd>{usd(snap.equity)}</dd>
            <dt>Floating P/L</dt><dd className={snap.floating >= 0 ? 'pos' : 'neg'}>{sgn(snap.floating)}</dd>
            <dt>Margin</dt><dd>{usd(snap.margin)}</dd>
            <dt>Free margin</dt><dd>{usd(snap.free)}</dd>
            <dt>Margin level</dt><dd>{snap.level === null ? '—' : Math.round(snap.level) + '%'}</dd>
          </dl>}
        </aside>
      </div>

      {/* ===== Bottom tabs ===== */}
      <div className="card btbottom">
        <div className="bttabs" role="tablist">{([['pos', `Positions (${a.positions.length})`], ['ord', `Orders (${a.orders.length})`], ['hist', `History (${a.history.length})`], ['acct', 'Account'], ['stats', 'Stats']] as const).map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'pos' && <Positions a={a} bid={bid} onChange={() => commit(a)} t={base[ci].t} />}
        {tab === 'ord' && (a.orders.length ? <table className="bttable"><thead><tr><th>Type</th><th className="n">Lots</th><th className="n">Price</th><th className="n">SL</th><th className="n">TP</th><th>Placed</th><th /></tr></thead><tbody>
          {a.orders.map((o) => <tr key={o.id}><td className={o.side === 'buy' ? 'pos' : 'neg'}>{o.side} {o.kind}</td><td className="n">{o.lots}</td><td className="n">{o.price.toFixed(a.spec.digits)}</td><td className="n">{o.sl?.toFixed(a.spec.digits) ?? '—'}</td><td className="n">{o.tp?.toFixed(a.spec.digits) ?? '—'}</td><td>{fmtT(o.t)}</td><td><button className="linkbtn small" onClick={() => { a.orders = a.orders.filter((x) => x.id !== o.id); commit(a); }}>Cancel</button></td></tr>)}
        </tbody></table> : <p className="mute small">No pending orders. Choose Limit or Stop in the order ticket.</p>)}
        {tab === 'hist' && (a.history.length ? <div className="btscroll"><table className="bttable"><thead><tr><th>Side</th><th className="n">Lots</th><th className="n">Entry</th><th className="n">Exit</th><th>Why</th><th>Opened</th><th>Closed</th><th className="n">Commission</th><th className="n">Net P/L</th></tr></thead><tbody>
          {[...a.history].reverse().map((h) => <tr key={h.id + h.xt}><td className={h.side === 'buy' ? 'pos' : 'neg'}>{h.side}</td><td className="n">{h.lots}</td><td className="n">{h.entry.toFixed(a.spec.digits)}</td><td className="n">{h.exit.toFixed(a.spec.digits)}</td><td>{h.why}</td><td>{fmtT(h.t)}</td><td>{fmtT(h.xt)}</td><td className="n">{usd(-h.comm)}</td><td className={'n ' + (h.pnl - h.comm >= 0 ? 'pos' : 'neg')}>{sgn(h.pnl - h.comm)}</td></tr>)}
        </tbody></table></div> : <p className="mute small">Closed trades appear here.</p>)}
        {tab === 'acct' && <AccountTab a={a} bid={bid} t={base[ci].t} onChange={() => commit(a)} onDelete={async () => { if (!confirm(`Delete the backtest “${a.name}”? Its trades are removed from your list.`)) return; if (user && !demo) await removeAccount(user.uid, a); const rest = accts.filter((x) => x.id !== a.id); setAccts(rest); setAid(rest[0]?.id || ''); }} />}
        {tab === 'stats' && <Stats a={a} />}
      </div>
    </>}

    <Modal open={creating} onClose={() => setCreating(false)} title="New backtest">
      {accts.length >= limit ? <div><p>The free plan includes {limit} backtests. Delete one, or upgrade to Pro for unlimited backtests.</p><a className="btn pri" href="/app/billing">See plans</a></div>
        : <NewBacktest onCreate={async (acc) => { if (user && !demo) await saveAccount(user.uid, acc); setAccts([acc, ...accts]); setAid(acc.id); setTf(acc.tf); setCreating(false); setTab('pos'); }} />}
    </Modal>
  </div>);
}

function Empty({ onNew }: { onNew: () => void }) {
  return (<div className="card btempty">
    <span className="eyebrow">Backtesting</span>
    <h2>Practise your strategy on real history, without risking money.</h2>
    <ol>
      <li><b>Upload candles</b> exported from MT5 or any OHLC CSV, or try our sample data.</li>
      <li><b>Open a practice account</b> with the deposit, leverage, spread and commission you want.</li>
      <li><b>Replay the chart</b> candle by candle and trade it: market, limit and stop orders with stop loss and target.</li>
      <li><b>Keep score:</b> balance, equity, profit and loss, win rate, profit factor and drawdown.</li>
    </ol>
    <button className="btn pri" onClick={onNew}>Start a backtest</button>
  </div>);
}

function Missing({ a, onLoaded }: { a: BtAccount; onLoaded: (b: Bar[]) => void }) {
  const toast = useToast();
  return (<div className="card btempty"><h2>Upload {a.dataset.name} again to continue</h2>
    <p className="mute">Candle files stay in the browser where you uploaded them. This backtest uses {a.dataset.bars.toLocaleString()} candles of {a.spec.symbol} from {fmtT(a.dataset.from)} to {fmtT(a.dataset.to)}.</p>
    <input type="file" accept=".csv,.txt" onChange={async (e) => {
      const f = e.target.files?.[0]; if (!f) return; const b = parseBars(await f.text());
      if (!b.length) { toast('No candles found in that file.'); return; }
      if (dataKey(f.name, b) !== a.dataset.key && !(b[0].t <= a.cursor && b[b.length - 1].t >= a.cursor)) { toast('That file does not cover this backtest’s dates.'); return; }
      await saveData({ key: a.dataset.key, name: f.name, bars: b.length, from: b[0].t, to: b[b.length - 1].t, tf: baseTf(b), saved: Date.now() }, b); onLoaded(b);
    }} /></div>);
}

function NewBacktest({ onCreate }: { onCreate: (a: BtAccount) => void }) {
  const toast = useToast();
  const [sets, setSets] = useState<DataMeta[]>([]), [src, setSrc] = useState<'file' | 'sample' | string>('file');
  const [bars, setBars] = useState<Bar[] | null>(null), [fname, setFname] = useState(''), [spec, setSpec] = useState<Spec | null>(null);
  const [name, setName] = useState('My strategy'), [dep, setDep] = useState('10000'), [lev, setLev] = useState('100'), [spr, setSpr] = useState('1'), [com, setCom] = useState('7'), [start, setStart] = useState('');
  useEffect(() => { listData().then(setSets); }, []);
  const use = (b: Bar[], n: string) => { setBars(b); setFname(n); const sp = guessSpec(n, b[0].c); setSpec(sp); setSpr(sp.symbol === 'XAUUSD' ? '2' : '1'); setStart(new Date(b[Math.min(b.length - 1, Math.max(200, Math.floor(b.length * 0.2)))].t * 1000).toISOString().slice(0, 16)); };
  useEffect(() => {
    if (src === 'sample') use(sampleBars(), 'EURUSD sample M5');
    else if (src !== 'file') loadData(src).then((b) => { const m = sets.find((x) => x.key === src); if (b) use(b, m?.name || 'data'); });
    else { setBars(null); setSpec(null); }
  }, [src]); // eslint-disable-line
  const create = async () => {
    if (!bars || !spec) { toast('Choose or upload candle data first.'); return; }
    const t0 = Date.parse(start + 'Z') / 1000, i = Math.max(0, idxAt(bars, Number.isFinite(t0) ? t0 : bars[0].t));
    let key = src;
    if (src === 'file') { key = dataKey(fname, bars); await saveData({ key, name: fname, bars: bars.length, from: bars[0].t, to: bars[bars.length - 1].t, tf: baseTf(bars), saved: Date.now() }, bars); }
    onCreate(newAccount({ name, deposit: +dep || 10000, leverage: +lev || 100, spread: (+spr || 0) * spec.pip, commission: +com || 0, spec, start: bars[i].t, tf: Math.max(baseTf(bars), 5),
      dataset: { key, name: fname, bars: bars.length, from: bars[0].t, to: bars[bars.length - 1].t } }));
  };
  return (<div className="btnew">
    <label className="f">Candle data
      <select value={src} onChange={(e) => setSrc(e.target.value)}><option value="file">Upload a file…</option><option value="sample">Sample data: EURUSD M5 (generated)</option>{sets.map((s) => <option key={s.key} value={s.key}>{s.name} · {s.bars.toLocaleString()} candles</option>)}</select></label>
    {src === 'file' && <div className="btup"><input type="file" accept=".csv,.txt" onChange={async (e) => { const f = e.target.files?.[0]; if (!f) return; const b = parseBars(await f.text()); if (b.length < 50) { toast('Could not read candles. Use an MT5 export or a CSV with time, open, high, low, close.'); return; } use(b, f.name); }} />
      <details className="small mute"><summary>How do I export candles from MT5?</summary><ol><li>In MT5, press Ctrl+U (View → Symbols) and open the <b>Bars</b> tab.</li><li>Pick the symbol, the timeframe (M1 or M5 is best) and the date range, then press <b>Request</b>.</li><li>Press <b>Export Bars</b> and save the CSV file.</li></ol></details></div>}
    {bars && spec && <>
      <p className="small" style={{ margin: 0 }}>✓ {bars.length.toLocaleString()} candles, {baseTf(bars)}-minute, {fmtT(bars[0].t)} → {fmtT(bars[bars.length - 1].t)}</p>
      <div className="btgrid">
        <label className="f">Symbol<input value={spec.symbol} onChange={(e) => setSpec({ ...spec, symbol: e.target.value.toUpperCase().slice(0, 12) })} /></label>
        <label className="f">Contract size<input type="number" value={spec.contract} onChange={(e) => setSpec({ ...spec, contract: +e.target.value || 1 })} /></label>
        <label className="f">Pip size<input type="number" step="any" value={spec.pip} onChange={(e) => setSpec({ ...spec, pip: +e.target.value || spec.pip })} /></label>
        <label className="f">Name<input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
        <label className="f">Deposit ($)<input type="number" min="1" value={dep} onChange={(e) => setDep(e.target.value)} /></label>
        <label className="f">Leverage<select value={lev} onChange={(e) => setLev(e.target.value)}>{[10, 30, 50, 100, 200, 500, 1000].map((x) => <option key={x} value={x}>1:{x}</option>)}</select></label>
        <label className="f">Spread (pips)<input type="number" step="any" min="0" value={spr} onChange={(e) => setSpr(e.target.value)} /></label>
        <label className="f">Commission ($ per lot)<input type="number" step="any" min="0" value={com} onChange={(e) => setCom(e.target.value)} /></label>
        <label className="f">Start from<input type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} /></label>
      </div>
      <p className="mute small" style={{ margin: 0 }}>Candles before the start are shown; everything after stays hidden until you replay it. Your file stays in this browser.</p>
      <button className="btn pri" onClick={create}>Open practice account</button>
    </>}
  </div>);
}

function Positions({ a, bid, t, onChange }: { a: BtAccount; bid: number; t: number; onChange: () => void }) {
  if (!a.positions.length) return <p className="mute small">No open positions. Press Buy or Sell.</p>;
  const d = a.spec.digits;
  return (<div className="btscroll"><table className="bttable"><thead><tr><th>Side</th><th className="n">Lots</th><th className="n">Entry</th><th className="n">SL</th><th className="n">TP</th><th>Opened</th><th className="n">P/L</th><th /></tr></thead><tbody>
    {a.positions.map((p) => { const ex = p.side === 'buy' ? bid : bid + a.spread, pl = (p.side === 'buy' ? ex - p.entry : p.entry - ex) * p.lots * a.spec.contract;
      return <tr key={p.id}><td className={p.side === 'buy' ? 'pos' : 'neg'}>{p.side}</td><td className="n">{p.lots}</td><td className="n">{p.entry.toFixed(d)}</td><td className="n">{p.sl?.toFixed(d) ?? '—'}</td><td className="n">{p.tp?.toFixed(d) ?? '—'}</td><td>{fmtT(p.t)}</td><td className={'n ' + (pl >= 0 ? 'pos' : 'neg')}>{sgn(pl)}</td>
        <td className="btact"><button className="linkbtn small" onClick={() => { closeManual(a, p.id, bid, t); onChange(); }}>Close</button>{p.lots >= 0.02 && <button className="linkbtn small" onClick={() => { closeManual(a, p.id, bid, t, Math.floor((p.lots / 2) * 100) / 100); onChange(); }}>Close ½</button>}<button className="linkbtn small" title="Move stop loss to entry" onClick={() => { const bad = checkStops(p.side, ex, p.entry, p.tp); if (bad) return; p.sl = p.entry; onChange(); }}>BE</button></td></tr>; })}
  </tbody></table></div>);
}

function AccountTab({ a, bid, t, onChange, onDelete }: { a: BtAccount; bid: number; t: number; onChange: () => void; onDelete: () => void }) {
  const toast = useToast(); const [amt, setAmt] = useState('1000');
  const set = (k: 'spread' | 'commission' | 'leverage', v: number) => { if (Number.isFinite(v) && v >= 0) { (a as any)[k] = k === 'spread' ? v * a.spec.pip : k === 'leverage' ? Math.max(1, v) : v; onChange(); } };
  return (<div className="btacctab">
    <div><h4>Deposit or withdraw</h4><div className="btrow2"><input type="number" min="1" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Amount" />
      <button className="btn sm" onClick={() => { const r = cash(a, 'deposit', +amt, t, bid); if (r) toast(r.error); else { toast('Deposited'); onChange(); } }}>Deposit</button>
      <button className="btn sm" onClick={() => { const r = cash(a, 'withdraw', +amt, t, bid); if (r) toast(r.error); else { toast('Withdrawn'); onChange(); } }}>Withdraw</button></div>
      <ul className="btledger">{[...a.ledger].reverse().slice(0, 20).map((l, i) => <li key={i}><span>{fmtT(l.t)}</span><span>{l.note || l.kind}</span><b className={l.kind === 'deposit' ? 'pos' : 'neg'}>{l.kind === 'deposit' ? '+' : '−'}{usd(l.amount)}</b></li>)}</ul></div>
    <div><h4>Trading costs</h4><div className="btgrid">
      <label className="f">Spread (pips)<input type="number" step="any" min="0" defaultValue={+(a.spread / a.spec.pip).toFixed(2)} onBlur={(e) => set('spread', +e.target.value)} /></label>
      <label className="f">Commission ($/lot)<input type="number" step="any" min="0" defaultValue={a.commission} onBlur={(e) => set('commission', +e.target.value)} /></label>
      <label className="f">Leverage 1:<input type="number" min="1" defaultValue={a.leverage} onBlur={(e) => set('leverage', +e.target.value)} /></label></div>
      <p className="mute small">{a.spec.symbol}: contract {a.spec.contract.toLocaleString()}, pip {a.spec.pip}. Data: {a.dataset.name}.</p>
      <button className="linkbtn small dngtext" onClick={onDelete}>Delete this backtest</button></div>
  </div>);
}

function Stats({ a }: { a: BtAccount }) {
  const s = btStats(a), c = s.curve;
  const W = 600, H = 120, mn = Math.min(...c.map((x) => x.v)), mx = Math.max(...c.map((x) => x.v)), y = (v: number) => H - 6 - ((v - mn) / (mx - mn || 1)) * (H - 12);
  return (<div className="btstats">
    <div className="btkpis">{[['Trades', String(s.trades)], ['Win rate', s.trades ? Math.round(s.winRate * 100) + '%' : '—'], ['Net P/L', sgn(s.net)], ['Return', (s.returnPct * 100).toFixed(1) + '%'], ['Profit factor', s.pf === Infinity ? '∞' : s.trades ? s.pf.toFixed(2) : '—'], ['Avg win', usd(s.avgWin)], ['Avg loss', usd(s.avgLoss)], ['Max drawdown', usd(s.maxDD) + ' (' + (s.maxDDPct * 100).toFixed(1) + '%)']].map(([k, v]) => <div key={k}><span>{k}</span><b>{v}</b></div>)}</div>
    {c.length > 1 && <svg viewBox={`0 0 ${W} ${H}`} className="bteq" preserveAspectRatio="none" role="img" aria-label="Equity curve"><polyline fill="none" stroke={s.net >= 0 ? '#16a34a' : '#e5484d'} strokeWidth="2" points={c.map((p, i) => `${(i / (c.length - 1)) * W},${y(p.v)}`).join(' ')} /></svg>}
  </div>);
}
