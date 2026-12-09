'use client';
// Backtesting: a full-screen chart workspace. Replay your own candle data, draw on it, trade it with a practice account, keep score.
import { CSSProperties, MouseEvent as RMouse, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { Modal, useToast } from '@/components/ui';
import { ThemeToggle } from '@/components/theme';
import { ProfileSlot } from '@/components/slot';
import { BtChart, BtLine, BtMarker, ChartApi, ChartType, CtxAction } from '@/components/btchart';
import { ChartCfg, ChartSettings, DEFAULT_CFG, fmtTime, loadCfg, saveCfg } from '@/components/btsettings';
import {
  Bar, BtAccount, Side, Spec, TFS, baseTf, bucketStart, btStats, cash, checkStops, closeManual, guessSpec, idxAt, lotsForRisk, marketOrder, newAccount,
  pendingOrder, resample, snapshot, stepBar,
} from '@/lib/backtest';
import { DataMeta, dataKey, listData, loadAccounts, loadData, readCandleFiles, removeAccount, sampleBars, saveAccount, saveData } from '@/lib/btdata';
import { FREE_DATA } from '@/lib/freedata';
import { CURSORS, Cursor, DEFAULT_COLOR, Drawing, INDICATORS, Tool, TOOL_NAMES, linePrice } from '@/lib/btdraw';

const SPEEDS = [0.5, 1, 2, 3, 5, 10];
const fmtT = (t: number) => new Date(t * 1000).toISOString().slice(0, 16).replace('T', ' ');
const usd = (v: number) => (v < 0 ? '−$' : '$') + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sgn = (v: number) => (v >= 0 ? '+' : '−') + '$' + Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const CTYPES: [ChartType, string][] = [['candles', 'Candles'], ['hollow', 'Hollow candles'], ['bars', 'Bars'], ['line', 'Line'], ['area', 'Area']];

// ===== Icons (simple strokes, 24px grid) =====
const P: Record<string, ReactNode> = {
  cross: <><path d="M12 3v7M12 14v7M3 12h7M14 12h7" /></>,
  dot: <><circle cx="12" cy="12" r="2.6" fill="currentColor" /></>,
  arrowc: <><path d="M6 3l12 9-5.5 1L15 19l-2.5 1.2-2.6-6L6 17z" /></>,
  eraser: <><path d="M4 16l9-9 6 6-6 6H8z" /><path d="M9 11l5 5M8 19h12" /></>,
  info: <><path d="M4 18L15 7" /><circle cx="4" cy="18" r="1.8" /><circle cx="15" cy="7" r="1.8" /><rect x="15" y="13" width="6" height="6" rx="1" /></>,
  ext: <><path d="M2 21L22 3" /><circle cx="8" cy="15.6" r="1.8" /><circle cx="16" cy="8.4" r="1.8" /></>,
  angle: <><path d="M4 19L18 6M4 19h16" /><path d="M10 19a6 6 0 0 0-1.6-4" /></>,
  xline: <><path d="M12 3v18M3 12h18" /><circle cx="12" cy="12" r="1.8" /></>,
  channel: <><path d="M3 15L15 4M9 21L21 10" /><circle cx="3" cy="15" r="1.6" /><circle cx="21" cy="10" r="1.6" /></>,
  regr: <><path d="M3 17L21 7" /><path d="M3 13L21 3M3 21L21 11" strokeDasharray="2 2" /></>,
  fibext: <><path d="M3 5h18M3 10h18M3 15h18" /><path d="M4 20l5-8 4 5" strokeDasharray="2 2" /></>,
  fibtime: <><path d="M4 4v16M7 4v16M10 4v16M14 4v16M20 4v16" /></>,
  ellipse: <><ellipse cx="12" cy="12" rx="9" ry="6" /></>,
  prange: <><path d="M4 5h16M4 19h16M12 7v10M9 9.5L12 7l3 2.5" /></>,
  drange: <><path d="M5 4v16M19 4v16M7 12h10M14.5 9L17 12l-2.5 3" /></>,
  dprange: <><rect x="4" y="5" width="16" height="14" rx="1" /><path d="M12 8v8M8 12h8" /></>,
  trend: <><path d="M5 19L19 5" /><circle cx="5" cy="19" r="1.8" /><circle cx="19" cy="5" r="1.8" /></>,
  ray: <><path d="M5 19L21 3" /><circle cx="5" cy="19" r="1.8" /><circle cx="12" cy="12" r="1.8" /></>,
  arrow: <><path d="M5 19L18 6M11 6h7v7" /></>,
  hline: <><path d="M3 12h18" /><circle cx="12" cy="12" r="1.8" /></>,
  hray: <><path d="M8 12h13" /><circle cx="7" cy="12" r="1.8" /></>,
  vline: <><path d="M12 3v18" /><circle cx="12" cy="12" r="1.8" /></>,
  fib: <><path d="M3 5h18M3 9.5h18M3 14h18M3 19h18" /><path d="M5 19L19 5" strokeDasharray="2 2" /></>,
  rect: <><rect x="4" y="6" width="16" height="12" rx="1" /></>,
  brush: <><path d="M4 18c3 0 3-4 6-4s2 3 5 2 3-6 5-8" /></>,
  long: <><rect x="4" y="4" width="16" height="8" opacity=".9" /><rect x="4" y="12" width="16" height="6" strokeDasharray="2 2" /><path d="M8 9l3-3 3 3" /></>,
  short: <><rect x="4" y="6" width="16" height="6" strokeDasharray="2 2" /><rect x="4" y="12" width="16" height="8" /><path d="M8 15l3 3 3-3" /></>,
  text: <><path d="M5 6V4h14v2M12 4v16M9 20h6" /></>,
  measure: <><path d="M4 16L16 4l4 4L8 20z" /><path d="M8 12l2 2M11 9l2 2M14 6l2 2" /></>,
  fit: <><circle cx="11" cy="11" r="6" /><path d="M20 20l-4.5-4.5M8.5 11h5M11 8.5v5" /></>,
  magnet: <><path d="M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4z" /></>,
  lock: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  unlock: <><rect x="5" y="11" width="14" height="9" rx="1.5" /><path d="M8 11V8a4 4 0 0 1 7.5-2" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></>,
  eyeoff: <><path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3.2 3.9M6.6 6.6C3.8 8.4 2 12 2 12s4 7 10 7c1.6 0 3-.4 4.3-1" /></>,
  trash: <><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></>,
  redo: <><path d="M15 14l5-5-5-5" /><path d="M20 9H10a6 6 0 0 0 0 12h3" /></>,
  candles: <><path d="M8 3v18M16 3v18" /><rect x="5.5" y="7" width="5" height="8" fill="currentColor" /><rect x="13.5" y="9" width="5" height="7" /></>,
  ind: <><path d="M3 17c3-6 5-9 8-6s5 3 10-6" /><path d="M3 21h18" /></>,
  replay: <><path d="M4 12a8 8 0 1 0 3-6.2" /><path d="M4 4v4h4" /><path d="M10 9l5 3-5 3z" /></>,
  gear: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" /></>,
  full: <><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" /></>,
  camera: <><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>,
  ticket: <><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M8 8h8M8 12h8M8 16h5" /></>,
  list: <><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" /></>,
  stats: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M16 13h2M3 10h18" /></>,
  keys: <><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10" /></>,
  home: <><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z" /></>,
  chev: <><path d="M6 9l6 6 6-6" /></>,
  play: <><path d="M7 4l13 8-13 8z" fill="currentColor" /></>,
  selbar: <><path d="M5 4v16" /><path d="M9 12h11M14 8l-5 4 5 4" /></>,
  toend: <><path d="M5 4l9 8-9 8zM13 4l7 8-7 8" /><path d="M21 4v16" /></>,
  close: <><path d="M6 6l12 12M18 6L6 18" /></>,
  pause: <><path d="M7 4h3v16H7zM14 4h3v16h-3z" fill="currentColor" /></>,
  next: <><path d="M5 4l10 8-10 8zM17 4h2v16h-2z" fill="currentColor" /></>,
};
const I = ({ k, s = 20 }: { k: string; s?: number }) => <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[k]}</svg>;

