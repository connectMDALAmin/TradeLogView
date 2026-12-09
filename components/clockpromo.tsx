'use client';
// Home page showcase for the forex market clock: a live, themeable preview beside what it does.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { SessionClock } from './sessionclock';
import { CLOCK_THEMES, useClockState } from './marketclock';
import { SESSIONS, fmtDur, hhmm } from '@/lib/sessions';

const POINTS: [string, string][] = [
  ['Live in your time zone', 'Sydney, Tokyo, London and New York sessions drawn on a 24-hour dial, set to wherever you are.'],
  ['See the busy hours', 'The London–New York overlap is highlighted, with a volume reading and the next open marked.'],
  ['Built for a second screen', 'Full screen, keep-the-screen-on, and controls that hide when you stop moving the mouse.'],
  ['Six looks', 'Neon HUD, Carbon candles, Silver chart, Terminal, Black & gold, or your site theme.'],
];

export function ClockPromo() {
  const [now, setNow] = useState(() => Date.now()), [tz, setTz] = useState('UTC'), [ct, setCt] = useState('auto'), [dark, setDark] = useState(false), [ok, setOk] = useState(false);
  useEffect(() => { setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'); setOk(true); const h = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(h); }, []);
  // Follow the site theme: light site → light card, dark site → Neon HUD.
  useEffect(() => {
    const el = document.documentElement, mq = matchMedia('(prefers-color-scheme: dark)');
    const f = () => { const t = el.dataset.theme; setDark(t === 'dark' || (t !== 'light' && mq.matches)); };
    f(); const mo = new MutationObserver(f); mo.observe(el, { attributes: true, attributeFilter: ['data-theme'] }); mq.addEventListener('change', f);
    return () => { mo.disconnect(); mq.removeEventListener('change', f); };
  }, []);
  const look = ct === 'auto' ? (dark ? 'neon' : 'auto') : ct;
  const { at, states, wk, openIds, clock } = useClockState(now, tz, false, null);
  const themes: ReadonlyArray<readonly [string, string]> = [['auto', 'Match site'], ...CLOCK_THEMES.filter(([v]) => v !== 'auto')];
  return (<section className="band cpromo" id="market-clock"><div className="wrap">
    <div className="cpcard" data-ct={look}>
      <div className="cptext">
        <span className="cpkick"><i />Free tool · Live now</span>
        <h2>A forex market clock for your second screen</h2>
        <p className="cpsub">Know which sessions are open, when liquidity peaks and when the next market opens — at a glance, in your own time zone.</p>
        <ul className="cppts">{POINTS.map(([h, p], i) => <li key={h}><b className="cpn">{String(i + 1).padStart(2, '0')}</b><div><b>{h}</b><span>{p}</span></div></li>)}</ul>
        <div className="cpcta"><Link className="cpbtn pri" href="/forex-market-clock">Open the market clock ⤢</Link><Link className="cpbtn" href="/tools/forex-market-hours">Market hours guide →</Link></div>
      </div>
      <div className="cpview">
        <div className="cpstage">{ok ? <SessionClock {...clock} onPick={() => {}} /> : <div className="cpwait" />}</div>
        <div className="cpstat"><span className={'cpdot' + (wk.closed ? ' off' : '')} />{ok ? (wk.closed ? 'Weekend · market closed' : openIds.length ? `${openIds.length} session${openIds.length > 1 ? 's' : ''} open` : 'Between sessions') : 'Loading…'}
          {ok && SESSIONS.map((s) => { const st = states.find((x) => x.s.id === s.id)!; return <span key={s.id} data-s={s.id} className={'cpchip' + (st.open ? ' on' : '')} style={{ ['--c' as any]: s.color }} title={`${s.name} ${hhmm(at, s.tz, false)}`}>{s.name}<small>{st.open ? 'closes ' + fmtDur(st.end - at) : 'opens ' + fmtDur(st.next - at)}</small></span>; })}</div>
        <div className="cpthemes" role="radiogroup" aria-label="Preview a clock theme">{themes.map(([v, n]) => <button key={v} role="radio" aria-checked={ct === v} className={'cpth' + (ct === v ? ' on' : '')} data-t={v} onClick={() => setCt(v)}><i />{n}</button>)}</div>
      </div>
    </div>
  </div></section>);
}
