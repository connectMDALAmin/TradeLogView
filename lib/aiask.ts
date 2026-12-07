// "Ask AI": questions about the trader's own journal. Code does every calculation; the model only reads the numbers.
// Step 1: the model answers from a fact sheet, or asks for up to 3 filtered queries. Step 2 (only if asked): it answers from those.
import { Trade, byClose, groupBy, holdMin, stats } from './stats';
import { riskOf, tagsOf, TagCat } from './tags';
import { ymd } from './format';
import { RULES, RuleKind } from './progress';
export { lday };

const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : 0);
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
/** Times are shifted by the trader's UTC offset (minutes, as Date.getTimezoneOffset gives) so hours and days are theirs, also on the server. */
let OFF = 0;
const loc = (iso: string) => new Date(new Date(iso).getTime() - OFF * 60000);
const lday = (iso: string) => loc(iso).toISOString().slice(0, 10);
const openD = (t: Trade) => loc(t.openTime || t.closeTime);

/** Extra per-trade facts used by filters, tag rules and grouping. */
export type Feat = { hour: number; weekday: number; holdMin: number; r: number | null; plannedR: number | null; tradeOfDay: number; lossStreak: number; minAfterLoss: number | null; dayPnlBefore: number; sizeVsAvg: number; hasSL: boolean; hasNote: boolean };
export function features(all: Trade[], tzOff = 0): Map<string, Feat> {
  OFF = Number.isFinite(tzOff) ? Math.max(-900, Math.min(900, tzOff)) : 0;
  const out = new Map<string, Feat>(), byDay: Record<string, Trade[]> = {}, qty: Record<string, number[]> = {};
  all.forEach((t) => { const k = t.account + '|' + lday(t.closeTime); (byDay[k] = byDay[k] || []).push(t); (qty[t.symbol] = qty[t.symbol] || []).push(t.qty); });
  const avgQ = Object.fromEntries(Object.entries(qty).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
  for (const day of Object.values(byDay)) {
    const ts = [...day].sort((a, b) => openD(a).getTime() - openD(b).getTime());
    ts.forEach((t, i) => {
      const o = new Date(t.openTime || t.closeTime).getTime(), done = ts.filter((x) => new Date(x.closeTime).getTime() <= o).sort(byClose);
      let ls = 0; for (let j = done.length - 1; j >= 0 && done[j].pnl < 0; j--) ls++;
      const lastLoss = [...done].reverse().find((x) => x.pnl < 0);
      const rk = riskOf(t);
      out.set(t.id, { hour: openD(t).getUTCHours(), weekday: openD(t).getUTCDay(), holdMin: Math.max(0, holdMin(t)), r: rk.r, plannedR: rk.planned || null, tradeOfDay: i + 1, lossStreak: ls,
        minAfterLoss: lastLoss ? (o - new Date(lastLoss.closeTime).getTime()) / 60000 : null, dayPnlBefore: done.reduce((a, x) => a + x.pnl, 0),
        sizeVsAvg: avgQ[t.symbol] ? t.qty / avgQ[t.symbol] : 1, hasSL: !!t.sl, hasNote: !!(t.notes || '').trim() });
    });
  }
  return out;
}

const sum = (ts: Trade[]) => { if (!ts.length) return { trades: 0 }; const s = stats([...ts].sort(byClose)); return { trades: s.n, net: r2(s.net), winRatePct: r2(s.wr * 100), profitFactor: Number.isFinite(s.pf) ? r2(s.pf) : 'no losses', avgWin: r2(s.avgW), avgLoss: r2(s.avgL), expectancy: r2(s.exp), maxDrawdown: r2(s.dd), greenDaysPct: r2(s.dayWr * 100) }; };
const grp = (ts: Trade[], fn: (t: Trade) => string | string[] | null | undefined, n = 10) => groupBy(ts, fn).sort((a, b) => b.n - a.n).slice(0, n).map((g) => ({ k: g.label, trades: g.n, net: r2(g.net), winRatePct: r2((g.w / g.n) * 100) }));

/** The fact sheet sent with every question: totals plus the most useful splits. */
export function journalFacts(all: Trade[], cats: TagCat[], tzOff = 0) {
  const f = features(all, tzOff), ts = [...all].sort(byClose);
  const last30 = ts.filter((t) => new Date(t.closeTime).getTime() > Date.now() - 30 * 864e5), prev30 = ts.filter((t) => { const x = new Date(t.closeTime).getTime(); return x <= Date.now() - 30 * 864e5 && x > Date.now() - 60 * 864e5; });
  const tagSplits = Object.fromEntries(cats.map((c) => [c.name, grp(ts, (t) => tagsOf(t, c.id), 8)]).filter(([, v]) => (v as unknown[]).length));
  return {
    today: lday(new Date().toISOString()), firstTrade: ts[0] ? lday(ts[0].closeTime) : null, lastTrade: ts.length ? lday(ts[ts.length - 1].closeTime) : null,
    allTime: sum(ts), last30Days: sum(last30), previous30Days: sum(prev30),
    bySymbol: grp(ts, (t) => t.symbol, 12), bySide: grp(ts, (t) => t.side), byWeekday: grp(ts, (t) => WD[f.get(t.id)!.weekday], 7),
    byOpenHourLocal: grp(ts, (t) => String(f.get(t.id)!.hour).padStart(2, '0') + ':00', 24).sort((a, b) => a.k.localeCompare(b.k)),
    byMonth: grp(ts, (t) => t.closeTime.slice(0, 7), 36).sort((a, b) => a.k.localeCompare(b.k)).slice(-12),
    byTradeNumberOfDay: grp(ts, (t) => { const n = f.get(t.id)!.tradeOfDay; return n >= 5 ? '5th+' : `#${n}`; }).sort((a, b) => a.k.localeCompare(b.k)),
    afterLosses: grp(ts, (t) => { const s = f.get(t.id)!.lossStreak; return s === 0 ? 'no loss before' : s === 1 ? 'after 1 loss' : 'after 2+ losses in a row'; }),
    withinMinutesOfALoss: grp(ts, (t) => { const m = f.get(t.id)!.minAfterLoss; return m === null ? 'no loss before today' : m < 15 ? 'under 15 min after a loss' : '15+ min after a loss'; }),
    holdTime: grp(ts, (t) => { const h = f.get(t.id)!.holdMin; return h < 5 ? 'under 5 min' : h < 30 ? '5–30 min' : h < 240 ? '30 min–4 h' : '4 h+'; }),
    stopLoss: grp(ts, (t) => (t.sl ? 'with stop loss' : 'no stop loss')),
    tags: tagSplits,
    biggestLosses: [...ts].sort((a, b) => a.pnl - b.pnl).slice(0, 5).map(brief(f)), biggestWins: [...ts].sort((a, b) => b.pnl - a.pnl).slice(0, 5).map(brief(f)),
  };
}
const brief = (f: Map<string, Feat>) => (t: Trade) => ({ id: t.id, date: lday(t.closeTime), symbol: t.symbol, side: t.side, pnl: r2(t.pnl), r: f.get(t.id)?.r != null ? r2(f.get(t.id)!.r!) : null });

/* ---------- Filtered queries the model may ask for ---------- */
export type Query = { label?: string; from?: string; to?: string; symbol?: string; side?: 'long' | 'short'; tag?: string; weekday?: number[]; hourFrom?: number; hourTo?: number; result?: 'win' | 'loss'; account?: string; last?: number; groupBy?: 'symbol' | 'side' | 'weekday' | 'hour' | 'month' | 'week' | 'tag' | 'tradeOfDay' };
const ISO = /^\d{4}-\d{2}-\d{2}$/;
export function cleanQuery(q: any): Query | null {
  if (!q || typeof q !== 'object') return null;
  const o: Query = {};
  if (typeof q.label === 'string') o.label = q.label.slice(0, 80);
  if (ISO.test(q.from)) o.from = q.from; if (ISO.test(q.to)) o.to = q.to;
  if (typeof q.symbol === 'string' && q.symbol.trim()) o.symbol = q.symbol.trim().toUpperCase().slice(0, 20);
  if (q.side === 'long' || q.side === 'short') o.side = q.side;
  if (typeof q.tag === 'string' && q.tag.trim()) o.tag = q.tag.trim().slice(0, 60);
  if (Array.isArray(q.weekday)) { const w = q.weekday.filter((x: any) => Number.isInteger(x) && x >= 0 && x <= 6); if (w.length) o.weekday = w; }
  if (Number.isInteger(q.hourFrom) && q.hourFrom >= 0 && q.hourFrom <= 23) o.hourFrom = q.hourFrom; if (Number.isInteger(q.hourTo) && q.hourTo >= 1 && q.hourTo <= 24) o.hourTo = q.hourTo;
  if (q.result === 'win' || q.result === 'loss') o.result = q.result;
  if (typeof q.account === 'string' && q.account) o.account = q.account.slice(0, 60);
  if (Number.isInteger(q.last) && q.last > 0) o.last = Math.min(500, q.last);
  if (['symbol', 'side', 'weekday', 'hour', 'month', 'week', 'tag', 'tradeOfDay'].includes(q.groupBy)) o.groupBy = q.groupBy;
  return o;
}
const weekOf = (d: string) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return ymd(x); };
export function runQuery(all: Trade[], q: Query, f: Map<string, Feat>, cats: TagCat[]) {
  const tag = q.tag?.toLowerCase();
  const ts = all.filter((t) => {
    const d = lday(t.closeTime), x = f.get(t.id)!;
    if (q.from && d < q.from) return false; if (q.to && d > q.to) return false;
    if (q.symbol && !t.symbol.toUpperCase().includes(q.symbol)) return false;
    if (q.side && t.side !== q.side) return false;
    if (q.account && t.account !== q.account) return false;
    if (q.weekday && !q.weekday.includes(x.weekday)) return false;
    if (q.hourFrom !== undefined && x.hour < q.hourFrom) return false; if (q.hourTo !== undefined && x.hour >= q.hourTo) return false;
    if (q.result === 'win' && t.pnl <= 0) return false; if (q.result === 'loss' && t.pnl >= 0) return false;
    if (tag && !cats.some((c) => tagsOf(t, c.id).some((v) => v.toLowerCase() === tag))) return false;
    return true;
  }).sort(byClose).slice(-(q.last || 100000));
  const g = q.groupBy;
  const groups = !g ? undefined : g === 'tag' ? cats.map((c) => ({ category: c.name, groups: grp(ts, (t) => tagsOf(t, c.id), 8) })).filter((x) => x.groups.length)
    : grp(ts, (t) => { const x = f.get(t.id)!; return g === 'symbol' ? t.symbol : g === 'side' ? t.side : g === 'weekday' ? WD[x.weekday] : g === 'hour' ? String(x.hour).padStart(2, '0') + ':00' : g === 'month' ? t.closeTime.slice(0, 7) : g === 'week' ? weekOf(lday(t.closeTime)) : x.tradeOfDay >= 5 ? '5th+' : '#' + x.tradeOfDay; }, 24);
  return { query: q, ids: ts.map((t) => t.id), summary: sum(ts), groups, worst: [...ts].sort((a, b) => a.pnl - b.pnl).slice(0, 3).map(brief(f)), best: [...ts].sort((a, b) => b.pnl - a.pnl).slice(0, 3).map(brief(f)) };
}

