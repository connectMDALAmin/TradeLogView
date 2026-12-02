'use client';
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, ReactNode } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { ICON } from './icons';
import { clamp, cls, kf, pct, sm, fdate, ymd, pad } from '@/lib/format';
import { Group, scoreLabel, DOW, Trade } from '@/lib/stats';
import { useT } from '@/lib/i18n';

export const Ico = ({ k, c = 'ico' }: { k: string; c?: string }) => (
  <svg className={c} viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[k] || ''} /></svg>
);

export function LogoMark({ size = 30, glow = true }: { size?: number; glow?: boolean }) {
  const u = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg width={size} height={size} viewBox="4 4 56 56" aria-hidden="true" style={{ flex: 'none', overflow: 'visible' }} className="lmark">
      <defs>
        <linearGradient id={'r' + u} x1="6" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#FFA24C" /><stop offset=".38" stopColor="#2FB4FF" /><stop offset=".7" stopColor="#9B5CFF" /><stop offset="1" stopColor="#FF3D9A" /></linearGradient>
        <linearGradient id={'b' + u} x1="10" y1="8" x2="54" y2="58" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#24272F" /><stop offset="1" stopColor="#101217" /></linearGradient>
        <linearGradient id={'m' + u} x1="16" y1="18" x2="50" y2="48" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#8D9099" /><stop offset=".55" stopColor="#D9DBE0" /><stop offset="1" stopColor="#F4F5F7" /></linearGradient>
        <filter id={'g' + u} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2" /></filter>
      </defs>
      {glow && <rect x="8" y="8" width="48" height="48" rx="13" fill="none" stroke={`url(#r${u})`} strokeWidth="3.4" filter={`url(#g${u})`} opacity=".9" />}
      <rect x="8" y="8" width="48" height="48" rx="13" fill={`url(#b${u})`} />
      <rect x="8.6" y="8.6" width="46.8" height="46.8" rx="12.4" fill="none" stroke={`url(#r${u})`} strokeWidth="1.2" />
      <path d="M22.5 14.5h14.2l8.8 8.8v23.2a4 4 0 0 1-4 4h-19a4 4 0 0 1-4-4v-28a4 4 0 0 1 4-4z" fill={`url(#m${u})`} />
      <path d="M36.7 14.5v6.8a2 2 0 0 0 2 2h6.8" fill="#B9BCC4" />
      <path d="M14.5 43.5L27 31.5l8 6.5L49.5 22.5" fill="none" stroke="#14161B" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="27" cy="31.5" r="3.6" fill="#14161B" /><circle cx="35" cy="38" r="3.6" fill="#14161B" />
    </svg>
  );
}
export const Wordmark = ({ name = 'TradeLogView' }: { name?: string }) => <span className="wm">{name}</span>;
export const Logo = ({ href = '/', name }: { href?: string; name?: string }) => (
  <Link className="logo" href={href}><LogoMark /><Wordmark name={name} /></Link>
);

/* ---------- toast ---------- */
const ToastCtx = createContext<(m: string) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [msg, setMsg] = useState(''); const [on, setOn] = useState(false); const h = useRef<any>();
  const show = useCallback((m: string) => { setMsg(m); setOn(true); clearTimeout(h.current); h.current = setTimeout(() => setOn(false), 2600); }, []);
  return <ToastCtx.Provider value={show}>{children}<div className={'toast' + (on ? ' on' : '')} role="status">{msg}</div></ToastCtx.Provider>;
}
export const useToast = () => useContext(ToastCtx);

/* ---------- modal ---------- */
export function Modal({ open, onClose, title, drawer, children, head }: { open: boolean; onClose: () => void; title?: ReactNode; drawer?: boolean; children: ReactNode; head?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', k); return () => document.removeEventListener('keydown', k);
  }, [open, onClose]);
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <div className={'modal open' + (drawer ? ' drawer' : '')} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="box" role="dialog" aria-modal="true">
        <div className="hd">{head || <h2>{title}</h2>}<button className="x" onClick={onClose} aria-label="Close">×</button></div>
        {children}
      </div>
    </div>,
    document.body
  );
}

