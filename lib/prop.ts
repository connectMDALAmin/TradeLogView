// Prop firm challenge tracker math. Presets come from each firm's published rules (checked PROP_CHECKED);
// firms change rules often, so the UI always lets the trader edit the numbers.

export const PROP_CHECKED = '2026-12-03';

export type PropRules = { target: number; daily: number; max: number; minDays: number };
export type Preset = PropRules & { id: string; firm: string; name: string };

export const PRESETS: Preset[] = [
  { id: 'ftmo2-1', firm: 'FTMO', name: '2-Step · Challenge', target: 10, daily: 5, max: 10, minDays: 4 },
  { id: 'ftmo2-2', firm: 'FTMO', name: '2-Step · Verification', target: 5, daily: 5, max: 10, minDays: 4 },
  { id: 'ftmo1', firm: 'FTMO', name: '1-Step', target: 10, daily: 3, max: 10, minDays: 0 },
  { id: 'fn2-1', firm: 'FundedNext', name: 'Stellar 2-Step · Phase 1', target: 8, daily: 5, max: 10, minDays: 5 },
  { id: 'fn2-2', firm: 'FundedNext', name: 'Stellar 2-Step · Phase 2', target: 5, daily: 5, max: 10, minDays: 5 },
  { id: 'fn1', firm: 'FundedNext', name: 'Stellar 1-Step', target: 10, daily: 3, max: 6, minDays: 2 },
  { id: 'fnl-1', firm: 'FundedNext', name: 'Stellar Lite · Phase 1', target: 8, daily: 4, max: 8, minDays: 2 },
  { id: 'fnl-2', firm: 'FundedNext', name: 'Stellar Lite · Phase 2', target: 4, daily: 4, max: 8, minDays: 2 },
];

export type PropIn = PropRules & {
  size: number;       // initial account size
  balance: number;    // closed balance now
  equity?: number;    // balance + open P/L (defaults to balance)
  dayStart?: number;  // balance at the start of today (defaults to balance)
  days: number;       // trading days done
  riskPct: number;    // planned risk per trade, % of initial size
};

export type PropOut = {
  status: 'passed' | 'breached' | 'days' | 'open';
  goal: number; toGo: number; progress: number;      // target balance, money left, 0..1
  dailyFloor: number; maxFloor: number;               // equity must stay above these
  roomToday: number; roomTotal: number; room: number; // money you can still lose (today / overall / binding)
  binding: 'daily' | 'max';
  riskAmt: number; lossesLeft: number;                // losing trades in a row before a breach
  daysLeft: number;
};

const ok = (n: number) => Number.isFinite(n);
const c2 = (n: number) => Math.round(n * 100) / 100;

/** Static max loss on the initial size; daily loss measured from the balance at the start of the day, sized on the initial balance (FTMO and FundedNext style). */
export function challenge(x: PropIn): PropOut | null {
  const { size, balance, target, daily, max } = x;
  if (!(size > 0) || !ok(balance) || !(target > 0) || !(daily > 0) || !(max > 0)) return null;
  const equity = ok(x.equity as number) ? (x.equity as number) : balance;
  const dayStart = ok(x.dayStart as number) ? (x.dayStart as number) : balance;
  const goal = c2(size * (1 + target / 100));
  const dailyFloor = c2(dayStart - size * daily / 100), maxFloor = c2(size * (1 - max / 100));
  const roomToday = c2(equity - dailyFloor), roomTotal = c2(equity - maxFloor);
  const binding = roomToday <= roomTotal ? 'daily' : 'max';
  const room = Math.min(roomToday, roomTotal);
  const riskAmt = c2(size * Math.max(0, x.riskPct || 0) / 100);
  const daysLeft = Math.max(0, (x.minDays || 0) - Math.max(0, x.days || 0));
  const hit = balance >= goal - 1e-9;
  const status = room <= 0 ? 'breached' : hit ? (daysLeft > 0 ? 'days' : 'passed') : 'open';
  return {
    status, goal, toGo: c2(Math.max(0, goal - balance)), progress: Math.min(1, Math.max(0, (balance - size) / (goal - size))),
    dailyFloor, maxFloor, roomToday, roomTotal, room: Math.max(0, room), binding,
    riskAmt, lossesLeft: riskAmt > 0 ? Math.max(0, Math.floor((room + 1e-9) / riskAmt)) : NaN, daysLeft,
  };
}
