// Progress tracker: the trader's own rules, checked against their trades every day.
// Most rules are checked automatically from the trades; a few (custom habits) are ticked by hand in the journal.
import { Trade, byClose, stats } from './stats';
import { riskOf, tagsOf } from './tags';
import { money, ymd } from './format';

export type RuleKind = 'stopLoss' | 'dailyLoss' | 'maxTrades' | 'stopAfterLosses' | 'cooldown' | 'maxRisk' | 'minRR' | 'hours' | 'noMistakes' | 'tradeNotes' | 'plan' | 'review' | 'manual';
export type Rule = { id: string; kind: RuleKind; n?: number; n2?: number; text?: string; off?: boolean };
export type GoalKind = 'discipline' | 'winRate' | 'profitFactor' | 'maxDD' | 'greenDays' | 'journalDays' | 'net';
export type Goal = { id: string; kind: GoalKind; target: number };
export type ProgressCfg = { rules: Rule[]; goals: Goal[]; pass: number; done?: Record<string, string>; at?: number };
export type DayJournal = { plan?: string; review?: string; pr?: Record<string, boolean>; focus?: string };

export const EMPTY_PROGRESS: ProgressCfg = { rules: [], goals: [], pass: 80 };

/** What each rule means. `trade` rules can name the trades that broke them; `day` rules are about the whole day. */
export const RULES: Record<RuleKind, { name: string; level: 'trade' | 'day'; icon: string; n?: [string, number]; n2?: [string, number]; why: string }> = {
  stopLoss: { name: 'Stop loss on every trade', level: 'trade', icon: '🛡️', why: 'One trade without a stop can erase a week of good trading.' },
  dailyLoss: { name: 'Daily loss limit', level: 'day', icon: '🧯', n: ['Max loss per day ($)', 200], why: 'Small red days are normal. Big red days are what blow accounts.' },
  maxTrades: { name: 'Max trades per day', level: 'trade', icon: '🔢', n: ['Max trades', 3], why: 'Your best trades come first. Extra trades are usually boredom or revenge.' },
  stopAfterLosses: { name: 'Stop after losses in a row', level: 'trade', icon: '✋', n: ['Stop after this many losses in a row', 2], why: 'After a losing streak your judgement is at its worst.' },
  cooldown: { name: 'Cool down after a loss', level: 'trade', icon: '⏸️', n: ['Minutes to wait after a loss', 15], why: 'A trade right after a loss is very often a revenge trade.' },
  maxRisk: { name: 'Max risk per trade', level: 'trade', icon: '⚖️', n: ['Max risk per trade ($)', 100], why: 'Same risk every trade keeps one loss from hurting too much.' },
  minRR: { name: 'Minimum reward to risk', level: 'trade', icon: '🎯', n: ['Minimum planned R (target ÷ risk)', 1.5], why: 'With 1.5R or more you can be wrong half the time and still make money.' },
  hours: { name: 'Trade only in my hours', level: 'trade', icon: '🕘', n: ['From hour (your time, 0–23)', 9], n2: ['To hour (0–24)', 12], why: 'Most traders have a few hours where they win and hours where they bleed.' },
  noMistakes: { name: 'No mistake-tagged trades', level: 'trade', icon: '🚫', why: 'If you tag a mistake honestly, this shows how often it still happens.' },
  tradeNotes: { name: 'Note on every trade', level: 'trade', icon: '✍️', why: 'You cannot improve what you do not write down.' },
  plan: { name: 'Pre-market plan before trading', level: 'day', icon: '🗺️', why: 'Trading without a plan means the market makes the plan for you.' },
  review: { name: 'Review after the session', level: 'day', icon: '🔍', why: 'Five minutes of review turns a bad day into a lesson.' },
  manual: { name: 'My own rule', level: 'day', icon: '☑️', why: 'Any habit you want to keep. Tick it in the tracker or journal.' },
};

