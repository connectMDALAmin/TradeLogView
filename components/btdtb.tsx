'use client';
// Floating toolbar for the selected chart drawing (like TradingView's): drag it by the grip; it remembers where you put it.
import { CSSProperties, PointerEvent as RPE, ReactNode, useEffect, useRef, useState } from 'react';
import { CAN_ALERT, Drawing, HAS_FILL, LineStyle, TOOL_NAMES } from '@/lib/btdraw';

const PALETTE = ['#2962ff', '#0ea5e9', '#089981', '#22c55e', '#f59e0b', '#f97316', '#f23645', '#e91e63', '#a855f7', '#6366f1', '#787b86', '#131722', '#ffffff', '#b2b5be'];
const ic: Record<string, ReactNode> = {
  grip: <><circle cx="9" cy="6" r="1.3" /><circle cx="15" cy="6" r="1.3" /><circle cx="9" cy="12" r="1.3" /><circle cx="15" cy="12" r="1.3" /><circle cx="9" cy="18" r="1.3" /><circle cx="15" cy="18" r="1.3" /></>,
  clone: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M17 14v6M14 17h6" /></>,
  text: <><path d="M6 5h12M12 5v12M9 17h6" /></>,
  pen: <><path d="M5 16l9-9 3 3-9 9H5z" /><path d="M13 8l3 3" /></>,
  bucket: <><path d="M6 11l6-6 6 6-6 6z" /><path d="M18 13c0 1.5 1.5 2 1.5 3.2a1.5 1.5 0 0 1-3 0C16.5 15 18 14.5 18 13z" /></>,
  gear: <><path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" /><circle cx="12" cy="12" r="3" /></>,
  bell: <><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" /><path d="M10 20a2 2 0 0 0 4 0" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  unlock: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
  more: <><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></>,
  trade: <><rect x="3" y="5" width="15" height="14" rx="2" /><path d="M6 15l3-3 3 2 3-4" /><path d="M19 3v6M16 6h6" /></>,
};
const I = ({ k }: { k: string }) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{ic[k]}</svg>;

type Props = {
  d: Drawing; box: { w: number; h: number }; digits: number; posLots: number;
  update: (patch: Partial<Drawing>) => void; remove: () => void; clone: () => void; order: (where: 'front' | 'back') => void;
  trade: () => void; editText: () => void;
};

