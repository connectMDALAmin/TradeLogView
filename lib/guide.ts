// Onboarding content: welcome tour, getting-started checklist, (?) tips and the Help page.
// English text is the key; translations live in lib/guide-i18n.ts.
import type { Trade } from './stats';

export type TourStep = { sel?: string; title: string; body: string; optional?: boolean };
export const TOUR: TourStep[] = [
  { title: 'Welcome to TradeLogView', body: 'A 1-minute tour of where everything is. Skip it if you like; you can replay it from Help any time.' },
  { sel: '.nadd', title: 'Add your trades', body: 'Start here. Create your trading account, then import a CSV from your broker or add a single trade by hand.' },
  { sel: '[data-tour="/app/import"]', title: 'Import from any broker', body: 'Upload your broker or MT4/MT5 history as CSV. Duplicates are skipped and cent accounts are converted for you.' },
  { sel: '[data-tour="/app"]', title: 'Dashboard', body: 'Net P&L, win rate, profit factor and Edge score at a glance. Tap any (?) to see what a number means.' },
  { sel: '[data-tour="/app/trades"]', title: 'Trades', body: 'Every trade in one list. Open a trade to see its chart and add notes, tags, stop loss and target. Mark it reviewed when done.' },
  { sel: '[data-tour="/app/journal"]', title: 'Journal', body: 'Write a short plan before the market opens and a review after. The checklist keeps you on your rules.' },
  { sel: '[data-tour="/app/reports"]', title: 'Reports', body: 'Find what makes and loses you money: by setup, mistake, symbol, weekday and hour.' },
  { sel: '[data-tour="/app/playbooks"]', title: 'Playbooks', body: 'Write the rules of your best setups, then link trades to them to check if you follow your rules.' },
  { sel: '.tctl select', optional: true, title: 'Filter everything', body: 'Pick a date range and an account here. Every page follows this filter.' },
  { sel: '.pbtn', title: 'Your profile and help', body: 'Open this menu for your profile, plan, the help center and support tickets. You can replay this tour from here too.' },
];

export type CheckCtx = { accounts?: string[]; trades: Trade[]; journal: Record<string, unknown>; playbooks: unknown[]; refs: unknown[] };
export type CheckItem = { k: string; label: string; href: string; done: (c: CheckCtx) => boolean };
const tagged = (t: Trade) => !!(t.setup || (t.mistakes || []).length || (t.tags || []).length || (t.tg && Object.values(t.tg).some((v) => v && v.length)));
export const CHECKLIST: CheckItem[] = [
  { k: 'acct', label: 'Create your trading account', href: '/app/import', done: (c) => (c.accounts || []).length > 0 || c.trades.length > 0 },
  { k: 'trades', label: 'Import or add your first trades', href: '/app/import', done: (c) => c.trades.length > 0 },
  { k: 'tag', label: 'Tag a trade with a setup or mistake', href: '/app/trades', done: (c) => c.trades.some(tagged) },
  { k: 'review', label: 'Open a trade and mark it reviewed', href: '/app/trades', done: (c) => c.trades.some((t) => !!t.reviewed) },
  { k: 'journal', label: 'Write your first journal entry', href: '/app/journal', done: (c) => Object.keys(c.journal).length > 0 },
  { k: 'playbook', label: 'Create a playbook for your best setup', href: '/app/playbooks', done: (c) => c.playbooks.length > 0 },
  { k: 'invite', label: 'Invite a friend and earn free Pro days', href: '/app/referrals', done: (c) => c.refs.length > 0 },
];