/* ---------- Prompts ---------- */
export type ChatMsg = { role: 'user' | 'ai'; text: string };
export const ASK_SYSTEM = `You are the AI coach inside TradeLogView, a trading journal. You answer the trader's questions about THEIR OWN trades.
Rules:
- Every number you state must come from the data given. Never invent numbers, trades, prices or news. If the data cannot answer, say so and say what to log.
- Money is in USD. Win rates are already percentages. Hours are the trader's local time.
- Be direct and specific, like a good coach: lead with the answer, then 2–4 short bullet points of evidence, then one practical next step when useful.
- No buy/sell advice, no market predictions.
- Keep it under 170 words. Use "- " bullets and **bold** sparingly. Refer to trades by date and symbol.
- If the fact sheet already answers, answer. If you need a filter it does not have (e.g. one symbol on one weekday, a date range, a tag), ask for queries instead.
- When a chart helps (comparisons across hours, days, symbols, months), add "chart": {"source": one of bySymbol, bySide, byWeekday, byOpenHourLocal, byMonth, byTradeNumberOfDay, afterLosses, withinMinutesOfALoss, holdTime, stopLoss, or "query0".."query2" (a grouped query result), "metric": "net" | "winRatePct" | "trades", "title": "short"}. Code fills in the numbers.
- When the trader asks you to DO something, propose actions (they confirm each one before anything changes):
  {"type": "tag", "cat": "category id", "value": "tag name", "query": {same fields as queries plus "last": N for the last N trades}} or with "tradeIds": [...] or "thisTrade": true
  {"type": "note", "tradeId": "id (or the trade being looked at)", "text": "recap to add to the trade note"}
  {"type": "journal", "day": "YYYY-MM-DD", "field": "plan" | "review", "text": "text to write"}
  {"type": "rule", "kind": "stopLoss|dailyLoss|maxTrades|stopAfterLosses|cooldown|maxRisk|minRR|hours|noMistakes|tradeNotes|plan|review|manual", "n": number, "n2": number, "text": "for manual rules"}
  Tags can only be judged from the data you have (times, results, tags, notes); say so if a tag needs chart reading.
Reply with JSON only, one of:
{"answer": "markdown text", "followUps": ["up to 3 short next questions"], "chart": {...optional}, "actions": [...optional, max 4]}
{"queries": [ {"label": "...", "from": "YYYY-MM-DD", "to": "YYYY-MM-DD", "symbol": "...", "side": "long|short", "tag": "exact tag name", "weekday": [0-6, 0=Sun], "hourFrom": 0-23, "hourTo": 1-24, "result": "win|loss", "groupBy": "symbol|side|weekday|hour|month|week|tag|tradeOfDay"} ]}  (max 3 queries, every field optional)`;

