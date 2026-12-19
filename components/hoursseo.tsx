// Server-rendered forex session tables (plain HTML for search engines), in UTC or a given time zone.
import Link from 'next/link';
import { SESSIONS, partsIn, zonedToUtc, gmtLabel } from '@/lib/sessions';
import { PLACES, Place } from '@/lib/places';

// Reference Wednesdays: northern winter and northern summer.
const WIN = { y: 2027, m: 1, d: 13 }, SUM = { y: 2027, m: 7, d: 14 };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const two = (n: number) => String(n).padStart(2, '0');
function at(ms: number, tz: string, ref?: number) {
  const p = partsIn(ms, tz); let tag = '';
  if (ref !== undefined) { const r = partsIn(ref, tz), diff = Math.round((Date.UTC(p.y, p.m - 1, p.d) - Date.UTC(r.y, r.m - 1, r.d)) / 864e5); if (diff) tag = diff > 0 ? ' (+1 day)' : ' (previous day)'; }
  return `${two(p.h)}:${two(p.min)}${tag}`;
}
function sessionRows(tz: string) {
  return SESSIONS.map((s) => {
    const row = [WIN, SUM].map((d) => { const o = zonedToUtc(d.y, d.m, d.d, s.open, s.tz), c = zonedToUtc(d.y, d.m, d.d, s.close, s.tz); return `${at(o, tz)} – ${at(c, tz, o)}`; });
    return { s, win: row[0], sum: row[1] };
  });
}
function overlap(tz: string, d: { y: number; m: number; d: number }) {
  const a = zonedToUtc(d.y, d.m, d.d, 8, 'America/New_York'), b = zonedToUtc(d.y, d.m, d.d, 17, 'Europe/London');
  return `${at(a, tz)} – ${at(b, tz, a)}`;
}
function weekly(tz: string, d: { y: number; m: number; d: number }) {
  const wd = new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay(), sun = zonedToUtc(d.y, d.m, d.d - wd, 17, 'America/New_York'), fri = zonedToUtc(d.y, d.m, d.d - wd + 5, 17, 'America/New_York');
  const f = (ms: number) => `${DAYS[partsIn(ms, tz).wd]} ${at(ms, tz)}`;
  return { open: f(sun), close: f(fri) };
}

export function HoursTables({ place }: { place?: Place }) {
  const tz = place?.tz || 'UTC', name = place ? `${place.city} time (${place.zone})` : 'UTC';
  const rows = sessionRows(tz), ww = weekly(tz, WIN), ws = weekly(tz, SUM);
  const winOff = gmtLabel(zonedToUtc(WIN.y, WIN.m, WIN.d, 12, 'UTC'), tz), sumOff = gmtLabel(zonedToUtc(SUM.y, SUM.m, SUM.d, 12, 'UTC'), tz);
  return (<>
    <section id="session-times"><h2>Forex session times in {name}</h2>
      <p>Each session follows its city’s business hours. London, New York and Sydney change their clocks on different dates, so the times below are shown for northern winter (about November to March) and northern summer (about April to October).{place && winOff !== sumOff ? ` ${place.country} itself also changes its clocks (${winOff} in January, ${sumOff} in July).` : ''}</p>
      <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th>Session</th><th>Local hours</th><th>Winter ({name})</th><th>Summer ({name})</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={r.s.id}><td><b><i className="mhdot" style={{ background: r.s.color }} />{r.s.name}</b></td><td>{two(r.s.open)}:00 – {two(r.s.close)}:00</td><td>{r.win}</td><td>{r.sum}</td></tr>)}
          <tr className="pivrow"><td><b>London–New York overlap</b></td><td>busiest hours</td><td>{overlap(tz, WIN)}</td><td>{overlap(tz, SUM)}</td></tr></tbody></table></div>
    </section>
    <section id="weekly-open"><h2>When the forex market opens and closes{place ? ` in ${place.country}` : ''}</h2>
      <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th /><th>Winter</th><th>Summer</th></tr></thead>
        <tbody><tr><td><b>Week opens</b></td><td>{ww.open}</td><td>{ws.open}</td></tr><tr><td><b>Week closes</b></td><td>{ww.close}</td><td>{ws.close}</td></tr></tbody></table></div>
      <p>The forex week runs from Sunday 17:00 to Friday 17:00 New York time. Some brokers open a few minutes later and close a few minutes earlier, and spreads are often wide in the first hour after the open.</p>
    </section>
    {!place && <section id="time-zones"><h2>Forex market hours in popular time zones</h2>
      <p>The busiest window of the day, the London–New York overlap, falls at very different local times around the world. Open a country for its full session table.</p>
      <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th>Country</th><th>Time zone</th><th>Overlap (winter)</th><th>Overlap (summer)</th><th>Week opens (winter)</th></tr></thead>
        <tbody>{PLACES.map((pl) => <tr key={pl.slug}><td><Link href={`/tools/forex-market-hours/${pl.slug}`}>{pl.country.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase())}</Link></td><td>{pl.zone}</td><td>{overlap(pl.tz, WIN)}</td><td>{overlap(pl.tz, SUM)}</td><td>{weekly(pl.tz, WIN).open}</td></tr>)}</tbody></table></div>
    </section>}
  </>);
}

/** Text facts for a country page (used for its intro and FAQ). */
/** Gold (XAUUSD) at most brokers: opens Sunday 18:00 New York time and pauses daily 17:00–18:00 New York time. */
function gold(tz: string, d: { y: number; m: number; d: number }) {
  const wd = new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay(), sun = zonedToUtc(d.y, d.m, d.d - wd, 18, 'America/New_York');
  const a = zonedToUtc(d.y, d.m, d.d, 17, 'America/New_York'), b = zonedToUtc(d.y, d.m, d.d, 18, 'America/New_York');
  return { open: `${DAYS[partsIn(sun, tz).wd]} ${at(sun, tz)}`, pause: `${at(a, tz)} – ${at(b, tz, a)}` };
}
export function placeFacts(pl: Place) {
  const w = weekly(pl.tz, WIN), s = weekly(pl.tz, SUM), gw = gold(pl.tz, WIN), gs = gold(pl.tz, SUM);
  return { overlapWin: overlap(pl.tz, WIN), overlapSum: overlap(pl.tz, SUM), openWin: w.open, openSum: s.open, closeWin: w.close, closeSum: s.close, rows: sessionRows(pl.tz),
    goldOpenWin: gw.open, goldOpenSum: gs.open, goldPauseWin: gw.pause, goldPauseSum: gs.pause };
}
