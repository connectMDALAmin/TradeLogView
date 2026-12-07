// Agents: things the AI coach does on its own once switched on. This file: the AI trade tagger.
// (Start my day and Review my day reuse lib/aiday.ts; the runner lives in components/agents.tsx.)
import { Trade } from './stats';
import { TagCat, tagsOf } from './tags';
import { features } from './aiask';

export type AgentKey = 'brief' | 'session' | 'tagger';
export type AgentCfg = { on: boolean; text: string };
export type Agents = Record<AgentKey, AgentCfg>;
export const DEFAULT_AGENTS: Agents = { brief: { on: false, text: '' }, session: { on: false, text: '' }, tagger: { on: false, text: '' } };
export const cleanAgents = (a: any): Agents => Object.fromEntries((Object.keys(DEFAULT_AGENTS) as AgentKey[]).map((k) => [k, { on: !!a?.[k]?.on, text: String(a?.[k]?.text || '').slice(0, 1500) }])) as Agents;

const r2 = (x: number) => (Number.isFinite(x) ? Math.round(x * 100) / 100 : 0);
export function autotagFacts(batch: Trade[], all: Trade[], cats: TagCat[], tzOff: number) {
  const f = features(all, tzOff);
  return batch.map((t) => { const x = f.get(t.id)!; return { id: t.id, openLocal: `${String(x.hour).padStart(2, '0')}:00`, weekday: x.weekday, symbol: t.symbol, side: t.side, pnl: r2(t.pnl), r: x.r != null ? r2(x.r) : null, holdMin: Math.round(x.holdMin), tradeOfDay: x.tradeOfDay, lossStreakBefore: x.lossStreak, minAfterLoss: x.minAfterLoss != null ? Math.round(x.minAfterLoss) : null, sizeVsUsual: r2(x.sizeVsAvg), stopLoss: x.hasSL, note: (t.notes || '').slice(0, 300) || undefined, tags: Object.fromEntries(cats.map((c) => [c.id, tagsOf(t, c.id)]).filter(([, v]) => (v as string[]).length)) }; });
}
export const AUTOTAG_SYSTEM = (cats: TagCat[]) => `You tag trades in a trader's journal so their reports show patterns. Use ONLY the data for each trade (times, results, R, hold time, trade number of the day, losses before it, minutes after a loss, size vs usual, stop loss, note). You cannot see charts: never tag chart patterns unless the note says so.
Tag categories and their options: ${cats.map((c) => `${c.id}: ${c.opts.join(', ')}`).join(' | ')}.
Use existing options. Add a new tag name only if the trader's instructions ask for it. Do not repeat tags a trade already has. Leave a trade out if nothing clearly applies. Be conservative: wrong tags are worse than missing ones.
Reply with JSON only: {"trades": [{"id": "trade id", "tags": {"categoryId": ["tag"]}}]}`;

/** Keep only real trades, real categories, and tag names from the options or named in the instructions. */
export function cleanAutotag(o: any, batch: Trade[], cats: TagCat[], instructions: string): Record<string, Record<string, string[]>> | null {
  if (!o || !Array.isArray(o.trades)) return null;
  const ins = instructions.toLowerCase(), out: Record<string, Record<string, string[]>> = {};
  for (const row of o.trades) {
    const t = batch.find((x) => x.id === row?.id); if (!t || !row.tags || typeof row.tags !== 'object') continue;
    for (const c of cats) {
      const want = Array.isArray(row.tags[c.id]) ? row.tags[c.id] : []; const opt = new Map(c.opts.map((x) => [x.toLowerCase(), x])), have = tagsOf(t, c.id);
      const v = [...new Set(want.map((x: any) => String(x).replace(/\s+/g, ' ').trim().slice(0, 40)).map((x: string) => opt.get(x.toLowerCase()) || (x.length > 1 && ins.includes(x.toLowerCase()) ? x : null)).filter((x: string | null): x is string => !!x && !have.includes(x)))].slice(0, 3) as string[];
      if (v.length) (out[t.id] = out[t.id] || {})[c.id] = v;
    }
  }
  return out;
}