export function askPrompt(facts: unknown, question: string, history: ChatMsg[], about: string, context: unknown, results?: unknown, cats?: TagCat[]) {
  return [
    cats ? `Tag categories (id: options): ${cats.map((c) => `${c.id}: ${c.opts.slice(0, 15).join(', ')}`).join(' | ')}` : '',
    about ? `About this trader (written by them): ${about.slice(0, 800)}` : '',
    context ? `The trader is looking at: ${JSON.stringify(context)}` : '',
    `Fact sheet: ${JSON.stringify(facts)}`,
    history.length ? `Conversation so far:\n${history.slice(-6).map((m) => `${m.role === 'user' ? 'Trader' : 'Coach'}: ${m.text.slice(0, 600)}`).join('\n')}` : '',
    results ? `Query results (use these to answer now, do not ask for more queries): ${JSON.stringify(results)}` : '',
    `Question: ${question.slice(0, 500)}`,
  ].filter(Boolean).join('\n\n');
}
export function cleanAnswer(o: any): { answer: string; followUps: string[] } | null {
  if (!o || typeof o.answer !== 'string' || !o.answer.trim()) return null;
  return { answer: o.answer.trim().slice(0, 2500), followUps: Array.isArray(o.followUps) ? o.followUps.filter((x: any) => typeof x === 'string').map((x: string) => x.slice(0, 90)).slice(0, 3) : [] };
}
export const cleanHistory = (h: any): ChatMsg[] => (Array.isArray(h) ? h.filter((m) => m && (m.role === 'user' || m.role === 'ai') && typeof m.text === 'string').slice(-6).map((m) => ({ role: m.role, text: m.text.slice(0, 1200) })) : []);

