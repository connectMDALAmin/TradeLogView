// Topic clusters: groups guides, tools and landing pages by subject so every page links to its neighbours.
// Every guide belongs to exactly one cluster (checked in tests).
export type Cluster = { id: string; name: string; intro: string; guides: string[]; tools: string[]; landings: string[] };

export const CLUSTERS: Cluster[] = [
  {
    id: 'journal', name: 'Keeping a trading journal',
    intro: 'How to start a journal, what to record and how to turn it into a routine that improves your trading.',
    guides: ['how-to-keep-a-trading-journal', 'trading-journal-for-beginners', 'how-to-backtest-a-trading-strategy'],
    tools: [], landings: ['trading-journal', 'free-trading-journal', 'trading-journal-template', 'ai-trading-journal', 'trading-performance-tracker'],
  },
  {
    id: 'stats', name: 'Trading statistics',
    intro: 'The numbers that tell you whether your trading works: profit factor, expectancy, R-multiples, win rate and drawdown.',
    guides: ['profit-factor-explained', 'trading-expectancy-explained', 'r-multiple-explained', 'win-rate-vs-risk-reward', 'max-drawdown-explained'],
    tools: ['profit-factor-calculator', 'expectancy-calculator', 'win-rate-calculator', 'max-drawdown-calculator', 'drawdown-recovery-calculator', 'risk-of-ruin-calculator'], landings: ['trading-performance-tracker'],
  },
  {
    id: 'risk', name: 'Risk and position sizing',
    intro: 'How much to risk, how to size every trade and how to plan stops and targets.',
    guides: ['how-to-calculate-lot-size', 'one-percent-risk-rule'],
    tools: ['position-size-calculator', 'pip-value-calculator', 'risk-reward-calculator', 'margin-calculator', 'profit-calculator', 'gold-pip-calculator', 'gold-lot-size-calculator', 'compounding-calculator'], landings: [],
  },
  {
    id: 'psychology', name: 'Trading psychology and discipline',
    intro: 'Stop revenge trading, track your emotions and mistakes, and write rules you can actually follow.',
    guides: ['how-to-stop-revenge-trading', 'trading-psychology-journal', 'trading-mistakes-to-track', 'trading-plan-template'],
    tools: [], landings: ['ai-trading-journal'],
  },
  {
    id: 'metatrader', name: 'MetaTrader, brokers and markets',
    intro: 'Export your history from MT4, MT5 and popular brokers, and learn when your market moves.',
    guides: ['export-mt5-trade-history', 'export-exness-trade-history', 'export-xm-trade-history', 'export-ic-markets-trade-history', 'export-pepperstone-trade-history', 'best-time-to-trade-gold'],
    tools: ['forex-market-hours', 'currency-converter', 'fibonacci-calculator', 'pivot-point-calculator'], landings: ['mt5-trading-journal', 'mt4-trading-journal', 'exness-trading-journal', 'forex-trading-journal', 'gold-trading-journal', 'crypto-trading-journal'],
  },
  {
    id: 'prop', name: 'Prop firm challenges',
    intro: 'Pass and keep a funded account: daily and maximum drawdown, challenge rules and firm comparisons.',
    guides: ['how-to-pass-ftmo-challenge', 'prop-firm-daily-drawdown-explained', 'ftmo-vs-fundednext-vs-the5ers'],
    tools: ['prop-firm-challenge-tracker'], landings: ['prop-firm-trading-journal'],
  },
];

export const clusterOfGuide = (slug: string) => CLUSTERS.find((c) => c.guides.includes(slug));
export const clusterOfTool = (slug: string) => CLUSTERS.find((c) => c.tools.includes(slug));

/** Stand-alone pages that are not in guides, tools, landings or compare, so `related` lists can link to them too. */
export const EXTRA_PAGES: { slug: string; h1: string; href: string }[] = [
  { slug: 'gold-market-hours', h1: 'Gold market hours (XAUUSD trading hours)', href: '/gold-market-hours' },
  { slug: 'forex-market-holidays', h1: 'Forex market holidays 2027 and Christmas and New Year hours', href: '/forex-market-holidays' },
];
