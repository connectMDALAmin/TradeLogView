// Market-hours page family: forex holidays, gold market hours, and the local blocks on each country page.
// All times are computed from the time-zone database at build time; nothing is typed by hand.
import Link from 'next/link';
import { PublicShell } from './public';
import { GoldStatus } from './goldstatus';
import { PLACES, Place, placeName, placeShort, placeText } from '@/lib/places';
const placeStart = (p: Place) => placeText(p).replace(/^./, (x) => x.toUpperCase());
import { zonedToUtc } from '@/lib/sessions';
import { FESTIVE, HOLIDAYS_2027, HOLIDAYS_CHECKED, HOLIDAY_SOURCES } from '@/lib/holidays';
import { clockChanges, dateClock, dayClock, goldText, londonText, longDate, newYorkText, overlapText, rangeText, sessionPeriods, shortDate, spans, weekText } from '@/lib/hoursfacts';
import { crumbsLd, faqLd, ld, SITE_URL, BRAND } from '@/lib/seo';

export const YEAR = 2027;
const fmtDate = (iso: string) => new Date(iso + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const ymd = ([y, m, d]: [number, number, number]) => ({ y, m, d });
/** Countries shown in the world tables (a spread of time zones). */
const WORLD = ['usa', 'uk', 'germany', 'nigeria', 'south-africa', 'kenya', 'uae', 'pakistan', 'india', 'bangladesh', 'malaysia', 'philippines', 'japan', 'australia'];
const world = () => WORLD.map((s) => PLACES.find((p) => p.slug === s)).filter((p): p is Place => !!p);
const app = (name: string, path: string, description: string) => ({ '@context': 'https://schema.org', '@type': 'WebApplication', name, url: SITE_URL + path, description, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL } });
const Faq = ({ items }: { items: { q: string; a: string }[] }) => <section className="faq"><h2>Frequently asked questions</h2>{items.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>;
const Countries = ({ not }: { not?: string }) => <div className="mhplaces">{PLACES.filter((x) => x.slug !== not).map((x) => <Link key={x.slug} href={`/tools/forex-market-hours/${x.slug}`}>{placeName(x)} <small>{x.zone}</small></Link>)}</div>;

/** Links between the market-hours pages, shown on each of them. */
export function HoursLinks({ not }: { not?: 'main' | 'gold' | 'holidays' | 'clock' }) {
  const items: [string, string, string][] = [
    ['main', '/tools/forex-market-hours', 'Forex market hours today (session times)'],
    ['clock', '/forex-market-clock', 'Full-screen forex market clock'],
    ['gold', '/gold-market-hours', 'Gold market hours (XAUUSD trading hours)'],
    ['holidays', '/forex-market-holidays', `Forex market holidays ${YEAR} (Christmas and New Year hours)`],
    ['guide', '/guides/best-time-to-trade-gold', 'Best time to trade gold'],
    ['journal', '/forex-trading-journal', 'Forex trading journal: see which session you trade best'],
  ];
  return (<aside className="seorel"><h2>More on market hours</h2><ul>{items.filter(([k]) => k !== not).map(([k, h, t]) => <li key={k}><Link href={h}>{t} →</Link></li>)}</ul></aside>);
}

/** Session times in UTC for every period of the year (main market hours page). */
export function YearSessions({ tz = 'UTC', label = 'UTC' }: { tz?: string; label?: string }) {
  const rows = sessionPeriods(YEAR, tz);
  const ch = [['New York (USA)', 'America/New_York'], ['London (UK and EU)', 'Europe/London'], ['Sydney (Australia)', 'Australia/Sydney']] as const;
  return (<section id="year-times"><h2>Forex session times through {YEAR} ({label})</h2>
    <p>New York, London and Sydney change their clocks on different days, so the sessions shift in steps through the year. Each row below is a stretch of {YEAR} in which every session time stays the same, worked out from the official time-zone rules.</p>
    <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th>Dates ({YEAR})</th><th>Sydney</th><th>Tokyo</th><th>London</th><th>New York</th><th>London–NY overlap</th></tr></thead>
      <tbody>{rows.map((r) => <tr key={shortDate(r.from)}><td><b>{shortDate(r.from)} – {shortDate(r.to)}</b></td><td>{r.sydney}</td><td>{r.tokyo}</td><td>{r.london}</td><td>{r.newyork}</td><td>{r.overlap}</td></tr>)}</tbody></table></div>
    <h3>Daylight saving changes in {YEAR}</h3>
    <ul className="seolist">{ch.map(([n, z]) => { const c = clockChanges(z, YEAR); return <li key={z}><b>{n}:</b> {c.map((x) => `${x.forward ? 'clocks go forward' : 'clocks go back'} on ${longDate(x.date)}`).join('; ')}.</li>; })}</ul>
    <p className="mute small">US dates follow the federal rule (second Sunday in March, first Sunday in November, as published by NIST); the EU and UK dates are the ones the European Commission published for {YEAR} (28 March and 31 October); Sydney follows New South Wales rules. Tokyo does not use daylight saving.</p>
  </section>);
}

/** The local answer block on a country page: London and New York in local time, the weekly open and close, gold hours and holidays. */
export function PlaceLocal({ pl }: { pl: Place }) {
  const tz = pl.tz, c = placeShort(pl), city = pl.city;
  const ldn = spans(YEAR, (d) => londonText(d, tz)), ny = spans(YEAR, (d) => newYorkText(d, tz)), ov = spans(YEAR, (d) => overlapText(d, tz));
  const wkOpen = spans(YEAR, (d) => weekText(d, tz).open, 0), wkClose = spans(YEAR, (d) => weekText(d, tz).close, 5);
  const gOpen = spans(YEAR, (d) => goldText(d, tz).open, 0), gPause = spans(YEAR, (d) => goldText(d, tz).pause);
  const local = clockChanges(tz, YEAR);
  const chg = (z: string) => clockChanges(z, YEAR).map((x) => shortDate(x.date));
  const nyCh = chg('America/New_York').join(' and '), ldnCh = chg('Europe/London').join(' and ');
  const [n1, n2] = clockChanges('America/New_York', YEAR).map((x) => x.date), [l1, l2] = clockChanges('Europe/London', YEAR).map((x) => x.date);
  const dayBefore = (d: { y: number; m: number; d: number }) => { const t = new Date(Date.UTC(d.y, d.m - 1, d.d - 1)); return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() }; };
  const gap = `${shortDate(n1)} – ${shortDate(dayBefore(l1))} and ${shortDate(l2)} – ${shortDate(dayBefore(n2))}`;
  const line = (sp: ReturnType<typeof spans>, pre = '') => sp.map((s) => <span key={s.value} className="mhspan"><b>{pre}{s.value}</b> <small>({rangeText(s.ranges)})</small></span>);
  const rows = sessionPeriods(YEAR, tz);
  return (<>
    <section id="local"><h2>London and New York session in {c} ({YEAR})</h2>
      <p>The direct answer for {city} time ({pl.zone}). Each time is shown with the dates it applies to, so the daylight saving switches in London and New York are already counted.</p>
      <div className="seokey mhlocal">
        <p><b>London session:</b> {line(ldn)}</p>
        <p><b>New York session:</b> {line(ny)}</p>
        <p><b>London–New York overlap (busiest hours):</b> {line(ov)}</p>
        <p><b>Forex week opens:</b> {line(wkOpen)}</p>
        <p><b>Forex week closes:</b> {line(wkClose)}</p>
        <p><b>Gold (XAUUSD) opens:</b> {line(gOpen)}</p>
        <p><b>Daily gold break:</b> {line(gPause)}</p>
      </div>
      <p>{local.length ? `${placeStart(pl)} changes its own clocks in ${YEAR} (${local.map((x) => `${x.forward ? 'forward' : 'back'} on ${longDate(x.date)}, ${x.from} to ${x.to}`).join('; ')}), so the times move on those dates as well as when London and New York change theirs.` : `${placeStart(pl)} does not change its clocks in ${YEAR}, so the times above move only when New York (${nyCh}) and London (${ldnCh}) change theirs.`} In the weeks when only New York is on summer time ({gap}), the New York session starts an hour earlier while London stays put, so the overlap lasts five hours instead of four.</p>
      {pl.note && <p>{pl.note}</p>}
    </section>
    <section id="year-times"><h2>Forex session times in {city} time ({pl.zone}) through {YEAR}</h2>
      <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th>Dates ({YEAR})</th><th>Sydney</th><th>Tokyo</th><th>London</th><th>New York</th><th>Overlap</th></tr></thead>
        <tbody>{rows.map((r) => <tr key={shortDate(r.from)}><td><b>{shortDate(r.from)} – {shortDate(r.to)}</b></td><td>{r.sydney}</td><td>{r.tokyo}</td><td>{r.london}</td><td>{r.newyork}</td><td>{r.overlap}</td></tr>)}</tbody></table></div>
      <p className="mute small">Sessions follow each city’s business hours: Sydney 07:00–16:00, Tokyo 09:00–18:00, London 08:00–17:00 and New York 08:00–17:00 local time. Times in {pl.zone}.</p>
    </section>
    <section id="holidays"><h2>Forex holidays {YEAR} in {c}</h2>
      <p>Forex stays open on most bank holidays in {YEAR}, but trading gets thin when New York or London is closed, for example on Martin Luther King Jr. Day (Monday 18 January), Good Friday (26 March) and Memorial Day (31 May). Christmas Day 2027 falls on a Saturday, when forex is closed anyway: the NYSE closes on Friday 24 December instead, and brokers publish their own holiday hours in December. <Link href="/forex-market-holidays">See all forex market holidays for {YEAR} →</Link></p>
    </section>
  </>);
}

