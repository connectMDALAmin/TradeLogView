'use client';
// Forex market hours: 24-hour dial, city clocks, draggable timeline with an activity curve, upcoming opens/closes,
// pairs to watch and a weekly heatmap, all in the visitor's own time zone (daylight saving handled per city).
import { PointerEvent as RPE, useEffect, useMemo, useRef, useState } from 'react';
import { PAIRS, SESSIONS, dayBars, fmtDur, gmtLabel, hhmm, partsIn, sessionStates, upcoming, volume, volumeScore, weekendEdge, zonedToUtc } from '@/lib/sessions';

const H = 3600e3;
const POPULAR = ['UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Sao_Paulo', 'Africa/Lagos', 'Africa/Nairobi', 'Africa/Johannesburg',
  'Asia/Dubai', 'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Kuala_Lumpur', 'Asia/Singapore', 'Asia/Manila', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland'];
const CODE: Record<string, string> = { sydney: 'AU', tokyo: 'JP', london: 'GB', newyork: 'US' };
const VCOL = (v: number) => (v <= 0 ? 'var(--mhoff)' : `color-mix(in srgb, #089981 ${Math.round(12 + v * 88)}%, var(--mhlow))`);

function useNow(ms = 1000) { const [n, setN] = useState(() => Date.now()); useEffect(() => { const h = setInterval(() => setN(Date.now()), ms); return () => clearInterval(h); }, [ms]); return n; }

export function MarketHours({ zone }: { zone?: string }) {
  const now = useNow(1000);
  const [tz, setTz] = useState(zone || 'UTC'), [h12, setH12] = useState(false), [pick, setPick] = useState<number | null>(null), [all, setAll] = useState<string[]>([]);
  useEffect(() => {
    try { setAll((Intl as any).supportedValuesOf?.('timeZone') || []); } catch { /* old browsers */ }
    try { const s = JSON.parse(localStorage.getItem('tlv.mh') || '{}'); if (typeof s.h12 === 'boolean') setH12(s.h12); if (!zone) setTz(s.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); } catch { /* ignore */ }
  }, [zone]);
  useEffect(() => { try { localStorage.setItem('tlv.mh', JSON.stringify({ tz: zone ? undefined : tz, h12 })); } catch { /* ignore */ } }, [tz, h12, zone]);

  const p = partsIn(now, tz), dayStart = zonedToUtc(p.y, p.m, p.d, 0, tz), dayEnd = zonedToUtc(p.y, p.m, p.d + 1, 0, tz), len = (dayEnd - dayStart) / H;
  const at = pick === null ? now : dayStart + pick * H, atH = (at - dayStart) / H;
  const states = useMemo(() => sessionStates(at), [Math.floor(at / 30e3)]); // eslint-disable-line
  const vol = volume(states), wk = weekendEdge(at), openIds = states.filter((x) => x.open).map((x) => x.s.id);
  const bars = useMemo(() => dayBars(dayStart, dayEnd), [dayStart, dayEnd]);
  const ldn = bars.find((b) => b.s.id === 'london')!.segs, ny = bars.find((b) => b.s.id === 'newyork')!.segs;
  const overlap = ldn.flatMap((a) => ny.map((b) => ({ a: Math.max(a.a, b.a), b: Math.min(a.b, b.b) }))).filter((x) => x.b > x.a);
  const curve = useMemo(() => Array.from({ length: 97 }, (_, i) => volumeScore(dayStart + (i / 96) * len * H)), [dayStart, len]);
  const events = useMemo(() => upcoming(at, 6), [Math.floor(at / 60e3)]); // eslint-disable-line
  const week = useMemo(() => { // Monday-first week around today, in the chosen zone
    const back = (p.wd + 6) % 7;
    return Array.from({ length: 7 }, (_, d) => { const s0 = zonedToUtc(p.y, p.m, p.d - back + d, 0, tz); return { s0, label: new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short' }).format(new Date(s0 + 12 * H)), cells: Array.from({ length: 24 }, (_, h) => volumeScore(s0 + h * H + 30 * 60e3)) }; });
  }, [p.y, p.m, p.d, tz]); // eslint-disable-line
  const pairs = [...new Set([...(openIds.includes('london') && openIds.includes('newyork') ? PAIRS.overlap : []), ...openIds.flatMap((id) => PAIRS[id])])].slice(0, 8);
  const t = (ms: number) => hhmm(ms, tz, h12);
  const lab = (h: number) => (h12 ? `${h % 12 || 12}${h < 12 || h === 24 ? 'a' : 'p'}` : String(h % 24).padStart(2, '0'));
  const zones = useMemo(() => { const rest = all.filter((z) => !POPULAR.includes(z)); return { pop: POPULAR.includes(tz) || !tz ? POPULAR : [tz, ...POPULAR], rest }; }, [all, tz]);

  // Dial geometry
  const C = 160, ang = (h: number) => (h / len) * 2 * Math.PI - Math.PI / 2, pt = (h: number, r: number) => [C + r * Math.cos(ang(h)), C + r * Math.sin(ang(h))];
  const arc = (a: number, b: number, r: number) => { const [x1, y1] = pt(a, r), [x2, y2] = pt(b, r); return `M${x1},${y1} A${r},${r} 0 ${b - a > len / 2 ? 1 : 0} 1 ${x2},${y2}`; };
  const dial = useRef<SVGSVGElement>(null), lane = useRef<HTMLDivElement>(null);
  const fromDial = (e: RPE) => { const r = dial.current!.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; let h = ((Math.atan2(y, x) + Math.PI / 2) / (2 * Math.PI)) * len; if (h < 0) h += len; setPick(Math.round(h * 4) / 4 % len); };
  const fromLane = (e: RPE) => { const r = lane.current!.getBoundingClientRect(); setPick(Math.max(0, Math.min(len - 0.25, Math.round(((e.clientX - r.left) / r.width) * len * 4) / 4))); };
  const drag = (f: (e: RPE) => void) => ({ onPointerDown: (e: RPE) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); f(e); }, onPointerMove: (e: RPE) => { if (e.buttons) f(e); } });
  const status = wk.closed ? 'Forex market is closed for the weekend' : openIds.length ? 'Forex market is open' : 'Forex market is open (between sessions)';
  const curvePath = curve.map((v, i) => `${(i / 96) * 100},${30 - v * 28}`).join(' ');

  return (<div className="mh2">
    <div className={'mh2bar' + (wk.closed ? ' off' : '')}>
      <span className="mh2dot" aria-hidden="true" /><b>{status}</b>
      <span className="mh2chips">{openIds.length ? openIds.map((id) => <i key={id} style={{ background: SESSIONS.find((s) => s.id === id)!.color }}>{SESSIONS.find((s) => s.id === id)!.name}</i>) : null}</span>
      <span className="mh2next">{wk.closed ? <>Opens in <b>{fmtDur(wk.at - at)}</b> · {t(wk.at)}</> : events[0] ? <>{events[0].s.name} {events[0].kind} in <b>{fmtDur(events[0].at - at)}</b></> : null}</span>
      <span className="mh2ctl">
        <select aria-label="Time zone" value={tz} onChange={(e) => setTz(e.target.value)}>
          <optgroup label="Popular">{zones.pop.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</optgroup>
          {zones.rest.length > 0 && <optgroup label="All time zones">{zones.rest.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</optgroup>}
        </select>
        <button className={'mh2seg' + (h12 ? '' : ' on')} onClick={() => setH12(false)}>24h</button><button className={'mh2seg' + (h12 ? ' on' : '')} onClick={() => setH12(true)}>12h</button>
      </span>
    </div>

    <div className="mh2main">
      <div className="mh2dialw">
        <svg ref={dial} viewBox="0 0 320 320" className="mh2dial" role="img" aria-label="24-hour dial of the forex sessions" {...drag(fromDial)}>
          <circle cx={C} cy={C} r={146} className="mh2face" />
          {Array.from({ length: 24 }, (_, h) => { const [x1, y1] = pt(h, 140), [x2, y2] = pt(h, h % 6 ? 136 : 132); return <line key={h} x1={x1} y1={y1} x2={x2} y2={y2} className="mh2tick" />; })}
          {[0, 3, 6, 9, 12, 15, 18, 21].map((h) => { const [x, y] = pt(h, 120); return <text key={h} x={x} y={y + 4} textAnchor="middle" className="mh2hr">{lab(h)}</text>; })}
          {bars.map(({ s, segs }, i) => <g key={s.id}><circle cx={C} cy={C} r={100 - i * 13} className="mh2track" />{segs.map((g, j) => <path key={j} d={arc(g.a, Math.min(g.b, len - 0.001), 100 - i * 13)} stroke={s.color} className={'mh2arc' + (openIds.includes(s.id) ? ' on' : '')} />)}</g>)}
          {overlap.map((g, j) => <path key={j} d={arc(g.a, g.b, 47)} className="mh2ov" />)}
          {(() => { const [x, y] = pt(atH, 140), [x0, y0] = pt(atH, 40); return <><line x1={x0} y1={y0} x2={x} y2={y} className="mh2hand" /><circle cx={x} cy={y} r={7} className="mh2knob" /></>; })()}
          <circle cx={C} cy={C} r={38} className="mh2hub" />
          <text x={C} y={C - 2} textAnchor="middle" className="mh2ctime">{t(at)}</text>
          <text x={C} y={C + 16} textAnchor="middle" className={'mh2cvol v' + vol.toLowerCase()}>{vol === 'Closed' ? 'Closed' : vol + ' volume'}</text>
        </svg>
        <p className="mute small mh2hint">Drag the dial or the timeline to check any time{pick !== null && <> · <button className="linkbtn small" onClick={() => setPick(null)}>back to now</button></>}</p>
      </div>

      <div className="mh2cities">{states.map(({ s, open, start, end, next }) => <div key={s.id} className={'mh2city' + (open ? ' on' : '')} style={{ ['--c' as any]: s.color }}>
        <div className="mh2ch"><span className="mh2cc">{CODE[s.id]}</span><b>{s.name}</b><span className={'mh2pill' + (open ? ' on' : '')}>{open ? 'Open' : 'Closed'}</span></div>
        <div className="mh2local"><b>{hhmm(at, s.tz, h12)}</b><span>{new Intl.DateTimeFormat('en-GB', { timeZone: s.tz, weekday: 'short' }).format(new Date(at))} · {gmtLabel(at, s.tz)}</span></div>
        <div className="mh2sess">{open ? "Today" : "Next session"} in your time: <b>{t(start)}–{t(end)}</b></div>
        <div className="mh2cd">{open ? <>Closes in <b>{fmtDur(end - at)}</b></> : <>Opens in <b>{fmtDur(next - at)}</b></>}</div>
      </div>)}</div>
    </div>

    <div className="mh2tl">
      <div className="mh2axis">{Array.from({ length: 9 }, (_, i) => i * 3).map((h) => <span key={h} style={{ left: `${(h / len) * 100}%` }}>{lab(h)}</span>)}</div>
      <div className="mh2lanes" ref={lane} {...drag(fromLane)}>
        {bars.map(({ s, segs }) => <div key={s.id} className="mh2lane"><em>{s.name}</em>{segs.map((g, i) => <span key={i} className="mh2seg2" style={{ left: `${(g.a / len) * 100}%`, width: `${((g.b - g.a) / len) * 100}%`, background: s.color }}>{g.b - g.a > 3 && <small>{t(dayStart + g.a * H)}–{t(dayStart + g.b * H)}</small>}</span>)}</div>)}
        <div className="mh2lane mh2ovl"><em>Overlap</em>{overlap.map((g, i) => <span key={i} className="mh2seg2" style={{ left: `${(g.a / len) * 100}%`, width: `${((g.b - g.a) / len) * 100}%` }}><small>Overlap</small></span>)}</div>
        <div className="mh2curve" aria-label="Typical market activity"><svg viewBox="0 0 100 30" preserveAspectRatio="none"><defs><linearGradient id="mhg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#089981" stopOpacity=".55" /><stop offset="1" stopColor="#089981" stopOpacity="0" /></linearGradient></defs>
          <polygon points={`0,30 ${curvePath} 100,30`} fill="url(#mhg)" /><polyline points={curvePath} fill="none" stroke="#089981" strokeWidth="0.6" vectorEffect="non-scaling-stroke" /></svg><em>Activity</em></div>
        {pick !== null && now >= dayStart && now < dayEnd && <span className="mh2now" style={{ left: `${(((now - dayStart) / H) / len) * 100}%` }}><i>Now</i></span>}
        <span className="mh2scrub" style={{ left: `${(atH / len) * 100}%` }}><i>{t(at)}</i></span>
      </div>
    </div>

    <div className="mh2cols">
      <div className="mh2card"><h3>Coming up</h3><ul className="mh2ev">{events.map((e) => <li key={e.s.id + e.kind + e.at}><i style={{ background: e.s.color }} /><span><b>{e.s.name}</b> {e.kind}</span><span className="mute">{t(e.at)}</span><b className="mh2in">in {fmtDur(e.at - at)}</b></li>)}</ul></div>
      <div className="mh2card"><h3>Pairs to watch {pick === null ? 'now' : 'at ' + t(at)}</h3>{pairs.length ? <div className="mh2pairs">{pairs.map((x) => <span key={x}>{x}</span>)}</div> : <p className="mute small">The market is closed. It reopens {t(wk.at)} your time.</p>}
        <p className="mute small" style={{ margin: '10px 0 0' }}>{openIds.includes('london') && openIds.includes('newyork') ? 'London and New York are both open: the busiest hours of the day for the euro, the pound, gold and US indices.' : openIds.length ? 'These markets are most active while ' + openIds.map((id) => SESSIONS.find((s) => s.id === id)!.name).join(' and ') + (openIds.length > 1 ? ' are' : ' is') + ' open.' : 'Spreads are often wide just after the weekly open.'}</p></div>
    </div>

    <div className="mh2card mh2week"><h3>This week at a glance <span className="mute small">· darker green = busier, in your time</span></h3>
      <div className="mh2hm" role="table" aria-label="Market activity by day and hour">
        <div className="mh2hmh" role="row"><span />{Array.from({ length: 24 }, (_, h) => <span key={h} role="columnheader">{h % 3 ? '' : lab(h)}</span>)}</div>
        {week.map((d) => <div key={d.s0} className={'mh2hmr' + (now >= d.s0 && now < d.s0 + 24 * H ? ' today' : '')} role="row"><b role="rowheader">{d.label}</b>
          {d.cells.map((v, h) => <span key={h} role="cell" title={`${d.label} ${lab(h)}:00 · ${v ? Math.round(v * 100) + '% activity' : 'closed'}`} className={(now >= d.s0 + h * H && now < d.s0 + (h + 1) * H ? 'cur ' : '') + (v ? '' : 'off')} style={{ background: VCOL(v) }} />)}</div>)}
      </div>
    </div>
  </div>);
}