type Group = { id: string; sections: { name: string; tools: Tool[] }[] };
const GROUPS: Group[] = [
  { id: 'cursor', sections: [{ name: 'Cursors', tools: ['cross', 'dot', 'arrowc'] }, { name: '', tools: ['eraser'] }] },
  { id: 'lines', sections: [{ name: 'Lines', tools: ['trend', 'ray', 'info', 'ext', 'angle', 'hline', 'hray', 'vline', 'xline', 'arrow'] }, { name: 'Channels', tools: ['channel', 'regr'] }] },
  { id: 'fib', sections: [{ name: 'Fibonacci', tools: ['fib', 'fibext', 'fibtime'] }] },
  { id: 'pos', sections: [{ name: 'Forecasting', tools: ['long', 'short'] }, { name: 'Measurers', tools: ['prange', 'drange', 'dprange'] }] },
  { id: 'shapes', sections: [{ name: 'Shapes', tools: ['rect', 'ellipse'] }, { name: 'Brushes', tools: ['brush'] }] },
  { id: 'text', sections: [{ name: '', tools: ['text'] }] },
];
const gTools = (g: Group) => g.sections.flatMap((x) => x.tools);
const HOTKEYS: Record<string, Tool> = { t: 'trend', h: 'hline', j: 'hray', v: 'vline', c: 'xline', f: 'fib', l: 'long', s: 'short' };

/** Short alert sound (Web Audio, no file needed). */
function beep() {
  try { const C = (window as any).AudioContext || (window as any).webkitAudioContext; const c = new C(), o = c.createOscillator(), g = c.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.15, c.currentTime); g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.5); o.connect(g); g.connect(c.destination); o.start(); o.stop(c.currentTime + 0.5); } catch { /* ignore */ }
}

function useOutside(open: boolean, close: () => void) {
  useEffect(() => {
    if (!open) return;
    const f = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.btpop,.btpopbtn')) close(); };
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('mousedown', f); document.addEventListener('keydown', k);
    return () => { document.removeEventListener('mousedown', f); document.removeEventListener('keydown', k); };
  }, [open, close]);
}