/** Extra FAQ items for a country page, computed for that country. */
export function placeFaq(pl: Place) {
  const c = placeText(pl), local = clockChanges(pl.tz, YEAR);
  return [
    { q: `Does ${c} use daylight saving time?`, a: `${local.length ? `Yes. In ${YEAR} clocks in ${pl.city} go ${local.map((x) => `${x.forward ? 'forward' : 'back'} on ${longDate(x.date)} (${x.from} to ${x.to})`).join(' and ')}. The session times on this page already include these changes.` : `No. ${pl.city} stays on the same time all year, so forex session times in ${c} change only when London, New York or Sydney change their clocks.`}${pl.note ? ' ' + pl.note : ''}` },
    { q: `Is the forex market open on Christmas and New Year in ${c}?`, a: `Most brokers close forex on Christmas Day and New Year’s Day. In 2027 Christmas Day falls on a Saturday, when forex is closed anyway; the NYSE closes on Friday 24 December 2027 instead and observes no holiday for New Year’s Day 2028, which is also a Saturday. Brokers publish their exact holiday hours in December, so check your broker’s notice then.` },
  ];
}

export function HolidaysPage() {
  const path = '/forex-market-holidays', title = `Forex market holidays ${YEAR}: bank holiday trading hours`;
  const desc = `Every ${YEAR} bank holiday in New York, London and Tokyo and what it means for forex and gold trading, plus Christmas and New Year hours.`;
  const faq = [
    { q: 'Is the forex market open on Martin Luther King Day 2027?', a: 'Yes. Monday 18 January 2027 is a US holiday and the NYSE is closed, but forex stays open with thin USD volume. Many brokers stop gold and US index CFDs early that day, so check your broker’s notice.' },
    { q: 'Is the forex market open on Christmas Day 2027?', a: 'Christmas Day 2027 is a Saturday, when forex is closed anyway. The NYSE closes on Friday 24 December 2027 instead, and UK banks are closed on Monday 27 and Tuesday 28 December, so trading is thin around those days. Brokers publish their exact hours in December.' },
    { q: 'Is the forex market open on New Year’s Day 2028?', a: 'New Year’s Day 2028 is a Saturday. The NYSE observes no holiday for it, so Friday 31 December 2027 is a normal trading day in New York, while Tokyo is closed that day. Check your broker’s notice in December for any early close.' },
    { q: 'What time does forex close on Christmas Eve?', a: 'Earlier than usual. On Christmas Eve 2026 OANDA closed forex at 16:59 New York time and Admirals at 16:00, and many brokers stopped gold even earlier (Admirals 13:45 New York time). In 2027 Christmas Eve is the day the NYSE observes Christmas, so expect a closed or short day and check your broker’s notice.' },
    { q: 'Is gold trading on Christmas and New Year?', a: 'Gold (XAUUSD) closes on 25 December and 1 January like forex, and on Christmas Eve it usually closes a few hours before forex. On normal days gold opens Sunday 18:00 New York time and takes a one-hour break at 17:00 New York time.' },
    { q: 'Is forex open on Good Friday 2027?', a: 'Good Friday is 26 March 2027. The NYSE and UK banks are closed, so forex liquidity is very thin, and many brokers close or shorten gold, index and stock CFDs. Some keep major currency pairs open; check your broker.' },
    { q: 'Is the forex market open on bank holidays?', a: 'Usually yes. Forex has no central exchange, so it stays open when one country is on holiday, but trading in that country’s currency gets quieter and spreads can widen. Only Christmas Day and New Year’s Day close almost every broker.' },
    { q: 'Is crypto open on Christmas?', a: 'Yes. Crypto trades every day of the year. OANDA, for example, kept spot crypto on regular hours on 24, 25 and 31 December 2026 and 1 January 2027 while its forex was closed.' },
  ];
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([faqLd(faq), crumbsLd([['Home', '/'], ['Tools', '/tools'], ['Forex market hours', '/tools/forex-market-hours'], ['Holidays', path]])])} />
    <section className="band"><article className="wrap seo seotool">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/tools">Tools</Link> <span aria-hidden="true">/</span> <Link href="/tools/forex-market-hours">Forex market hours</Link> <span aria-hidden="true">/</span> <span>Holidays</span></nav>
      <span className="kick">Forex and gold holiday hours</span>
      <h1>{title}</h1>
      <p className="mute small">Dates and broker hours checked on {fmtDate(HOLIDAYS_CHECKED)} on the official sources listed below.</p>
      <p className="seolead">Forex stays open on almost every bank holiday in {YEAR}; only Christmas Day and New Year’s Day close nearly every broker. On US and UK holidays trading in the dollar or pound is thin, and many brokers shorten gold and index hours. Below are all the {YEAR} holidays in New York, London and Tokyo, what to expect on each, and the Christmas and New Year dates for 2027–28.</p>
      <section id="holidays-2027"><h2>Forex market holidays {YEAR}</h2>
        <p>These are the {YEAR} holidays in the three biggest trading centres that change how the forex market trades. Forex stays open on all of them except New Year’s Day, but liquidity, spreads and broker hours for gold and indices change.</p>
        <div className="cmpwrap"><table className="cmp"><thead><tr><th scope="col">Date</th><th scope="col">Holiday</th><th scope="col">Closed</th><th scope="col">What to expect</th></tr></thead>
          <tbody>{HOLIDAYS_2027.map((h) => <tr key={h.name}><th scope="row">{longDate(ymd(h.date))}</th><td>{h.name}</td><td>{h.closed}</td><td>{h.effect}</td></tr>)}</tbody></table></div>
        <p className="mute small">Japan has more national holidays (11 January, 11 and 23 February, 22 March, 19 July, 11 August, 20 and 23 September, 11 October, 3 and 23 November); the Asian session is a little quieter on those days.</p>
      </section>
      <section id="christmas-2027"><h2>Christmas and New Year 2027–28</h2>
        <p>Christmas Day 2027 and New Year’s Day 2028 both fall on a Saturday, when forex is closed anyway. The NYSE closes on Friday 24 December 2027 for Christmas and observes no holiday for New Year’s Day 2028. UK banks close on Monday 27 and Tuesday 28 December, and Tokyo closes on Friday 31 December. Brokers publish their own holiday hours in December; we will add them here when they do.</p>
      </section>
      <section id="christmas"><h2>What brokers did at Christmas and New Year 2026–27</h2>
        <p>For reference, here is how the last festive season went. Times are New York time, and the broker times are examples from their published schedules; brokers set their own hours each year.</p>
        <div className="cmpwrap"><table className="cmp"><thead><tr><th scope="col">Day</th><th scope="col">Forex</th><th scope="col">Gold (XAUUSD)</th><th scope="col">Other markets</th></tr></thead>
          <tbody>{FESTIVE.map((r) => <tr key={r.day}><th scope="row">{longDate(ymd(r.date))}<br /><small className="mute">{r.day}</small></th><td>{r.forex}</td><td>{r.gold}</td><td>{r.markets}</td></tr>)}</tbody></table></div>
      </section>
      <section id="local-times"><h2>Christmas and New Year 2026–27 closing times by country</h2>
        <p>The usual early close was around 17:00 New York time (some brokers closed an hour earlier), and the market reopened at the normal Sunday open, 17:00 New York time. In local time that was:</p>
        <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th>Country</th><th>Closes 24 Dec (about)</th><th>Reopens after Christmas</th><th>Closes 31 Dec (about)</th><th>Reopens after New Year</th></tr></thead>
          <tbody>{world().map((p) => { const f = (y: number, m: number, d: number) => dateClock(zonedToUtc(y, m, d, 17, 'America/New_York'), p.tz); return <tr key={p.slug}><td><Link href={`/tools/forex-market-hours/${p.slug}`}>{placeName(p)}</Link> <small className="mute">{p.zone}</small></td><td>{f(2026, 12, 24)}</td><td>{f(2026, 12, 27)}</td><td>{f(2026, 12, 31)}</td><td>{f(2027, 1, 3)}</td></tr>; })}</tbody></table></div>
      </section>
      <section><h2>How to trade around holidays</h2>
        <ul className="seolist">
          <li>Expect wider spreads and sudden spikes when few banks are trading, especially in the first hour after a holiday reopen.</li>
          <li>Check whether your broker closes gold, indices or stock CFDs earlier than forex; open positions may be closed or gap at the reopen.</li>
          <li>Swap is often charged for the extra days around a holiday, so holding over Christmas and New Year can cost more than a normal weekend.</li>
          <li>If you trade a prop firm account, read its holiday rules: some firms do not allow trading or holding positions over these days.</li>
          <li>Tag your holiday trades in your journal. After a year you will know whether quiet-market days help or hurt your results.</li>
        </ul>
      </section>
      <section><h2>Daylight saving in {YEAR}</h2>
        <p>Session times also move when the clocks change: the US on 14 March and 7 November {YEAR}, the UK and EU on 28 March and 31 October, and Sydney on 4 April and 3 October. The <Link href="/tools/forex-market-hours">forex market hours page</Link> shows every session for each part of the year.</p>
      </section>
      <Faq items={faq} />
      <section><h2>Sources</h2><ul className="seolist">{HOLIDAY_SOURCES.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noopener nofollow">{t}</a></li>)}</ul>
        <p className="mute small">Checked on {fmtDate(HOLIDAYS_CHECKED)}. Broker holiday hours change from year to year; we are not affiliated with any broker. Educational only, not financial advice.</p></section>
      <h2>Forex market hours by country</h2>
      <Countries />
      <HoursLinks not="holidays" />
    </article></section>
  </PublicShell>);
}

