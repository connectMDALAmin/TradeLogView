// AI review of one trade. Code works out the trade's numbers and how it compares with the trader's own history
// (same symbol, same setup, same hour); the model explains them. The trade note is sent only if the trader chooses.
import { Trade, groupBy, holdMin, stats } from './stats';
import { Playbook, TagCat, riskOf, rulesOf, tagsOf } from './tags';

const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : 0);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const brief = (ts: Trade[]) => {
  if (!ts.length) return null;
  const s = stats(ts);
  return { trades: s.n, winRate: r2(s.wr), net: r2(s.net), avgWin: r2(s.avgW), avgLoss: r2(s.avgL), avgHoldMin: Math.round(ts.reduce((a, t) => a + Math.max(0, holdMin(t)), 0) / ts.length) };
};

/** How the trade scores against its playbook, and how the trader does when they follow all rules vs not. */
export function playbookFacts(t: Trade, all: Trade[], pb: Playbook | undefined) {
  if (!pb) return null;
  const rules = rulesOf(pb), r = (t as any).rules || {};
  const score = (x: Trade) => rules.filter((k) => (x as any).rules?.[k.key]).length;
  const same = all.filter((x) => (x as any).pb === pb.id && x.id !== t.id);
  const full = same.filter((x) => score(x) === rules.length), part = same.filter((x) => score(x) < rules.length);
  const sm = (ts: Trade[]) => (ts.length ? { trades: ts.length, winRatePct: r2((ts.filter((x) => x.pnl > 0).length / ts.length) * 100), net: r2(ts.reduce((a, x) => a + x.pnl, 0)) } : null);
  return { name: pb.name, description: (pb.desc || '').slice(0, 400), score: `${score(t)}/${rules.length}`, followed: rules.filter((k) => r[k.key]).map((k) => k.text), missed: rules.filter((k) => !r[k.key]).map((k) => k.text), allRulesFollowedHistory: sm(full), someRulesMissedHistory: sm(part) };
}

export function reviewFacts(t: Trade, all: Trade[], cats: TagCat[], opts: { withNote: boolean; rulesDone?: number; rulesTotal?: number; pb?: Playbook }) {
  const rk = riskOf(t), open = new Date(t.openTime || t.closeTime), hour = open.getUTCHours();
  // History before this trade (so the comparison is fair), from the same account.
  const before = all.filter((x) => x.id !== t.id && x.account === t.account && x.closeTime < t.closeTime);
  const prev3 = before.slice().sort((a, b) => b.closeTime.localeCompare(a.closeTime)).slice(0, 3).map((x) => (x.pnl > 0 ? 'win' : x.pnl < 0 ? 'loss' : 'flat'));
  const sameDay = all.filter((x) => x.account === t.account && x.closeTime.slice(0, 10) === t.closeTime.slice(0, 10)).length;
  const setups = tagsOf(t, 'setups'), mistakes = tagsOf(t, 'mistakes');
  const winners = before.filter((x) => x.pnl > 0), losers = before.filter((x) => x.pnl < 0);
  const mistakeHistory = groupBy(before, (x) => tagsOf(x, 'mistakes')).sort((a, b) => a.net - b.net).slice(0, 5).map((g) => ({ name: g.label, trades: g.n, net: r2(g.net) }));
  return {
    trade: {
      symbol: t.symbol, side: t.side, size: t.qty, unit: t.unit === 'lots' ? 'lots' : 'units',
      entry: t.entry, exit: t.exit, stopLoss: t.sl ?? null, takeProfit: t.tp ?? null,
      openUtc: `${WD[open.getUTCDay()]} ${String(hour).padStart(2, '0')}:${String(open.getUTCMinutes()).padStart(2, '0')}`,
      holdMin: Math.round(Math.max(0, holdMin(t))), pnl: r2(t.pnl), fees: r2(t.fees || 0),
      riskUsd: rk.riskUsd ? r2(rk.riskUsd) : null, plannedR: rk.planned ? r2(rk.planned) : null, realizedR: rk.r !== null ? r2(rk.r) : null,
      setup: setups, mistakes, otherTags: cats.filter((c) => c.id !== 'setups' && c.id !== 'mistakes').map((c) => ({ [c.name]: tagsOf(t, c.id) })).filter((o) => Object.values(o)[0].length),
      rating: t.rating || null, playbookRules: opts.rulesTotal ? `${opts.rulesDone || 0} of ${opts.rulesTotal} followed` : null,
      tradesThatDay: sameDay, previous3Results: prev3,
    },
    history: {
      sameSymbol: brief(before.filter((x) => x.symbol === t.symbol)),
      sameSetup: setups.length ? brief(before.filter((x) => tagsOf(x, 'setups').some((s) => setups.includes(s)))) : null,
      sameHourUtc: brief(before.filter((x) => new Date(x.openTime || x.closeTime).getUTCHours() === hour)),
      avgHoldMin: { winners: winners.length ? Math.round(winners.reduce((a, x) => a + Math.max(0, holdMin(x)), 0) / winners.length) : null, losers: losers.length ? Math.round(losers.reduce((a, x) => a + Math.max(0, holdMin(x)), 0) / losers.length) : null },
      costliestMistakes: mistakeHistory,
    },
    ...(opts.pb ? { playbook: playbookFacts(t, all, opts.pb) } : {}),
    ...(opts.withNote && t.notes ? { traderNote: t.notes.slice(0, 1500) } : {}),
    mistakeOptions: (cats.find((c) => c.id === 'mistakes')?.opts || []).slice(0, 40),
  };
}
export type ReviewFacts = ReturnType<typeof reviewFacts>;

