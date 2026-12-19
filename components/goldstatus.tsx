'use client';
// Live gold (XAUUSD) market status in the visitor's own time zone: open, daily break or weekend close, with a countdown.
import { useEffect, useState } from 'react';
import { fmtDur, hhmm, partsIn, weekendClosed, zonedToUtc } from '@/lib/sessions';
import { holidayOn } from '@/lib/holidays';

const H = 3600e3;
/** Gold trades Sunday 18:00 to Friday 17:00 New York time, with a break from 17:00 to 18:00 New York time each day. */
function goldState(ms: number) {
  const p = partsIn(ms, 'America/New_York');
  const at = (addDays: number, h: number) => zonedToUtc(p.y, p.m, p.d + addDays, h, 'America/New_York');
  if (weekendClosed(ms) || (p.wd === 0 && p.h < 18)) {
    const add = (7 - p.wd) % 7; let open = at(add, 18); if (open <= ms) open = at(add + 7, 18);
    return { kind: 'weekend' as const, next: open };
  }
  if (p.h === 17) return { kind: 'break' as const, next: at(0, 18) };
  const close = p.wd === 5 ? at(0, 17) : p.h >= 18 ? at(1, 17) : at(0, 17);
  return { kind: 'open' as const, next: close, weekly: p.wd === 5 || (p.wd === 4 && p.h >= 18) };
}

export function GoldStatus() {
  const [now, setNow] = useState<number | null>(null);
  const [tz, setTz] = useState('UTC');
  useEffect(() => {
    try { setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); } catch { /* keep UTC */ }
    setNow(Date.now()); const h = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(h);
  }, []);
  // Times differ between the server and the browser, so this is drawn only in the browser.
  if (now === null) return <div className="mh2bar mhwait" aria-busy="true" style={{ minHeight: 52 }} />;
  const s = goldState(now), hol = holidayOn(now);
  const label = s.kind === 'open' ? 'Gold market is open' : s.kind === 'break' ? 'Gold is in its daily break' : 'Gold market is closed for the weekend';
  const p = partsIn(now, 'America/New_York');
  const brk = zonedToUtc(p.y, p.m, p.d + (p.h >= 18 ? 1 : 0), 17, 'America/New_York');
  return (<div className={'mh2bar' + (s.kind === 'open' ? '' : ' off')}>
    <span className="mh2dot" aria-hidden="true" /><b>{label}</b>
    <span className="mh2next">{s.kind === 'open' ? <>{'weekly' in s && s.weekly ? 'Closes for the weekend' : 'Daily break'} in <b>{fmtDur(s.next - now)}</b> · {hhmm(s.next, tz)}</> : <>Opens in <b>{fmtDur(s.next - now)}</b> · {hhmm(s.next, tz)}</>}</span>
    {s.kind === 'open' && !('weekly' in s && s.weekly) && <span className="mute small">Today’s break in your time: {hhmm(brk, tz)}–{hhmm(brk + H, tz)}</span>}
    <span className="mute small">Your time zone: {tz.replace(/_/g, ' ')}</span>
    {hol && <span className="small"><b>{hol.name}:</b> {hol.kind === 'closed' ? 'most brokers are closed today.' : 'most brokers close early today.'}</span>}
  </div>);
}