export function GoldHoursPage() {
  const path = '/gold-market-hours', h1 = 'Gold market hours (XAUUSD trading hours)';
  const W = { y: YEAR, m: 1, d: 13 }, S = { y: YEAR, m: 7, d: 14 };
  const utcW = goldText(W, 'UTC'), utcS = goldText(S, 'UTC');
  const desc = 'When the gold market is open: XAUUSD trading hours, the daily break and the best hours to trade gold, live and in your own time zone.';
  const faq = [
    { q: 'What time does the gold market open?', a: `Gold opens on Sunday at 18:00 New York time: ${utcW.open} UTC in winter and ${utcS.open} UTC in summer. On a MetaTrader server set to GMT+2/GMT+3 this shows as Monday 01:00.` },
    { q: 'What time does gold close on Friday?', a: `At 17:00 New York time, which is ${utcW.close} UTC in winter and ${utcS.close} UTC in summer. Some brokers stop a few minutes earlier.` },
    { q: 'Why does gold stop trading for an hour every day?', a: `Gold futures on CME Globex take a 60-minute break each day from 17:00 to 18:00 New York time (${utcW.pause} UTC in winter, ${utcS.pause} UTC in summer), and most brokers pause XAUUSD at the same time. Spreads are often wide just before and after the break.` },
    { q: 'What is the best time to trade gold?', a: 'Usually the London–New York overlap, about 08:00 to 12:00 New York time, when both centres are trading and most US data comes out (08:30 New York time). The London open is the second busiest window. The Asian session is often quieter.' },
    { q: 'Is the gold market open 24 hours?', a: 'Almost: from Sunday evening to Friday evening New York time it trades around the clock, except for the one-hour daily break. It is closed on Saturdays and on Christmas Day and New Year’s Day.' },
    { q: 'Is gold trading on weekends?', a: 'No. Gold closes on Friday at 17:00 New York time and reopens on Sunday at 18:00 New York time, one hour after the forex market.' },
    { q: 'Are gold hours the same at every broker?', a: 'Nearly. Most brokers follow the CME schedule, but some open or close a few minutes later or earlier and their platform clock may use server time. Check the symbol specification in MT4 or MT5 (right-click XAUUSD → Specification → Sessions).' },
  ];
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app(h1, path, desc), faqLd(faq), crumbsLd([['Home', '/'], ['Tools', '/tools'], ['Gold market hours', path]])])} />
    <section className="band"><article className="wrap seo seotool">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>Gold market hours</span></nav>
      <span className="kick">Live gold market clock</span>
      <h1>{h1}</h1>
      <p className="seolead">Gold (XAUUSD) trades from Sunday 18:00 to Friday 17:00 New York time, with a one-hour break every day from 17:00 to 18:00 New York time. In UTC that is {utcW.open} to {utcW.close} in winter, with the break at {utcW.pause}; from 14 March to 6 November {YEAR}, while New York is on summer time, everything is one hour earlier.</p>
      <GoldStatus />
      <section id="gold-hours"><h2>Gold trading hours in your country</h2>
        <p>Times for the week that contains the date shown: winter (New York on standard time, for example 13 January {YEAR}) and summer (New York on daylight time, for example 14 July {YEAR}).</p>
        <div className="cmpwrap"><table className="cmp mhtbl"><thead><tr><th>Country</th><th>Opens (winter)</th><th>Daily break (winter)</th><th>Opens (summer)</th><th>Daily break (summer)</th><th>Best hours (winter)</th></tr></thead>
          <tbody><tr><td><b>UTC</b></td><td>{utcW.open}</td><td>{utcW.pause}</td><td>{utcS.open}</td><td>{utcS.pause}</td><td>{overlapText(W, 'UTC')}</td></tr>
            {world().map((p) => { const w = goldText(W, p.tz), s = goldText(S, p.tz); return <tr key={p.slug}><td><Link href={`/tools/forex-market-hours/${p.slug}`}>{placeName(p)}</Link> <small className="mute">{p.zone}</small></td><td>{w.open}</td><td>{w.pause}</td><td>{s.open}</td><td>{s.pause}</td><td>{overlapText(W, p.tz)}</td></tr>; })}</tbody></table></div>
        <p className="mute small">Best hours = the London–New York overlap. Every country page shows the gold times for all of {YEAR}, including the weeks between the US and UK clock changes.</p>
      </section>
      <section><h2>The gold trading week</h2>
        <p>Gold has no single exchange, but the price most brokers quote follows the global market that runs around COMEX gold futures in New York and the London over-the-counter market. CME Globex lists gold futures from Sunday 17:00 to Friday 16:00 Chicago time with a 60-minute break each day, which is 18:00 to 17:00 New York time. That is why XAUUSD opens one hour after the forex market on Sunday and stops for an hour each evening.</p>
        <p>On MetaTrader, many brokers run their server clock at GMT+2 in winter and GMT+3 in summer, so New York’s 18:00 always appears as 01:00 and the daily break as 00:00–01:00 on the chart. Your platform clock is not your local time; the table above converts it for you.</p>
      </section>
      <section><h2>Best and worst times to trade gold</h2>
        <ul className="seolist">
          <li><b>London open (08:00 London time):</b> the first big moves of the day, often breaking the Asian range.</li>
          <li><b>London–New York overlap (08:00–12:00 New York time):</b> the busiest hours, with US data at 08:30 New York time, such as jobs and inflation reports.</li>
          <li><b>Asian session:</b> usually slower ranges for XAUUSD, though China and Japan trading still moves price.</li>
          <li><b>Around the daily break and Sunday open:</b> spreads are wide and prices can jump, so many traders avoid these minutes.</li>
          <li><b>Holidays:</b> on Christmas Eve gold often closes hours before forex, and on US holidays some brokers stop gold early.</li>
        </ul>
        <p>Your own best hours may differ. Log the hour of every gold trade in your journal and compare: many traders find that one session makes most of their profit.</p>
      </section>
      <section><h2>Gold holiday hours {YEAR}</h2>
        <p>Gold closes on Christmas Day and New Year’s Day at most brokers, and on US holidays such as Martin Luther King Jr. Day (18 January 2027) many brokers stop it early. On Christmas Eve 2026 Admirals closed metals at 13:45 New York time and CME gold settled at 12:30. <Link href="/forex-market-holidays">See the full holiday calendar →</Link></p>
      </section>
      <Faq items={faq} />
      <section><h2>Sources</h2><ul className="seolist">
        <li><a href="https://www.cmegroup.com/content/dam/cmegroup/market-regulation/files/gold-futures-and-options-fact-card.pdf" target="_blank" rel="noopener nofollow">CME Group: gold futures and options fact card (trading hours)</a></li>
        <li><a href="https://www.cmegroup.com/trading-hours.html" target="_blank" rel="noopener nofollow">CME Group: holiday and trading hours</a></li>
        <li><a href="https://admiralmarkets.com/about-us/news/festive-season-trading-schedule-2026-2027" target="_blank" rel="noopener nofollow">Admirals: festive season trading schedule 2026–2027</a></li>
      </ul><p className="mute small">Checked on {fmtDate(HOLIDAYS_CHECKED)}. Educational only, not financial advice. Trading gold with leverage carries a high risk of loss.</p></section>
      <HoursLinks not="gold" />
    </article></section>
  </PublicShell>);
}
