// Comparison pages (/compare). Facts about other products come from their own pricing pages,
// checked on CHECKED; update them when prices change. Only list TradeLogView features that exist today.

export const CHECKED = '2026-12-13';

export type Tool = {
  id: string; name: string; site: string; pricing: string;
  price: string; free: string; trial: string; sync: string; replay: string; ai: string;
  good: string[]; watch: string[];
};

export const TOOLS_CMP: Record<string, Tool> = {
  tradelogview: {
    id: 'tradelogview', name: 'TradeLogView', site: 'https://tradelogview.com', pricing: 'https://tradelogview.com/pricing',
    price: 'Pro $19/mo ($15/mo yearly), or free with our partner broker', free: 'Starter free forever; +1 month of Pro per referral', trial: 'No card needed',
    sync: 'No — CSV and MT4/MT5 history import', replay: 'Chart-replay backtesting (3 practice accounts free, unlimited on Pro); replay of your own trades coming soon', ai: 'Yes — AI coach, Ask AI and AI agents (5 credits a month free, 1,500 on Pro)',
    good: ['Starter is free forever, and Pro can stay free through the partner broker or referrals', 'AI coach and chart-replay backtesting, with a little of both on the free plan', 'Built for forex, gold and MT4/MT5 traders, including cent accounts', 'Free position size, pip value, risk-reward and profit calculators', 'Ten languages, including Bangla and Hindi'],
    watch: ['No direct broker sync yet: you import a CSV or MT4/MT5 history file', 'Replay of your own past trades and automated backtest runs are not out yet', 'No mobile app; it works in the phone browser'],
  },
  tradezella: {
    id: 'tradezella', name: 'TradeZella', site: 'https://www.tradezella.com', pricing: 'https://www.tradezella.com/pricing',
    price: 'Essential $35/mo, Pro $59/mo', free: 'No free plan', trial: 'None listed on the pricing page',
    sync: 'Yes (auto-sync, upload or manual)', replay: 'Pro plan (1-second chart)', ai: 'Yes — 500 or 1,500 AI credits a month',
    good: ['Polished journal with a large set of reports', 'Trade replay and automated backtesting on Pro', 'Broker auto-sync on both plans'],
    watch: ['The cheapest plan tracks one active account', 'Replay and automated backtests need Pro at $59 a month', 'No free plan'],
  },
  tradervue: {
    id: 'tradervue', name: 'Tradervue', site: 'https://www.tradervue.com', pricing: 'https://www.tradervue.com/site/pricing/',
    price: 'Silver $29.95/mo, Gold $49.95/mo', free: 'Limited free plan', trial: 'Free trial on paid plans (length not stated)',
    sync: 'Yes (broker sync)', replay: 'Not listed', ai: 'Not listed',
    good: ['Long-running journal with mentor and trade-sharing features', 'Unlimited trades and accounts on paid plans', 'A free plan to try the basics'],
    watch: ['Exit, max-potential and commission analysis are Gold-only', 'No annual price listed on the pricing page', 'Strongest for stocks; check support for your market'],
  },
  edgewonk: {
    id: 'edgewonk', name: 'Edgewonk', site: 'https://edgewonk.com', pricing: 'https://edgewonk.com/pricing',
    price: '$35/mo or $197/yr (one plan)', free: 'No free plan', trial: '14-day money-back guarantee',
    sync: 'Yes — MT4, MT5 and Interactive Brokers', replay: 'Not listed', ai: 'Not listed',
    good: ['One plan with every feature, no tiers', 'Auto-sync for MT4 and MT5', 'Strong focus on trading psychology and custom stats'],
    watch: ['No free plan or free trial (refund window instead)', 'VAT is added for EU and UK buyers'],
  },
  tradersync: {
    id: 'tradersync', name: 'TraderSync', site: 'https://tradersync.com', pricing: 'https://tradersync.com/pricing/',
    price: '$29.95, $49.95 or $79.95/mo', free: 'No free plan', trial: '7-day free trial',
    sync: 'Yes (broker imports)', replay: 'Yes (resolution depends on plan)', ai: 'Yes — AI Q&A and insights',
    good: ['iOS and Android apps', 'AI insights and trade replay', 'Wide broker support'],
    watch: ['AI and finer replay sit in the higher plans', 'No refunds once billed'],
  },
};

export type Cmp = {
  slug: string; title: string; desc: string; h1: string; kicker: string; intro: string;
  tools: string[]; verdict: { h: string; p: string }[]; faq: { q: string; a: string }[];
  sources: [string, string][]; related: string[];
};

const SRC: Record<string, [string, string]> = {
  tradezella: ['TradeZella pricing', 'https://www.tradezella.com/pricing'],
  tradervue: ['Tradervue pricing', 'https://www.tradervue.com/site/pricing/'],
  edgewonk: ['Edgewonk pricing', 'https://edgewonk.com/pricing'],
  tradersync: ['TraderSync pricing', 'https://tradersync.com/pricing/'],
  tradelogview: ['TradeLogView pricing', 'https://tradelogview.com/pricing'],
};