export const ruleName = (r: Rule) => {
  const n = r.n ?? RULES[r.kind].n?.[1], n2 = r.n2 ?? RULES[r.kind].n2?.[1];
  switch (r.kind) {
    case 'dailyLoss': return `Lose no more than ${money(n || 0, 0)} a day`;
    case 'maxTrades': return `Max ${n} trade${n === 1 ? '' : 's'} a day`;
    case 'stopAfterLosses': return `Stop after ${n} losses in a row`;
    case 'cooldown': return `Wait ${n} min after a loss`;
    case 'maxRisk': return `Risk max ${money(n || 0, 0)} per trade`;
    case 'minRR': return `Only trades with ${n}R+ planned`;
    case 'hours': return `Trade only ${String(n).padStart(2, '0')}:00–${String(n2).padStart(2, '0')}:00`;
    case 'manual': return r.text || 'My rule';
    default: return RULES[r.kind].name;
  }
};

const num = (r: Rule, k: 'n' | 'n2') => r[k] ?? RULES[r.kind][k]?.[1] ?? 0;
const openMs = (t: Trade) => new Date(t.openTime || t.closeTime).getTime();

/** Trades of one day (sorted by open time) that broke a trade-level rule. */
export function breaking(r: Rule, day: Trade[]): Trade[] {
  const ts = [...day].sort((a, b) => openMs(a) - openMs(b));
  switch (r.kind) {
    case 'stopLoss': return ts.filter((t) => !t.sl);
    case 'maxTrades': return ts.slice(num(r, 'n'));
    case 'noMistakes': return ts.filter((t) => tagsOf(t, 'mistakes').length > 0);
    case 'tradeNotes': return ts.filter((t) => !(t.notes || '').trim());
    case 'maxRisk': return ts.filter((t) => { const k = riskOf(t); return k.riskUsd > num(r, 'n') + 1e-9; });
    case 'minRR': return ts.filter((t) => { const k = riskOf(t); return !!t.sl && !!t.tp && k.planned + 1e-9 < num(r, 'n'); });
    case 'hours': { const a = num(r, 'n'), b = num(r, 'n2'); return ts.filter((t) => { const h = new Date(openMs(t)).getHours(); return a <= b ? h < a || h >= b : h < a && h >= b; }); }
    case 'stopAfterLosses': case 'cooldown': {
      const out: Trade[] = [], closed: Trade[] = [];
      for (const t of ts) {
        const o = openMs(t), before = closed.filter((x) => new Date(x.closeTime).getTime() <= o).sort(byClose);
        if (r.kind === 'stopAfterLosses') { let s = 0; for (let i = before.length - 1; i >= 0 && before[i].pnl < 0; i--) s++; if (s >= num(r, 'n')) out.push(t); }
        else { const last = before[before.length - 1]; if (last && last.pnl < 0 && o - new Date(last.closeTime).getTime() < num(r, 'n') * 60000) out.push(t); }
        closed.push(t);
      }
      return out;
    }
    default: return [];
  }
}

export type RuleCheck = { id: string; ok: boolean | null; bad: Trade[] };
export type DayResult = { day: string; trades: Trade[]; net: number; checks: RuleCheck[]; pass: number; fail: number; score: number | null };

/** Check every active rule for one day. ok=null means the rule does not apply (e.g. no trades, or not ticked yet today). */
export function checkDay(day: string, ts: Trade[], j: DayJournal | undefined, rules: Rule[], today = ymd(Date.now())): DayResult {
  const net = ts.reduce((a, t) => a + t.pnl, 0), traded = ts.length > 0;
  const checks: RuleCheck[] = rules.filter((r) => !r.off).map((r) => {
    if (RULES[r.kind].level === 'trade') { if (!traded) return { id: r.id, ok: null, bad: [] }; const bad = breaking(r, ts); return { id: r.id, ok: bad.length === 0, bad }; }
    if (r.kind === 'dailyLoss') return { id: r.id, ok: traded ? net >= -num(r, 'n') - 1e-9 : null, bad: [] };
    if (r.kind === 'plan') return { id: r.id, ok: traded ? !!(j?.plan || '').trim() : null, bad: [] };
    if (r.kind === 'review') { const v = !!(j?.review || '').trim(); return { id: r.id, ok: traded ? (v || (day === today ? null : false)) : null, bad: [] }; }
    const v = j?.pr?.[r.id]; // manual
    return { id: r.id, ok: v === true ? true : traded && day !== today ? false : v === false ? false : null, bad: [] };
  });
  // The AI day plan's focus rule counts like a hand-ticked rule.
  if (j?.focus) { const v = j.pr?.focus; checks.push({ id: 'focus', ok: v === true ? true : traded && day !== today ? false : v === false ? false : null, bad: [] }); }
  const pass = checks.filter((c) => c.ok === true).length, fail = checks.filter((c) => c.ok === false).length;
  return { day, trades: ts, net, checks, pass, fail, score: pass + fail ? Math.round((pass / (pass + fail)) * 100) : null };
}

