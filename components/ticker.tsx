'use client';
// Scrolling live market strip under the public site menu.
import { useEffect, useRef, useState } from 'react';

type Tick = { s: string; p: number; c: number; dp: number };
const fmt = (n: number, dp: number) => n.toLocaleString('en-US', { minimumFractionDigits: dp, maximumFractionDigits: dp });

export function MarketTicker() {
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [flash, setFlash] = useState<Record<string, 'up' | 'down'>>({});
  const prev = useRef<Record<string, number>>({});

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
    <div className="tkbar" role="region" aria-label="Live market prices" title="Market prices from public quote feeds, may be delayed. Not financial advice.">
      <span className="tk-live"><i aria-hidden="true" />LIVE</span>
      <div className="tk-view">
        {ticks.length ? <div className="tk-track" style={{ animationDuration: `${Math.max(30, ticks.length * 4)}s` }}>{row('a')}{row('b', true)}</div>
          : <div className="tk-wait">Loading market prices…</div>}
      </div>
    </div>
  );
}
