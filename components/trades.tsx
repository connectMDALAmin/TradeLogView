'use client';
import { useEffect, useState } from 'react';
import { Trade, MISTAKES, SETUPS, holdMin, calcPnl } from '@/lib/stats';
import { cls, dur, fdt, money, pct, px, sm } from '@/lib/format';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { Modal, useToast } from './ui';
import { searchSymbols, usesLots, lotPnl } from '@/lib/symbols';

const Tagm = ({ t }: { t: Trade }) => (t.mistakes && t.mistakes.length ? <> <span className="tag bad">{t.mistakes[0]}</span></> : null);

export function TradeTable({ trades, compact, onOpen }: { trades: Trade[]; compact?: boolean; onOpen: (t: Trade) => void }) {
  const { t: tr } = useT();
  if (!trades.length) return <p className="empty">No trades match these filters.</p>;
  const side = (t: Trade) => <span className={'tag ' + t.side}>{tr(t.side === 'long' ? 'Long' : 'Short')}</span>;
  const rowProps = (t: Trade) => ({ className: 'click', tabIndex: 0, onClick: () => onOpen(t), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter') onOpen(t); } });
  if (compact) return (
    <div className="scroll"><table className="ctab"><thead><tr><th>Trade</th><th>Side</th><th className="n">{tr('Net P&L')}</th></tr></thead>
      <tbody>{trades.map((t) => (<tr key={t.id} {...rowProps(t)}><td><b>{t.symbol}</b><Tagm t={t} /><span className="ctime">{fdt(t.closeTime)}</span></td><td>{side(t)}</td><td className={'n ' + cls(t.pnl)}><b>{sm(t.pnl)}</b></td></tr>))}</tbody></table></div>
  );
  const H = ['Closed', 'Symbol', 'Side', 'Qty', 'Entry', 'Exit', 'Hold', 'Setup', tr('Net P&L')];
  return (
    <div className="scroll"><table className="stack"><thead><tr>{H.map((h, i) => <th key={h} className={[3, 4, 5, 8].includes(i) ? 'n' : ''}>{h}</th>)}</tr></thead>
      <tbody>{trades.map((t) => (
        <tr key={t.id} {...rowProps(t)}>
          <td data-l="Closed">{fdt(t.closeTime)}</td><td data-l="Symbol"><b>{t.symbol}</b><Tagm t={t} /></td><td data-l="Side">{side(t)}</td>
          <td data-l="Qty" className="n">{t.qty + (t.unit === 'lots' ? (t.qty === 1 ? ' lot' : ' lots') : '')}</td><td data-l="Entry" className="n">{px(t.entry)}</td><td data-l="Exit" className="n">{px(t.exit)}</td>
          <td data-l="Hold">{dur(holdMin(t))}</td><td data-l="Setup">{t.setup || '—'}</td><td data-l={H[8]} className={'n ' + cls(t.pnl)}><b>{sm(t.pnl)}</b></td>
        </tr>))}</tbody></table></div>
  );
}

export function TradeDrawer({ trade, onClose }: { trade: Trade | null; onClose: () => void }) {
  const { updateTrade, deleteTrade, demo } = useApp(); const toast = useToast(); const { t: tr } = useT();
  const [f, setF] = useState<Trade | null>(trade); const [tags, setTags] = useState('');
  useEffect(() => { setF(trade); setTags((trade?.tags || []).join(', ')); }, [trade]);
  if (!trade || !f) return null;
  const t = trade, r = t.entry ? ((t.exit - t.entry) / t.entry) * (t.side === 'long' ? 1 : -1) : 0;
  const facts: [string, string | number][] = [['Quantity', t.qty + (t.unit === 'lots' ? (t.qty === 1 ? ' lot' : ' lots') : '')], ['Entry', px(t.entry)], ['Exit', px(t.exit)], ['Move', pct(r, 2)], ['Fees', money(t.fees || 0)], ['Held', dur(holdMin(t))], ['Opened', fdt(t.openTime)], ['Closed', fdt(t.closeTime)], ['Source', t.importId === 'manual' ? 'Manual' : 'CSV import']];
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateTrade({ ...f, tags: tags.split(',').map((s) => s.trim()).filter(Boolean) });
    toast('Trade saved'); onClose();
  };
  const del = async () => { if (!confirm('Delete this trade? This cannot be undone.')) return; await deleteTrade(t.id); toast('Trade deleted'); onClose(); };
  const head = (<div><h2>{t.symbol} <span className={'tag ' + t.side}>{tr(t.side === 'long' ? 'Long' : 'Short')}</span></h2><p className="mute small" style={{ margin: '4px 0 0' }}>{t.account || ''} · opened {fdt(t.openTime)}</p></div>);
  return (
    <Modal open drawer onClose={onClose} head={head}>
      <div style={{ font: "700 34px var(--font-tight),Inter,sans-serif", marginBottom: 12 }} className={cls(t.pnl)}>{sm(t.pnl)}</div>
      <div className="facts">{facts.map((x) => <div key={x[0]}><span>{x[0]}</span><b>{x[1]}</b></div>)}</div>
      <form onSubmit={save}>
        <label className="f">Setup<select value={f.setup || ''} onChange={(e) => setF({ ...f, setup: e.target.value })}><option value="">No setup</option>{Array.from(new Set([...SETUPS, ...(f.setup ? [f.setup] : [])])).map((s) => <option key={s}>{s}</option>)}</select></label>
        <div className="f"><span className="small" style={{ fontWeight: 600 }}>Mistakes</span><div className="chips">{MISTAKES.map((m) => (
          <label className="chip" key={m}><input type="checkbox" checked={(f.mistakes || []).includes(m)} onChange={(e) => setF({ ...f, mistakes: e.target.checked ? [...(f.mistakes || []), m] : (f.mistakes || []).filter((x) => x !== m) })} />{m}</label>))}</div></div>
        <label className="f">Tags<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="earnings, A+ setup" /></label>
        <div className="f"><span className="small" style={{ fontWeight: 600 }}>Execution rating</span><div className="stars">{[1, 2, 3, 4, 5].map((i) => (
          <button type="button" key={i} className={i <= (f.rating || 0) ? 'on' : ''} aria-label={i + ' stars'} onClick={() => setF({ ...f, rating: f.rating === i ? 0 : i })}>★</button>))}</div></div>
        <label className="f">Notes<textarea value={f.notes || ''} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Why did you take it? What would you do differently?" /></label>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><button className="btn pri">Save changes</button><button type="button" className="btn dng" onClick={del}>Delete trade</button></div>
        {demo && <p className="mute small">Demo mode: changes are not saved.</p>}
      </form>
    </Modal>
  );
}

export function SymbolInput({ value, onChange, mine }: { value: string; onChange: (v: string) => void; mine: string[] }) {
  const [open, setOpen] = useState(false); const [hi, setHi] = useState(0);
  const list = searchSymbols(value, mine);
  const pick = (s: string) => { onChange(s); setOpen(false); };
  return (
    <div className="symbox">
      <input value={value} autoComplete="off" spellCheck={false} placeholder="Type e.g. XAU, EUR, BTC" required role="combobox" aria-expanded={open} aria-autocomplete="list"
        onChange={(e) => { onChange(e.target.value.toUpperCase()); setOpen(true); setHi(0); }} onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!open || !list.length) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((hi + 1) % list.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setHi((hi - 1 + list.length) % list.length); }
          else if (e.key === 'Enter') { e.preventDefault(); pick(list[hi].s); }
          else if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); }
        }} />
      {open && list.length > 0 && <ul className="symlist" role="listbox">{list.map((x, i) => (
        <li key={x.s} role="option" aria-selected={i === hi} className={i === hi ? 'on' : ''} onMouseDown={(e) => { e.preventDefault(); pick(x.s); }} onMouseEnter={() => setHi(i)}>
          <b>{x.s}</b><span>{x.n}</span><em>{x.k}</em></li>))}</ul>}
    </div>
  );
}