/* ---------- charts ---------- */
function ticks(min: number, max: number, n = 4) {
  const span = max - min || 1, raw = span / n, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map((x) => x * mag).find((x) => x >= raw) as number;
  const o: number[] = []; for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) o.push(+v.toFixed(8)); return o;
}
function useSize() {
  const ref = useRef<HTMLDivElement>(null); const [s, setS] = useState({ W: 0, H: 0 });
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setS({ W: el.clientWidth, H: el.clientHeight })); ro.observe(el); return () => ro.disconnect();
  }, []);
  return [ref, s] as const;
}
type Tip = { x: number; y: number; text: string } | null;

export function EquityChart({ trades, id = 'eq', className = 's' }: { trades: Trade[]; id?: string; className?: string }) {
  const [ref, { W, H }] = useSize(); const [tip, setTip] = useState<Tip>(null); const [hi, setHi] = useState(-1);
  let body: ReactNode = null, geo: any = null;
  if (W && H) {
    if (!trades.length) body = <text x={W / 2} y={H / 2} textAnchor="middle" fill="var(--mute)" fontSize="14">No trades yet</text>;
    else {
      let c = 0; const pts = [{ t: trades[0].openTime, v: 0 }].concat(trades.map((t) => ({ t: t.closeTime, v: (c += t.pnl) })));
      const narrow = W < 520, pl = narrow ? 8 : 58, pr = 12, pt = 14, pb = narrow ? 8 : 26, vs = pts.map((p) => p.v), mn = Math.min(0, ...vs), mx = Math.max(0, ...vs), tk = ticks(mn, mx);
      const lo = Math.min(mn, tk[0]), hiV = Math.max(mx, tk[tk.length - 1]), x = (i: number) => pl + (i / (pts.length - 1 || 1)) * (W - pl - pr), y = (v: number) => pt + ((hiV - v) / (hiV - lo || 1)) * (H - pt - pb);
      const line = pts.map((p, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(p.v).toFixed(1)).join(''), col = c >= 0 ? 'var(--up)' : 'var(--down)';
      geo = { pts, x, y, pl, pr };
      body = (<>
        <defs><linearGradient id={'g' + id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={col} stopOpacity=".28" /><stop offset="1" stopColor={col} stopOpacity="0" /></linearGradient></defs>
        {!narrow && tk.map((v) => (<g key={v}><line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={pl - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">{kf(v)}</text></g>))}
        {!narrow && [0, Math.floor((pts.length - 1) / 2), pts.length - 1].map((i, k) => (<text key={k} x={x(i)} y={H - 6} textAnchor={(['start', 'middle', 'end'] as const)[k]} fontSize="11" fill="var(--mute)">{fdate(pts[i].t).replace(/, \d{4}/, '')}</text>))}
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke="var(--mute)" strokeDasharray="3 3" />
        <path d={`${line}L${x(pts.length - 1)},${y(0)}L${x(0)},${y(0)}Z`} fill={`url(#g${id})`} />
        <path d={line} fill="none" stroke={col} strokeWidth="2.2" strokeLinejoin="round" />
        {hi >= 0 && <circle r="4.5" fill={col} stroke="var(--panel)" strokeWidth="2" cx={x(hi)} cy={y(pts[hi].v)} />}
      </>);
    }
  }
  const move = (e: React.MouseEvent) => {
    if (!geo) return; const b = (e.currentTarget as HTMLElement).getBoundingClientRect(), { pts, x, y, pl, pr } = geo;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(((e.clientX - b.left - pl) / (W - pl - pr)) * (pts.length - 1))));
    setHi(i); setTip({ x: x(i), y: y(pts[i].v), text: `${fdate(pts[i].t)} · ${sm(pts[i].v)}${i ? ' · trade ' + i : ''}` });
  };
  return (
    <div className={'fig ' + className} ref={ref} onMouseMove={move} onMouseLeave={() => { setTip(null); setHi(-1); }}>
      <svg role="img" viewBox={`0 0 ${W || 1} ${H || 1}`}>{body}</svg>
      <div className="tip" style={tip ? { left: tip.x, top: tip.y, opacity: 1 } : {}}>{tip?.text}</div>
    </div>
  );
}

export type Bar = { l: string; full?: string; v: number };
export function BarChart({ data, className = 's', fmt = kf, tipFmt = sm, color }: { data: Bar[]; className?: string; fmt?: (n: number) => string; tipFmt?: (n: number) => string; color?: string }) {
  const [ref, { W, H }] = useSize(); const [tip, setTip] = useState<Tip>(null);
  let body: ReactNode = null, geo: any = null;
  if (W && H) {
    if (!data.length) body = <text x={W / 2} y={H / 2} textAnchor="middle" fill="var(--mute)" fontSize="14">No data yet</text>;
    else {
      const narrow = W < 520, pl = narrow ? 6 : 52, pr = 6, pt = 10, pb = narrow ? 8 : 24, vs = data.map((d) => d.v), mn = Math.min(0, ...vs), mx = Math.max(0, ...vs), tk = ticks(mn, mx), lo = Math.min(mn, tk[0]), hi = Math.max(mx, tk[tk.length - 1]);
      const y = (v: number) => pt + ((hi - v) / (hi - lo || 1)) * (H - pt - pb), bw = (W - pl - pr) / data.length, every = Math.ceil(data.length / (W / 70));
      geo = { pl, bw, y };
      body = (<>
        {!narrow && tk.map((v) => (<g key={v}><line x1={pl} x2={W - pr} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={pl - 8} y={y(v) + 4} textAnchor="end" fontSize="11" fill="var(--mute)">{fmt(v)}</text></g>))}
        {data.map((d, i) => (<rect key={i} x={pl + i * bw + bw * 0.15} y={Math.min(y(d.v), y(0))} width={Math.max(1, bw * 0.7)} height={Math.max(1, Math.abs(y(d.v) - y(0)))} rx="2" fill={color || (d.v >= 0 ? 'var(--up)' : 'var(--down)')} />))}
        {!narrow && data.map((d, i) => (i % every ? null : <text key={'l' + i} x={pl + i * bw + bw / 2} y={H - 6} textAnchor="middle" fontSize="11" fill="var(--mute)">{d.l}</text>))}
        <line x1={pl} x2={W - pr} y1={y(0)} y2={y(0)} stroke="var(--mute)" />
      </>);
    }
  }
  const move = (e: React.MouseEvent) => {
    if (!geo) return; const b = (e.currentTarget as HTMLElement).getBoundingClientRect(), i = Math.floor((e.clientX - b.left - geo.pl) / geo.bw);
    if (i < 0 || i >= data.length) { setTip(null); return; }
    setTip({ x: geo.pl + i * geo.bw + geo.bw / 2, y: geo.y(Math.max(0, data[i].v)), text: (data[i].full || data[i].l) + ' · ' + tipFmt(data[i].v) });
  };
  return (
    <div className={'fig ' + className} ref={ref} onMouseMove={move} onMouseLeave={() => setTip(null)}>
      <svg role="img" viewBox={`0 0 ${W || 1} ${H || 1}`}>{body}</svg>
      <div className="tip" style={tip ? { left: tip.x, top: tip.y, opacity: 1 } : {}}>{tip?.text}</div>
    </div>
  );
}

export function Gauge({ f }: { f: number }) {
  f = clamp(f); const a = Math.PI * (1 - f), x = 36 + 30 * Math.cos(a), y = 36 - 30 * Math.sin(a);
  return (<svg className="gauge" viewBox="0 0 72 42" aria-hidden="true"><path d="M6 36A30 30 0 0 1 66 36" fill="none" stroke="var(--down)" strokeOpacity=".75" strokeWidth="7" strokeLinecap="round" />{f > 0 && <path d={`M6 36A30 30 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)}`} fill="none" stroke="var(--up)" strokeWidth="7" strokeLinecap="round" />}</svg>);
}
export function Ring({ f }: { f: number }) {
  f = clamp(f); const C = 2 * Math.PI * 16;
  return (<svg className="ringv" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="16" fill="none" stroke="var(--down)" strokeOpacity=".75" strokeWidth="6" /><circle cx="22" cy="22" r="16" fill="none" stroke="var(--up)" strokeWidth="6" strokeDasharray={`${(C * f).toFixed(1)} ${C.toFixed(1)}`} transform="rotate(-90 22 22)" /></svg>);
}
export function ScoreCard({ e }: { e: { parts: [string, number][]; score: number } }) {
  const { t } = useT();
  const P = e.parts, n = P.length, cx = 150, cy = 98, R = 66;
  const pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
  const pts = (k?: number) => P.map((p, i) => pt(i, typeof k === 'number' ? R * k : R * Math.max(0.05, p[1])).map((v) => v.toFixed(1)).join(',')).join(' ');
  return (<>
    <svg viewBox="0 0 300 196" className="radar" role="img" aria-label="Edge score breakdown">
      {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={pts(k)} fill="none" stroke="var(--line)" />)}
      {P.map((_, i) => { const [x, y] = pt(i, R); return <line key={i} x1={cx} y1={cy} x2={x.toFixed(1)} y2={y.toFixed(1)} stroke="var(--line)" />; })}
      <polygon points={pts()} fill="color-mix(in srgb,var(--brand2) 26%,transparent)" stroke="var(--brand2)" strokeWidth="2" />
      {P.map((p, i) => { const [x, y] = pt(i, R + 13); return <text key={'t' + i} x={x.toFixed(1)} y={(y + 4).toFixed(1)} textAnchor={Math.abs(x - cx) < 4 ? 'middle' : x > cx ? 'start' : 'end'} fontSize="10.5" fill="var(--mute)">{p[0]}<title>{`${p[0]}: ${Math.round(p[1] * 100)} / 100`}</title></text>; })}
    </svg>
    <div className="scorerow"><div><span className="mute small">{t('Your edge score')}</span><div className="score">{e.score}</div></div><span className={'tag ' + (e.score >= 60 ? 'ok' : e.score >= 40 ? '' : 'bad')}>{t(scoreLabel(e.score))}</span></div>
    <div className="scale" aria-hidden="true"><i style={{ left: e.score + '%' }} /></div>
    <div className="scalet"><span>0</span><span>20</span><span>40</span><span>60</span><span>80</span><span>100</span></div>
  </>);
}
export function MiniRadar({ e }: { e: { parts: [string, number][] } }) {
  const P = e.parts, n = P.length, pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i * 2 * Math.PI) / n; return (32 + r * Math.cos(a)).toFixed(1) + ',' + (32 + r * Math.sin(a)).toFixed(1); };
  return (<svg viewBox="0 0 64 64" width="64" height="64" aria-hidden="true"><polygon points={P.map((_, i) => pt(i, 28)).join(' ')} fill="none" stroke="var(--line)" /><polygon points={P.map((_, i) => pt(i, 14)).join(' ')} fill="none" stroke="var(--line)" /><polygon points={P.map((p, i) => pt(i, 28 * Math.max(0.05, p[1]))).join(' ')} fill="color-mix(in srgb,var(--brand2) 30%,transparent)" stroke="var(--brand2)" strokeWidth="1.5" /></svg>);
}

export function Breakdown({ rows, empty }: { rows: Group[]; empty?: string }) {
  if (!rows.length) return <p className="empty">{empty || 'No trades in this view.'}</p>;
  const m = Math.max(...rows.map((r) => Math.abs(r.net))) || 1;
  return (<div>{rows.map((r) => (
    <div className="bd-r" key={r.label}><span className="bd-l" title={r.label}>{r.label}</span>
      <span className="bd-bar"><i className="neg" style={{ width: (r.net < 0 ? (-r.net / m) * 50 : 0) + '%' }} /><i className="pos" style={{ width: (r.net > 0 ? (r.net / m) * 50 : 0) + '%' }} /></span>
      <span className={'bd-v ' + cls(r.net)}>{sm(r.net)}</span><span className="bd-m">{r.n} · {pct(r.w / r.n, 0)} win</span></div>
  ))}</div>);
}

export function Calendar({ trades, journal = {}, onDay, mini }: { trades: Trade[]; journal?: Record<string, unknown>; onDay?: (d: string) => void; mini?: boolean }) {
  const { t } = useT();
  const days: Record<string, { v: number; n: number; w: number }> = {};
  for (const tr of trades) { const k = ymd(tr.closeTime), x = days[k] || (days[k] = { v: 0, n: 0, w: 0 }); x.v += tr.pnl; x.n++; if (tr.pnl > 0) x.w++; }
  const last = trades.length ? new Date(trades[trades.length - 1].closeTime) : new Date();
  const lastKey = last.getFullYear() + '-' + pad(last.getMonth() + 1);
  const [cal, setCal] = useState(lastKey);
  useEffect(() => { setCal(lastKey); }, [lastKey]);
  const [Y, M] = cal.split('-').map(Number), first = new Date(Y, M - 1, 1), start = new Date(first), today = ymd(new Date());
  start.setDate(1 - first.getDay());
  let mNet = 0, mD = 0; const cells: ReactNode[] = [];
  for (let w = 0; w < 6; w++) {
    let wk = 0, wd = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + w * 7 + i);
      const k = ymd(d), x = days[k], inM = d.getMonth() === M - 1, note = journal[k] && inM ? <em title="Journal entry"><Ico k="journal" /></em> : null;
      if (x && inM) { wk += x.v; wd++; mNet += x.v; mD++; }
      cells.push(x
        ? <button key={k} className={`c ${x.v >= 0 ? 'gain' : 'loss'} ${inM ? '' : 'out'} ${k === today ? 'today' : ''}`} onClick={() => onDay && onDay(k)} aria-label={`${fdate(d)}: ${sm(x.v)}, ${x.n} trades`}>
            <span className="dd">{d.getDate()}</span><b>{kf(x.v)}</b><span>{x.n} trade{x.n > 1 ? 's' : ''}</span>{!mini && <span>{pct(x.w / x.n, 0)}</span>}{note}</button>
        : <div key={k} className={`c ${inM ? '' : 'out'} ${k === today ? 'today' : ''}`}><span className="dd">{d.getDate()}</span>{note}</div>);
    }
    cells.push(<div key={'w' + w} className="c wk"><span>Week {w + 1}</span><b className={cls(wk)}>{wd ? kf(wk) : '—'}</b><span>{wd} day{wd === 1 ? '' : 's'}</span></div>);
    const nx = new Date(start); nx.setDate(start.getDate() + (w + 1) * 7); if (nx.getMonth() !== M - 1 && nx > first) break;
  }
  const shift = (n: number) => { const d = new Date(Y, M - 1 + n, 1); setCal(d.getFullYear() + '-' + pad(d.getMonth() + 1)); };
  return (<>
    <div className="calnav">
      <button className="btn sm" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
      <b style={{ minWidth: '8.5em', textAlign: 'center' }}>{first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</b>
      <button className="btn sm" onClick={() => shift(1)} aria-label="Next month">›</button>
      <button className="btn sm" onClick={() => { const n = new Date(); setCal(n.getFullYear() + '-' + pad(n.getMonth() + 1)); }}>{t('This month')}</button>
      <span className="mute small" style={{ marginLeft: 'auto' }}>{t('Monthly stats:')}</span>
      <span className={'tag ' + (mNet >= 0 ? 'ok' : 'bad')}>{sm(mNet)}</span><span className="tag">{mD} day{mD === 1 ? '' : 's'}</span>
    </div>
    <div className={'cal ' + (mini ? 'mini' : '')}>{DOW.map((d) => <div className="h" key={d}>{d}</div>)}<div className="h wkh">Week</div>{cells}</div>
  </>);
}

export function useNarrow(q = '(max-width: 600px)') {
  const [m, setM] = useState(false);
  useEffect(() => { const mq = window.matchMedia(q); const f = () => setM(mq.matches); f(); mq.addEventListener('change', f); return () => mq.removeEventListener('change', f); }, [q]);
  return m;
}
