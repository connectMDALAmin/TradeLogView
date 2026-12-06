// AI weekly / monthly report. All numbers are worked out here in code; the model only explains them and suggests
// what to do next, so it cannot invent statistics. Only aggregated numbers are sent, never names or account details.
import { Trade, byClose, groupBy, holdMin, stats } from './stats';

export type Period = 'week' | 'month';
const DAY = 86_400_000;
const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : 0);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** [from, to) of the period ending at `now`: the last 7 days or the last 30 days, and the same length before it. */
export function periodRange(p: Period, now: number) {
  const len = (p === 'week' ? 7 : 30) * DAY;
  return { from: now - len, to: now, prevFrom: now - 2 * len };
}
const inRange = (t: Trade, a: number, b: number) => { const ms = Date.parse(t.closeTime); return ms >= a && ms < b; };

function sum(ts: Trade[]) {
  const s = stats(ts);
  return { trades: s.n, net: r2(s.net), winRate: r2(s.wr), profitFactor: Number.isFinite(s.pf) ? r2(s.pf) : null, avgWin: r2(s.avgW), avgLoss: r2(s.avgL), winLossRatio: Number.isFinite(s.rr) ? r2(s.rr) : null, maxDrawdown: r2(s.dd), fees: r2(s.fees), greenDays: s.dayN ? `${Math.round(s.dayWr * 100)}% of ${s.dayN}` : '0' };
}
const groups = (ts: Trade[], fn: (t: Trade) => string | string[] | undefined | null, n = 6) =>
  groupBy(ts, fn).sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, n).map((g) => ({ name: g.label, trades: g.n, winRate: r2(g.w / Math.max(1, g.n)), net: r2(g.net) }));

export type ReportFacts = ReturnType<typeof reportFacts>;
export function reportFacts(all: Trade[], p: Period, now: number, acct = '') {
  const pool = all.filter((t) => !acct || t.account === acct);
  const { from, to, prevFrom } = periodRange(p, now);
  const cur = pool.filter((t) => inRange(t, from, to)).sort(byClose), prev = pool.filter((t) => inRange(t, prevFrom, from));
  // How the trader does right after a loss (revenge trading shows up here).
  let afterLossN = 0, afterLossW = 0;
  for (let i = 1; i < cur.length; i++) if (cur[i - 1].pnl < 0) { afterLossN++; if (cur[i].pnl > 0) afterLossW++; }
  const dayCount: Record<string, number> = {};
  cur.forEach((t) => { const d = t.closeTime.slice(0, 10); dayCount[d] = (dayCount[d] || 0) + 1; });
  const busiest = Object.entries(dayCount).sort((a, b) => b[1] - a[1])[0];
  const winners = cur.filter((t) => t.pnl > 0), losers = cur.filter((t) => t.pnl < 0);
  const avgHold = (ts: Trade[]) => (ts.length ? Math.round(ts.reduce((a, t) => a + Math.max(0, holdMin(t)), 0) / ts.length) : 0);
  const best = cur.slice().sort((a, b) => b.pnl - a.pnl)[0], worst = cur.slice().sort((a, b) => a.pnl - b.pnl)[0];
  const brief = (t?: Trade) => (t ? { symbol: t.symbol, side: t.side, pnl: r2(t.pnl), setup: t.setup || null, mistakes: t.mistakes || [], holdMin: Math.round(holdMin(t)) } : null);
  return {
    period: p, from: new Date(from).toISOString().slice(0, 10), to: new Date(to - 1).toISOString().slice(0, 10),
    current: sum(cur), previous: sum(prev),
    symbols: groups(cur, (t) => t.symbol), setups: groups(cur, (t) => t.setup), mistakes: groups(cur, (t) => t.mistakes),
    weekdays: groups(cur, (t) => WD[new Date(t.openTime || t.closeTime).getUTCDay()], 7),
    hoursUtc: groups(cur, (t) => String(new Date(t.openTime || t.closeTime).getUTCHours()).padStart(2, '0') + ':00', 6),
    sides: groups(cur, (t) => t.side, 2),
    afterLoss: { trades: afterLossN, winRate: afterLossN ? r2(afterLossW / afterLossN) : null },
    busiestDay: busiest ? { date: busiest[0], trades: busiest[1] } : null,
    avgHoldMin: { winners: avgHold(winners), losers: avgHold(losers) },
    bestTrade: brief(best), worstTrade: brief(worst),
    taggedShare: cur.length ? r2(cur.filter((t) => t.setup || (t.mistakes && t.mistakes.length)).length / cur.length) : 0,
  };
}

export const MIN_TRADES = 3;

export const REPORT_SYSTEM = `You are an experienced, honest trading coach reviewing a trader's journal statistics.
Rules:
- Use ONLY the numbers in the data. Never invent numbers, trades or facts. If something is not in the data, do not mention it.
- Money values are in the account currency (USD). In the data, win rates are fractions (0.45 = 45%); always WRITE them as percentages like 45%, never as 0.45. Times are UTC.
- Be specific and practical. Prefer "cut trades on Fridays after 15:00 UTC (−$320 on 6 trades)" over generic advice.
- Never tell the trader to buy or sell any instrument, and do not predict markets. Focus on process, risk and habits.
- Plain, friendly English. Short sentences.
Reply with JSON only, no other text, in exactly this shape:
{"headline": "one sentence, max 120 characters",
 "summary": "2-4 sentences on how the period went compared with the previous one",
 "good": ["up to 3 things that worked, each citing a number"],
 "leaks": ["up to 3 things that cost money, each citing a number"],
 "actions": ["exactly 3 concrete rules or habits for the next period"],
 "mindset": "one short sentence of encouragement or warning based on the data"}`;

export const reportPrompt = (f: ReportFacts) => `Trading journal statistics for the ${f.period === 'week' ? 'last 7 days' : 'last 30 days'} (${f.from} to ${f.to}), with the ${f.period === 'week' ? 'previous 7 days' : 'previous 30 days'} for comparison:\n${JSON.stringify(f)}`;

export type ReportOut = { headline: string; summary: string; good: string[]; leaks: string[]; actions: string[]; mindset: string };
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = (v: unknown, k: number, n: number) => (Array.isArray(v) ? v.map((x) => str(x, n)).filter(Boolean).slice(0, k) : []);
/** Validate and trim the model's JSON; null when it is unusable. */
export function cleanReport(o: any): ReportOut | null {
  if (!o || typeof o !== 'object') return null;
  const r: ReportOut = { headline: str(o.headline, 160), summary: str(o.summary, 900), good: arr(o.good, 3, 300), leaks: arr(o.leaks, 3, 300), actions: arr(o.actions, 4, 300), mindset: str(o.mindset, 240) };
  return r.headline || r.summary ? r : null;
}