export function allDays(trades: Trade[], journal: Record<string, DayJournal>, rules: Rule[], today = ymd(Date.now())): DayResult[] {
  const by: Record<string, Trade[]> = {};
  trades.forEach((t) => (by[ymd(t.closeTime)] = by[ymd(t.closeTime)] || []).push(t));
  Object.keys(journal).forEach((d) => { if (journal[d]?.pr && Object.values(journal[d].pr!).some(Boolean)) by[d] = by[d] || []; });
  return Object.keys(by).sort().map((d) => checkDay(d, by[d], journal[d], rules, today));
}

/** Days that count: they had a score. A streak is unbroken scored days at or above the pass mark. */
export function streaks(days: DayResult[], passMark: number) {
  const s = days.filter((d) => d.score !== null);
  let cur = 0, best = 0, run = 0;
  for (const d of s) { run = d.score! >= passMark ? run + 1 : 0; best = Math.max(best, run); }
  for (let i = s.length - 1; i >= 0 && s[i].score! >= passMark; i--) cur++;
  return { cur, best, scored: s.length };
}

export type RuleStat = { rule: Rule; days: number; kept: number; rate: number; badTrades: number; badNet: number; keptAvg: number; brokeAvg: number; cost: number };
/** How well each rule is kept and what breaking it cost. Trade rules: P&L of the trades that broke it. Day rules: avg day P&L kept vs broken. */
export function ruleStats(days: DayResult[], rules: Rule[]): RuleStat[] {
  return rules.filter((r) => !r.off).map((rule) => {
    const rows = days.map((d) => ({ d, c: d.checks.find((c) => c.id === rule.id) })).filter((x) => x.c && x.c.ok !== null);
    const kept = rows.filter((x) => x.c!.ok), broke = rows.filter((x) => !x.c!.ok);
    const bad = broke.flatMap((x) => x.c!.bad), badNet = bad.reduce((a, t) => a + t.pnl, 0);
    const keptAvg = kept.length ? kept.reduce((a, x) => a + x.d.net, 0) / kept.length : 0, brokeAvg = broke.length ? broke.reduce((a, x) => a + x.d.net, 0) / broke.length : 0;
    // Daily loss: only the money lost beyond the limit. Other day rules: kept vs broken day averages, once both have 3+ days.
    const cost = RULES[rule.kind].level === 'trade' ? Math.max(0, -badNet)
      : rule.kind === 'dailyLoss' ? broke.reduce((a, x) => a + Math.max(0, -x.d.net - num(rule, 'n')), 0)
      : kept.length >= 3 && broke.length >= 3 ? Math.max(0, (keptAvg - brokeAvg) * broke.length) : 0;
    return { rule, days: rows.length, kept: kept.length, rate: rows.length ? kept.length / rows.length : 0, badTrades: bad.length, badNet, keptAvg, brokeAvg, cost };
  });
}

/** Compare days when the trader kept their rules with days they did not, and the P&L without rule-breaking trades. */
export function disciplineEdge(days: DayResult[], passMark: number) {
  const s = days.filter((d) => d.score !== null && d.trades.length);
  const good = s.filter((d) => d.score! >= passMark), bad = s.filter((d) => d.score! < passMark);
  const avg = (x: DayResult[]) => (x.length ? x.reduce((a, d) => a + d.net, 0) / x.length : 0);
  const seen = new Set<string>(), badTrades: Trade[] = [];
  s.forEach((d) => d.checks.forEach((c) => c.bad.forEach((t) => { if (!seen.has(t.id)) { seen.add(t.id); badTrades.push(t); } })));
  const net = s.reduce((a, d) => a + d.net, 0), badNet = badTrades.reduce((a, t) => a + t.pnl, 0);
  return { goodDays: good.length, badDays: bad.length, goodAvg: avg(good), badAvg: avg(bad), goodWin: good.length ? good.filter((d) => d.net > 0).length / good.length : 0, badWin: bad.length ? bad.filter((d) => d.net > 0).length / bad.length : 0, net, badTrades: badTrades.length, badNet, cleanNet: net - badNet };
}

