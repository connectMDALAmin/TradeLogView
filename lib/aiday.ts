// "Start my day" (a plan with one focus rule) and "Review my day" (a session review). Code builds the facts; the model writes.
import { Trade, byClose, stats } from './stats';
import { tagsOf, TagCat } from './tags';
import { Feat, features, lday } from './aiask';
import { ProgressCfg, Rule, checkDay, ruleName, ruleStats, allDays, streaks, path, RULES } from './progress';

const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : 0);
const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export type DayJ = { plan?: string; review?: string; focus?: string; next?: string; pr?: Record<string, boolean> };
const hhmm = (iso: string, off: number) => new Date(new Date(iso).getTime() - off * 60000).toISOString().slice(11, 16);
const mini = (ts: Trade[]) => { if (!ts.length) return { trades: 0 }; const s = stats([...ts].sort(byClose)); return { trades: s.n, net: r2(s.net), winRatePct: r2(s.wr * 100) }; };

/** Days keyed by the trader's local date (the journal uses the same keys). */
function localDays(all: Trade[], off: number) { const by: Record<string, Trade[]> = {}; all.forEach((t) => (by[lday(t.closeTime)] = by[lday(t.closeTime)] || []).push(t)); return by; }
/** Progress functions work on local dates already; give them trades whose closeTime is shifted so ymd() on the server returns the local date. */
const shift = (all: Trade[], off: number) => all.map((t) => ({ ...t, closeTime: new Date(new Date(t.closeTime).getTime() - off * 60000).toISOString().replace('Z', ''), openTime: t.openTime ? new Date(new Date(t.openTime).getTime() - off * 60000).toISOString().replace('Z', '') : t.openTime }));

export function planFacts(all: Trade[], journal: Record<string, DayJ>, prog: ProgressCfg | null, today: string, off: number, cats: TagCat[]) {
  const f = features(all, off), by = localDays(all, off), days = Object.keys(by).sort().filter((d) => d < today);
  const wd = new Date(today + 'T12:00:00Z').getUTCDay();
  const last = days[days.length - 1], lastJ = last ? journal[last] : undefined;
  const hours: Record<string, Trade[]> = {}; all.forEach((t) => { const h = String(f.get(t.id)!.hour).padStart(2, '0'); (hours[h] = hours[h] || []).push(t); });
  const hourStats = Object.entries(hours).filter(([, v]) => v.length >= 3).map(([h, v]) => ({ hour: h + ':00', ...mini(v) })).sort((a: any, b: any) => b.net - a.net);
  const sameWd = all.filter((t) => f.get(t.id)!.weekday === wd);
  let progress: unknown = null;
  if (prog && prog.rules.length) {
    const sh = shift(all, off), pd = allDays(sh, journal, prog.rules, today), rs = ruleStats(pd.slice(-60), prog.rules), st = streaks(pd, prog.pass), p = path(prog.rules, pd, prog.done);
    const lastDay = pd.filter((d) => d.day < today && d.trades.length).slice(-1)[0];
    progress = {
      rules: prog.rules.filter((r) => !r.off).map(ruleName), streakDays: st.cur, level: p.levels[p.current]?.lv.name || 'all levels passed',
      costliestRules: rs.filter((x) => x.cost > 0).sort((a, b) => b.cost - a.cost).slice(0, 3).map((x) => ({ rule: ruleName(x.rule), keptPct: Math.round(x.rate * 100), costUsd: r2(x.cost) })),
      lastTradingDay: lastDay ? { date: lastDay.day, score: lastDay.score, broken: lastDay.checks.filter((c) => c.ok === false).map((c) => (c.id === 'focus' ? 'Focus: ' + (journal[lastDay.day]?.focus || '') : ruleName(prog.rules.find((r) => r.id === c.id)!))) } : null,
    };
  }
  return {
    today, weekday: WD[wd], tradingDays: days.length,
    thisWeekdayHistory: mini(sameWd), bestHours: hourStats.slice(0, 3), worstHours: hourStats.slice(-3).reverse(),
    last5Days: days.slice(-5).map((d) => ({ date: d, ...mini(by[d]) })),
    lastDay: last ? { date: last, ...mini(by[last]), mistakes: [...new Set(by[last].flatMap((t) => tagsOf(t, 'mistakes')))], emotions: [...new Set(by[last].flatMap((t) => tagsOf(t, 'emotions')))], reviewNote: (lastJ?.review || '').slice(0, 600), fixForToday: lastJ?.next || null } : null,
    afterTwoLosses: mini(all.filter((t) => f.get(t.id)!.lossStreak >= 2)), firstTradeOfDay: mini(all.filter((t) => f.get(t.id)!.tradeOfDay === 1)), fifthTradeOrLater: mini(all.filter((t) => f.get(t.id)!.tradeOfDay >= 5)),
    topMistakes: cats.find((c) => c.id === 'mistakes') ? Object.entries(all.reduce((m, t) => { tagsOf(t, 'mistakes').forEach((k) => (m[k] = (m[k] || 0) + t.pnl)); return m; }, {} as Record<string, number>)).sort((a, b) => a[1] - b[1]).slice(0, 3).map(([k, v]) => ({ mistake: k, net: r2(v) })) : [],
    progress,
  };
}