export const TIPS: Record<string, [string, string]> = {
  netpnl: ['Net P&L', 'Total profit minus total loss, after fees, for the dates and account you picked.'],
  winrate: ['Trade win %', 'The share of trades that closed in profit. 60% means 6 of every 10 trades won.'],
  pf: ['Profit factor', 'Money won ÷ money lost. Above 1 means you are profitable; 2 means you win $2 for every $1 you lose.'],
  daywin: ['Day win %', 'The share of trading days that ended in profit.'],
  avgwl: ['Avg win / loss', 'Your average winning trade ÷ your average losing trade. Above 1 means your wins are bigger than your losses.'],
  edge: ['Edge score', 'One score from 0 to 100 that blends win rate, profit factor, win/loss size, consistency and drawdown. Higher is better.'],
  equity: ['Cumulative net P&L', 'Your running result, trade by trade. Max drawdown is the biggest drop from a high point.'],
  daily: ['Net daily P&L', 'Each bar is one trading day: green for profit, red for loss.'],
  whatif: ['What if…', 'Shows how your result would change without certain trades, like your worst day. It shows which habits cost you most.'],
  insights: ['Insights', 'Automatic notes about your patterns, like your best hour or weakest symbol. Needs at least 8 trades.'],
  calendar: ['P&L calendar', 'Profit or loss for each day. Click a day to open that day’s journal.'],
  expectancy: ['Expectancy', 'Average profit per trade. Positive means your trading makes money over many trades.'],
  drawdown: ['Max drawdown', 'The biggest fall from a peak in your account before it made a new high.'],
  r: ['R-multiple', 'Profit measured in units of risk. 1R = distance from entry to stop loss. +2R means you made twice what you risked.'],
  planned: ['Planned R', 'Target distance ÷ stop distance, set before you enter. 1 : 2 means you aim to make twice your risk.'],
  tags: ['Tag reports', 'Compare results for each tag (setup, mistake, emotion…) to find what works and what to stop doing.'],
  playbook: ['Playbook', 'A written set of rules for one setup. Linking trades to it shows if you follow your own rules.'],
  reviewed: ['Reviewed', 'Mark a trade reviewed after you check its chart and write notes. Filter Trades by “Not reviewed” to find the rest.'],
};

export type Faq = [string, string];
export const FAQS: Faq[] = [
  ['How do I get my trades from my broker?', 'In your broker’s client area or trading platform, export your closed-trade history. In MT5: History tab → right-click → Report → Open XML, then open it in Excel or Google Sheets and save it as CSV. Then go to Import and upload the file.'],
  ['My numbers look 100 times too big', 'You have a cent account. Undo the import on the Import page, choose Cents and import again (or tap “Use cents” in the warning).'],
  ['Symbols look like XAUUSDm or EURUSD.pro', 'Broker suffixes are removed automatically for charts. To rename them everywhere, use “Fix symbol names” on the Import page.'],
  ['How do I see R-multiples?', 'Open a trade and enter your stop loss (and target). TradeLogView then shows planned and realized R for that trade and in Reports.'],
  ['How do I delete my data?', 'Go to Account → Delete data. You can delete one trading account or all your data.'],
  ['How many trading accounts can I add?', 'It depends on your plan. See Plan & billing for your limit.'],
  ['How do I get Pro for free?', 'Invite friends from Refer & earn: you get extra Pro days for every friend who joins and adds trades. You can also trade through our IB partner; see Plan & billing.'],
  ['Who can see my trades?', 'Only you. Your trades are stored in your own account. See the Privacy policy for details.'],
  ['How do I change language or dark mode?', 'Open the profile menu at the top right to change language. Use the sun/moon button for dark mode.'],
];

export const START_STEPS: [string, string, string][] = [
  ['Import your trades', 'Create your trading account, then upload a broker CSV or add trades by hand.', '/app/import'],
  ['Review each trade', 'Open a trade, add tags, notes, stop loss and target.', '/app/trades'],
  ['Keep a journal', 'A short plan before the market and a review after.', '/app/journal'],
  ['Read your reports', 'Find your best setups and your costliest mistakes.', '/app/reports'],
];

/* One-line pro tips shown while the app loads */
export const PRO_TIPS: string[] = [
  'Decide your stop loss before you enter, not after.',
  'Risk the same small amount on every trade, like 1% of your account.',
  'A losing trade that followed your rules is a good trade.',
  'Review your worst day every week. Mistakes repeat until you name them.',
  'Tag every mistake. Reports will show which one costs you the most.',
  'Fewer, better trades usually beat more trades.',
  'Stop trading for the day after 3 losses in a row.',
  'Write tomorrow’s plan tonight, when the market is closed and you are calm.',
  'If you can’t explain why you entered, you shouldn’t have entered.',
  'Profit factor above 1.5 with steady drawdowns is a strong edge.',
  'Your best setup deserves a playbook. Write its rules once.',
  'Don’t move your stop loss further away. Ever.',
  'Check your P&L by hour. Many traders lose most in one time window.',
  'A green day isn’t the goal. Following your plan is.',
  'Import trades daily so your journal stays honest and fresh.',
  'Mark each trade reviewed. Unreviewed trades teach you nothing.',
];
