'use client';
// Forex market hours clock and currency converter for /tools.
import { useEffect, useMemo, useState } from 'react';
import { SESSIONS, dayBars, fmtDur, partsIn, sessionStates, volume, weekendEdge, zonedToUtc } from '@/lib/sessions';

const ZONES = ['UTC', 'Europe/London', 'Europe/Berlin', 'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Sao_Paulo', 'Africa/Lagos', 'Africa/Johannesburg', 'Asia/Dubai',
  'Asia/Karachi', 'Asia/Kolkata', 'Asia/Dhaka', 'Asia/Bangkok', 'Asia/Jakarta', 'Asia/Singapore', 'Asia/Manila', 'Asia/Hong_Kong', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland'];
const two = (n: number) => String(n).padStart(2, '0');
const hm = (ms: number, tz: string) => { const p = partsIn(ms, tz); return `${two(p.h)}:${two(p.min)}`; };
const gmt = (ms: number, tz: string) => { const p = partsIn(ms, tz), off = Math.round((Date.UTC(p.y, p.m - 1, p.d, p.h, p.min) - Math.floor(ms / 60e3) * 60e3) / 60e3); const s = off >= 0 ? '+' : '−', a = Math.abs(off); return `GMT${s}${Math.floor(a / 60)}${a % 60 ? ':' + two(a % 60) : ''}`; };

export function MarketHours() {
  const [tz, setTz] = useState('UTC'), [now, setNow] = useState(() => Date.now()), [pick, setPick] = useState<number | null>(null);
  useEffect(() => { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; if (z) setTz(z); } catch { /* keep UTC */ } }, []);
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(h); }, []);
  const p = partsIn(now, tz), dayStart = zonedToUtc(p.y, p.m, p.d, 0, tz), dayEnd = zonedToUtc(p.y, p.m, p.d + 1, 0, tz);
  const at = pick === null ? now : dayStart + pick * 3600e3;
  const states = useMemo(() => sessionStates(at), [at]), vol = volume(states), wk = weekendEdge(at);
  const bars = useMemo(() => dayBars(dayStart, dayEnd), [dayStart, dayEnd]);
  const len = (dayEnd - dayStart) / 3600e3, nowX = ((now - dayStart) / 3600e3 / len) * 100, atX = ((at - dayStart) / 3600e3 / len) * 100;
  const ldn = bars.find((b) => b.s.id === 'london')!.segs, ny = bars.find((b) => b.s.id === 'newyork')!.segs;
  const overlap = ldn.flatMap((a) => ny.map((b) => ({ a: Math.max(a.a, b.a), b: Math.min(a.b, b.b) }))).filter((x) => x.b > x.a);
  const zones = ZONES.includes(tz) ? ZONES : [tz, ...ZONES];
  const dateLabel = new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long' }).format(new Date(at));

  return (<div className="mh">
    <div className="mhtop">
      <div><span className="mute small">Your time</span><b className="mhclock">{hm(at, tz)}</b><span className="mute small">{dateLabel} · {gmt(at, tz)}</span></div>
      <label className="cf mhtz"><span>Time zone</span><select value={tz} onChange={(e) => setTz(e.target.value)}>{zones.map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></label>
      <div className={'mhvol v' + vol.toLowerCase()}><span className="mute small">{pick === null ? 'Market activity now' : 'Activity at this time'}</span><b>{vol === 'Closed' ? 'Market closed' : vol + ' volume'}</b>
        <span className="small">{wk.closed ? `Weekend · opens in ${fmtDur(wk.at - at)}` : `Week closes in ${fmtDur(wk.at - at)}`}</span></div>
    </div>

    <div className="mhrows">{states.map(({ s, open, start, end, next }) => <div key={s.id} className={'mhrow' + (open ? ' on' : '')}>
      <i style={{ background: s.color }} /><b>{s.name}</b>
      <span className="mhtime">{hm(open ? start : next, tz)} – {hm(open ? end : end, tz)}</span>
      <span className={'mhpill' + (open ? ' on' : '')}>{open ? 'Open' : 'Closed'}</span>
      <span className="mute small mhnext">{open ? `closes in ${fmtDur(end - at)}` : `opens in ${fmtDur(next - at)}`}</span>
    </div>)}</div>

    <div className="mhtl" aria-label="Sessions across the day">
      <div className="mhaxis">{Array.from({ length: 25 }, (_, h) => h).filter((h) => h % 3 === 0).map((h) => <span key={h} className={h % 6 ? 'mhx' : ''} style={{ left: `${(h / len) * 100}%` }}>{two(h % 24)}:00</span>)}</div>
      {bars.map(({ s, segs }) => <div key={s.id} className="mhlane"><em>{s.name}</em><div>
        {segs.map((g, i) => <span key={i} className="mhbar" style={{ left: `${(g.a / len) * 100}%`, width: `${((g.b - g.a) / len) * 100}%`, background: s.color }} />)}
      </div></div>)}
      <div className="mhlane mhov"><em>Overlap</em><div>{overlap.map((g, i) => <span key={i} className="mhbar" style={{ left: `${(g.a / len) * 100}%`, width: `${((g.b - g.a) / len) * 100}%` }} title="London–New York overlap" />)}</div></div>
      {now >= dayStart && now < dayEnd && <span className="mhnow" style={{ left: `calc(var(--lane) + (100% - var(--lane)) * ${nowX / 100})` }} title="Now" />}
      {pick !== null && <span className="mhpick" style={{ left: `calc(var(--lane) + (100% - var(--lane)) * ${atX / 100})` }} />}
    </div>
    <div className="mhslide">
      <label className="cf"><span>Check another time today</span><input type="range" min={0} max={Math.max(0, len - 0.25)} step={0.25} value={pick ?? (now - dayStart) / 3600e3} onChange={(e) => setPick(+e.target.value)} /></label>
      {pick !== null && <button className="btn sm" onClick={() => setPick(null)}>Back to now</button>}
    </div>
    <p className="mute small mhnote">Sessions follow local business hours (Sydney 07–16, Tokyo 09–18, London 08–17, New York 08–17, each local time), Monday to Friday. The forex week runs Sunday 17:00 to Friday 17:00 New York time. Bank holidays are not shown.</p>
  </div>);
}

