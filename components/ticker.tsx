'use client';
// Scrolling live market strip under the public site menu.
import { useEffect, useRef, useState } from 'react';

type Tick = { s: string; p: number; c: number; dp: number };
const fmt = (n: number, dp: number) => n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export function MarketTicker() {
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [flash, setFlash] = useState<Record<string, 'up' | 'down'>>({});
  const prev = useRef<Record<string, number>>({});
  const track = useRef<HTMLDivElement>(null), hover = useRef(false);
  const has = ticks.length > 0;

  // Scroll by hand: wait 2 s, then speed up gently from a crawl to a comfortable reading speed.
  useEffect(() => {
    const el = track.current;
    if (!el || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const START = 2000, RAMP = 5000, MIN = 6, MAX = 38; // ms, ms, px/s, px/s
    let raf = 0, x = 0, v = 0, last = 0;
    const t0 = performance.now();
    const step = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0; last = now;
      const since = now - t0 - START;
      let target = 0;
      if (since > 0) { const k = Math.min(1, since / RAMP); target = MIN + (MAX - MIN) * k * k * (3 - 2 * k); }
      if (hover.current) target = 0;
      v += (target - v) * Math.min(1, dt * (hover.current ? 6 : 2.5));
      const half = el.scrollWidth / 2;
      x -= v * dt; if (half > 0 && -x >= half) x += half;
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,0)`;
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [has]);

  useEffect(() => {
    let dead = false, timer: ReturnType<typeof setTimeout> | undefined;
    const load = async () => {
      if (document.visibilityState === 'visible') {
        try {
          const r = await fetch('/api/ticker', { cache: 'no-store' });
          const j = await r.json();
          if (!dead && Array.isArray(j?.ticks) && j.ticks.length) {
            const f: Record<string, 'up' | 'down'> = {};
            for (const t of j.ticks as Tick[]) { const o = prev.current[t.s]; if (o !== undefined && o !== t.p) f[t.s] = t.p > o ? 'up' : 'down'; prev.current[t.s] = t.p; }
            setTicks(j.ticks); setFlash(f);
            if (Object.keys(f).length) setTimeout(() => !dead && setFlash({}), 1200);
          }
        } catch { /* keep the last prices */ }
      }
      if (!dead) timer = setTimeout(load, 30e3);
    };
    load();
    const vis = () => { if (document.visibilityState === 'visible') { clearTimeout(timer); load(); } };
    document.addEventListener('visibilitychange', vis);
    return () => { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); };
  }, []);

  const row = (key: string, hidden?: boolean) => (
    <ul className="tk-row" aria-hidden={hidden || undefined} key={key}>
      {ticks.map((t) => (
        <li key={t.s} className={flash[t.s] ? 'tk-' + flash[t.s] : undefined}>
          <b>{t.s}</b><span className="tk-p">{fmt(t.p, t.dp)}</span>
          <span className={t.c >= 0 ? 'tk-c up' : 'tk-c down'}>{t.c >= 0 ? '▲' : '▼'} {Math.abs(t.c).toFixed(2)}%</span>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="tkbar" onMouseEnter={() => (hover.current = true)} onMouseLeave={() => (hover.current = false)} onFocus={() => (hover.current = true)} onBlur={() => (hover.current = false)} role="region" aria-label="Live market prices" title="Market prices from public quote feeds, may be delayed. Not financial advice.">
      <span className="tk-live"><i aria-hidden="true" />LIVE</span>
      <div className="tk-view">
        {ticks.length ? <div className="tk-track" ref={track}>{row('a')}{row('b', true)}</div>
          : <div className="tk-wait">Loading market prices…</div>}
      </div>
    </div>
  );
}
