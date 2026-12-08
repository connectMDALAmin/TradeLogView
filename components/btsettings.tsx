'use client';
// Chart settings for backtesting (like TradingView's): Symbol, Status line, Scales and lines, Canvas, Trading, Alerts, Events.
// Saved in this browser; "Template" saves or applies your own default.
import { ReactNode, useEffect, useState } from 'react';

export type ChartCfg = {
  // Symbol
  up: string; down: string; body: boolean; borders: boolean; borderUp: string; borderDown: string; wick: boolean; wickUp: string; wickDown: string; prevClose: boolean;
  precision: number; tz: string;
  // Status line
  slTitle: boolean; slValues: boolean; slChange: boolean; slButtons: boolean; slInds: boolean;
  // Scales and lines
  lastLabel: boolean; lastLine: boolean; askLine: boolean; askColor: string; dateFmt: 'dmy' | 'mdy' | 'ymd'; hours24: boolean; dow: boolean;
  // Canvas
  bg: string; vgrid: boolean; hgrid: boolean; gridColor: string; crossColor: string; crossStyle: 'dash' | 'solid' | 'dot'; watermark: boolean; wmColor: string;
  textColor: string; fontSize: number; mTop: number; mBottom: number; right: number;
  // Trading
  tPositions: boolean; tOrders: boolean; tExec: boolean; tExecPnl: boolean;
  // Alerts
  aLines: boolean; aPause: boolean; aSound: boolean;
  // Events
  sessions: boolean; sessColor: string;
};
export const DEFAULT_CFG: ChartCfg = {
  up: '#089981', down: '#f23645', body: true, borders: true, borderUp: '#089981', borderDown: '#f23645', wick: true, wickUp: '#089981', wickDown: '#f23645', prevClose: false,
  precision: -1, tz: 'UTC',
  slTitle: true, slValues: true, slChange: true, slButtons: true, slInds: true,
  lastLabel: true, lastLine: true, askLine: false, askColor: '#2962ff', dateFmt: 'dmy', hours24: true, dow: false,
  bg: '', vgrid: true, hgrid: true, gridColor: '', crossColor: '', crossStyle: 'dash', watermark: true, wmColor: '', textColor: '', fontSize: 12, mTop: 12, mBottom: 8, right: 12,
  tPositions: true, tOrders: true, tExec: true, tExecPnl: true,
  aLines: true, aPause: true, aSound: true,
  sessions: false, sessColor: '#2962ff',
};
export function loadCfg(key = 'tlv.bt.settings'): ChartCfg {
  try { const v = JSON.parse(localStorage.getItem(key) || 'null'); if (v && typeof v === 'object') { const out: any = { ...DEFAULT_CFG }; for (const k of Object.keys(DEFAULT_CFG)) if (typeof v[k] === typeof (DEFAULT_CFG as any)[k]) out[k] = v[k]; return out; } } catch { /* ignore */ }
  return { ...DEFAULT_CFG };
}
export const saveCfg = (c: ChartCfg, key = 'tlv.bt.settings') => { try { localStorage.setItem(key, JSON.stringify(c)); } catch { /* ignore */ } };