export function NewTradeModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { addTrades, profile, trades } = useApp(); const toast = useToast();
  const now = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const blank = () => ({ symbol: '', side: 'long', qty: '', entry: '', exit: '', open: now(), close: now(), fees: '0', account: '', pnl: '', setup: '', notes: '' });
  const [v, setV] = useState(blank);
  useEffect(() => { if (open) setV(blank()); }, [open]); // eslint-disable-line
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });
  const mine = Array.from(new Set(trades.slice(-300).map((t) => t.symbol))).reverse();
  const lots = usesLots(v.symbol), side = v.side as 'long' | 'short';
  const est = (() => {
    const q = +v.qty, en = +v.entry, ex = +v.exit; if (!(q > 0 && en > 0 && ex > 0)) return null;
    const r = lots ? lotPnl(v.symbol, side, q, en, ex) : { pnl: (ex - en) * (side === 'long' ? 1 : -1) * q, exact: true };
    return { pnl: +(r.pnl - (+v.fees || 0)).toFixed(2), exact: r.exact };
  })();
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const t: Trade = { id: '', account: v.account || (profile?.accounts || ['Main'])[0], symbol: v.symbol.trim().toUpperCase(), side, qty: +v.qty, entry: +v.entry, exit: +v.exit, openTime: new Date(v.open).toISOString(), closeTime: new Date(v.close).toISOString(), fees: Math.abs(+v.fees || 0), pnl: 0, importId: 'manual', setup: v.setup, notes: v.notes.trim() };
    if (!t.symbol || !(t.qty > 0) || !(t.entry > 0) || !(t.exit > 0)) { toast('Fill in symbol, quantity and prices'); return; }
    if (new Date(t.closeTime) < new Date(t.openTime)) { toast('Close time is before open time'); return; }
    if (lots) t.unit = 'lots';
    t.pnl = v.pnl.trim() !== '' ? +(+v.pnl).toFixed(2) : est ? est.pnl : calcPnl(t);
    await addTrades([t]); toast('Trade added'); onClose();
  };
  return (
    <Modal open={open} onClose={onClose} title="Add a trade">
      <form onSubmit={submit}>
        <div className="grid2"><label className="f">Symbol<SymbolInput value={v.symbol} onChange={(s) => setV({ ...v, symbol: s })} mine={mine} /></label>
          <label className="f">Side<select value={v.side} onChange={set('side')}><option value="long">Long (buy)</option><option value="short">Short (sell)</option></select></label>
          <label className="f">{lots ? 'Lots' : 'Quantity'}<input type="number" step="any" min="0" value={v.qty} onChange={set('qty')} placeholder={lots ? 'e.g. 0.10' : 'e.g. 100'} required /></label>
          <label className="f">Fees / commission ($)<input type="number" step="any" value={v.fees} onChange={set('fees')} /></label>
          <label className="f">Entry price<input type="number" step="any" min="0" value={v.entry} onChange={set('entry')} required /></label>
          <label className="f">Exit price<input type="number" step="any" min="0" value={v.exit} onChange={set('exit')} required /></label>
          <label className="f">Opened<input type="datetime-local" value={v.open} onChange={set('open')} /></label>
          <label className="f">Closed<input type="datetime-local" value={v.close} onChange={set('close')} /></label>
          <label className="f">Account<select value={v.account} onChange={set('account')}>{(profile?.accounts || ['Main']).map((a) => <option key={a}>{a}</option>)}</select></label>
          <label className="f">Setup (optional)<select value={v.setup} onChange={set('setup')}><option value="">No setup</option>{SETUPS.map((s) => <option key={s}>{s}</option>)}</select></label></div>
        <label className="f">Net P&L from your broker ($, optional)<input type="number" step="any" value={v.pnl} onChange={set('pnl')} placeholder={est ? `Calculated: ${est.pnl}` : 'Leave empty to calculate it'} /></label>
        {est && v.pnl.trim() === '' && <p className={'small ' + (est.exact ? 'mute' : 'neg')} style={{ margin: '-6px 0 12px' }}>Calculated net P&L: <b className={cls(est.pnl)}>{sm(est.pnl)}</b>{est.exact ? '' : ' — estimate only. Contract sizes differ between brokers, so type the profit your broker shows for an exact figure.'}</p>}
        <label className="f">Notes (optional)<textarea value={v.notes} onChange={set('notes')} placeholder="Why did you take it?" style={{ minHeight: 64 }} /></label>
        <button className="btn pri">Add trade</button>
      </form>
    </Modal>
  );
}