/* ---------- Actions the chat can propose (the trader confirms each one) ---------- */
export type Action =
  | { type: 'tag'; label: string; cat: string; value: string; tradeIds: string[] }
  | { type: 'note'; label: string; tradeId: string; text: string }
  | { type: 'journal'; label: string; day: string; field: 'plan' | 'review'; text: string }
  | { type: 'rule'; label: string; kind: RuleKind; n?: number; n2?: number; text?: string };
export function cleanActions(raw: any, all: Trade[], f: Map<string, Feat>, cats: TagCat[], ctxTradeId?: string): Action[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set(all.map((t) => t.id)), out: Action[] = [];
  for (const a of raw.slice(0, 8)) {
    if (out.length >= 4) break;
    if (!a || typeof a !== 'object') continue;
    if (a.type === 'tag') {
      const cat = cats.find((c) => c.id === a.cat || c.name.toLowerCase() === String(a.cat || '').toLowerCase()); const value = String(a.value || '').replace(/\s+/g, ' ').trim().slice(0, 40);
      if (!cat || !value) continue;
      let tids: string[] = Array.isArray(a.tradeIds) ? a.tradeIds.filter((x: any) => ids.has(x)) : [];
      if (!tids.length && a.query) { const q = cleanQuery(a.query); if (q) tids = runQuery(all, q, f, cats).ids; }
      if (!tids.length && a.thisTrade && ctxTradeId && ids.has(ctxTradeId)) tids = [ctxTradeId];
      tids = tids.filter((id) => !tagsOf(all.find((t) => t.id === id)!, cat.id).includes(value)).slice(0, 500);
      if (tids.length) out.push({ type: 'tag', cat: cat.id, value, tradeIds: tids, label: `Tag “${value}” (${cat.name}) on ${tids.length} trade${tids.length === 1 ? '' : 's'}` });
    } else if (a.type === 'note') {
      const id = ids.has(a.tradeId) ? a.tradeId : ctxTradeId && ids.has(ctxTradeId) ? ctxTradeId : null; const text = String(a.text || '').trim().slice(0, 3000);
      if (id && text) { const t = all.find((x) => x.id === id)!; out.push({ type: 'note', tradeId: id, text, label: `Add this to the note of ${t.symbol} ${lday(t.closeTime)}` }); }
    } else if (a.type === 'journal') {
      const day = /^\d{4}-\d{2}-\d{2}$/.test(a.day) ? a.day : null, field = a.field === 'plan' ? 'plan' : 'review', text = String(a.text || '').trim().slice(0, 4000);
      if (day && text) out.push({ type: 'journal', day, field, text, label: `Write this into the ${field === 'plan' ? 'pre-market plan' : 'review'} of ${day}` });
    } else if (a.type === 'rule' && a.kind in RULES) {
      const kind = a.kind as RuleKind, m = RULES[kind];
      const n = m.n ? (Number.isFinite(+a.n) && +a.n >= 0 ? +a.n : m.n[1]) : undefined, n2 = m.n2 ? (Number.isFinite(+a.n2) && +a.n2 >= 0 ? Math.min(24, +a.n2) : m.n2[1]) : undefined;
      const text = kind === 'manual' ? String(a.text || '').trim().slice(0, 120) : undefined; if (kind === 'manual' && !text) continue;
      out.push({ type: 'rule', kind, ...(n !== undefined ? { n } : {}), ...(n2 !== undefined ? { n2 } : {}), ...(text ? { text } : {}), label: `Add rule to your Progress tracker` });
    }
  }
  return out;
}

