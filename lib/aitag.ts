// Auto-tag rules written in plain English. The model turns the sentence into a small condition once;
// after that, code applies it to every trade (old and new) for free and exactly.
import { Trade } from './stats';
import { Feat, features } from './aiask';
import { TagCat, tagsOf, withTags } from './tags';

export const FIELDS = {
  hour: 'open hour, trader local time, 0–23', weekday: 'weekday, 0=Sun … 6=Sat', holdMin: 'minutes held', pnl: 'net P&L in USD', r: 'realized R multiple (needs a stop loss)',
  plannedR: 'planned reward:risk (needs stop and target)', tradeOfDay: '1 = first trade of the day', lossStreak: 'losses in a row just before this trade, same day',
  minAfterLoss: 'minutes since the last losing trade closed, same day (missing if none)', dayPnlBefore: 'day P&L before this trade opened', sizeVsAvg: 'size ÷ usual size for this symbol (2 = double)',
  hasSL: 'has a stop loss (true/false)', hasNote: 'has a note (true/false)', side: '"long" or "short"', symbol: 'symbol text, e.g. "EURUSD"',
} as const;
export type Field = keyof typeof FIELDS;
export type Op = '<' | '<=' | '>' | '>=' | '=' | '!=';
export type Cond = { f: Field; op: Op; v: number | string | boolean };
export type TagRule = { id: string; text: string; cat: string; value: string; all: Cond[]; explain: string; off?: boolean };

const OPS: Op[] = ['<', '<=', '>', '>=', '=', '!='];
function val(t: Trade, x: Feat, f: Field): number | string | boolean | null {
  switch (f) { case 'side': return t.side; case 'symbol': return t.symbol.toUpperCase(); case 'pnl': return t.pnl; default: return (x as any)[f] ?? null; }
}
export function matches(t: Trade, x: Feat, all: Cond[]) {
  return all.length > 0 && all.every((c) => {
    const a = val(t, x, c.f); if (a === null || a === undefined) return false;
    if (typeof a === 'string' || typeof c.v === 'string') { const s = String(a).toUpperCase(), v = String(c.v).toUpperCase(); return c.op === '=' ? s === v || (c.f === 'symbol' && s.includes(v)) : c.op === '!=' ? s !== v : false; }
    const n = typeof a === 'boolean' ? +a : a, v = typeof c.v === 'boolean' ? +c.v : (c.v as number);
    return c.op === '<' ? n < v : c.op === '<=' ? n <= v : c.op === '>' ? n > v : c.op === '>=' ? n >= v : c.op === '=' ? n === v : n !== v;
  });
}

/** Validate the model's (or stored) rule. Category must exist; value is a short tag name. */
export function cleanTagRule(o: any, cats: TagCat[], text: string, id?: string): TagRule | null {
  if (!o || typeof o !== 'object') return null;
  const cat = cats.find((c) => c.id === o.cat || c.name.toLowerCase() === String(o.cat || '').toLowerCase()); if (!cat) return null;
  // If the trader named the tag ("Tag Revenge trade if …"), use their exact words.
  const named = text.match(/^\s*tag\s+["“']?(.{2,40}?)["”']?\s+(?:if|when|whenever|on|for)\b/i)?.[1]?.trim();
  const value = (named || String(o.value || '')).replace(/\s+/g, ' ').trim().slice(0, 40); if (!value) return null;
  const all: Cond[] = (Array.isArray(o.all) ? o.all : []).map((c: any) => {
    if (!c || !(c.f in FIELDS) || !OPS.includes(c.op)) return null;
    const f = c.f as Field;
    if (f === 'side') return c.v === 'long' || c.v === 'short' ? { f, op: c.op === '!=' ? '!=' : '=', v: c.v } : null;
    if (f === 'symbol') return typeof c.v === 'string' && c.v.trim() ? { f, op: c.op === '!=' ? '!=' : '=', v: c.v.trim().toUpperCase().slice(0, 20) } : null;
    if (f === 'hasSL' || f === 'hasNote') return { f, op: c.op === '!=' ? '!=' : '=', v: c.v === true || c.v === 'true' || c.v === 1 };
    const v = typeof c.v === 'number' ? c.v : Number(c.v); return Number.isFinite(v) ? { f, op: c.op, v } : null;
  }).filter(Boolean).slice(0, 6);
  if (!all.length) return null;
  return { id: id || Math.random().toString(36).slice(2, 9), text: text.slice(0, 200), cat: cat.id, value, all, explain: String(o.explain || '').slice(0, 200), ...(o.off ? { off: true } : {}) };
}

/** Trades a rule would tag (that do not already have the tag). */
export function preview(rule: TagRule, trades: Trade[], tzOff: number, f = features(trades, tzOff)) {
  return trades.filter((t) => { const x = f.get(t.id); return x && matches(t, x, rule.all) && !tagsOf(t, rule.cat).includes(rule.value); });
}
/** Apply all active rules; returns only the trades that changed. */
export function applyRules(rules: TagRule[], trades: Trade[], tzOff: number, scope?: Set<string>): Trade[] {
  const on = rules.filter((r) => !r.off); if (!on.length) return [];
  const f = features(trades, tzOff), out: Trade[] = [];
  for (const t of trades) {
    if (scope && !scope.has(t.id)) continue;
    const x = f.get(t.id); if (!x) continue;
    let tg: Record<string, string[]> | null = null;
    for (const r of on) if (matches(t, x, r.all)) { const cur = (tg || t.tg || {})[r.cat] ?? tagsOf(t, r.cat); if (!cur.includes(r.value)) { tg = { ...(tg || t.tg || {}), [r.cat]: [...cur, r.value] }; } }
    if (tg) { const full: Record<string, string[]> = { setups: tagsOf(t, 'setups'), mistakes: tagsOf(t, 'mistakes'), ...(t.tg || {}), ...tg }; out.push(withTags(t, full)); }
  }
  return out;
}

export const TAGRULE_SYSTEM = (cats: TagCat[]) => `Turn a trader's plain-English tagging rule into a JSON condition for their trading journal.
Tag categories (use the id): ${cats.map((c) => `${c.id} = "${c.name}" (e.g. ${c.opts.slice(0, 6).join(', ')})`).join('; ')}.
Fields you can use: ${Object.entries(FIELDS).map(([k, v]) => `${k}: ${v}`).join('; ')}.
Operators: < <= > >= = !=. All conditions must be true (AND). Use 1 to 6 conditions.
If the rule cannot be expressed with these fields (e.g. it needs news, chart patterns or indicators), reply {"error": "short reason"}.
Reply with JSON only:
{"cat": "category id", "value": "the exact tag name the trader wrote; if they did not name one, a short name (reuse an existing example only if it means the same)", "all": [{"f": "field", "op": "operator", "v": value}], "explain": "the rule in plain words, as you understood it"}`;