/* ---------- The progress path: five levels, each adds rules on top of the last ---------- */
export type Level = { id: string; name: string; goal: string; kinds: RuleKind[] };
export const LEVELS: Level[] = [
  { id: 'protect', name: 'Protect your account', goal: 'Never let one trade or one day do serious damage.', kinds: ['stopLoss', 'dailyLoss'] },
  { id: 'control', name: 'Control your trading', goal: 'Stop overtrading and revenge trading.', kinds: ['maxTrades', 'stopAfterLosses'] },
  { id: 'prepare', name: 'Prepare and record', goal: 'Trade from a plan and write down every trade.', kinds: ['plan', 'tradeNotes'] },
  { id: 'focus', name: 'Trade only your best', goal: 'Cut the hours and mistakes that cost you money.', kinds: ['hours', 'noMistakes'] },
  { id: 'refine', name: 'Refine your edge', goal: 'Steady risk, good reward to risk, daily review.', kinds: ['maxRisk', 'minRR', 'review'] },
];
export const LEVEL_DAYS = 10, LEVEL_NEED = 8;

/** A level is passed when, in the last 10 trading days, all its rules were kept on at least 8 days. */
export function levelState(lv: Level, rules: Rule[], days: DayResult[]) {
  const ids = rules.filter((r) => !r.off && lv.kinds.includes(r.kind)).map((r) => r.id);
  const missing = lv.kinds.filter((k) => !rules.some((r) => !r.off && r.kind === k));
  const recent = days.filter((d) => d.trades.length && d.checks.some((c) => ids.includes(c.id) && c.ok !== null)).slice(-LEVEL_DAYS);
  const clean = recent.filter((d) => d.checks.filter((c) => ids.includes(c.id)).every((c) => c.ok !== false)).length;
  return { missing, recent: recent.length, clean, passed: !missing.length && recent.length >= LEVEL_DAYS && clean >= LEVEL_NEED };
}
export function path(rules: Rule[], days: DayResult[], done: Record<string, string> = {}) {
  const st = LEVELS.map((lv) => ({ lv, ...levelState(lv, rules, days), ever: !!done[lv.id] }));
  const cur = st.findIndex((x) => !x.passed && !x.ever);
  return { levels: st, current: cur < 0 ? LEVELS.length : cur };
}