// ===== Currency converter (daily central-bank reference rates via frankfurter.dev) =====
const CCY: [string, string][] = [['USD', 'US dollar'], ['EUR', 'Euro'], ['GBP', 'British pound'], ['JPY', 'Japanese yen'], ['CHF', 'Swiss franc'], ['AUD', 'Australian dollar'], ['CAD', 'Canadian dollar'], ['NZD', 'New Zealand dollar'],
  ['CNY', 'Chinese yuan'], ['HKD', 'Hong Kong dollar'], ['SGD', 'Singapore dollar'], ['INR', 'Indian rupee'], ['IDR', 'Indonesian rupiah'], ['MYR', 'Malaysian ringgit'], ['PHP', 'Philippine peso'], ['THB', 'Thai baht'], ['KRW', 'South Korean won'],
  ['TRY', 'Turkish lira'], ['ZAR', 'South African rand'], ['MXN', 'Mexican peso'], ['BRL', 'Brazilian real'], ['SEK', 'Swedish krona'], ['NOK', 'Norwegian krone'], ['DKK', 'Danish krone'], ['PLN', 'Polish złoty'], ['CZK', 'Czech koruna'],
  ['HUF', 'Hungarian forint'], ['RON', 'Romanian leu'], ['ILS', 'Israeli shekel'], ['ISK', 'Icelandic króna']];
type Rates = { base: string; date: string; rates: Record<string, number>; at: number };

