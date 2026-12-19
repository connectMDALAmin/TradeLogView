// Forex and gold market holidays. Dates are checked on the official sources listed below; update HOLIDAYS_CHECKED when you recheck.
import { partsIn } from './sessions';

export const HOLIDAYS_CHECKED = '2026-12-19';
export const HOLIDAY_SOURCES: [string, string][] = [
  ['Federal Reserve: holidays observed (2026–2027)', 'https://www.federalreserve.gov/aboutthefed/k8.htm'],
  ['NYSE: holidays and trading hours', 'https://www.nyse.com/trade/hours-calendars'],
  ['GOV.UK: UK bank holidays', 'https://www.gov.uk/bank-holidays'],
  ['Japan Exchange Group: market holidays', 'https://www.jpx.co.jp/english/corporate/about-jpx/calendar/index.html'],
  ['CME Group: holiday and trading hours', 'https://www.cmegroup.com/trading-hours.html'],
  ['OANDA: forex holiday trading hours', 'https://www.oanda.com/us-en/trading/holiday-trading-hours/'],
  ['Admirals: festive season trading schedule 2026–2027', 'https://admiralmarkets.com/about-us/news/festive-season-trading-schedule-2026-2027'],
];

/** Days on which most forex brokers are closed all day (New York calendar date). The live clock warns on these days. */
export const CLOSED_DAYS: { date: string; name: string }[] = [
  { date: '2026-12-25', name: 'Christmas Day' },
  { date: '2027-01-01', name: "New Year's Day" },
];
/** Days with an early close at most brokers (New York calendar date). */
export const SHORT_DAYS: { date: string; name: string }[] = [
  { date: '2026-12-24', name: 'Christmas Eve' },
  { date: '2026-12-31', name: "New Year's Eve" },
];
const nyDate = (ms: number) => { const p = partsIn(ms, 'America/New_York'); return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`; };
/** Holiday notice for the New York calendar day of `ms`, if any. */
export function holidayOn(ms: number): { kind: 'closed' | 'short'; name: string } | null {
  const d = nyDate(ms), c = CLOSED_DAYS.find((x) => x.date === d); if (c) return { kind: 'closed', name: c.name };
  const s = SHORT_DAYS.find((x) => x.date === d); return s ? { kind: 'short', name: s.name } : null;
}

/** Christmas and New Year 2026–27, New York time. Broker times are examples from their own published schedules. */
export const FESTIVE: { date: [number, number, number]; day: string; forex: string; gold: string; markets: string }[] = [
  { date: [2026, 12, 24], day: 'Christmas Eve', forex: 'Early close. OANDA closes forex at 16:59 and Admirals at 16:00 New York time.', gold: 'Early close, earlier than forex: Admirals closes metals at 13:45 New York time; CME gold settles at 12:30.', markets: 'NYSE closes at 13:00 New York time.' },
  { date: [2026, 12, 25], day: 'Christmas Day', forex: 'Closed at most brokers (OANDA and Admirals both list it as closed).', gold: 'Closed.', markets: 'US, UK and most other markets closed.' },
  { date: [2026, 12, 28], day: 'UK Boxing Day holiday', forex: 'Open as normal from the Sunday 17:00 New York open, but London banks are closed, so liquidity is thin.', gold: 'Open; thin London trading.', markets: 'UK bank holiday (substitute for Boxing Day).' },
  { date: [2026, 12, 31], day: "New Year's Eve", forex: 'Early close. OANDA closes forex at 16:59 and Admirals at 16:00 New York time.', gold: 'Early close at most brokers (Admirals 16:00 New York time).', markets: 'Tokyo Stock Exchange closed.' },
  { date: [2027, 1, 1], day: "New Year's Day", forex: 'Closed at most brokers.', gold: 'Closed.', markets: 'US, UK and Japanese markets closed. Tokyo stays closed until Monday 4 January.' },
];

/** Main financial-centre holidays in 2027. */
export const HOLIDAYS_2027: { date: [number, number, number]; name: string; closed: string; effect: string }[] = [
  { date: [2027, 1, 1], name: "New Year's Day", closed: 'US, UK, Japan', effect: 'Most brokers closed all day.' },
  { date: [2027, 1, 18], name: 'Martin Luther King Jr. Day', closed: 'US', effect: 'Forex open with thin USD volume; gold and US index CFDs often stop early.' },
  { date: [2027, 2, 15], name: "Washington's Birthday (Presidents' Day)", closed: 'US', effect: 'Forex open, quieter New York session; shorter hours for gold and US indices at many brokers.' },
  { date: [2027, 3, 26], name: 'Good Friday', closed: 'US (NYSE), UK', effect: 'Very thin forex; many brokers close or shorten gold, index and stock CFDs.' },
  { date: [2027, 3, 29], name: 'Easter Monday', closed: 'UK', effect: 'Forex open; London quiet.' },
  { date: [2027, 4, 29], name: 'Showa Day (Golden Week starts)', closed: 'Japan', effect: 'Quieter Asian session for yen pairs.' },
  { date: [2027, 5, 3], name: 'Early May bank holiday; Constitution Day', closed: 'UK, Japan (3–5 May)', effect: 'Forex open; London and Tokyo quiet.' },
  { date: [2027, 5, 31], name: 'Memorial Day; Spring bank holiday', closed: 'US, UK', effect: 'London and New York both closed: one of the quietest weekdays of the year.' },
  { date: [2027, 6, 18], name: 'Juneteenth (observed)', closed: 'US (NYSE)', effect: 'Forex open; shorter hours for US indices at many brokers.' },
  { date: [2027, 7, 5], name: 'Independence Day (observed)', closed: 'US', effect: 'Forex open with thin USD volume; gold and US indices often stop early.' },
  { date: [2027, 8, 30], name: 'Summer bank holiday', closed: 'UK', effect: 'Forex open; London quiet.' },
  { date: [2027, 9, 6], name: 'Labor Day', closed: 'US', effect: 'Forex open with thin USD volume; gold and US indices often stop early.' },
  { date: [2027, 11, 25], name: 'Thanksgiving', closed: 'US (NYSE)', effect: 'Forex open, very quiet New York afternoon. NYSE also closes early (13:00) on Friday 26 November.' },
  { date: [2027, 12, 24], name: 'Christmas Day (observed)', closed: 'US (NYSE)', effect: 'Christmas Day falls on a Saturday. Brokers publish their 2027 holiday hours in December; expect a closed or short day.' },
  { date: [2027, 12, 27], name: 'Christmas and Boxing Day (substitute days)', closed: 'UK (27–28 Dec)', effect: 'Forex open; London closed two days, so liquidity stays thin.' },
  { date: [2027, 12, 31], name: 'Year-end market holiday', closed: 'Japan', effect: 'Tokyo closed; quiet last day of the year.' },
];