/* ---------- Smart defaults from the trader's own history ---------- */
export type Suggestion = { kind: RuleKind; n?: number; n2?: number; reason: string; cost: number };
export function suggest(trades: Trade[]): Suggestion[] {
  if (trades.length < 5) return [];
  const by: Record<string, Trade[]> = {}; trades.forEach((t) => (by[ymd(t.closeTime)] = by[ymd(t.closeTime)] || []).push(t));
  const days = Object.values(by), s = stats(trades), out: Suggestion[] = [];
  const med = (a: number[]) => { const x = [...a].sort((p, q) => p - q); return x.length ? x[Math.floor((x.length - 1) / 2)] : 0; };
  const green = days.filter((d) => d.reduce((a, t) => a + t.pnl, 0) > 0);
  // Max trades: what a typical green day looks like.
  const mt = Math.max(1, Math.min(10, Math.round(med(green.map((d) => d.length)) || 3)));
  const overNet = days.reduce((a, d) => a + breaking({ id: '', kind: 'maxTrades', n: mt }, d).reduce((b, t) => b + t.pnl, 0), 0);
  out.push({ kind: 'maxTrades', n: mt, cost: -overNet, reason: `Your green days usually have ${mt} trade${mt === 1 ? '' : 's'}. Trades after that made you ${money(overNet, 0)}.` });
  // Stop after losses.
  const after2 = days.reduce((a, d) => a + breaking({ id: '', kind: 'stopAfterLosses', n: 2 }, d).reduce((b, t) => b + t.pnl, 0), 0);
  const after2n = days.reduce((a, d) => a + breaking({ id: '', kind: 'stopAfterLosses', n: 2 }, d).length, 0);
  out.push({ kind: 'stopAfterLosses', n: 2, cost: -after2, reason: after2n ? `${after2n} trades taken after 2 losses in a row made ${money(after2, 0)}.` : 'Protects you on the days nothing works.' });
  // Daily loss: about 2.5 average losses, rounded.
  const dl = Math.max(10, Math.round((Math.abs(s.avgL) * 2.5 || 100) / 10) * 10);
  const worse = days.filter((d) => d.reduce((a, t) => a + t.pnl, 0) < -dl);
  out.push({ kind: 'dailyLoss', n: dl, cost: worse.reduce((a, d) => a + (-d.reduce((b, t) => b + t.pnl, 0) - dl), 0), reason: worse.length ? `${worse.length} day${worse.length === 1 ? '' : 's'} went past ${money(dl, 0)} (about 2.5 of your average losses).` : `About 2.5 of your average losses.` });
  // Stop loss.
  const nosl = trades.filter((t) => !t.sl);
  out.push({ kind: 'stopLoss', cost: Math.max(0, -nosl.reduce((a, t) => a + t.pnl, 0)), reason: nosl.length ? `${nosl.length} of your ${trades.length} trades have no stop loss saved.` : 'You already do this. Keep it that way.' });
  // Cooldown.
  const cd = days.reduce((a, d) => a.concat(breaking({ id: '', kind: 'cooldown', n: 15 }, d)), [] as Trade[]);
  if (cd.length) out.push({ kind: 'cooldown', n: 15, cost: Math.max(0, -cd.reduce((a, t) => a + t.pnl, 0)), reason: `${cd.length} trade${cd.length === 1 ? '' : 's'} opened within 15 min of a loss made ${money(cd.reduce((a, t) => a + t.pnl, 0), 0)}.` });
  // Best hours: the 3-hour window with the best P&L.
  const hp: number[] = Array(24).fill(0); trades.forEach((t) => (hp[new Date(openMs(t)).getHours()] += t.pnl));
  let bh = 0, bv = -Infinity; for (let h = 0; h < 22; h++) { const v = hp[h] + hp[h + 1] + hp[h + 2]; if (v > bv) { bv = v; bh = h; } }
  const outside = trades.filter((t) => { const h = new Date(openMs(t)).getHours(); return h < bh || h >= bh + 3; });
  const outNet = outside.reduce((a, t) => a + t.pnl, 0);
  if (outside.length && outNet < 0) out.push({ kind: 'hours', n: bh, n2: bh + 3, cost: -outNet, reason: `${String(bh).padStart(2, '0')}:00–${String(bh + 3).padStart(2, '0')}:00 is your best window. Trades outside it made ${money(outNet, 0)}.` });
  const mis = trades.filter((t) => tagsOf(t, 'mistakes').length);
  if (mis.length) out.push({ kind: 'noMistakes', cost: Math.max(0, -mis.reduce((a, t) => a + t.pnl, 0)), reason: `${mis.length} mistake-tagged trades made ${money(mis.reduce((a, t) => a + t.pnl, 0), 0)}.` });
  return out.sort((a, b) => b.cost - a.cost);
}

/* ---------- Monthly goals ---------- */
export const GOALS: Record<GoalKind, { name: string; unit: '%' | '$' | 'x' | 'days'; lower?: boolean; def: number }> = {
  discipline: { name: 'Average discipline score', unit: '%', def: 80 },
  winRate: { name: 'Win rate', unit: '%', def: 50 },
  profitFactor: { name: 'Profit factor', unit: 'x', def: 1.5 },
  maxDD: { name: 'Max drawdown under', unit: '$', lower: true, def: 500 },
  greenDays: { name: 'Green days', unit: 'days', def: 10 },
  journalDays: { name: 'Days with a journal entry', unit: 'days', def: 15 },
  net: { name: 'Net P&L', unit: '$', def: 1000 },
};
export function goalValue(kind: GoalKind, month: DayResult[], journal: Record<string, DayJournal>, monthKey: string) {
  const ts = month.flatMap((d) => d.trades), s = stats([...ts].sort(byClose));
  switch (kind) {
    case 'discipline': { const sc = month.filter((d) => d.score !== null); return sc.length ? sc.reduce((a, d) => a + d.score!, 0) / sc.length : 0; }
    case 'winRate': return s.wr * 100;
    case 'profitFactor': return Number.isFinite(s.pf) ? s.pf : ts.length ? 99 : 0;
    case 'maxDD': return -s.dd;
    case 'greenDays': return month.filter((d) => d.net > 0).length;
    case 'journalDays': return Object.keys(journal).filter((d) => d.startsWith(monthKey) && ((journal[d].plan || '').trim() || (journal[d].review || '').trim())).length;
    case 'net': return s.net;
  }
}
/** 0..1 progress toward a goal. "Lower is better" goals are met while under the target. */
export const goalProgress = (kind: GoalKind, value: number, target: number) => (GOALS[kind].lower ? (value <= target ? 1 : Math.max(0, 1 - (value - target) / Math.max(target, 1))) : target > 0 ? Math.max(0, Math.min(1, value / target)) : 0);

