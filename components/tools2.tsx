'use client';
// Forex market hours clock and currency converter for /tools.
import { useEffect, useMemo, useState } from 'react';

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