/* ---------- Charts: the model names a split, code supplies the numbers ---------- */
export type Chart = { title: string; metric: 'net' | 'winRatePct' | 'trades'; rows: { k: string; v: number }[] };
const SPLITS = ['bySymbol', 'bySide', 'byWeekday', 'byOpenHourLocal', 'byMonth', 'byTradeNumberOfDay', 'afterLosses', 'withinMinutesOfALoss', 'holdTime', 'stopLoss'] as const;
export function buildChart(spec: any, facts: ReturnType<typeof journalFacts>, results?: ReturnType<typeof runQuery>[]): Chart | null {
  if (!spec || typeof spec !== 'object') return null;
  const metric = spec.metric === 'winRatePct' || spec.metric === 'trades' ? spec.metric : 'net';
  let rows: { k: string; net: number; winRatePct: number; trades: number }[] | undefined;
  const m = String(spec.source || '').match(/^query(\d)$/);
  if (m && results?.[+m[1]]?.groups && Array.isArray(results[+m[1]].groups) && !(results[+m[1]].groups as any[])[0]?.category) rows = results[+m[1]].groups as any;
  else if ((SPLITS as readonly string[]).includes(spec.source)) rows = (facts as any)[spec.source];
  if (!rows || rows.length < 2) return null;
  return { title: String(spec.title || '').slice(0, 80), metric, rows: rows.slice(0, 24).map((r) => ({ k: r.k, v: r[metric as 'net'] })) };
}