export const PLAN_SYSTEM = `You are a calm, experienced trading coach preparing a trader for TODAY's session, using only their own history.
Rules:
- Use only the data given. No market predictions, no news, no buy/sell calls.
- Pick ONE focus rule for today: the single behaviour most likely to save money, based on the numbers (e.g. the costliest broken rule, last day's mistake, or a weak hour). Make it concrete and checkable ("No trades after 2 losses in a row", not "be disciplined").
- If "fixForToday" exists, build on it.
- Money in USD, win rates are percentages, hours are the trader's local time.
Reply with JSON only:
{"focus": "one checkable rule, max 70 characters",
 "why": "one sentence with the number that justifies it",
 "plan": ["3 to 5 short, specific bullet points for today: when to trade, how many trades, what to skip"],
 "stopIf": ["1 to 3 conditions that end the day"],
 "mindset": "one short encouraging sentence, not cheesy"}`;

export type PlanOut = { focus: string; why: string; plan: string[]; stopIf: string[]; mindset: string };
const str = (v: unknown, n: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
const arr = (v: unknown, k: number, n: number) => (Array.isArray(v) ? v.map((x) => str(x, n)).filter(Boolean).slice(0, k) : []);
export function cleanPlan(o: any): PlanOut | null {
  if (!o) return null; const r = { focus: str(o.focus, 90), why: str(o.why, 240), plan: arr(o.plan, 5, 160), stopIf: arr(o.stopIf, 3, 120), mindset: str(o.mindset, 160) };
  return r.focus && r.plan.length ? r : null;
}
export const planText = (p: PlanOut) => `🎯 Focus: ${p.focus}\n${p.why}\n\nGame plan:\n${p.plan.map((x) => '- ' + x).join('\n')}\n\nStop trading if:\n${p.stopIf.map((x) => '- ' + x).join('\n')}${p.mindset ? '\n\n' + p.mindset : ''}`;

/* ---------- Session review ---------- */
export function sessionFacts(all: Trade[], journal: Record<string, DayJ>, prog: ProgressCfg | null, day: string, off: number, withNotes: boolean) {
  const f = features(all, off), by = localDays(all, off), ts = (by[day] || []).sort((a, b) => new Date(a.openTime || a.closeTime).getTime() - new Date(b.openTime || b.closeTime).getTime());
  const j = journal[day] || {};
  let rules: unknown = null;
  if (prog && prog.rules.length) {
    const sh = shift(ts, off), d = checkDay(day, sh, j, prog.rules, '9999-12-31');
    rules = d.checks.filter((c) => c.id !== 'focus').map((c) => { const r = prog.rules.find((x) => x.id === c.id) as Rule; return { rule: ruleName(r), kept: c.ok, brokenBy: c.bad.map((t) => t.id), costUsd: c.bad.length ? r2(c.bad.reduce((a, t) => a + t.pnl, 0)) : undefined }; }).filter((x) => x.kept !== null);
  }
  const s = mini(ts), avgDay = (() => { const ds = Object.keys(by).filter((d) => d < day).slice(-30); return ds.length ? r2(ds.reduce((a, d) => a + by[d].reduce((b, t) => b + t.pnl, 0), 0) / ds.length) : null; })();
  return {
    date: day, weekday: WD[new Date(day + 'T12:00:00Z').getUTCDay()], ...s, avgDayLast30: avgDay,
    plan: (j.plan || '').slice(0, 900) || null, focusRule: j.focus || null, focusKept: j.pr?.focus ?? null,
    trades: ts.map((t) => { const x = f.get(t.id) as Feat; return { id: t.id, open: hhmm(t.openTime || t.closeTime, off), close: hhmm(t.closeTime, off), symbol: t.symbol, side: t.side, pnl: r2(t.pnl), r: x.r != null ? r2(x.r) : null, holdMin: Math.round(x.holdMin), stopLoss: !!t.sl, minAfterLoss: x.minAfterLoss != null ? Math.round(x.minAfterLoss) : null, lossStreakBefore: x.lossStreak, sizeVsUsual: r2(x.sizeVsAvg), setup: tagsOf(t, 'setups'), mistakes: tagsOf(t, 'mistakes'), emotions: tagsOf(t, 'emotions'), ...(withNotes && t.notes ? { note: t.notes.slice(0, 400) } : {}) }; }),
    rules,
  };
}

export const SESSION_SYSTEM = `You are an honest, specific trading coach reviewing ONE trading day from the trader's journal.
Rules:
- Use only the data given; never invent trades, prices or reasons. Refer to trades by time and symbol (e.g. "10:42 EURUSD").
- Judge process first: plan and focus rule followed, rules kept, risk, revenge or impulsive trades (short minAfterLoss, lossStreakBefore, sizeVsUsual > 1.5), not only P&L.
- Put a dollar figure on mistakes when the data allows ("the two trades after your second loss cost $140").
- Money in USD, times are local.
- No buy/sell advice, no predictions.
Reply with JSON only:
{"grade": "A" | "B" | "C" | "D" | "F",
 "headline": "one sentence summary, max 110 characters",
 "wentWell": ["up to 3 specific points"],
 "mistakes": [{"what": "specific mistake with time and symbol", "cost": number or null}],
 "trades": [{"id": "trade id from the data", "note": "max 90 characters"}],
 "tomorrow": "the ONE fix for tomorrow, concrete and checkable, max 80 characters"}`;

export type SessionOut = { grade: 'A' | 'B' | 'C' | 'D' | 'F'; headline: string; wentWell: string[]; mistakes: { what: string; cost: number | null }[]; trades: { id: string; note: string }[]; tomorrow: string };
export function cleanSession(o: any, ids: string[]): SessionOut | null {
  if (!o) return null;
  const grade = ['A', 'B', 'C', 'D', 'F'].includes(o.grade) ? o.grade : 'C';
  const mistakes = (Array.isArray(o.mistakes) ? o.mistakes : []).map((m: any) => ({ what: str(m?.what ?? m, 200), cost: typeof m?.cost === 'number' && Number.isFinite(m.cost) ? r2(Math.abs(m.cost)) : null })).filter((m: any) => m.what).slice(0, 4);
  const trades = (Array.isArray(o.trades) ? o.trades : []).filter((t: any) => t && ids.includes(t.id)).map((t: any) => ({ id: t.id, note: str(t.note, 120) })).filter((t: any) => t.note).slice(0, 30);
  const r: SessionOut = { grade, headline: str(o.headline, 160), wentWell: arr(o.wentWell, 3, 220), mistakes, trades, tomorrow: str(o.tomorrow, 110) };
  return r.headline ? r : null;
}
export const sessionText = (s: SessionOut) => `AI review · grade ${s.grade}\n${s.headline}\n\nWent well:\n${s.wentWell.map((x) => '- ' + x).join('\n') || '- —'}\n\nMistakes:\n${s.mistakes.map((m) => '- ' + m.what + (m.cost ? ` (−$${m.cost})` : '')).join('\n') || '- None'}\n\nTomorrow: ${s.tomorrow}`;
export { RULES };