export const REVIEW_SYSTEM = `You are an experienced, honest trading coach reviewing ONE trade from a trader's journal.
Rules:
- Use ONLY the data given. Never invent prices, news, chart patterns or facts that are not in the data.
- Judge the process (risk, stop and target, size, timing, holding time, rules, emotions), not only the result. A losing trade can be a good trade, and a winner can be a bad one.
- Compare with the trader's own history when it helps (e.g. "this symbol wins 38% of the time for you").
- Money is in USD. Write win rates as percentages (45%, never 0.45). Times are UTC.
- Never tell the trader to buy or sell anything and do not predict markets.
- Plain, friendly English, short sentences.
- "suggestMistakes": only names from "mistakeOptions" that clearly apply and are not already tagged; empty if none.
- If a "playbook" is given, judge compliance: say which rules were missed and use the history (all rules followed vs some missed) to show what it costs. Put a one-line verdict in "playbook", e.g. "5/6 — missed the higher-timeframe trend; your 6/6 trades win 64% vs 41%". Otherwise "playbook": "".
Reply with JSON only, no other text, in exactly this shape:
{"verdict": "good" | "mixed" | "poor",
 "headline": "one sentence, max 110 characters",
 "good": ["up to 3 things done well, specific"],
 "improve": ["up to 3 things to do better, specific"],
 "suggestMistakes": ["mistake names from mistakeOptions"],
 "lesson": "one sentence to remember for the next similar trade",
 "playbook": "one line or empty"}`;

export const reviewPrompt = (f: ReviewFacts) => `Trade and context:\n${JSON.stringify(f)}`;

export type ReviewOut = { verdict: 'good' | 'mixed' | 'poor'; headline: string; good: string[]; improve: string[]; suggestMistakes: string[]; lesson: string; playbook?: string };
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = (v: unknown, k: number, n: number) => (Array.isArray(v) ? v.map((x) => str(x, n)).filter(Boolean).slice(0, k) : []);
/** Validate the model's JSON. Suggested mistakes must be real options and not already on the trade. */
export function cleanReview(o: any, options: string[], already: string[]): ReviewOut | null {
  if (!o || typeof o !== 'object') return null;
  const verdict = o.verdict === 'good' || o.verdict === 'poor' ? o.verdict : 'mixed';
  const opt = new Map(options.map((x) => [x.toLowerCase(), x])), have = new Set(already.map((x) => x.toLowerCase()));
  const suggestMistakes = arr(o.suggestMistakes, 4, 60).map((x) => opt.get(x.toLowerCase())).filter((x): x is string => !!x && !have.has(x.toLowerCase()));
  const r: ReviewOut = { verdict, headline: str(o.headline, 160), good: arr(o.good, 3, 300), improve: arr(o.improve, 3, 300), suggestMistakes: [...new Set(suggestMistakes)], lesson: str(o.lesson, 240), ...(str(o.playbook, 220) ? { playbook: str(o.playbook, 220) } : {}) };
  return r.headline || r.good.length || r.improve.length ? r : null;
}
