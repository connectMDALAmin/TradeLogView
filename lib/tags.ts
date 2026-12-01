import { Trade, SETUPS, MISTAKES } from './stats';

export type TagCat = { id: string; name: string; color: string; opts: string[] };

export const DEFAULT_CATS: TagCat[] = [
  { id: 'setups', name: 'Setups', color: '#f0a030', opts: [...SETUPS, 'Opening drive', 'Trend continuation', 'Range breakout'] },
  { id: 'mistakes', name: 'Mistakes', color: '#f2c230', opts: [...MISTAKES, 'Impulsive', 'Revenge trade', 'Overtrading', 'Ignored stop'] },
  { id: 'exit', name: 'Exit/TP', color: '#9b9be6', opts: ['Hit TP', 'Hit SL', 'Manual exit', 'Trailing stop', 'Breakeven stop', 'No exit signal'] },
  { id: 'timeframe', name: 'Timeframe', color: '#d63a3a', opts: ['1m', '5m', '15m', '30m', '1h', '4h', 'D'] },
  { id: 'confidence', name: 'Confidence', color: '#7f8ce0', opts: ['high', 'medium', 'low'] },
  { id: 'emotions', name: 'Emotions', color: '#2fb39a', opts: ['Calm', 'Confident', 'Fearful', 'Greedy', 'Frustrated', 'Bored', 'FOMO'] },
];
export const PALETTE = ['#f0a030', '#f2c230', '#9b9be6', '#d63a3a', '#7f8ce0', '#2fb39a', '#3a8dde', '#e05fa3', '#8a6d3b', '#6b7a86'];

export const catsOf = (p: { tagCats?: TagCat[] } | null | undefined): TagCat[] => (p && p.tagCats && p.tagCats.length ? p.tagCats : DEFAULT_CATS);

/** Tags of one category on a trade. Older trades keep setups and mistakes in their own fields. */
export function tagsOf(t: Trade, cat: string): string[] {
  if (t.tg && t.tg[cat]) return t.tg[cat];
  if (cat === 'setups') return t.setup ? [t.setup] : [];
  if (cat === 'mistakes') return t.mistakes || [];
  return [];
}
export function withTags(t: Trade, tg: Record<string, string[]>): Trade {
  return { ...t, tg, setup: (tg.setups && tg.setups[0]) || '', mistakes: tg.mistakes || [] };
}

/** Price-based risk numbers. R uses the distance from entry to stop loss as 1R. */
export function riskOf(t: Trade) {
  const dir = t.side === 'long' ? 1 : -1;
  const risk = t.sl ? Math.abs(t.entry - t.sl) : 0;
  const planned = risk && t.tp ? Math.abs(t.tp - t.entry) / risk : 0;
  const r = risk ? ((t.exit - t.entry) * dir) / risk : null;
  return { risk, planned, r };
}

/** TradingView snapshot links (tradingview.com/x/ID/) become direct image links. */
export function chartImage(u?: string): string | null {
  if (!u || !/^https?:\/\//i.test(u)) return null;
  const m = u.match(/tradingview\.com\/x\/([A-Za-z0-9]+)/);
  if (m) return `https://s3.tradingview.com/snapshots/${m[1][0].toLowerCase()}/${m[1]}.png`;
  return /\.(png|jpe?g|gif|webp)(\?|$)/i.test(u) ? u : null;
}

export const DEFAULT_CHECKLIST = ['Checked the economic calendar for high-impact news', 'Marked key levels on my charts', 'Set my max loss for the day', 'Only A+ setups from my playbook', 'Slept well and feel focused'];
export const PREMARKET_TEMPLATE = `Market bias:\nKey levels:\nNews / events today:\nSetups I will trade:\nMax trades / max loss:\nI stop trading if:`;
export const REVIEW_TEMPLATE = `What went well:\nWhat went wrong:\nDid I follow my rules?\nOne thing to improve tomorrow:`;