/** Live status for today: should the trader stop for the day? */
export function circuit(today: DayResult, rules: Rule[]) {
  const reasons: string[] = []; const on = rules.filter((r) => !r.off);
  const n = today.trades.length, net = today.net;
  for (const r of on) {
    if (r.kind === 'dailyLoss' && net <= -num(r, 'n')) reasons.push(`You hit your daily loss limit (${money(net, 0)}).`);
    if (r.kind === 'maxTrades' && n >= num(r, 'n')) reasons.push(`You have taken ${n} of ${num(r, 'n')} trades today.`);
    if (r.kind === 'stopAfterLosses') { const ts = [...today.trades].sort(byClose); let s = 0; for (let i = ts.length - 1; i >= 0 && ts[i].pnl < 0; i--) s++; if (s >= num(r, 'n')) reasons.push(`${s} losses in a row.`); }
  }
  return { stop: reasons.length > 0, reasons };
}

const RID = () => Math.random().toString(36).slice(2, 9);
export const newRule = (kind: RuleKind, n?: number, n2?: number, text?: string): Rule => ({ id: RID(), kind, ...(n !== undefined ? { n } : RULES[kind].n ? { n: RULES[kind].n![1] } : {}), ...(n2 !== undefined ? { n2 } : RULES[kind].n2 ? { n2: RULES[kind].n2![1] } : {}), ...(text ? { text } : {}) });
export const newGoal = (kind: GoalKind): Goal => ({ id: RID(), kind, target: GOALS[kind].def });

/** Validate a config read from storage or typed by the user. */
export function cleanProgress(x: any): ProgressCfg {
  const kinds = Object.keys(RULES) as RuleKind[], gk = Object.keys(GOALS) as GoalKind[];
  const fin = (v: any) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1e7, v)) : undefined);
  const rules = (Array.isArray(x?.rules) ? x.rules : []).filter((r: any) => r && kinds.includes(r.kind)).slice(0, 30).map((r: any) => {
    const o: Rule = { id: String(r.id || RID()).slice(0, 20), kind: r.kind };
    const n = fin(r.n), n2 = fin(r.n2); if (n !== undefined) o.n = n; if (n2 !== undefined) o.n2 = n2;
    if (r.kind === 'manual') o.text = String(r.text || 'My rule').slice(0, 120);
    if (r.off) o.off = true; return o;
  });
  const goals = (Array.isArray(x?.goals) ? x.goals : []).filter((g: any) => g && gk.includes(g.kind)).slice(0, 10).map((g: any) => ({ id: String(g.id || RID()).slice(0, 20), kind: g.kind, target: fin(g.target) ?? GOALS[g.kind as GoalKind].def }));
  const done: Record<string, string> = {}; if (x?.done && typeof x.done === 'object') LEVELS.forEach((l) => { if (typeof x.done[l.id] === 'string') done[l.id] = x.done[l.id].slice(0, 10); });
  const pass = fin(x?.pass); return { rules, goals, pass: pass && pass >= 50 && pass <= 100 ? Math.round(pass) : 80, done };
}

/** Sample setup for the demo account. */
export const demoProgress = (): ProgressCfg => ({ pass: 80, done: {}, rules: [newRule('stopLoss'), newRule('dailyLoss', 300), newRule('maxTrades', 4), newRule('stopAfterLosses', 2), newRule('manual', undefined, undefined, 'Checked the news calendar')], goals: [newGoal('discipline'), newGoal('winRate'), newGoal('greenDays')] });
