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

/** Dollars per 1.0 price move for this trade, taken from the trade's own P&L (works for any contract size). */
export function valuePerPoint(t: Trade): number | null {
  const mv = (t.exit - t.entry) * (t.side === 'long' ? 1 : -1);
  if (!mv) return null;
  const v = (t.pnl + (t.fees || 0)) / mv;
  return isFinite(v) && v > 0 ? v : null;
}
/** Risk numbers. 1R = the dollar loss if the stop loss had been hit. */
export function riskOf(t: Trade) {
  const dir = t.side === 'long' ? 1 : -1, vpp = valuePerPoint(t);
  const risk = t.sl ? Math.abs(t.entry - t.sl) : 0;
  const riskUsd = risk && vpp ? risk * vpp : 0;
  const targetUsd = t.tp && vpp ? Math.abs(t.tp - t.entry) * vpp : 0;
  const planned = risk && t.tp ? Math.abs(t.tp - t.entry) / risk : 0;
  const r = !risk ? null : riskUsd ? t.pnl / riskUsd : ((t.exit - t.entry) * dir) / risk;
  return { risk, riskUsd, targetUsd, planned, r };
}

export type Playbook = { id: string; name: string; emoji: string; desc: string; groups: { name: string; rules: string[] }[]; at?: number };
export const rulesOf = (p: Playbook) => p.groups.flatMap((g, gi) => g.rules.map((r, ri) => ({ key: `${gi}.${ri}`, text: r, group: g.name })));
export const SAMPLE_PLAYBOOKS: Playbook[] = [
  { id: 'pb-lod', name: 'Buy at new low of day', emoji: '😀', desc: 'Fade the flush to a new low of day when buyers step in.', groups: [
    { name: 'Market context', rules: ['A new low of day needs to be created'] },
    { name: 'Entry criteria', rules: ['Immediately when the new low is created', 'After price goes back up and breaks structure'] },
    { name: 'Exit criteria', rules: ['Once price moved 5 points', 'Once price is at high of day'] },
    { name: 'Volume', rules: ['Volume is above average'] }] },
  { id: 'pb-pullback', name: 'Trend pullback', emoji: '📈', desc: 'Enter with the trend on the first pullback to structure.', groups: [
    { name: 'Market context', rules: ['Higher timeframe trend is clear', 'No high-impact news in the next 30 minutes'] },
    { name: 'Entry criteria', rules: ['Pullback to previous structure or 20 EMA', 'Rejection candle closes in trend direction'] },
    { name: 'Risk', rules: ['Stop beyond the pullback low/high', 'Risk is 1% of the account or less'] }] },
];

export const NOTE_TEMPLATES: [string, string][] = [
  ['Intra-day check-in', `TRADING CHECK-IN ⏰\n• Time:\n• What I see:\n• How I feel:\n• Next step:`],
  ['Pre-market & post-session', `PRE-MARKET CHECKLIST ✅\n[ ] Check economic calendar\n[ ] Pre-market watchlist\n[ ] Identify potential setups\n[ ] Review yesterday's trades\n\nEOD RECAP 📝\n[ ] Followed my game plan\n[ ] Took less than 5 trades\nThings I did well:\nThings I did badly:`],
  ['Trade review', `Why I took this trade:\nWhat the chart showed:\nDid I follow my playbook?\nWhat I would do differently:\nLesson:`],
];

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
