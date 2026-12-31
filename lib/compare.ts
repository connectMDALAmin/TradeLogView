// Comparison pages (/compare). Facts about other products come from their own pricing pages,
// checked on CHECKED; update them when prices change. Only list TradeLogView features that exist today.

export const CHECKED = '2027-01-01';

export type Tool = {
  id: string; name: string; site: string; pricing: string;
  price: string; free: string; trial: string; sync: string; replay: string; ai: string;
  good: string[]; watch: string[];
};

export const TOOLS_CMP: Record<string, Tool> = {
  tradelogview: {
    id: 'tradelogview', name: 'TradeLogView', site: 'https://tradelogview.com', pricing: 'https://tradelogview.com/pricing',
    price: 'Pro $19/mo ($15/mo yearly), or free with our partner broker', free: 'Starter free forever; +1 month of Pro per referral', trial: 'No card needed',
    sync: 'No — CSV and MT4/MT5 history import', replay: 'Chart-replay backtesting (3 practice accounts free, unlimited on Pro); replay of your own trades coming soon', ai: 'Yes — AI coach, Ask AI and AI agents (50 credits a month free, 2,000 on Pro)',
    good: ['Starter is free forever, and Pro can stay free through the partner broker or referrals', 'AI coach and chart-replay backtesting, with a little of both on the free plan', 'Built for forex, gold and MT4/MT5 traders, including cent accounts', 'Free position size, pip value, risk-reward and profit calculators', 'Ten languages, including Bangla and Hindi'],
    watch: ['No direct broker sync yet: you import a CSV or MT4/MT5 history file', 'Replay of your own past trades and automated backtest runs are not out yet', 'No mobile app; it works in the phone browser'],
  },
  tradezella: {
    id: 'tradezella', name: 'TradeZella', site: 'https://www.tradezella.com', pricing: 'https://www.tradezella.com/pricing',
    price: 'Essential $35/mo ($315/yr), Pro $59/mo ($531/yr)', free: 'No free plan', trial: 'None listed on the pricing page',
    sync: 'Yes — auto-sync for 500+ brokers and prop firms (e.g. Tradovate, NinjaTrader, MT5) on both plans', replay: 'Pro plan (1-second chart); manual backtesting on both plans', ai: 'Yes — 500 or 1,500 AI credits a month',
    good: ['Polished journal with a large set of reports', 'Manual backtesting on both plans (10 strategies on Essential); trade replay and automated AI backtesting on Pro', 'Broker auto-sync for 500+ brokers and prop firms on both plans'],
    watch: ['The cheapest plan tracks one active account', 'Replay and automated backtests need Pro at $59 a month', 'No free plan'],
  },
  tradervue: {
    id: 'tradervue', name: 'Tradervue', site: 'https://www.tradervue.com', pricing: 'https://www.tradervue.com/site/pricing/',
    price: 'Silver $29.95/mo, Gold $49.95/mo', free: 'Limited free plan', trial: 'Free trial on paid plans (length not stated)',
    sync: 'Yes (broker sync on both paid plans)', replay: 'Not listed', ai: 'Not listed',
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
    price: '$29.95, $49.95 or $79.95/mo', free: 'Free Basic plan: 30 file-imported executions a month', trial: '7-day free trial on paid plans (card needed)',
    sync: 'Yes (broker imports)', replay: 'Yes (resolution depends on plan)', ai: 'Yes — AI Q&A and insights',
    good: ['iOS and Android apps', 'AI insights and trade replay', 'Wide broker support'],
    watch: ['AI and finer replay sit in the higher plans', 'No refunds once billed'],
  },
  tradetally: {
    id: 'tradetally', name: 'TradeTally', site: 'https://tradetally.io', pricing: 'https://tradetally.io/pricing',
    price: 'Pro $15/mo or $135/yr', free: 'Free plan with unlimited stored trades and 200 AI credits a month', trial: '14-day Pro trial after your first 20 imported trades, no card',
    sync: 'Pro only — Schwab, Interactive Brokers, TradeStation, Alpaca, Webull, OANDA, Trading 212', replay: 'Not listed', ai: 'Yes — 200 AI credits a month free, 1,000 on Pro',
    good: ['Generous free plan: unlimited trades and 200 AI credits a month', 'Behavioral analysis (revenge trading, size creep) on Pro', 'iOS app'],
    watch: ['Broker sync is Pro-only and lists mostly US stock brokers plus OANDA', 'MT4/MT5 import is not listed on the pricing page', 'No trade replay or backtesting listed'],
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
  tradetally: ['TradeTally pricing', 'https://tradetally.io/pricing'],
  tradelogview: ['TradeLogView pricing', 'https://tradelogview.com/pricing'],
};

export const COMPARES: Cmp[] = [
  {
    slug: 'best-trading-journal', kicker: 'Comparison',
    title: 'Best Trading Journal Software 2027: Top Apps Compared',
    desc: 'Compare the best trading journals in 2027: TradeZella, Tradervue, Edgewonk, TraderSync, TradeTally and TradeLogView by price, free plan, sync, replay and AI.',
    h1: 'Best trading journal software in 2027',
    intro: 'Every journal below records your trades and shows your win rate and profit factor. They differ in price, broker sync, replay and AI. Here is how the main ones compare, with prices taken from each company’s own pricing page.',
    tools: ['tradelogview', 'tradezella', 'tradervue', 'edgewonk', 'tradersync', 'tradetally'],
    verdict: [
      { h: 'If you want the most features', p: 'TradeZella Pro and TraderSync’s higher plans add trade replay, automated backtesting and AI on top of the journal. You pay $50–$80 a month for that. TradeLogView Pro includes an AI coach and chart-replay backtesting for $19 a month.' },
      { h: 'If you trade MT4 or MT5', p: 'Edgewonk syncs MT4 and MT5 directly. TradeLogView imports your MT4/MT5 history file and handles cent accounts, gold and indices, and you can start free.' },
      { h: 'If you want to start free', p: 'Four have free plans. TradeTally’s free plan has unlimited trades and the most free AI credits. Tradervue’s is limited, and TraderSync’s Basic plan imports 30 executions a month from files. TradeLogView’s Starter is free forever and adds MT4/MT5 import and chart-replay backtesting, and Pro is free through its partner broker or referrals.' },
    ],
    faq: [
      { q: 'Which trading journal is best for beginners?', a: 'One you will actually use every day. Start with a free option such as Tradervue’s free plan or TradeLogView’s free-forever Starter plan, log every trade for a few weeks, then decide whether you need replay or AI.' },
      { q: 'Is there a free trading journal?', a: 'Yes. TradeTally and TradeLogView have free plans with no time limit, and Tradervue and TraderSync have limited free plans. A spreadsheet also works, but you lose the automatic statistics.' },
      { q: 'Do I need broker auto-sync?', a: 'It saves time if you trade every day. If you trade a few times a week, importing a CSV or MT4/MT5 history file once a week works just as well.' },
    ],
    sources: [SRC.tradezella, SRC.tradervue, SRC.edgewonk, SRC.tradersync, SRC.tradetally, SRC.tradelogview], related: ['tradezella-vs-tradervue', 'tradezella-alternative', 'tradetally-vs-tradelogview', 'how-to-keep-a-trading-journal'],
  },
  {
    slug: 'tradezella-vs-tradervue', kicker: 'TradeZella vs Tradervue',
    title: 'Tradervue vs TradeZella (2027): Pricing, Features, Free Plan',
    desc: 'Tradervue vs TradeZella: monthly and yearly prices, free plan, broker sync, trade replay, AI and account limits, checked on each pricing page, and who each one suits.',
    h1: 'Tradervue vs TradeZella: which trading journal is better?',
    intro: 'Tradervue is the long-running journal with a free plan, unlimited accounts and mentor tools. TradeZella is the newer, feature-heavy one with backtesting on both plans, plus trade replay and AI backtests on Pro. The short answer: Tradervue costs less to start and suits stock traders who share trades with a mentor; TradeZella gives you more built-in tools if you will pay $59 a month for Pro. Details below come from each company’s own pricing page.',
    tools: ['tradezella', 'tradervue', 'tradelogview'],
    verdict: [
      { h: 'Choose TradeZella if', p: 'you want trade replay, automated backtesting and AI in one place, and $59 a month for Pro is within budget.' },
      { h: 'Choose Tradervue if', p: 'you want to start on a free plan, share trades with a mentor, and mainly trade stocks.' },
      { h: 'Consider TradeLogView if', p: 'you trade forex, gold or indices on MT4/MT5 and want a journal with an AI coach and chart-replay backtesting that you can start free, with Pro free through the partner broker.' },
    ],
    faq: [
      { q: 'Is TradeZella better than Tradervue?', a: 'TradeZella has more built-in tools such as replay, backtesting and AI. Tradervue costs less to start, has a free plan and a strong mentor feature. Which is better depends on whether you will use those extra tools.' },
      { q: 'Which is cheaper, TradeZella or Tradervue?', a: 'On monthly billing Tradervue Silver ($29.95) costs less than TradeZella Essential ($35), and Tradervue also has a limited free plan. Paid yearly, TradeZella Essential works out to about $26 a month ($315 a year); Tradervue’s pricing page lists no yearly price.' },
      { q: 'How many accounts can I track?', a: 'Tradervue’s paid plans list unlimited trading accounts. TradeZella Essential tracks one active account (archived accounts are unlimited); Pro allows up to 50 active accounts.' },
      { q: 'Do Tradervue and TradeZella have AI?', a: 'TradeZella includes AI credits: 500 a month on Essential and 1,500 on Pro. Tradervue’s pricing page does not list AI features.' },
      { q: 'Do both sync with my broker?', a: 'Yes. Both list broker sync on their paid plans. If you trade forex on MT4 or MT5, check that your broker is on their supported list before paying, or use a journal that imports the MetaTrader history file.' },
      { q: 'Does TradeZella or Tradervue have backtesting?', a: 'TradeZella does: manual backtesting is on both plans (10 strategies on Essential, unlimited on Pro), and Pro adds trade replay and 10 automated AI backtest runs a month. Tradervue’s pricing page lists no replay or backtesting.' },
      { q: 'Does TradeZella or Tradervue work with MT5?', a: 'TradeZella’s pricing page lists MT5 among its 500+ auto-sync brokers and prop firms. Tradervue lists broker sync and imports but does not name MetaTrader on its pricing page, so check its supported-brokers list first. TradeLogView imports the MT5 history report file directly.' },
      { q: 'Which is better for forex traders?', a: 'Both started with stock traders in mind. TradeZella’s replay and backtesting work across markets; Tradervue is strongest for stocks. For forex, gold and MT4/MT5 accounts, including cent and prop firm accounts, TradeLogView is built for that and starts free.' },
    ],
    sources: [SRC.tradezella, SRC.tradervue, SRC.tradelogview], related: ['best-trading-journal', 'tradezella-alternative', 'tradezella-vs-edgewonk', 'mt5-trading-journal', 'how-to-keep-a-trading-journal'],
  },
  {
    slug: 'tradezella-vs-edgewonk', kicker: 'TradeZella vs Edgewonk',
    title: 'TradeZella vs Edgewonk (2027): Which Is Worth It?',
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
  {
    slug: 'tradetally-vs-tradelogview', kicker: 'TradeTally vs TradeLogView',
    title: 'TradeTally vs TradeLogView (2027): Free Trading Journals',
    desc: 'TradeTally vs TradeLogView: two trading journals with free plans. Compare price, AI credits, broker sync, MT4/MT5 import and backtesting.',
    h1: 'TradeTally vs TradeLogView',
    intro: 'Both journals have a free plan with no time limit and no card, so the choice comes down to what you trade. TradeTally leans toward US stock and options traders with broker sync; TradeLogView is built for forex, gold and MT4/MT5 traders, with chart-replay backtesting. Prices and features below come from each company’s own pricing page.',
    tools: ['tradetally', 'tradelogview'],
    verdict: [
      { h: 'Choose TradeTally if', p: 'you trade US stocks or options with Schwab, Interactive Brokers, TradeStation, Webull or Alpaca, want broker sync for $15 a month, use the free AI chat a lot, or want an iOS app.' },
      { h: 'Choose TradeLogView if', p: 'you trade forex, gold or indices on MT4/MT5, including cent and prop firm accounts, and want chart-replay backtesting, a prop firm challenge tracker and Pro that can stay free through the partner broker or referrals.' },
      { h: 'Try both free', p: 'Neither needs a card. Import the same month of trades into each and keep the one whose reports you actually open every week.' },
    ],
    faq: [
      { q: 'Is TradeTally free?', a: 'Yes. Its pricing page lists a free plan with unlimited stored trades, file import and 200 AI credits a month. Pro costs $15 a month or $135 a year and adds broker sync and behavioral analysis.' },
      { q: 'What is a good TradeTally alternative for forex and MT5?', a: 'TradeLogView imports MetaTrader 4 and 5 history reports and any broker CSV, handles gold, indices and cent accounts, and has chart-replay backtesting on the free plan. TradeTally’s pricing page does not list MT4/MT5 import.' },
      { q: 'Which has more free AI?', a: 'TradeTally: 200 AI credits a month on its free plan. TradeLogView’s free plan includes 50 AI credits a month, and Pro includes 2,000, more than TradeTally Pro’s 1,000.' },
      { q: 'Does either sync with my broker automatically?', a: 'TradeTally syncs several US brokers and OANDA on Pro. TradeLogView has no direct broker sync yet; you import a file, which takes about a minute a week.' },
    ],
    sources: [SRC.tradetally, SRC.tradelogview], related: ['best-trading-journal', 'free-trading-journal', 'mt5-trading-journal'],
  },
];

export const findCompare = (slug: string) => COMPARES.find((c) => c.slug === slug);