export function DrawToolbar({ d, box, digits, posLots, update, remove, clone, order, trade, editText }: Props) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null), [menu, setMenu] = useState<'' | 'line' | 'fill' | 'fill2' | 'text' | 'more' | 'set'>('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { try { const p = JSON.parse(localStorage.getItem('tlv.bt.tb') || 'null'); if (p && Number.isFinite(p.x)) setPos(p); } catch { /* ignore */ } }, []);
  useEffect(() => { setMenu(''); }, [d.id]);
  const isPos = d.kind === 'long' || d.kind === 'short', fill = HAS_FILL.includes(d.kind), alert = CAN_ALERT.includes(d.kind);
  const w = ref.current?.offsetWidth || 380;
  const at = pos ? { x: Math.min(Math.max(0, pos.x), Math.max(0, box.w - w)), y: Math.min(Math.max(0, pos.y), Math.max(0, box.h - 44)) } : { x: Math.max(8, box.w - w - 12), y: 8 };
  const grip = (e: RPE) => {
    e.preventDefault(); e.stopPropagation();
    const sx = e.clientX - at.x, sy = e.clientY - at.y; let last = at;
    const mv = (ev: PointerEvent) => { last = { x: ev.clientX - sx, y: ev.clientY - sy }; setPos(last); };
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); try { localStorage.setItem('tlv.bt.tb', JSON.stringify(last)); } catch { /* ignore */ } };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  const tog = (m: typeof menu) => setMenu(menu === m ? '' : m);
  // Open menus on the side with more room; long menus scroll.
  const below = box.h - at.y - 44 >= at.y;
  const popStyle: CSSProperties = below ? { top: 46, maxHeight: Math.max(160, box.h - at.y - 56) } : { bottom: 46, maxHeight: Math.max(160, at.y - 10) };
  const swatches = (cur: string | undefined, pick: (c: string) => void) => <div className="btsw">{PALETTE.map((c) => <button key={c} aria-label={c} className={cur === c ? 'on' : ''} style={{ background: c }} onClick={() => pick(c)} />)}</div>;
  const lineOpts = <>
    <div className="btdpl">Width</div>
    <div className="btseg sm">{[1, 2, 3, 4].map((n) => <button key={n} className={(d.width || 2) === n ? 'on' : ''} onClick={() => update({ width: n })}><span style={{ display: 'block', height: n, width: 22, background: 'currentColor', margin: '0 auto', borderRadius: 2 }} /></button>)}</div>
    <div className="btdpl">Style</div>
    <div className="btseg sm">{([['solid', '———'], ['dash', '– – –'], ['dot', '· · · ·']] as [LineStyle, string][]).map(([k, l]) => <button key={k} className={(d.style || 'solid') === k ? 'on' : ''} onClick={() => update({ style: k })}>{l}</button>)}</div>
  </>;

  return (<div className="btdtb" ref={ref} style={{ left: at.x, top: at.y }} onPointerDown={(e) => e.stopPropagation()}>
    <span className="btgrip" title="Drag to move" onPointerDown={grip}><I k="grip" /></span>
    <button title="Clone" onClick={clone}><I k="clone" /></button>
    {<button title={d.kind === 'text' ? 'Edit text' : 'Text'} className={menu === 'text' ? 'on' : ''} onClick={() => (d.kind === 'text' ? editText() : tog('text'))}><I k="text" /><i className="bar" style={{ background: d.text ? d.color : 'transparent' }} /></button>}
    {!isPos && <button title="Line colour" className={menu === 'line' ? 'on' : ''} onClick={() => tog('line')}><I k="pen" /><i className="bar" style={{ background: d.color }} /></button>}
    {fill && <button title="Background colour" className={menu === 'fill' ? 'on' : ''} onClick={() => tog('fill')}><I k="bucket" /><i className="bar" style={{ background: d.fill || d.color }} /></button>}
    {isPos && <>
      <button title="Target colour" className={menu === 'fill' ? 'on' : ''} onClick={() => tog('fill')}><I k="bucket" /><i className="bar" style={{ background: d.fill || '#089981' }} /></button>
      <button title="Stop colour" className={menu === 'fill2' ? 'on' : ''} onClick={() => tog('fill2')}><I k="bucket" /><i className="bar" style={{ background: d.fill2 || '#f23645' }} /></button>
      <button title={`Place this trade (${d.lots || posLots} lot)`} onClick={trade}><I k="trade" /></button></>}
    <button title="Settings" className={menu === 'set' ? 'on' : ''} onClick={() => tog('set')}><I k="gear" /></button>
    {alert && <button title={isPos ? (d.alert ? 'Alert on: replay pauses when price returns to the entry' : 'Add alert: pause replay when price reaches the entry') : d.alert ? 'Alert on: replay pauses when price touches this line' : 'Add alert: pause replay when price touches this line'} className={d.alert ? 'on' : ''} onClick={() => update({ alert: !d.alert })}><I k="bell" /></button>}
    <button title={d.locked ? 'Unlock' : 'Lock'} className={d.locked ? 'on' : ''} onClick={() => update({ locked: !d.locked })}><I k={d.locked ? 'lock' : 'unlock'} /></button>
    <button title="Delete (Del)" onClick={remove}><I k="trash" /></button>
    <button title="More" className={menu === 'more' ? 'on' : ''} onClick={() => tog('more')}><I k="more" /></button>

    {menu === 'line' && <div className="btdpop" style={popStyle}><div className="btdpl">Line colour</div>{swatches(d.color, (c) => update({ color: c }))}{lineOpts}</div>}
    {menu === 'fill' && <div className="btdpop" style={popStyle}><div className="btdpl">{isPos ? 'Target colour' : 'Background'}</div>{swatches(d.fill || (isPos ? '#089981' : d.color), (c) => update({ fill: c }))}</div>}
    {menu === 'fill2' && <div className="btdpop" style={popStyle}><div className="btdpl">Stop colour</div>{swatches(d.fill2 || '#f23645', (c) => update({ fill2: c }))}</div>}
    {menu === 'text' && <div className="btdpop" style={popStyle}><div className="btdpl">{isPos ? 'Text on the position' : 'Text on the line'}</div>
      <input autoFocus defaultValue={d.text || ''} maxLength={200} placeholder="e.g. Support" onKeyDown={(e) => { if (e.key === 'Enter') { update({ text: (e.target as HTMLInputElement).value.trim() || undefined }); setMenu(''); } }} onBlur={(e) => update({ text: e.target.value.trim() || undefined })} /></div>}
    {menu === 'more' && <div className="btdpop list" style={popStyle}>
      {isPos && <button onClick={() => { trade(); setMenu(''); }}>Place this trade</button>}
      <button onClick={() => { clone(); setMenu(''); }}>Clone</button>
      <button onClick={() => { order('front'); setMenu(''); }}>Bring to front</button>
      <button onClick={() => { order('back'); setMenu(''); }}>Send to back</button>
      <button onClick={() => { update({ locked: !d.locked }); setMenu(''); }}>{d.locked ? 'Unlock' : 'Lock'}</button>
      <button className="neg" onClick={remove}>Delete</button>
    </div>}
    {menu === 'set' && <div className="btdpop wide" style={popStyle}>
      <div className="btdph">{TOOL_NAMES[d.kind]}</div>
      {isPos ? <div className="btdgrid">
        {([['Entry price', 0], ['Stop price', 1], ['Target price', 2]] as [string, number][]).map(([l, i]) => <label key={l + d.id + d.pts[i].p} className="f">{l}<input type="number" step="any" defaultValue={+d.pts[i].p.toFixed(digits)} onBlur={(e) => {
          const v = +e.target.value; if (!(v > 0)) return; const pts = d.pts.map((p) => ({ ...p })), L = d.kind === 'long';
          if (i === 0) { const dp = v - pts[0].p; pts.forEach((p) => (p.p += dp)); } else if (i === 1) pts[1].p = L ? Math.min(v, pts[0].p) : Math.max(v, pts[0].p); else pts[2].p = L ? Math.max(v, pts[0].p) : Math.min(v, pts[0].p);
          update({ pts }); }} /></label>)}
        <label className="f">Qty (lots)<input type="number" step="0.01" min="0.01" defaultValue={d.lots || posLots} onBlur={(e) => { const v = Math.round(+e.target.value * 100) / 100; if (v > 0) update({ lots: v }); }} /></label>
        <div style={{ gridColumn: '1/-1' }}><div className="btdpl">Target colour</div>{swatches(d.fill || '#089981', (c) => update({ fill: c }))}</div>
        <div style={{ gridColumn: '1/-1' }}><div className="btdpl">Stop colour</div>{swatches(d.fill2 || '#f23645', (c) => update({ fill2: c }))}</div>
        <label className="f" style={{ gridColumn: '1/-1' }}>Text<input defaultValue={d.text || ''} maxLength={200} onBlur={(e) => update({ text: e.target.value.trim() || undefined })} /></label>
        <button className="btn pri" style={{ gridColumn: '1/-1' }} onClick={trade}>Place this trade</button>
      </div> : <>
        <div className="btdpl">Line colour</div>{swatches(d.color, (c) => update({ color: c }))}
        {lineOpts}
        {fill && <><div className="btdpl">Background</div>{swatches(d.fill || d.color, (c) => update({ fill: c }))}</>}
        {d.kind !== 'brush' && <div className="btdgrid">{d.pts.slice(0, 3).map((p, i) => <label key={i + d.id + p.p} className="f">{d.pts.length > 1 ? `Price ${i + 1}` : 'Price'}<input type="number" step="any" defaultValue={+p.p.toFixed(digits)} onBlur={(e) => { const v = +e.target.value; if (!(v > 0)) return; update({ pts: d.pts.map((q, j) => (j === i ? { ...q, p: v } : q)) }); }} /></label>)}</div>}
        {d.kind !== 'text' && <label className="f">Text<input defaultValue={d.text || ''} maxLength={200} onBlur={(e) => update({ text: e.target.value.trim() || undefined })} /></label>}
      </>}
    </div>}
  </div>);
}
