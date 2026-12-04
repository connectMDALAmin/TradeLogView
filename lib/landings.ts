// Keyword landing pages. Each one targets one search intent with its own copy, FAQ and links.
export type Landing = {
  slug: string; title: string; desc: string; h1: string; kicker: string; intro: string;
  sections: { h: string; p: string; list?: string[] }[];
  steps?: [string, string][];
  downloads?: { label: string; href: string; note: string }[];
  faq: { q: string; a: string }[];
  related: string[]; // slugs of guides or other landings
};

export const LANDINGS: Landing[] = [
  {
    slug: 'trading-journal',
    title: 'Trading Journal App – Track Every Trade and Find Your Edge',
    desc: 'An online trading journal for forex, gold, indices and crypto. Import trades from any broker CSV, track win rate, profit factor and R-multiples, tag mistakes and review your performance.',
    h1: 'A trading journal that shows you what is actually working',
    kicker: 'Online trading journal',
    intro: 'Most traders do not lose because of one bad trade. They lose because the same mistake repeats for months without anyone noticing. A trading journal turns your trade history into clear answers: which setups pay, which hours hurt, and what to stop doing. TradeLogView does the record-keeping and the maths, so you can spend your time on the review.',
    sections: [
      { h: 'What you get', p: 'Everything a serious trader needs to review performance, in one place and on any device.', list: [
        'Import trades from any broker CSV or MetaTrader 4/5 history, with duplicates skipped automatically',
        'Dashboard with net P&L, win rate, profit factor, average win and loss, drawdown and an Edge score',
        'A trade page for every position: chart, notes, stop loss, target, planned and realized R-multiple',
        'Tags for setups, mistakes, emotions and timeframes, with reports that show the P&L of each tag',
        'Daily journal with pre-market plan, review template and a rules checklist',
        'Playbooks for your best setups, so you can see if you follow your own rules',
        'Calendar of daily results, filters by date and account, and reports by symbol, weekday and hour',
      ] },
      { h: 'Why keep a trading journal?', p: 'Memory is selective: we remember the big winners and quietly forget the impulsive losses. Written records are not. Traders who review their trades every week usually find two or three habits that cost most of their losses, such as trading after a loss, moving the stop or taking setups outside their plan. Fixing just one of them often changes the whole month.' },
      { h: 'Built for the way you trade', p: 'TradeLogView works for forex, metals such as XAUUSD, indices and crypto, including cent accounts, lot-based P&L and broker symbol suffixes like XAUUSDm. It runs in the browser, so you can review on your phone and journal on your laptop with the same data.' },
    ],
    steps: [['Create your trading account', 'Name each broker or prop account so results stay separate.'], ['Import your history', 'Upload your broker CSV or MT4/MT5 export. TradeLogView reads the columns for you.'], ['Review and tag', 'Open trades, add notes and tags, mark them reviewed.'], ['Read the reports', 'See which setups, symbols and hours make or lose money.']],
    faq: [
      { q: 'What is a trading journal?', a: 'A trading journal is a record of every trade you take with the reason, the result and what you learned. Reviewed regularly, it shows which habits make you money and which cost you.' },
      { q: 'Is TradeLogView free?', a: 'Yes. Starter is free forever without a card, with unlimited trades and every report. Pro and Ultra are free when you trade through our partner broker, every friend you invite gives you both a free month of Pro, or you can pay monthly.' },
      { q: 'Which markets can I journal?', a: 'Forex, gold and other metals, indices, stocks and crypto. Anything your broker exports as a trade history file can be imported.' },
      { q: 'Do you need my trading password?', a: 'No. You upload a history file. We never ask for your trading password.' },
    ],
    related: ['forex-trading-journal', 'mt5-trading-journal', 'how-to-keep-a-trading-journal', 'trading-mistakes-to-track'],
  },
  {
    slug: 'forex-trading-journal',
    title: 'Forex Trading Journal – Track Pips, Lots, R-Multiples and Mistakes',
    desc: 'A forex trading journal for MT4, MT5 and Exness traders. Import your history, handle cent accounts and lot sizes, and see your results by pair, session, setup and mistake.',
    h1: 'The forex trading journal for MT4, MT5 and cent accounts',
    kicker: 'Forex trading journal',
    intro: 'Forex is fast, leveraged and open 24 hours a day, five days a week, which makes it easy to over-trade and hard to see patterns. A forex trading journal shows you which pairs and sessions actually work for you, how big your losses are compared with your wins, and how much your mistakes cost in money and in R.',
    sections: [
      { h: 'Made for forex details', p: 'Forex history files are messy: lots instead of units, broker suffixes, cent accounts and swap. TradeLogView handles these for you.', list: [
        'Lot-based P&L and broker profit columns are read as-is, including commission and swap',
        'Cent accounts are detected and converted, so a USC account does not look 100 times bigger',
        'Symbol suffixes such as XAUUSDm, EURUSD.pro or GBPUSDc are cleaned up for charts',
        'Reports by pair, weekday and hour show your best and worst sessions (London, New York, Asia)',
        'Stop loss and take profit give you planned and realized R for every trade',
      ] },
      { h: 'Find your edge by session and pair', p: 'Many forex traders make most of their money in one session and give it back in another. Sorting your results by hour and weekday makes this obvious. You may find that your EURUSD trades are profitable while your gold trades are not, or that trades taken after 10 pm local time lose money. Those are easy rules to add to your plan once you can see them.' },
      { h: 'Gold (XAUUSD) traders', p: 'Gold moves more than most pairs, so position size and stop distance matter even more. Logging your stop loss turns each result into an R-multiple, which lets you compare a gold trade with a EURUSD trade fairly.' },
    ],
    faq: [
      { q: 'Can I import my MT4 or MT5 history?', a: 'Yes. Export your closed trades from MetaTrader or your broker’s client area as CSV, then upload the file. See our guide to exporting MT5 history for the exact steps.' },
      { q: 'Does it work with Exness cent accounts?', a: 'Yes. Cent accounts are detected and amounts are converted to dollars so your statistics are correct.' },
      { q: 'Can I track pips?', a: 'TradeLogView tracks entry, exit, lots and money P&L for every trade, and R-multiples when you add a stop loss. R-multiples make results comparable across pairs with different pip values.' },
    ],
    related: ['mt5-trading-journal', 'export-mt5-trade-history', 'r-multiple-explained', 'trading-journal'],
  },
  {
    slug: 'mt5-trading-journal',
    title: 'MT5 Trading Journal – Import MetaTrader 5 and MT4 Trades',
    desc: 'Turn your MetaTrader 5 or MT4 trade history into a full trading journal: dashboard, calendar, R-multiples, tags and reports. Works with any MT4/MT5 broker.',
    h1: 'An MT5 trading journal that reads your MetaTrader history',
    kicker: 'MetaTrader 4 / 5 journal',
    intro: 'MetaTrader shows you a list of closed trades, but not what they mean. TradeLogView turns your MT5 or MT4 history into a journal you can learn from: daily P&L on a calendar, statistics, setup and mistake tags, and a page for every trade with notes and R-multiples.',
    sections: [
      { h: 'How it works with MetaTrader', p: 'Export your account history from MetaTrader 5 (or MT4, or your broker’s client area) and upload it. TradeLogView recognises common MetaTrader column names, uses your broker’s own profit figures and skips trades you have already imported, so you can upload a fresh export every day or week.', list: [
        'Works with any MT4/MT5 broker, including Exness, XM, IC Markets and prop firm accounts',
        'Keeps several MetaTrader accounts apart, such as a real account, a cent account and a challenge',
        'Commission and swap are included in your net results',
        'Re-importing the same file does not create duplicates',
      ] },
      { h: 'Journal on mobile, review anywhere', p: 'Many traders place trades in the MetaTrader mobile app. TradeLogView runs in your phone’s browser, so you can open a trade, write a quick note and add tags right after closing it, then do a deeper review on a computer later.' },
      { h: 'Automatic sync', p: 'Automatic broker sync for MetaTrader is in testing. Until it is available to everyone, importing a history file takes less than a minute.' },
    ],
    faq: [
      { q: 'How do I export my MT5 history?', a: 'In the MetaTrader 5 desktop terminal, open the History tab, right-click, choose Report and save it. Open the file in Excel or Google Sheets and save it as CSV, then import it. Our MT5 export guide shows each step.' },
      { q: 'Does it work with MT4 too?', a: 'Yes. MT4 history exported as CSV imports the same way.' },
      { q: 'Can I use it with a prop firm challenge?', a: 'Yes. Create a separate trading account for the challenge so its results stay apart from your personal account.' },
    ],
    related: ['export-mt5-trade-history', 'forex-trading-journal', 'profit-factor-explained', 'trading-journal'],
  },
  {
    slug: 'tradezella-alternative',
    title: 'TradeZella Alternative – A Community-Built Trading Journal',
    desc: 'Looking for a TradeZella alternative? TradeLogView is a community-built trading journal with CSV and MT4/MT5 import, R-multiples, tags, playbooks and a free-forever plan.',
    h1: 'A community-built alternative to TradeZella',
    kicker: 'TradeZella alternative',
    intro: 'TradeZella is a popular trading journal. TradeLogView covers the core of what most traders use a journal for — importing trades, reviewing each one, tagging setups and mistakes, and reading reports — and is built in the open by its community, with ways to use Pro for free through referrals and our IB partner.',
    sections: [
      { h: 'What you can do in TradeLogView', p: 'The everyday journaling features are here:', list: [
        'Import any broker CSV or MT4/MT5 history',
        'Dashboard with win rate, profit factor, average win and loss, drawdown and Edge score',
        'Trade page with chart, notes, stop loss, target and R-multiples',
        'Tags and tag reports for setups, mistakes and emotions',
        'Daily journal, checklist and playbooks',
        'Calendar, filters by date range and account, and reports by symbol, weekday and hour',
        'Ten languages, including Bangla, Hindi, Arabic and Spanish',
      ] },
      { h: 'How TradeLogView is different', p: 'The code is public on GitHub and improvements come from traders who use it. Contributors get lifetime access. Starter is free forever, and you can earn free months of Pro by inviting friends, or get Pro free by trading through our partner broker.' },
      { h: 'Is it the right choice for you?', p: 'If you want a mature product with every advanced feature today, an established paid journal may suit you better. If you want a clean journal that covers the essentials, supports forex and cent accounts well, and keeps improving with its community, try TradeLogView with your own history — the free Starter plan is enough to import and review all your trades.' },
    ],
    faq: [
      { q: 'Is TradeLogView affiliated with TradeZella?', a: 'No. TradeZella is a trademark of its owner. TradeLogView is an independent, community-built project.' },
      { q: 'Can I move my trades from another journal?', a: 'Yes. Export your trades as CSV from your broker or your current journal and import the file. The importer maps common column names for you.' },
      { q: 'How much does it cost?', a: 'Starter is free forever without a card. Pro and Ultra are free through our partner broker or paid monthly, and every friend you invite adds a free month of Pro for both of you. See the pricing page for details.' },
    ],
    related: ['best-trading-journal', 'tradezella-vs-tradervue', 'tradezella-vs-edgewonk', 'trading-journal'],
  },
  {
    slug: 'trading-journal-template', kicker: 'Free template',
    title: 'Free Trading Journal Template (Excel & CSV) – Download',
    desc: 'Download a free trading journal template for Excel, Google Sheets or CSV. Auto-calculates net P&L, R multiple, win rate, profit factor and results by setup and mistake.',
    h1: 'Free trading journal template (Excel and CSV)',
    intro: 'A ready-made trading journal spreadsheet: type in each trade and the summary works out your win rate, profit factor, average R and which setups and mistakes cost you money. Free, no sign-up, works in Excel, Google Sheets and LibreOffice.',
    downloads: [
      { label: 'Download Excel template (.xlsx)', href: '/templates/trading-journal-template.xlsx', note: 'Trades, Summary and Lists sheets with formulas. Opens in Excel, Google Sheets (File → Import) and LibreOffice.' },
      { label: 'Download CSV template', href: '/templates/trading-journal-template.csv', note: 'Plain columns, for any spreadsheet or to import into TradeLogView.' },
    ],
    sections: [
      { h: 'What is in the template', p: 'Three example trades show the format; delete them when you start.', list: [
        'Trades sheet: open and close time, symbol, side, lots, entry, exit, stop loss, take profit, commission, swap, profit, setup, mistakes and notes',
        'Calculated for you: net P&L, R multiple and win/loss for every trade',
        'Summary sheet: total trades, win rate, net P&L, profit factor, average win and loss, expectancy, average R, best and worst trade',
        'Results by setup and by mistake, so you see which patterns make or lose money',
        'Dropdowns for side and setup; edit the setup and mistake names on the Lists sheet',
      ] },
      { h: 'How to use it', p: 'After every trade, fill in one row. Record the stop loss you set at entry, because the R multiple compares the result with what you risked. Once a week, open the Summary sheet and look at the setup and mistake tables: cut the setups that lose money and write one rule to stop your most expensive mistake.' },
      { h: 'When a spreadsheet stops being enough', p: 'Spreadsheets work well for the first 50–100 trades. After that most traders want charts, a P&L calendar, filters by date or account, and their broker history imported instead of typed. The template’s columns match the TradeLogView importer, so you can save it as CSV and bring every trade, setup and note into the free online journal later.' },
    ],
    faq: [
      { q: 'Does the template work in Google Sheets?', a: 'Yes. In Google Drive choose New → File upload, then open the .xlsx with Google Sheets. The formulas, dropdowns and summary keep working.' },
      { q: 'What is the R multiple column?', a: 'It is the result divided by the risk you took. If your stop was 20 pips away and you made 30 pips, the trade is +1.5R. It lets you compare trades of different sizes.' },
      { q: 'Should Profit include commission and swap?', a: 'No. Enter profit as MetaTrader shows it, before commission and swap. The template adds them in the Net P&L column.' },
      { q: 'Can I import my MT4 or MT5 history instead of typing it?', a: 'Yes, in TradeLogView: export your history from MetaTrader, save it as CSV and import it. The guides show the steps for Exness, XM, IC Markets and Pepperstone.' },
    ],
    related: ['how-to-keep-a-trading-journal', 'trading-mistakes-to-track', 'r-multiple-explained', 'trading-journal'],
  },
];

export const landing = (slug: string) => LANDINGS.find((l) => l.slug === slug);
