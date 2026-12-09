'use client';
// Full-screen forex market clock: only the live session clock, a status line and a few controls that hide while idle.
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { SessionClock } from './sessionclock';
import { ThemeToggle } from './theme';
import { LogoMark } from './ui';
import { SESSIONS, dayBars, fmtDur, hhmm, partsIn, sessionStates, upcoming, volume, weekendEdge, zonedToUtc } from '@/lib/sessions';

export function MarketClock() {
  const [now, setNow] = useState(() => Date.now()), [tz, setTz] = useState('UTC'), [h12, setH12] = useState(false), [pick, setPick] = useState<number | null>(null);
  const [all, setAll] = useState<string[]>([]), [full, setFull] = useState(false), [awake, setAwake] = useState(false), [idle, setIdle] = useState(false);
  const lock = useRef<any>(null), idleT = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(h); }, []);
  useEffect(() => {
    try { setAll((Intl as any).supportedValuesOf?.('timeZone') || []); } catch { /* old browsers */ }
    try { const s = JSON.parse(localStorage.getItem('tlv.mh') || '{}'); if (typeof s.h12 === 'boolean') setH12(s.h12); setTz(s.tz || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); } catch { /* ignore */ }
  }, []);
  useEffect(() => { try { localStorage.setItem('tlv.mh', JSON.stringify({ tz, h12 })); } catch { /* ignore */ } }, [tz, h12]);
  // Full screen state, and hide the controls and cursor after 3 seconds without movement.
  useEffect(() => {
    const f = () => setFull(!!document.fullscreenElement); document.addEventListener('fullscreenchange', f);
    const wake = () => { setIdle(false); if (idleT.current) clearTimeout(idleT.current); idleT.current = setTimeout(() => setIdle(true), 3000); };
    window.addEventListener('pointermove', wake); window.addEventListener('keydown', wake); wake();
    return () => { document.removeEventListener('fullscreenchange', f); window.removeEventListener('pointermove', wake); window.removeEventListener('keydown', wake); };
  }, []);
  // Keep the screen on (where the browser supports it); re-request after the tab becomes visible again.
  useEffect(() => {
    if (!awake) { lock.current?.release?.(); lock.current = null; return; }
    const req = async () => { try { lock.current = await (navigator as any).wakeLock?.request('screen'); } catch { setAwake(false); } };
    req(); const v = () => { if (document.visibilityState === 'visible' && awake) req(); };
    document.addEventListener('visibilitychange', v); return () => document.removeEventListener('visibilitychange', v);
  }, [awake]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.closest('select,input')) return; if (e.key === 'f' || e.key === 'F') toggleFull(); if (e.key === 'Escape') setPick(null); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const toggleFull = () => { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); };

  const p = partsIn(now, tz), dayStart = zonedToUtc(p.y, p.m, p.d, 0, tz), dayEnd = zonedToUtc(p.y, p.m, p.d + 1, 0, tz), len = (dayEnd - dayStart) / 3600e3;
  const at = pick === null ? now : dayStart + pick * 3600e3;
  const states = useMemo(() => sessionStates(at), [Math.floor(at / 30e3)]); // eslint-disable-line
  const bars = useMemo(() => dayBars(dayStart, dayEnd), [dayStart, dayEnd]);
  const ldn = bars.find((b) => b.s.id === 'london')!.segs, ny = bars.find((b) => b.s.id === 'newyork')!.segs;
  const overlap = ldn.flatMap((a) => ny.map((b) => ({ a: Math.max(a.a, b.a), b: Math.min(a.b, b.b) }))).filter((x) => x.b > x.a);
  const events = useMemo(() => upcoming(at, 3), [Math.floor(at / 60e3)]); // eslint-disable-line
  const wk = weekendEdge(at), openIds = states.filter((x) => x.open).map((x) => x.s.id), vol = volume(states);
  const t = (ms: number) => hhmm(ms, tz, h12);
  const zones = all.length ? all : [tz, 'UTC', 'Europe/London', 'America/New_York', 'Asia/Tokyo', 'Australia/Sydney'];

  return (<div className={'mclock' + (idle && !pick ? ' idle' : '')}>
    <header className="mctop">
      <Link href="/" className="mcbrand" aria-label="TradeLogView home"><LogoMark size={26} /></Link>
      <div className="mctitle"><h1>Forex Market Clock</h1><p>Live forex sessions in your time zone</p></div>
      <div className="mcctl">
        <select aria-label="Time zone" value={tz} onChange={(e) => setTz(e.target.value)}>{(zones.includes(tz) ? zones : [tz, ...zones]).map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select>
        <button className={'mcb' + (h12 ? '' : ' on')} onClick={() => setH12(!h12)} title="12 or 24 hours">{h12 ? '12h' : '24h'}</button>
        <button className={'mcb' + (awake ? ' on' : '')} onClick={() => setAwake(!awake)} title="Keep the screen on">{awake ? '☀ Screen on' : '☾ Screen can sleep'}</button>
        <ThemeToggle />
        <button className="mcb pri" onClick={toggleFull} title="Full screen (F)">{full ? '⤡ Exit full screen' : '⤢ Full screen'}</button>
      </div>
    </header>
    <main className="mcmain">
      <SessionClock at={at} live={pick === null} dayStart={dayStart} len={len} nowH={(at - dayStart) / 3600e3} bars={bars} overlap={overlap} openIds={openIds}
        minute={partsIn(at, tz).min} second={Math.floor((at % 60000) / 1000)} time={t(at)} h12={h12} vol={vol} onPick={setPick}
        date={new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(new Date(at))}
        nextAt={wk.closed ? wk.at : events.find((e) => e.kind === 'opens')?.at ?? null} />
    </main>
    <footer className="mcfoot">
      <span className={'mcstat' + (wk.closed ? ' off' : '')}><i />{wk.closed ? 'Market closed for the weekend' : openIds.length ? 'Market open' : 'Between sessions'}</span>
      {SESSIONS.map((s) => { const st = states.find((x) => x.s.id === s.id)!; return <span key={s.id} className={'mcs' + (st.open ? ' on' : '')} style={{ ['--c' as any]: s.color }}><b>{s.name}</b><small>{hhmm(at, s.tz, h12)} · {st.open ? 'closes in ' + fmtDur(st.end - at) : 'opens in ' + fmtDur(st.next - at)}</small></span>; })}
      {pick !== null && <button className="mcb" onClick={() => setPick(null)}>Back to now</button>}
    </footer>
  </div>);
}