async function getRates(base: string): Promise<Rates> {
  const key = 'tlv.fx.' + base;
  try { const c = JSON.parse(localStorage.getItem(key) || 'null') as Rates | null; if (c && Date.now() - c.at < 6 * 3600e3) return c; } catch { /* ignore */ }
  const r = await fetch(`https://api.frankfurter.dev/v1/latest?base=${base}`); if (!r.ok) throw new Error('rates');
  const j = await r.json(); if (!j || typeof j.rates !== 'object') throw new Error('rates');
  const out: Rates = { base, date: String(j.date || ''), rates: { ...j.rates, [base]: 1 }, at: Date.now() };
  try { localStorage.setItem(key, JSON.stringify(out)); } catch { /* ignore */ }
  return out;
}
const fmtAmt = (n: number, c: string) => Number.isFinite(n) ? n.toLocaleString('en-US', { minimumFractionDigits: c === 'JPY' || c === 'KRW' || c === 'IDR' || c === 'HUF' || c === 'ISK' ? 0 : 2, maximumFractionDigits: c === 'JPY' || c === 'KRW' || c === 'IDR' || c === 'HUF' || c === 'ISK' ? 0 : 2 }) + ' ' + c : '–';
const fmtRate = (n: number) => !Number.isFinite(n) ? '–' : n >= 100 ? n.toFixed(2) : n >= 1 ? n.toFixed(4) : n.toPrecision(4);

export function CurrencyConverter() {
  const [amt, setAmt] = useState('1000'), [from, setFrom] = useState('USD'), [to, setTo] = useState('EUR');
  const [r, setR] = useState<Rates | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { let dead = false; setBusy(true); setErr(''); getRates(from).then((x) => { if (!dead) setR(x); }).catch(() => { if (!dead) setErr('Could not load exchange rates. Check your connection and try again.'); }).finally(() => { if (!dead) setBusy(false); }); return () => { dead = true; }; }, [from]);
  const a = parseFloat(amt.replace(',', '.')), rate = r && r.base === from ? r.rates[to] : NaN, out = a * rate;
  const sel = (v: string, set: (s: string) => void, label: string) => <select aria-label={label} value={v} onChange={(e) => set(e.target.value)}>{CCY.map(([c, n]) => <option key={c} value={c}>{c} – {n}</option>)}</select>;
  const date = r?.date ? new Date(r.date + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  return (<>
    <div className="calc"><div className="cform cconv">
      <label className="cf" style={{ gridColumn: '1/-1' }}><span>Amount</span><input type="number" inputMode="decimal" min="0" step="any" value={amt} onChange={(e) => setAmt(e.target.value)} /></label>
      <label className="cf"><span>From</span>{sel(from, setFrom, 'From currency')}</label>
      <button type="button" className="cswap" aria-label="Swap currencies" title="Swap" onClick={() => { setFrom(to); setTo(from); }}>⇄</button>
      <label className="cf"><span>To</span>{sel(to, setTo, 'To currency')}</label>
    </div>
      <div className="cres" aria-live="polite">
        {err ? <p className="mute">{err}</p> : !r || busy && !Number.isFinite(rate) ? <p className="mute">Loading rates…</p> : Number.isFinite(out) ? <>
          <span className="mute small">{fmtAmt(a, from)} =</span><b className="cmain">{fmtAmt(out, to)}</b>
          <dl><div><dt>1 {from}</dt><dd>{fmtRate(rate)} {to}</dd></div><div><dt>1 {to}</dt><dd>{fmtRate(1 / rate)} {from}</dd></div><div><dt>Rates date</dt><dd>{date}</dd></div></dl></> : <p className="mute">Enter an amount.</p>}
      </div>
    </div>
    {r && Number.isFinite(rate) && <div className="convtbl">
      {[[from, to, rate], [to, from, 1 / rate]].map(([x, y, k]) => <div key={x as string} className="cmpwrap"><table className="cmp"><thead><tr><th>{x}</th><th>{y}</th></tr></thead>
        <tbody>{[1, 5, 10, 50, 100, 500, 1000, 5000].map((n) => <tr key={n}><td>{n.toLocaleString('en-US')} {x}</td><td><b>{fmtAmt(n * (k as number), y as string)}</b></td></tr>)}</tbody></table></div>)}
    </div>}
    <p className="mute small">Daily reference rates from central banks via <a href="https://frankfurter.dev" target="_blank" rel="noopener noreferrer">Frankfurter</a>. Mid-market rates for information; your bank or broker’s rate will differ.</p>
  </>);
}