export default function BacktestPage() {
  const { user, demo, profile, config } = useApp(); const toast = useToast(); const profileMenu = useContext(ProfileSlot);
  const [accts, setAccts] = useState<BtAccount[] | null>(null), [aid, setAid] = useState('');
  const [base, setBase] = useState<Bar[] | null>(null), [missing, setMissing] = useState(false);
  const [tf, setTf] = useState(5), [play, setPlay] = useState(false), [speed, setSpeed] = useState(1), [stepTf, setStepTf] = useState(0), [selecting, setSelecting] = useState(false);
  const [rev, setRev] = useState(0), [jump, setJump] = useState(0), [creating, setCreating] = useState(false);
  const [panel, setPanel] = useState<'' | 'pos' | 'ord' | 'hist' | 'stats'>(''), [side, setSide] = useState(true), [modal, setModal] = useState<'' | 'settings' | 'keys' | 'rename' | 'chart' | 'tree'>('');
  const [menu, setMenu] = useState(''), [mpos, setMpos] = useState<CSSProperties>({}); const closeMenu = useCallback(() => setMenu(''), []); useOutside(!!menu, closeMenu);
  // Menus are fixed-position so toolbars can scroll without clipping them.
  const toggle = (id: string, e: RMouse, where: 'below' | 'belowRight' | 'side' = 'below') => {
    if (menu === id) { setMenu(''); return; }
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setMpos((where as string) === 'above' ? { left: Math.min(r.left, window.innerWidth - 280), bottom: window.innerHeight - r.top + 6 } : where === 'side' ? { left: r.right + 6, top: Math.min(r.top, window.innerHeight - 280) } : where === 'belowRight' ? { right: Math.max(8, window.innerWidth - r.right), top: r.bottom + 6 } : { left: Math.min(r.left, window.innerWidth - 260), top: r.bottom + 6 });
    setMenu(id);
  };
  // Drawing state
  const [tool, setTool] = useState<Tool>('cross'), [magnet, setMagnet] = useState(false), [locked, setLocked] = useState(false), [hidden, setHidden] = useState(false);
  const [gsel, setGsel] = useState<Record<string, Tool>>({ cursor: 'cross', lines: 'trend', fib: 'fib', shapes: 'rect', pos: 'long', text: 'text' });
  const [cursorTool, setCursorTool] = useState<Cursor>('cross');
  const [ctype, setCtype] = useState<ChartType>('candles'), [inds, setInds] = useState<string[]>([]);
  const [cfg, setCfg] = useState<ChartCfg>(DEFAULT_CFG); useEffect(() => { setCfg(loadCfg()); }, []);
  const cfgRef = useRef(cfg); cfgRef.current = cfg;
  const hist = useRef<{ past: Drawing[][]; future: Drawing[][] }>({ past: [], future: [] });
  const chartApi = useRef<ChartApi | null>(null), root = useRef<HTMLDivElement>(null);
  const a = accts?.find((x) => x.id === aid) || null;
  const ac = access(profile), lim = config.plans.find((p) => p.id === (ac.active ? ac.plan : 'free'))?.sessions ?? 3, limit = lim < 0 ? Infinity : lim;
  const showUpgrade = !(ac.active && ac.plan === 'ultra') || profile?.role === 'admin';

  // UI preferences.
  useEffect(() => { try { const u = JSON.parse(localStorage.getItem('tlv.bt.ui') || '{}'); if (u.ctype) setCtype(u.ctype); if (Array.isArray(u.inds)) setInds(u.inds); if (typeof u.side === 'boolean' && window.innerWidth > 900) setSide(u.side); else if (window.innerWidth <= 900) setSide(false); if (u.magnet) setMagnet(true); if (u.gsel) setGsel((g) => ({ ...g, ...u.gsel })); if (u.cursor && (CURSORS as string[]).includes(u.cursor)) { setCursorTool(u.cursor); setTool(u.cursor); } } catch { /* ignore */ } }, []);
  useEffect(() => { try { localStorage.setItem('tlv.bt.ui', JSON.stringify({ ctype, inds, side, magnet, gsel, cursor: cursorTool })); } catch { /* ignore */ } }, [ctype, inds, side, magnet, gsel, cursorTool]);

  // Load accounts.
  useEffect(() => {
    if (demo || !user) { setAccts([]); return; }
    loadAccounts(user.uid).then((l) => {
      l.forEach((x) => { if (x.marks?.length && !x.draw?.length) { x.draw = x.marks.map((p, i) => ({ id: 'm' + i, kind: 'hline', color: DEFAULT_COLOR.hline, pts: [{ t: x.cursor, p }] })); x.marks = []; } });
      setAccts(l); const lastId = localStorage.getItem('tlv.bt.acct'); setAid(l.find((x) => x.id === lastId)?.id || l[0]?.id || '');
    }).catch(() => { setAccts([]); toast('Could not load your backtests.'); });
  }, [user?.uid, demo]); // eslint-disable-line
  useEffect(() => { if (aid) try { localStorage.setItem('tlv.bt.acct', aid); } catch { /* ignore */ } hist.current = { past: [], future: [] }; }, [aid]);
  useEffect(() => {
    setBase(null); setMissing(false); setPlay(false);
    if (!a) return;
    if (a.dataset.key === 'sample') { setBase(sampleBars()); setTf(a.tf); return; }
    loadData(a.dataset.key).then((b) => { if (b && b.length) { setBase(b); setTf(a.tf); } else setMissing(true); });
  }, [a?.id]); // eslint-disable-line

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
  // While selecting the start bar, the future is shown faded (as in TradingView).
  // Big files (a year of 1-minute candles is 350k+ bars): the chart gets a window of the latest ~50k bars, moved in
  // 20k steps so it rarely jumps. Older bars are still used by the replay; scroll limits are the only difference.
  const shown = useMemo(() => {
    const win = (arr: Bar[], end: number) => (end > 60000 ? Math.floor((end - 50000) / 20000) * 20000 : 0);
    if (!selecting || !base || !a) { const st = win(visible, visible.length); return { bars: st ? visible.slice(st) : visible, fade: -1, start: st }; }
    const k = Math.max(0, idxAt(tfAll, base[ci].t)), st = win(tfAll, k);
    return { bars: tfAll.slice(st, Math.min(tfAll.length, k + 3000)), fade: k + 1 - st, start: st };
  }, [selecting, visible, tfAll, ci, base, a?.id]); // eslint-disable-line

  // Replay.
  const step = useCallback((n = 1) => {
    if (!a || !base) return;
    let i = idxAt(base, a.cursor); const ev: string[] = []; let hitAlert = false;
    for (let k = 0; k < n && i < base.length - 1 && !hitAlert; k++) {
      i++; ev.push(...stepBar(a, base[i]));
      // Price alerts on lines: pause the replay when a candle touches one.
      for (const d of a.draw || []) {
        if (!d.alert) continue; const p = linePrice(d, base[i].t);
        if (p !== null && base[i].l <= p && p <= base[i].h) { d.alert = false; if (cfgRef.current.aPause) { hitAlert = true; setPlay(false); } if (cfgRef.current.aSound) beep(); ev.push(`Alert: price touched your ${TOOL_NAMES[d.kind].toLowerCase()} at ${p.toFixed(a.spec.digits)}`); }
      }
    }
    if (i >= base.length - 1) { setPlay(false); toast('End of your data.'); }
    [...new Set(ev)].forEach((e) => toast(e));
    commit(a);
  }, [a, base, commit, toast]);
  // Replay update interval (like TradingView): each step reveals one bar of this size; 0 = the chart timeframe.
  const upd = stepTf || tf;
  const stepBucket = useCallback(() => {
    if (!a || !base) return; const i0 = idxAt(base, a.cursor);
    const b0 = bucketStart(base[i0].t, upd); let n = 0;
    while (i0 + n + 1 < base.length && bucketStart(base[i0 + n + 1].t, upd) === b0) n++;
    step(n + 1);
  }, [a, base, upd, step]);
  const nextCandle = () => { setPlay(false); stepBucket(); };
  useEffect(() => { if (!play) return; const h = setInterval(stepBucket, Math.round(1000 / speed)); return () => clearInterval(h); }, [play, speed, stepBucket]);
  // Select bar: pick where the replay starts (earlier or later). Trades already closed stay in the history.
  const startAt = (t: number, label = '') => {
    if (!a || !base) return;
    if (a.positions.length || a.orders.length) { toast('Close open trades and orders before moving the replay.'); return; }
    const i = Math.max(0, Math.min(base.length - 1, idxAt(base, t)));
    a.cursor = base[i].t; setPlay(false); setSelecting(false); setJump((j) => j + 1); commit(a);
    toast(`${label || 'Replay starts at'} ${fmtTime(base[i].t, cfg)}`);
  };
  useEffect(() => { if (!selecting) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelecting(false); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [selecting]);

  // Ticket.
  const [kind, setKind] = useState<'market' | 'limit' | 'stop'>('market'), [sizing, setSizing] = useState<'lots' | 'risk'>('lots');
  const [lots, setLots] = useState('0.10'), [risk, setRisk] = useState('100'), [slp, setSlp] = useState('20'), [tpp, setTpp] = useState('40'), [px, setPx] = useState('');
  const sizeFor = (stopDist: number) => (sizing === 'risk' ? lotsForRisk(a!, +risk, stopDist) : +lots);
  const place = (side: Side, k: 'market' | 'limit' | 'stop', ent: number, sl?: number, tp?: number, fixedLots?: number) => {
    if (!a || !base) return;
    const size = fixedLots || sizeFor(sl !== undefined ? Math.abs(ent - sl) : 0);
    if (!fixedLots && sizing === 'risk' && sl === undefined) { toast('Set a stop loss to size by risk.'); return; }
    if (!(size > 0)) { toast(sizing === 'risk' ? 'Risk is too small for this stop: less than 0.01 lot.' : 'Enter a lot size.'); return; }
    const r = k === 'market' ? marketOrder(a, side, size, bid, base[ci].t, sl, tp) : pendingOrder(a, k, side, size, ent, bid, base[ci].t, sl, tp);
    if ('error' in r) { toast(r.error); return; }
    toast(k === 'market' ? `${side === 'buy' ? 'Bought' : 'Sold'} ${size} lot at ${(side === 'buy' ? bid + a.spread : bid).toFixed(a.spec.digits)}` : `${side} ${k} ${size} lot placed at ${ent.toFixed(a.spec.digits)}`);
    commit(a);
  };
  const trade = (s: Side) => {
    if (!a) return;
    const pip = a.spec.pip, ent = kind === 'market' ? (s === 'buy' ? bid + a.spread : bid) : +px;
    if (kind !== 'market' && !(ent > 0)) { toast('Enter the order price.'); return; }
    const sd = +slp > 0 ? +slp * pip : 0, td = +tpp > 0 ? +tpp * pip : 0, d = a.spec.digits;
    place(s, kind, ent, sd ? +(s === 'buy' ? ent - sd : ent + sd).toFixed(d) : undefined, td ? +(s === 'buy' ? ent + td : ent - td).toFixed(d) : undefined);
  };
  const tradeTool = (dr: Drawing) => {
    if (!a) return;
    const s: Side = dr.kind === 'long' ? 'buy' : 'sell', d = a.spec.digits, [e, sl, tp] = dr.pts.map((x) => +x.p.toFixed(d)), now = s === 'buy' ? bid + a.spread : bid;
    if (Math.abs(e - now) <= Math.max(a.spread * 2, a.spec.pip)) { place(s, 'market', now, sl, tp, dr.lots); return; }
    place(s, (s === 'buy') === (e < now) ? 'limit' : 'stop', e, sl, tp, dr.lots);
  };

  // Drawings with undo / redo.
  const drawings = a?.draw || [];
  const setDrawings = (next: Drawing[], track = true) => { if (!a) return; if (track) { hist.current.past.push(a.draw || []); hist.current.past = hist.current.past.slice(-60); hist.current.future = []; } a.draw = next.slice(-200); commit(a); };
  const undo = () => { const h = hist.current, prev = h.past.pop(); if (!a || !prev) return; h.future.push(a.draw || []); setDrawings(prev, false); };
  const redo = () => { const h = hist.current, nx = h.future.pop(); if (!a || !nx) return; h.past.push(a.draw || []); setDrawings(nx, false); };

  // Chart lines and markers.
  const lines = useMemo<BtLine[]>(() => {
    if (!a) return [];
    const L: BtLine[] = [];
    if (cfg.askLine && base) L.push({ id: 'ask', price: +(bid + a.spread).toFixed(a.spec.digits), color: cfg.askColor, title: 'Ask', dashed: true });
    if (cfg.tPositions) a.positions.forEach((p) => {
      L.push({ id: `p:${p.id}:e`, price: p.entry, color: '#787b86', title: `${p.side === 'buy' ? 'Buy' : 'Sell'} ${p.lots}`, dashed: true });
      if (p.sl !== undefined) L.push({ id: `p:${p.id}:sl`, price: p.sl, color: '#f23645', title: 'SL', drag: true });
      if (p.tp !== undefined) L.push({ id: `p:${p.id}:tp`, price: p.tp, color: '#089981', title: 'TP', drag: true });
    });
    if (cfg.tOrders) a.orders.forEach((o) => {
      L.push({ id: `o:${o.id}:px`, price: o.price, color: '#2962ff', title: `${o.side} ${o.kind} ${o.lots}`, drag: true });
      if (o.sl !== undefined) L.push({ id: `o:${o.id}:sl`, price: o.sl, color: '#f23645', title: 'SL', drag: true, dashed: true });
      if (o.tp !== undefined) L.push({ id: `o:${o.id}:tp`, price: o.tp, color: '#089981', title: 'TP', drag: true, dashed: true });
    });
    return L;
  }, [a, rev, cfg, bid]); // eslint-disable-line
  const markers = useMemo<BtMarker[]>(() => {
    if (!a || !visible.length || !cfg.tExec) return [];
    const b = (t: number) => bucketStart(t, tf), lastT = visible[visible.length - 1].t, cb = shown.bars;
    const has = (t: number) => { const i = idxAt(cb, t); return i >= 0 && cb[i].t === t; };
    const M: BtMarker[] = [];
    a.history.slice(-150).forEach((h) => {
      M.push({ time: b(h.t), position: h.side === 'buy' ? 'belowBar' : 'aboveBar', color: h.side === 'buy' ? '#089981' : '#f23645', shape: h.side === 'buy' ? 'arrowUp' : 'arrowDown', text: '' });
      M.push({ time: b(h.xt), position: 'aboveBar', color: h.pnl - h.comm >= 0 ? '#089981' : '#f23645', shape: 'circle', text: cfg.tExecPnl ? sgn(h.pnl - h.comm).replace('.00', '') : '' });
    });
    a.positions.forEach((p) => M.push({ time: b(p.t), position: p.side === 'buy' ? 'belowBar' : 'aboveBar', color: p.side === 'buy' ? '#089981' : '#f23645', shape: p.side === 'buy' ? 'arrowUp' : 'arrowDown', text: p.side === 'buy' ? 'Buy' : 'Sell' }));
    return M.filter((m) => m.time <= lastT && has(m.time));
  }, [a, rev, visible, shown, tf, cfg]); // eslint-disable-line
  const onDrag = (id: string, price: number) => {
    if (!a) return; const [k, ref, f] = id.split(':');
    if (k === 'p') { const p = a.positions.find((x) => x.id === ref); if (!p) return; const bad = checkStops(p.side, p.side === 'buy' ? bid : bid + a.spread, f === 'sl' ? price : p.sl, f === 'tp' ? price : p.tp); if (bad) { toast(bad); setRev((r) => r + 1); return; } if (f === 'sl') p.sl = price; else p.tp = price; }
    if (k === 'o') { const o = a.orders.find((x) => x.id === ref); if (!o) return; const nx = { ...o, [f === 'px' ? 'price' : f]: price }; const bad = checkStops(o.side, nx.price, nx.sl, nx.tp); if (bad) { toast(bad); setRev((r) => r + 1); return; } Object.assign(o, nx); }
    commit(a);
  };

  // Right-click menu actions.
  const onContext = (act: CtxAction, price: number) => {
    if (!a || !base) return;
    const d = a.spec.digits, p = +price.toFixed(d), ask = bid + a.spread;
    if (act === 'alert') { setDrawings([...drawings, { id: Math.random().toString(36).slice(2, 10), kind: 'hline', color: '#f59e0b', pts: [{ t: base[ci].t, p }], alert: true }]); toast(`Alert added at ${p.toFixed(d)}`); return; }
    if (act === 'sell') { place('sell', p > bid ? 'limit' : 'stop', p, undefined, undefined, posLots); return; }
    if (act === 'buy') { place('buy', p > ask ? 'stop' : 'limit', p, undefined, undefined, posLots); return; }
    if (act === 'order') { setSide(true); setKind(p > ask ? 'stop' : p < bid ? 'limit' : 'market'); setPx(p.toFixed(d)); return; }
    if (act === 'tree') { setModal('tree'); return; }
    if (act === 'settings') { setModal('chart'); return; }
    if (act === 'removeAll' && drawings.length && confirm(`Remove all ${drawings.length} drawings?`)) setDrawings([]);
  };

  // Keyboard.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as Element | null)?.closest?.('input,select,textarea,[contenteditable]')) return;
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (e.altKey && !e.shiftKey && HOTKEYS[e.key.toLowerCase()]) { e.preventDefault(); setTool(HOTKEYS[e.key.toLowerCase()]); return; }
      if (mod || e.altKey || !a || !base) return;
      if (selecting) return;
      if (e.code === 'Space') { e.preventDefault(); setPlay((p) => !p); } else if (e.key === 'ArrowRight' && e.shiftKey) { e.preventDefault(); nextCandle(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); nextCandle(); }
      else if (e.key === 'b' || e.key === 'B') trade('buy'); else if (e.key === 's' || e.key === 'S') trade('sell');
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });

  const snap = a && base ? snapshot(a, bid) : null;
  const pip = a?.spec.pip || 0.0001;
  const tfName = TFS.find(([, m]) => m === tf)?.[0] || `${tf}m`;
  const pickTool = (t: Tool) => { setTool(t); if ((CURSORS as string[]).includes(t)) setCursorTool(t as Cursor); const g = GROUPS.find((x) => gTools(x).includes(t)); if (g && t !== 'eraser') setGsel((s) => ({ ...s, [g.id]: t })); setMenu(''); };
  const posLots = sizing === 'lots' ? +lots || 0.1 : a ? Math.max(0.01, lotsForRisk(a, +risk, +slp * (a.spec.pip || 0.0001)) || 0.01) : 0.1;
  const ready = !!(a && base && !missing);

  return (<div className="btapp" ref={root}>
    {/* ===== Top toolbar ===== */}
    <header className="bttb">
      {showUpgrade && <Link href="/app/billing" className="btupg">Upgrade</Link>}
      <Link href="/app" className="btib" title="Back to dashboard"><I k="home" /></Link>
      <div className="btwrap">
        <button className="btsymb btpopbtn" onClick={(e) => toggle('acct', e)} aria-haspopup="menu" title="Switch backtest"><b>{a ? a.spec.symbol : 'Backtest'}</b><I k="chev" s={14} /></button>
        {menu === 'acct' && <div className="btpop" style={mpos} role="menu">
          <div className="btpoph">Your backtests</div>
          {(accts || []).map((x) => <button key={x.id} className={x.id === aid ? 'on' : ''} onClick={() => { setAid(x.id); setMenu(''); }}><b>{x.spec.symbol}</b><span>{x.name}</span><em className={x.balance >= (x.ledger[0]?.amount || 0) ? 'pos' : 'neg'}>{usd(x.balance)}</em></button>)}
          {!accts?.length && <p className="mute small" style={{ padding: '4px 10px' }}>No backtest yet.</p>}
          <button onClick={() => { setMenu(''); setCreating(true); }}><I k="plus" s={16} /> New backtest</button>
        </div>}
      </div>
      <button className="btib" title="New backtest" onClick={() => setCreating(true)}><I k="plus" /></button>
      <span className="btdiv" />
      <div className="bttfs">{TFS.filter(([, m]) => m >= bTf).map(([l, m]) => <button key={l} className={tf === m ? 'on' : ''} disabled={!ready} onClick={() => { setTf(m); setJump((j) => j + 1); if (a) { a.tf = m; commit(a); } }}>{l}</button>)}</div>
      <span className="btdiv" />
      <div className="btwrap">
        <button className="btib btpopbtn" title="Chart type" onClick={(e) => toggle('ctype', e)}><I k="candles" /></button>
        {menu === 'ctype' && <div className="btpop" style={mpos} role="menu">{CTYPES.map(([k, l]) => <button key={k} className={ctype === k ? 'on' : ''} onClick={() => { setCtype(k); setMenu(''); }}>{l}</button>)}</div>}
      </div>
      <div className="btwrap">
        <button className="btib btpopbtn wide" title="Indicators" onClick={(e) => toggle('ind', e)}><I k="ind" /><span>Indicators</span></button>
        {menu === 'ind' && <div className="btpop" style={mpos} role="menu">{INDICATORS.map((x) => <label key={x.id} className="btchk"><input type="checkbox" checked={inds.includes(x.id)} onChange={(e) => setInds(e.target.checked ? [...inds, x.id] : inds.filter((y) => y !== x.id))} /><i style={{ background: x.color }} />{x.name}</label>)}</div>}
      </div>
      <span className="btdiv" />
      <div className="btwrap">
        <button className={'btib wide btreplay' + (selecting ? ' on' : '')} title="Replay: choose the bar to start from" disabled={!ready} onClick={() => { setPlay(false); setSelecting(!selecting); }}><I k="replay" /><span>Replay</span></button>
      </div>
      <button className="btib" title="Undo (Ctrl+Z)" onClick={undo} disabled={!hist.current.past.length}><I k="undo" /></button>
      <button className="btib" title="Redo (Ctrl+Y)" onClick={redo} disabled={!hist.current.future.length}><I k="redo" /></button>
      <span className="btgrow" />
      {a && <div className="btwrap">
        <button className="btname btpopbtn" onClick={(e) => toggle('name', e, 'belowRight')}><span className="btsave" title="Saved automatically" />{a.name}<I k="chev" s={14} /></button>
        {menu === 'name' && <div className="btpop" style={mpos} role="menu">
          <button onClick={() => { setMenu(''); setModal('rename'); }}>Rename…</button>
          <button onClick={() => { setMenu(''); setModal('settings'); }}>Account and costs…</button>
          <button onClick={() => { setMenu(''); setCreating(true); }}>New backtest…</button>
        </div>}
      </div>}
      <button className="btib" title="Chart settings" onClick={() => setModal('chart')}><I k="gear" /></button>
      <button className="btib hidem" title="Full screen" onClick={() => { const d = document as any; if (d.fullscreenElement) d.exitFullscreen?.(); else root.current?.requestFullscreen?.(); }}><I k="full" /></button>
      <button className="btib" title="Save chart image" disabled={!ready} onClick={() => chartApi.current?.shot(`${a?.spec.symbol || 'chart'}-${tfName}-${fmtT(a?.cursor || 0).replace(/[: ]/g, '-')}.png`)}><I k="camera" /></button>
      <button className={'bttrade' + (side ? ' on' : '')} onClick={() => setSide(!side)}>Trade</button>
      <ThemeToggle />
      <div className="btprof">{profileMenu}</div>
    </header>

    <div className={'btbody' + (side && ready ? ' withside' : '')}>
      {/* ===== Drawing tools ===== */}
      <nav className="btlt" aria-label="Drawing tools">
        {GROUPS.map((g, gi) => { const all = gTools(g), cur = gsel[g.id] || all[0], on = all.includes(tool), show = on ? tool : cur;
          return <div key={g.id} className="btwrap">
            {gi === 1 && <span className="btsepv" />}
            <button className={on ? 'on' : ''} title={TOOL_NAMES[show]} onClick={() => pickTool(show)}><I k={show} /></button>
            {all.length > 1 && <button className="btmore btpopbtn" aria-label="More tools" onClick={(e) => toggle(g.id, e, 'side')}><svg width="6" height="6" viewBox="0 0 6 6"><path d="M6 0v6H0z" fill="currentColor" /></svg></button>}
            {menu === g.id && <div className="btpop btpopt" style={mpos} role="menu">{g.sections.map((sec, si) => <div key={si} className="btpsec">
              {sec.name && <div className="btpoph">{sec.name}</div>}
              {sec.tools.map((t) => { const hk = Object.entries(HOTKEYS).find(([, v]) => v === t)?.[0]; return <button key={t} className={tool === t ? 'on' : ''} onClick={() => pickTool(t)}><I k={t} s={18} />{TOOL_NAMES[t]}{hk && <kbd>Alt + {hk.toUpperCase()}</kbd>}</button>; })}
            </div>)}</div>}
          </div>; })}
        <span className="btsepv" />
        <button className={tool === 'measure' ? 'on' : ''} title="Measure" onClick={() => pickTool(tool === 'measure' ? cursorTool : 'measure')}><I k="measure" /></button>
        <button title="Reset chart view" onClick={() => chartApi.current?.fit()}><I k="fit" /></button>
        <span className="btsepv" />
        <button className={magnet ? 'on' : ''} title={magnet ? 'Magnet on: snaps to open, high, low, close' : 'Magnet off'} onClick={() => setMagnet(!magnet)}><I k="magnet" /></button>
        <button className={locked ? 'on' : ''} title={locked ? 'Drawings locked' : 'Lock drawings'} onClick={() => setLocked(!locked)}><I k={locked ? 'lock' : 'unlock'} /></button>
        <button className={hidden ? 'on' : ''} title={hidden ? 'Show drawings' : 'Hide drawings'} onClick={() => setHidden(!hidden)}><I k={hidden ? 'eyeoff' : 'eye'} /></button>
        <button title="Remove all drawings" disabled={!drawings.length} onClick={() => { if (confirm(`Remove all ${drawings.length} drawings?`)) setDrawings([]); }}><I k="trash" /></button>
      </nav>

      {/* ===== Chart + trading panel ===== */}
      <section className="btcenter">
        <div className="btchartcell">
          {accts === null ? <div className="btcmsg">Loading your backtests…</div>
            : !a ? <Empty onNew={() => setCreating(true)} />
            : missing ? <Missing a={a} onLoaded={(b) => { setBase(b); setMissing(false); }} />
            : !base ? <div className="btcmsg">Loading candles…</div>
            : <BtChart bars={shown.bars} fade={shown.fade} selecting={selecting} onSelectBar={(t) => startAt(t + tf * 60 - 1)} reset={`${a.id}|${tf}|${jump}|${shown.start}`} keepView={selecting ? 'sel' : 'run'} sec={tf * 60} lines={lines} markers={markers} digits={a.spec.digits} pip={pip} title={`${a.spec.symbol} · ${tfName} · Backtest`}
                ctype={ctype} inds={inds} tool={tool} cursorTool={cursorTool} setTool={setTool} contract={a.spec.contract} posLots={posLots} magnet={magnet} locked={locked} hidden={hidden} drawings={drawings} onDrawings={(d) => setDrawings(d)} onDrag={onDrag} onTradeTool={tradeTool} apiRef={chartApi} cfg={cfg} symbol={a.spec.symbol} wm={`${a.spec.symbol}, ${tfName} · Replay`} bid={bid} ask={bid + a.spread} onContext={onContext}>
                <div className="btquick">
                  <button className="s" onClick={() => trade('sell')}><b>{bid.toFixed(a.spec.digits)}</b><span>SELL</span></button>
                  <em>{(a.spread / pip).toFixed(1)}</em>
                  <button className="b" onClick={() => trade('buy')}><b>{(bid + a.spread).toFixed(a.spec.digits)}</b><span>BUY</span></button>
                </div>
              </BtChart>}
        </div>
        {panel && a && base && <div className="btpanel">
          {panel === 'pos' && <Positions a={a} bid={bid} onChange={() => commit(a)} t={base[ci].t} />}
          {panel === 'ord' && (a.orders.length ? <div className="btscroll"><table className="bttable"><thead><tr><th>Type</th><th className="n">Lots</th><th className="n">Price</th><th className="n">SL</th><th className="n">TP</th><th>Placed</th><th /></tr></thead><tbody>
            {a.orders.map((o) => <tr key={o.id}><td className={o.side === 'buy' ? 'pos' : 'neg'}>{o.side} {o.kind}</td><td className="n">{o.lots}</td><td className="n">{o.price.toFixed(a.spec.digits)}</td><td className="n">{o.sl?.toFixed(a.spec.digits) ?? '—'}</td><td className="n">{o.tp?.toFixed(a.spec.digits) ?? '—'}</td><td>{fmtT(o.t)}</td><td><button className="linkbtn small" onClick={() => { a.orders = a.orders.filter((x) => x.id !== o.id); commit(a); }}>Cancel</button></td></tr>)}
          </tbody></table></div> : <p className="mute small">No pending orders. Choose Limit or Stop in the order panel, or place a Long/Short position drawing.</p>)}
          {panel === 'hist' && (a.history.length ? <div className="btscroll"><table className="bttable"><thead><tr><th>Side</th><th className="n">Lots</th><th className="n">Entry</th><th className="n">Exit</th><th>Why</th><th>Opened</th><th>Closed</th><th className="n">Commission</th><th className="n">Net P/L</th></tr></thead><tbody>
            {[...a.history].reverse().map((h) => <tr key={h.id + h.xt}><td className={h.side === 'buy' ? 'pos' : 'neg'}>{h.side}</td><td className="n">{h.lots}</td><td className="n">{h.entry.toFixed(a.spec.digits)}</td><td className="n">{h.exit.toFixed(a.spec.digits)}</td><td>{h.why}</td><td>{fmtT(h.t)}</td><td>{fmtT(h.xt)}</td><td className="n">{usd(-h.comm)}</td><td className={'n ' + (h.pnl - h.comm >= 0 ? 'pos' : 'neg')}>{sgn(h.pnl - h.comm)}</td></tr>)}
          </tbody></table></div> : <p className="mute small">Closed trades appear here.</p>)}
          {panel === 'stats' && <Stats a={a} />}
        </div>}
      </section>

      {/* ===== Order panel ===== */}
      {side && ready && a && <aside className="btside">
        <div className="btsidehead"><b>{a.spec.symbol}</b><span className="mute small">Practice account</span><button className="btx" aria-label="Close order panel" onClick={() => setSide(false)}>×</button></div>
        <div className="btbig"><button className="s" onClick={() => trade('sell')}><span>Sell</span><b>{bid.toFixed(a.spec.digits)}</b></button><button className="b" onClick={() => trade('buy')}><span>Buy</span><b>{(bid + a.spread).toFixed(a.spec.digits)}</b></button></div>
        <div className="btseg">{(['market', 'limit', 'stop'] as const).map((k) => <button key={k} className={kind === k ? 'on' : ''} onClick={() => { setKind(k); if (k !== 'market' && !px) setPx(bid.toFixed(a.spec.digits)); }}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
        {kind !== 'market' && <label className="f">Order price<input type="number" step="any" value={px} onChange={(e) => setPx(e.target.value)} /></label>}
        <div className="btseg sm"><button className={sizing === 'lots' ? 'on' : ''} onClick={() => setSizing('lots')}>Lots</button><button className={sizing === 'risk' ? 'on' : ''} onClick={() => setSizing('risk')}>Risk $</button></div>
        {sizing === 'lots' ? <label className="f">Lot size<input type="number" step="0.01" min="0.01" value={lots} onChange={(e) => setLots(e.target.value)} /></label>
          : <label className="f">Risk ($)<input type="number" step="1" min="1" value={risk} onChange={(e) => setRisk(e.target.value)} /><small className="mute">{+slp > 0 ? `= ${lotsForRisk(a, +risk, +slp * pip)} lot` : 'Needs a stop loss'}</small></label>}
        <div className="btrow2"><label className="f">SL (pips)<input type="number" step="any" min="0" value={slp} onChange={(e) => setSlp(e.target.value)} /></label><label className="f">TP (pips)<input type="number" step="any" min="0" value={tpp} onChange={(e) => setTpp(e.target.value)} /></label></div>
        <div className="btbs"><button className="s" onClick={() => trade('sell')}>Sell {kind !== 'market' ? kind : ''}</button><button className="b" onClick={() => trade('buy')}>Buy {kind !== 'market' ? kind : ''}</button></div>
        {snap && <dl className="btacc">
          <dt>Balance</dt><dd>{usd(snap.balance)}</dd>
          <dt>Equity</dt><dd>{usd(snap.equity)}</dd>
          <dt>Floating P/L</dt><dd className={snap.floating >= 0 ? 'pos' : 'neg'}>{sgn(snap.floating)}</dd>
          <dt>Margin</dt><dd>{usd(snap.margin)}</dd>
          <dt>Free margin</dt><dd>{usd(snap.free)}</dd>
          <dt>Margin level</dt><dd>{snap.level === null ? '—' : Math.round(snap.level) + '%'}</dd>
        </dl>}
        <button className="linkbtn small" onClick={() => setModal('settings')}>Deposit, withdraw, costs →</button>
      </aside>}

      {/* ===== Right icon bar ===== */}
      <nav className="btrt" aria-label="Panels">
        <button className={side ? 'on' : ''} title="Order panel" onClick={() => setSide(!side)}><I k="ticket" /></button>
        <button className={panel === 'pos' ? 'on' : ''} title="Positions" onClick={() => setPanel(panel === 'pos' ? '' : 'pos')}><I k="list" />{a?.positions.length ? <i className="btdot">{a.positions.length}</i> : null}</button>
        <button className={panel === 'stats' ? 'on' : ''} title="Stats" onClick={() => setPanel(panel === 'stats' ? '' : 'stats')}><I k="stats" /></button>
        <button title="Account and costs" disabled={!a} onClick={() => setModal('settings')}><I k="wallet" /></button>
        <button title="Keyboard shortcuts" onClick={() => setModal('keys')}><I k="keys" /></button>
      </nav>
    </div>

    {/* ===== Bottom bar: replay + panels ===== */}
    <footer className="btbb">
      <div className="btplay">
        <div className="btwrap">
          <button className={'btselbar btpopbtn' + (selecting ? ' on' : '')} disabled={!ready} title="Choose where the replay starts" onClick={(e) => { if (selecting) { setSelecting(false); return; } toggle('sel', e, 'above' as any); }}><I k="selbar" s={16} /><span>{selecting ? 'Click a bar…' : 'Select bar'}</span><I k="chev" s={12} /></button>
          {menu === 'sel' && a && base && <div className="btpop" style={mpos} role="menu">
            <button onClick={() => { setMenu(''); setPlay(false); setSelecting(true); }}><I k="selbar" s={16} />Select bar<kbd>Click on the chart</kbd></button>
            <div className="btpsel"><span>Select date</span><input type="datetime-local" min={new Date(base[0].t * 1000).toISOString().slice(0, 16)} max={new Date(base[base.length - 1].t * 1000).toISOString().slice(0, 16)} defaultValue={new Date(a.cursor * 1000).toISOString().slice(0, 16)} onChange={(e) => { const t = Date.parse(e.target.value + 'Z') / 1000; if (Number.isFinite(t)) { setMenu(''); startAt(t); } }} /></div>
            <button onClick={() => { setMenu(''); startAt(base[Math.min(base.length - 1, 300)].t, 'Replay starts at the first date:'); }}>First available date</button>
            <button onClick={() => { setMenu(''); const lo = Math.min(300, base.length - 1), hi = Math.max(lo, base.length - 500); startAt(base[lo + Math.floor(Math.random() * (hi - lo + 1))].t, 'Random bar:'); }}>Random bar</button>
          </div>}
        </div>
        <button title="Play / pause (Space)" disabled={!ready || selecting} onClick={() => setPlay(!play)}><I k={play ? 'pause' : 'play'} s={16} /></button>
        <button title="Forward one step (→)" disabled={!ready || selecting} onClick={nextCandle}><I k="next" s={16} /></button>
        <select value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Replay speed" title="Replay speed: steps per second">{SPEEDS.map((s) => <option key={s} value={s}>{s}x</option>)}</select>
        <select value={stepTf} onChange={(e) => setStepTf(+e.target.value)} aria-label="Update interval" title="Update interval: how much each step reveals">
          <option value={0}>{TFS.find(([, m]) => m === tf)?.[0] || tf + 'm'} (chart)</option>{TFS.filter(([, m]) => m >= bTf && m !== tf).map(([l, m]) => <option key={l} value={m}>{l}</option>)}</select>
        <button title="Jump to the end of your data" disabled={!ready || selecting} onClick={() => { if (a && base && confirm('Jump to the last bar of your data? Everything until then is revealed.')) startAt(base[base.length - 1].t, 'Jumped to'); }}><I k="toend" s={16} /></button>
        {selecting && <button title="Cancel (Esc)" onClick={() => setSelecting(false)}><I k="close" s={16} /></button>}
      </div>
      <span className="btdiv" />
      <div className="btptabs">{([['pos', `Positions${a?.positions.length ? ' ' + a.positions.length : ''}`], ['ord', `Orders${a?.orders.length ? ' ' + a.orders.length : ''}`], ['hist', 'History'], ['stats', 'Stats']] as const).map(([k, l]) => <button key={k} className={panel === k ? 'on' : ''} disabled={!ready} onClick={() => setPanel(panel === k ? '' : k)}>{l}</button>)}</div>
      <span className="btgrow" />
      {snap && <span className={'btpl ' + (snap.floating >= 0 ? 'pos' : 'neg')} title="Floating P/L">{sgn(snap.floating)}</span>}
      {a && base && <span className="btclock" title="Replay time"><span className="btprog"><i style={{ width: `${Math.round((ci / Math.max(1, base.length - 1)) * 100)}%` }} /></span>{fmtTime(base[ci].t, cfg)} {cfg.tz === 'local' ? '' : cfg.tz}</span>}
    </footer>

    <Modal open={creating} onClose={() => setCreating(false)} title="New backtest">
      {accts && accts.length >= limit ? <div><p>Your plan includes {limit} backtests. Delete one, or upgrade for more.</p><Link className="btn pri" href="/app/billing">See plans</Link></div>
        : <NewBacktest onCreate={async (acc) => { if (user && !demo) await saveAccount(user.uid, acc); setAccts([acc, ...(accts || [])]); setAid(acc.id); setTf(acc.tf); setCreating(false); }} />}
    </Modal>
    <Modal open={modal === 'settings' && !!a && !!base} onClose={() => setModal('')} title="Account and costs">
      {a && base && <AccountTab a={a} bid={bid} t={base[ci].t} onChange={() => commit(a)} onDelete={async () => { if (!confirm(`Delete the backtest “${a.name}”? Its trades are removed from your list.`)) return; if (user && !demo) await removeAccount(user.uid, a); const rest = (accts || []).filter((x) => x.id !== a.id); setAccts(rest); setAid(rest[0]?.id || ''); setModal(''); }} />}
    </Modal>
    <Modal open={modal === 'rename' && !!a} onClose={() => setModal('')} title="Rename backtest">
      {a && <form onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('n') || '').trim(); if (v) { a.name = v.slice(0, 60); commit(a); } setModal(''); }} style={{ display: 'grid', gap: 12 }}>
        <input name="n" defaultValue={a.name} maxLength={60} autoFocus aria-label="Name" /><button className="btn pri">Save</button></form>}
    </Modal>
    <ChartSettings open={modal === 'chart'} cfg={cfg} onClose={() => setModal('')} onSave={(c) => { setCfg(c); saveCfg(c); }} />
    <Modal open={modal === 'tree'} onClose={() => setModal('')} title={`Object tree (${drawings.length})`}>
      {drawings.length ? <ul className="bttree">{[...drawings].reverse().map((d) => <li key={d.id} className={d.hidden ? 'off' : ''}>
        <i style={{ background: d.color }} /><span>{TOOL_NAMES[d.kind]}{d.text ? ` · ${d.text}` : ''}{d.alert ? ' 🔔' : ''}</span>
        <button className="linkbtn small" onClick={() => setDrawings(drawings.map((x) => (x.id === d.id ? { ...x, hidden: !x.hidden } : x)))}>{d.hidden ? 'Show' : 'Hide'}</button>
        <button className="linkbtn small" onClick={() => setDrawings(drawings.map((x) => (x.id === d.id ? { ...x, locked: !x.locked } : x)))}>{d.locked ? 'Unlock' : 'Lock'}</button>
        <button className="linkbtn small dngtext" onClick={() => setDrawings(drawings.filter((x) => x.id !== d.id))}>Delete</button></li>)}</ul>
        : <p className="mute">No drawings on this chart yet.</p>}
    </Modal>
    <Modal open={modal === 'keys'} onClose={() => setModal('')} title="Keyboard shortcuts">
      <dl className="btkeys">{[['Space', 'Play / pause replay'], ['→', 'Next candle'], ['B / S', 'Buy / sell at market'], ['Alt+T', 'Trend line'], ['Alt+H', 'Horizontal line'], ['Alt+J', 'Horizontal ray'], ['Alt+V', 'Vertical line'], ['Alt+C', 'Cross line'], ['Alt+F', 'Fib retracement'], ['Alt+L / Alt+S', 'Long / short position'], ['Alt+R', 'Reset chart view'], ['Alt+A', 'Add alert at the cursor price'], ['Alt+Shift+B / S', 'Buy / sell order at the cursor price'], ['Shift+T', 'Order panel at the cursor price'], ['Ctrl+C / Ctrl+V', 'Copy / paste a drawing'], ['Delete', 'Delete selected drawing'], ['Esc', 'Cancel drawing'], ['Ctrl+Z / Ctrl+Y', 'Undo / redo drawings']].map(([k, v]) => <div key={k}><dt><kbd>{k}</kbd></dt><dd>{v}</dd></div>)}</dl>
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
    <input type="file" accept=".csv,.txt,.zip" multiple onChange={async (e) => {
      const fs = (Array.from(e.target.files || []) as File[]); if (!fs.length) return;
      let r; try { r = await readCandleFiles(fs); } catch { toast('Could not open that file.'); return; } const b = r.bars;
      if (!b.length) { toast('No candles found in that file.'); return; }
      if (!(b[0].t <= a.cursor && b[b.length - 1].t >= a.cursor)) { toast('Those files do not cover this backtest’s dates.'); return; }
      await saveData({ key: a.dataset.key, name: r.name, bars: b.length, from: b[0].t, to: b[b.length - 1].t, tf: baseTf(b), saved: Date.now() }, b); onLoaded(b);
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
    {src === 'file' && <div className="btup"><input type="file" accept=".csv,.txt,.zip" multiple onChange={async (e) => { const fs = (Array.from(e.target.files || []) as File[]); if (!fs.length) return; let r; try { r = await readCandleFiles(fs); } catch { toast('Could not open that file.'); return; } if (r.bars.length < 50) { toast('Could not read candles. Use an MT5 export, a HistData.com file or a CSV with time, open, high, low, close.'); return; } use(r.bars, r.name); }} />
      <small className="mute">CSV, TXT or ZIP. You can pick several files at once (for example a few months), they are joined in date order.</small>
      <details className="small mute"><summary>How do I export candles from MT5?</summary><ol><li>In MT5, press Ctrl+U (View → Symbols) and open the <b>Bars</b> tab.</li><li>Pick the symbol, the timeframe (M1 or M5 is best) and the date range, then press <b>Request</b>.</li><li>Press <b>Export Bars</b> and save the CSV file.</li></ol></details>
      <FreeData /></div>}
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

function FreeData() {
  return (<details className="btfree" open>
    <summary><b>Free data</b> <span className="mute">· download, then upload the .zip files here</span></summary>
    {FREE_DATA.map((f) => <div key={f.symbol} className="btfreeset">
      <div className="btfreeh"><b>{f.symbol}</b><span className="mute small">{f.tf} · from <a href={f.site} target="_blank" rel="noopener noreferrer">{f.source}</a></span></div>
      <div className="btfreelinks">{f.links.map((l) => <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer nofollow">{l.label}</a>)}</div>
      <ol className="small mute"><li>Open a month or year above. It opens on {f.source}.</li><li>Click the <b>.zip</b> download link on that page.</li><li>Upload the .zip files here, several at once if you like. Times ({f.tz}) and the symbol are set for you.</li></ol>
    </div>)}
    <p className="small mute btfreenote">These links go to a third-party site that is not part of or affiliated with TradeLogView. The data comes as is, with no guarantee of accuracy; check the source’s terms and use it for your own testing. Files stay in your browser; we do not store them.</p>
  </details>);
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
  const snap = snapshot(a, bid);
  const move = (kind: 'deposit' | 'withdraw') => { const r = cash(a, kind, +amt, t, bid); if (r) toast(r.error); else { toast(kind === 'deposit' ? `Deposited ${usd(+amt)}` : `Withdrew ${usd(+amt)}`); onChange(); } };
  return (<div className="btacct2">
    <div className="btacsum">
      <div><span>Balance</span><b>{usd(snap.balance)}</b></div>
      <div><span>Equity</span><b>{usd(snap.equity)}</b></div>
      <div><span>Free margin</span><b>{usd(snap.free)}</b></div>
    </div>

    <section>
      <h4>Deposit or withdraw</h4>
      <div className="btcash">
        <div className="btamt"><span>$</span><input type="number" min="1" step="any" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Amount" /></div>
        <button className="btn sm pri" onClick={() => move('deposit')}>Deposit</button>
        <button className="btn sm" onClick={() => move('withdraw')}>Withdraw</button>
      </div>
      <div className="btchips">{[100, 500, 1000, 5000].map((v) => <button key={v} className={+amt === v ? 'on' : ''} onClick={() => setAmt(String(v))}>${v.toLocaleString()}</button>)}</div>
      {a.ledger.length > 0 && <div className="btledger2">
        <div className="hd"><span>Date (UTC)</span><span>Type</span><span>Amount</span></div>
        {[...a.ledger].reverse().slice(0, 30).map((l, i) => <div key={i} className="rw">
          <span className="mute">{fmtT(l.t)}</span>
          <span><i className={'btbadge ' + l.kind}>{l.note || (l.kind === 'deposit' ? 'Deposit' : 'Withdrawal')}</i></span>
          <b className={l.kind === 'deposit' ? 'pos' : 'neg'}>{l.kind === 'deposit' ? '+' : '−'}{usd(l.amount).replace('−', '')}</b>
        </div>)}
      </div>}
    </section>

    <section>
      <h4>Trading costs</h4>
      <div className="btcosts">
        <label>Spread<span className="btunit"><input type="number" step="any" min="0" defaultValue={+(a.spread / a.spec.pip).toFixed(2)} onBlur={(e) => set('spread', +e.target.value)} /><em>pips</em></span></label>
        <label>Commission<span className="btunit"><input type="number" step="any" min="0" defaultValue={a.commission} onBlur={(e) => set('commission', +e.target.value)} /><em>$ / lot</em></span></label>
        <label>Leverage<span className="btunit pre"><em>1 :</em><input type="number" min="1" defaultValue={a.leverage} onBlur={(e) => set('leverage', +e.target.value)} /></span></label>
      </div>
      <p className="mute small" style={{ margin: '8px 0 0' }}>{a.spec.symbol} · contract {a.spec.contract.toLocaleString()} · pip {a.spec.pip} · data: {a.dataset.name}</p>
    </section>

    <div className="btacfoot"><button className="linkbtn small dngtext" onClick={onDelete}>Delete this backtest</button></div>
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