/** Formats a UTC timestamp in the chosen time zone and date style. */
export function fmtTime(t: number, cfg: ChartCfg, part: 'full' | 'date' | 'time' = 'full') {
  const d = new Date(t * 1000);
  const o: Intl.DateTimeFormatOptions = { timeZone: cfg.tz === 'local' ? undefined : cfg.tz, hour12: !cfg.hours24 };
  const get = (x: Intl.DateTimeFormatOptions) => { try { return new Intl.DateTimeFormat('en-GB', { ...o, ...x }).formatToParts(d); } catch { return new Intl.DateTimeFormat('en-GB', { ...x, timeZone: 'UTC' }).formatToParts(d); } };
  const p = Object.fromEntries(get({ year: '2-digit', month: 'short', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit' }).map((x) => [x.type, x.value]));
  const date = cfg.dateFmt === 'mdy' ? `${p.month} ${p.day} '${p.year}` : cfg.dateFmt === 'ymd' ? `'${p.year} ${p.month} ${p.day}` : `${p.day} ${p.month} '${p.year}`;
  const dd = (cfg.dow ? p.weekday + ' ' : '') + date, tm = `${p.hour}:${p.minute}${p.dayPeriod ? ' ' + p.dayPeriod : ''}`;
  return part === 'date' ? dd : part === 'time' ? tm : `${dd} ${tm}`;
}

/** Time-axis labels: year, month, day or time, in the chosen zone. */
export function tickLabel(t: number, type: number, cfg: ChartCfg) {
  if (type >= 3) return fmtTime(t, cfg, 'time');
  const o: Intl.DateTimeFormatOptions = { timeZone: cfg.tz === 'local' ? undefined : cfg.tz, ...(type === 0 ? { year: 'numeric' } : type === 1 ? { month: 'short' } : { day: 'numeric', ...(cfg.dow ? { weekday: 'short' } : {}) }) };
  try { return new Intl.DateTimeFormat('en-GB', o).format(new Date(t * 1000)); } catch { return new Intl.DateTimeFormat('en-GB', { ...o, timeZone: 'UTC' }).format(new Date(t * 1000)); }
}

/** Relative luminance of a #rrggbb colour (0 dark … 1 light). */
export function lum(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 1;
  const n = parseInt(m[1], 16), c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

const PALETTE = [
  '#ffffff', '#f0f3fa', '#d1d4dc', '#b2b5be', '#9598a1', '#787b86', '#5d606b', '#434651', '#2a2e39', '#131722', '#0b0e14', '#000000',
  '#f23645', '#ff9800', '#ffeb3b', '#4caf50', '#089981', '#00bcd4', '#2962ff', '#673ab7', '#9c27b0', '#e91e63', '#1e293b', '#0f172a',
  '#fccbcd', '#ffe0b2', '#fff9c4', '#c8e6c9', '#ace5dc', '#b2ebf2', '#bbd9fb', '#d1c4e9', '#e1bee7', '#f8bbd0', '#e4eee7', '#fdf6e3',
];
/** Colour picker with a palette and a hex field (the browser's own picker does not open in every browser). */
function ColorPick({ value, auto, onChange }: { value: string; auto?: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false), [hex, setHex] = useState(value);
  useEffect(() => { setHex(value); }, [value]);
  const shown = value || auto || '#888888';
  return (<span className="bts-col">
    <button type="button" className="bts-sw" title={value || 'Automatic (follows the theme)'} style={{ background: shown }} onClick={() => setOpen(!open)}>{!value && auto !== undefined && <i>A</i>}</button>
    {open && <div className="bts-pick" onMouseDown={(e) => e.stopPropagation()}>
      <div className="bts-pal">{PALETTE.map((c) => <button type="button" key={c} aria-label={c} className={c === value ? 'on' : ''} style={{ background: c }} onClick={() => { onChange(c); setOpen(false); }} />)}</div>
      <div className="bts-hex"><span style={{ background: /^#[0-9a-f]{6}$/i.test(hex) ? hex : shown }} /><input value={hex} maxLength={7} placeholder="#rrggbb" onChange={(e) => { const v = e.target.value.trim(); setHex(v); if (/^#[0-9a-f]{6}$/i.test(v)) onChange(v.toLowerCase()); }} />
        {auto !== undefined && <button type="button" className="linkbtn small" onClick={() => { onChange(''); setOpen(false); }}>Auto</button>}
        <button type="button" className="linkbtn small" onClick={() => setOpen(false)}>Done</button></div>
    </div>}
  </span>);
}

const TZS = ['UTC', 'local', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney'];
const TABS: [string, string, ReactNode][] = [
  ['symbol', 'Symbol', <><path d="M8 3v18M16 3v18" /><rect x="5.5" y="7" width="5" height="8" /><rect x="13.5" y="9" width="5" height="7" /></>],
  ['status', 'Status line', <><path d="M4 6h16M4 10h12M4 14h16M4 18h9" /></>],
  ['scales', 'Scales and lines', <><path d="M5 3v16h16M5 19L19 5" /><path d="M16 5h3v3" /></>],
  ['canvas', 'Canvas', <><path d="M5 16l9-9 3 3-9 9H5z" /></>],
  ['trading', 'Trading', <><path d="M3 17l5-5 4 3 9-9" /><path d="M15 6h6v6" /></>],
  ['alerts', 'Alerts', <><circle cx="12" cy="13" r="7" /><path d="M12 9v4l2 2M5 4L2 7M19 4l3 3" /></>],
  ['events', 'Events', <><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M4 10h16M9 3v4M15 3v4" /></>],
];

export function ChartSettings({ open, cfg, onClose, onSave }: { open: boolean; cfg: ChartCfg; onClose: () => void; onSave: (c: ChartCfg) => void }) {
  const [c, setC] = useState(cfg), [tab, setTab] = useState('symbol'), [tpl, setTpl] = useState(false);
  useEffect(() => { if (open) setC(cfg); }, [open]); // eslint-disable-line
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [open, onClose]);
  if (!open) return null;
  const set = <K extends keyof ChartCfg>(k: K, v: ChartCfg[K]) => setC((x) => ({ ...x, [k]: v }));
  const chk = (k: keyof ChartCfg, label: string, extra?: ReactNode, hint?: string) => <div className="bts-row"><label className="bts-chk"><input type="checkbox" checked={!!c[k]} onChange={(e) => set(k, e.target.checked as any)} /><span>{label}</span></label>{extra}{hint && <small className="mute bts-hint">{hint}</small>}</div>;
  const col = (k: keyof ChartCfg, auto?: string) => <ColorPick value={c[k] as string} auto={auto} onChange={(v) => set(k, v as any)} />;
  const sel = (k: keyof ChartCfg, opts: [string | number, string][], num = false) => <select value={String(c[k])} onChange={(e) => set(k, (num ? +e.target.value : e.target.value) as any)}>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
  const field = (label: string, ctl: ReactNode) => <div className="bts-field"><span>{label}</span><div>{ctl}</div></div>;
  const num = (k: keyof ChartCfg, min: number, max: number, unit: string) => <span className="bts-num"><input type="number" min={min} max={max} value={c[k] as number} onChange={(e) => set(k, Math.max(min, Math.min(max, +e.target.value || 0)) as any)} />{unit}</span>;
  const h = (t: string) => <div className="bts-h">{t}</div>;
  const ex = new Date(Date.UTC(1997, 8, 29, 14, 30)).getTime() / 1000;

  return (<div className="bts-scrim" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="bts" role="dialog" aria-label="Chart settings">
      <div className="bts-top"><b>Settings</b><button className="bts-x" aria-label="Close" onClick={onClose}>×</button></div>
      <div className="bts-body">
        <nav className="bts-tabs">{TABS.map(([k, l, i]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{i}</svg>{l}</button>)}</nav>
        <div className="bts-pane">
          {tab === 'symbol' && <>
            {h('Candles')}
            {chk('prevClose', 'Colour bars based on previous close')}
            {chk('body', 'Body', <>{col('up')}{col('down')}</>)}
            {chk('borders', 'Borders', <>{col('borderUp')}{col('borderDown')}</>)}
            {chk('wick', 'Wick', <>{col('wickUp')}{col('wickDown')}</>)}
            {h('Data modification')}
            {field('Precision', sel('precision', [[-1, 'Default'], [0, '1'], [1, '0.1'], [2, '0.01'], [3, '0.001'], [4, '0.0001'], [5, '0.00001'], [6, '0.000001']], true))}
            {field('Time zone', sel('tz', TZS.map((z) => [z, z === 'local' ? 'This computer' : z.replace('_', ' ')])))}
          </>}
          {tab === 'status' && <>
            {h('Instrument')}
            {chk('slTitle', 'Title')}
            {chk('slValues', 'Chart values (open, high, low, close)')}
            {chk('slChange', 'Bar change values')}
            {chk('slInds', 'Indicator titles')}
            {chk('slButtons', 'Buy/sell buttons', undefined, 'Displays buy and sell buttons directly on the chart')}
          </>}
          {tab === 'scales' && <>
            {h('Price labels & lines')}
            {chk('lastLabel', 'Last price label')}
            {chk('lastLine', 'Last price line')}
            {chk('askLine', 'Ask line (bid + spread)', col('askColor'))}
            {h('Time scale')}
            {chk('dow', 'Day of week on labels')}
            {field('Date format', sel('dateFmt', [['dmy', fmtTime(ex, { ...c, dateFmt: 'dmy', dow: false }, 'date')], ['mdy', fmtTime(ex, { ...c, dateFmt: 'mdy', dow: false }, 'date')], ['ymd', fmtTime(ex, { ...c, dateFmt: 'ymd', dow: false }, 'date')]]))}
            {field('Time hours format', <select value={c.hours24 ? '24' : '12'} onChange={(e) => set('hours24', e.target.value === '24')}><option value="24">24-hours</option><option value="12">12-hours</option></select>)}
          </>}
          {tab === 'canvas' && <>
            {h('Chart basic styles')}
            {field('Background', col('bg', '#ffffff'))}
            {chk('vgrid', 'Vertical grid lines')}
            {chk('hgrid', 'Horizontal grid lines', col('gridColor', '#d1d4dc'))}
            {field('Cursor lines', <>{col('crossColor', '#9598a1')}{sel('crossStyle', [['dash', 'Dashed'], ['solid', 'Solid'], ['dot', 'Dotted']])}</>)}
            {chk('watermark', 'Watermark (symbol and timeframe)', col('wmColor', '#9598a1'))}
            {h('Scales')}
            {field('Text', <>{col('textColor', '#787b86')}{sel('fontSize', [10, 11, 12, 13, 14, 16].map((n) => [n, String(n)]), true)}</>)}
            {h('Margins')}
            {field('Top', num('mTop', 0, 40, '%'))}
            {field('Bottom', num('mBottom', 0, 40, '%'))}
            {field('Right', num('right', 0, 100, 'bars'))}
          </>}
          {tab === 'trading' && <>
            {h('Appearance')}
            {chk('tPositions', 'Positions (entry, stop loss and take profit lines)')}
            {chk('tOrders', 'Pending orders')}
            {chk('tExec', 'Executions (buy/sell arrows)')}
            {chk('tExecPnl', 'Profit or loss on closed trades')}
          </>}
          {tab === 'alerts' && <>
            {h('Chart line visibility')}
            {chk('aLines', 'Alert bells on lines')}
            {h('Notifications')}
            {chk('aPause', 'Pause replay when an alert triggers')}
            {chk('aSound', 'Alert sound')}
          </>}
          {tab === 'events' && <>
            {h('Events')}
            {chk('sessions', 'Session breaks (start of each day)', col('sessColor'))}
            <p className="mute small">Economic calendar and news are not part of replay data.</p>
          </>}
        </div>
      </div>
      <div className="bts-foot">
        <div className="btwrap">
          <button className="btn sm" onClick={() => setTpl(!tpl)}>Template ▾</button>
          {tpl && <div className="bts-tpl">
            <button onClick={() => { saveCfg(c, 'tlv.bt.settings.tpl'); setTpl(false); }}>Save as my template</button>
            <button onClick={() => { setC(loadCfg('tlv.bt.settings.tpl')); setTpl(false); }}>Apply my template</button>
            <button onClick={() => { setC({ ...DEFAULT_CFG }); setTpl(false); }}>Reset to defaults</button>
          </div>}
        </div>
        <span style={{ flex: 1 }} />
        <button className="btn sm" onClick={onClose}>Cancel</button>
        <button className="btn sm pri" onClick={() => { onSave(c); onClose(); }}>Ok</button>
      </div>
    </div>
  </div>);
}
