// Read-only views of a journal for share links and mentors. Built on the server from the owner's trades;
// only what the owner allowed leaves the server (no money figures unless "show amounts", no notes unless allowed).
import { Trade, byClose, edge, groupBy, holdMin, stats } from './stats';

export type ShareKind = 'public' | 'mentor';
export type ShareOpts = {
  /** '' = every trading account */
  acct: string;
  /** Show dollar amounts (otherwise only percentages, counts and win/loss) */
  money: boolean;
  /** Show notes, setups and mistakes on each trade */
  notes: boolean;
};
export type ShareDoc = {
  uid: string; kind: ShareKind; opts: ShareOpts; name: string; createdMs: number; views?: number;
  /** Mentor links: the signed-in person who accepted the invite */
  mentorUid?: string; mentorName?: string; mentorEmail?: string; acceptedMs?: number;
};

export type ShareTrade = {
  id: string; close: string; symbol: string; side: 'long' | 'short'; win: -1 | 0 | 1;
  qty?: number; entry?: number; exit?: number; pnl?: number; holdMin: number;
  setup?: string; mistakes?: string[]; notes?: string; rating?: number;
};
export type ShareGroup = { label: string; n: number; wr: number; net?: number };
export type ShareView = {
  owner: string; acct: string; kind: ShareKind; money: boolean; notes: boolean;
  from: string; to: string; n: number; wr: number; pf: number; rr: number; score: number;
  dayN: number; dayWr: number; mcw: number; mcl: number; holdMin: number;
  amounts?: { net: number; avgW: number; avgL: number; bestDay: number; worstDay: number; dd: number; fees: number };
  /** Equity curve: dollars when amounts are shown, otherwise scaled to -1..1 (shape only) */
  equity: number[];
  /** Day → P&L in dollars, or +1 / -1 / 0 when amounts are hidden */
  days: Record<string, number>;
  symbols: ShareGroup[]; setups: ShareGroup[]; mistakes: ShareGroup[];
  trades: ShareTrade[]; total: number;
};

export const SHARE_TRADES = { public: 50, mentor: 1000 } as const;
const r2 = (x: number) => Math.round(x * 100) / 100;
const fin = (x: number) => (Number.isFinite(x) ? r2(x) : 99);

/** Pick up to `max` evenly spaced points of a series (always keeping the last). */
export function sample(xs: number[], max = 120): number[] {
  if (xs.length <= max) return xs;
  const out: number[] = [];
  for (let i = 0; i < max; i++) out.push(xs[Math.round((i * (xs.length - 1)) / (max - 1))]);
  return out;
}

export function buildShareView(all: Trade[], opts: ShareOpts, owner: string, kind: ShareKind): ShareView {
  const ts = all.filter((t) => !opts.acct || t.account === opts.acct).slice().sort(byClose);
  const s = stats(ts), money = !!opts.money, notes = !!opts.notes;
  let eq = 0; const curve = ts.map((t) => (eq += t.pnl));
  const peak = Math.max(1e-9, ...curve.map(Math.abs));
  const equity = sample(money ? curve.map(r2) : curve.map((v) => Math.round((v / peak) * 1000) / 1000));
  const days: Record<string, number> = {};
  for (const [d, v] of Object.entries(s.days)) days[d] = money ? r2(v) : v > 0 ? 1 : v < 0 ? -1 : 0;
  const grp = (fn: (t: Trade) => string | string[] | undefined | null): ShareGroup[] =>
    groupBy(ts, fn).sort((a, b) => b.n - a.n).slice(0, 12).map((g) => ({ label: g.label, n: g.n, wr: g.n ? r2(g.w / g.n) : 0, ...(money ? { net: r2(g.net) } : {}) }));
  const last = ts.slice(-SHARE_TRADES[kind]).reverse();
  return {
    owner, acct: opts.acct, kind, money, notes,
    from: ts[0]?.closeTime || '', to: ts[ts.length - 1]?.closeTime || '',
    n: s.n, wr: r2(s.wr), pf: fin(s.pf), rr: fin(s.rr), score: edge(s).score,
    dayN: s.dayN, dayWr: r2(s.dayWr), mcw: s.mcw, mcl: s.mcl, holdMin: Math.round(s.hold),
    ...(money ? { amounts: { net: r2(s.net), avgW: r2(s.avgW), avgL: r2(s.avgL), bestDay: r2(s.bestDay), worstDay: r2(s.worstDay), dd: r2(s.dd), fees: r2(s.fees) } } : {}),
    equity, days,
    symbols: grp((t) => t.symbol),
    setups: notes ? grp((t) => t.setup) : [],
    mistakes: notes ? grp((t) => t.mistakes) : [],
    trades: last.map((t) => ({
      id: t.id, close: t.closeTime, symbol: t.symbol, side: t.side, win: (t.pnl > 0 ? 1 : t.pnl < 0 ? -1 : 0) as -1 | 0 | 1,
      holdMin: Math.max(0, Math.round(holdMin(t))),
      ...(money ? { qty: t.qty, entry: t.entry, exit: t.exit, pnl: r2(t.pnl) } : {}),
      ...(notes ? { setup: t.setup || undefined, mistakes: t.mistakes?.length ? t.mistakes : undefined, notes: t.notes ? t.notes.slice(0, 2000) : undefined, rating: t.rating } : {}),
    })),
    total: ts.length,
  };
}

/** Clean options coming from the browser. Mentor links always include amounts and notes. */
export function cleanOpts(o: any, kind: ShareKind, accounts: string[]): ShareOpts {
  const acct = typeof o?.acct === 'string' && accounts.includes(o.acct) ? o.acct : '';
  return kind === 'mentor' ? { acct, money: true, notes: true } : { acct, money: !!o?.money, notes: !!o?.notes };
}

/** A comment on a mentor link: about one trade (tradeId) or the whole journal (no tradeId). */
export type ShareComment = {
  id: string; tradeId?: string; label?: string; text: string;
  by: 'owner' | 'mentor'; name: string; createdMs: number; readOwner: boolean; readMentor: boolean;
};
export const COMMENT_MAX = 2000;
/** Clean a new comment from the browser; null when empty or too long. */
export function cleanComment(b: any): { text: string; tradeId?: string; label?: string } | null {
  const text = typeof b?.text === 'string' ? b.text.replace(/\r/g, '').trim() : '';
  if (!text || text.length > COMMENT_MAX) return null;
  const tradeId = typeof b?.tradeId === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(b.tradeId) ? b.tradeId : undefined;
  const label = tradeId && typeof b?.label === 'string' ? b.label.replace(/[\u0000-\u001f]/g, ' ').slice(0, 80) : undefined;
  return { text, ...(tradeId ? { tradeId } : {}), ...(label ? { label } : {}) };
}

/** How many mentors a plan allows: -1 = unlimited, 0 = none (can still be someone else's mentor). */
export const mentorRoom = (limit: number, used: number) => (limit < 0 ? Infinity : Math.max(0, limit - used));