export const COMPARES: Cmp[] = [
  {
    slug: 'best-trading-journal', kicker: 'Comparison',
    title: 'Best Trading Journal Software 2026: Top Apps Compared',
    desc: 'Compare the best trading journals in 2026 — TradeZella, Tradervue, Edgewonk, TraderSync and TradeLogView — by price, free plan, broker sync, replay and AI.',
    h1: 'Best trading journal software in 2026',
    intro: 'Every journal below records your trades and shows your win rate and profit factor. They differ in price, broker sync, replay and AI. Here is how the main ones compare, with prices taken from each company’s own pricing page.',
    tools: ['tradelogview', 'tradezella', 'tradervue', 'edgewonk', 'tradersync'],
    verdict: [
      { h: 'If you want the most features', p: 'TradeZella Pro and TraderSync’s higher plans add trade replay, automated backtesting and AI on top of the journal. You pay $50–$80 a month for that. TradeLogView Pro includes an AI coach and chart-replay backtesting for $19 a month.' },
      { h: 'If you trade MT4 or MT5', p: 'Edgewonk syncs MT4 and MT5 directly. TradeLogView imports your MT4/MT5 history file and handles cent accounts, gold and indices, and you can start free.' },
      { h: 'If you want to start free', p: 'Tradervue has a limited free plan. TradeLogView’s Starter plan is free forever, and Pro is free when you trade through its partner broker or invite friends.' },
    ],
    faq: [
      { q: 'Which trading journal is best for beginners?', a: 'One you will actually use every day. Start with a free option such as Tradervue’s free plan or TradeLogView’s free-forever Starter plan, log every trade for a few weeks, then decide whether you need replay or AI.' },
      { q: 'Is there a free trading journal?', a: 'Yes. Tradervue has a limited free plan, and TradeLogView’s Starter plan is free forever, with Pro free through referrals or its partner broker. A spreadsheet also works, but you lose the automatic statistics.' },
      { q: 'Do I need broker auto-sync?', a: 'It saves time if you trade every day. If you trade a few times a week, importing a CSV or MT4/MT5 history file once a week works just as well.' },
    ],
    sources: [SRC.tradezella, SRC.tradervue, SRC.edgewonk, SRC.tradersync, SRC.tradelogview], related: ['tradezella-alternative', 'how-to-keep-a-trading-journal', 'profit-factor-explained'],
  },
  {
    slug: 'tradezella-vs-tradervue', kicker: 'TradeZella vs Tradervue',
    title: 'TradeZella vs Tradervue (2026): Price and Features',
    desc: 'TradeZella vs Tradervue compared: prices, free plan, broker sync, trade replay, AI and who each one suits — plus a cheaper alternative for forex and MT5 traders.',
    h1: 'TradeZella vs Tradervue',
    intro: 'TradeZella is the newer, feature-heavy journal with replay and AI. Tradervue is the long-running one with a free plan and mentor tools. Here is how they compare on price and features.',
    tools: ['tradezella', 'tradervue', 'tradelogview'],
    verdict: [
      { h: 'Choose TradeZella if', p: 'you want trade replay, automated backtesting and AI in one place, and $59 a month for Pro is within budget.' },
      { h: 'Choose Tradervue if', p: 'you want to start on a free plan, share trades with a mentor, and mainly trade stocks.' },
      { h: 'Consider TradeLogView if', p: 'you trade forex, gold or indices on MT4/MT5 and want a journal with an AI coach and chart-replay backtesting that you can start free, with Pro free through the partner broker.' },
    ],
    faq: [
      { q: 'Is TradeZella better than Tradervue?', a: 'TradeZella has more built-in tools such as replay, backtesting and AI. Tradervue costs less to start, has a free plan and a strong mentor feature. Which is better depends on whether you will use those extra tools.' },
      { q: 'Which is cheaper, TradeZella or Tradervue?', a: 'On monthly billing Tradervue Silver ($29.95) costs less than TradeZella Essential ($35), and Tradervue also has a limited free plan. Check both pricing pages for current yearly offers.' },
    ],
    sources: [SRC.tradezella, SRC.tradervue, SRC.tradelogview], related: ['best-trading-journal', 'tradezella-alternative', 'how-to-keep-a-trading-journal'],
  },
  {
    slug: 'tradezella-vs-edgewonk', kicker: 'TradeZella vs Edgewonk',
    title: 'TradeZella vs Edgewonk (2026): Which Is Worth It?',
    desc: 'TradeZella vs Edgewonk: pricing, MT4/MT5 sync, replay, AI, refunds and which suits forex traders — compared from each company’s own pricing page.',
    h1: 'TradeZella vs Edgewonk',
    intro: 'Both are popular with forex traders. TradeZella splits features across plans; Edgewonk sells one plan with everything. Here is the difference in price and features.',
    tools: ['tradezella', 'edgewonk', 'tradelogview'],
    verdict: [
      { h: 'Choose TradeZella if', p: 'you want trade replay, backtesting and AI credits, and you track one account (Essential) or are happy to pay for Pro.' },
      { h: 'Choose Edgewonk if', p: 'you trade MT4/MT5, want direct sync and a single price for every feature, and prefer paying yearly ($197).' },
      { h: 'Consider TradeLogView if', p: 'you want to try a journal, an AI coach and chart-replay backtesting free before paying anything, and an MT4/MT5 history import is enough for you.' },
    ],
    faq: [
      { q: 'Does Edgewonk have a free trial?', a: 'Its pricing page does not list a free trial. It offers a 14-day money-back guarantee instead.' },
      { q: 'Which is better for MT5, TradeZella or Edgewonk?', a: 'Both import MT5 trades. Edgewonk lists direct MT4 and MT5 sync on its pricing page, and has one plan with every feature.' },
    ],
    sources: [SRC.tradezella, SRC.edgewonk, SRC.tradelogview], related: ['best-trading-journal', 'mt5-trading-journal', 'export-mt5-trade-history'],
  },
];

export const findCompare = (slug: string) => COMPARES.find((c) => c.slug === slug);
