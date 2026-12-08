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
    desc: 'An online trading journal for forex, gold, indices and crypto. Import any broker CSV, track win rate, profit factor and R-multiples, and tag your mistakes.',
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
    title: 'Forex Trading Journal – Track Pips, Lots and R-Multiples',
    desc: 'A forex trading journal for MT4, MT5 and Exness traders. Handles cent accounts and lot sizes; see results by pair, session, setup and mistake.',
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
    desc: 'A free TradeZella alternative: import MT4/MT5 or any broker CSV, get full reports, an AI coach and a Progress tracker. Starter is free forever.',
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
    desc: 'Free trading journal template for Excel, Google Sheets or CSV. Auto-calculates net P&L, R multiple, win rate, profit factor and results by setup.',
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
{
    slug: 'ai-trading-journal',
    title: 'AI Trading Journal – Ask Your Trades, Get a Coach',
    desc: 'An AI trading journal that reads your real trades: ask in plain English, get a daily plan, an end-of-day review and auto-tags. Free to start.',
    h1: 'An AI trading journal that answers with your own numbers',
    kicker: 'AI trading journal',
    intro: 'Most traders already have the answer to why they win or lose sitting in their trade history. They just never have time to dig it out. TradeLogView’s AI coach does the digging: ask a question and it answers from your own trades, plans your day around how you actually trade, and reviews your session when you are done. The maths is done by code, so the numbers are exact; the AI explains them.',
    sections: [
      { h: 'What the AI coach does', p: 'Every feature works on your own journal, not on generic trading tips.', list: [
        'Ask AI: chat with your journal from any page (Ctrl/⌘ + K). “What costs me the most money?”, “How do my gold shorts do on Mondays?” Answers come with charts built from your real numbers',
        'Start my day: one focus rule and a short game plan built from your best hours, yesterday’s mistakes and the rule that costs you most',
        'Review my day: a graded review of the session with the cost of each mistake and one fix for tomorrow',
        'AI trade review: a second opinion on any single trade, including how it scores against your playbook rules',
        'Weekly and monthly AI reports: strengths, leaks and a plan, written from your statistics',
        'Actions: ask it to tag trades, write a recap into a note or add a rule to your Progress tracker; nothing changes until you press Confirm',
      ] },
      { h: 'Agents that work while you trade', p: 'Switch on an agent once and it runs by itself when you open the app: a morning plan, a review of your last trading day, and an AI tagger that labels new trades with mistakes, emotions and setups. You can give each agent your own instructions, such as “I trade NAS100 at the New York open” or “tag trades where I held a loser over 30 minutes”.' },
      { h: 'Auto-tag rules in plain English', p: 'Write a rule the way you would say it: “Tag Revenge trade if I open a trade within 10 minutes after a loss.” The AI turns it into an exact check once; after that it tags every old and new trade for free, including future imports.' },
      { h: 'Your data stays yours', p: 'The AI sees totals and trade numbers from your own journal; trade notes are sent only where you choose. You never share a trading password: trades come from a history file you upload.' },
    ],
    steps: [['Import your history', 'Upload your broker CSV or MT4/MT5 export.'], ['Ask your first question', 'Press Ctrl/⌘ + K and ask what is costing you money.'], ['Plan and review each day', 'Use Start my day before the session and Review my day after it.'], ['Turn findings into rules', 'Add the fix to your Progress tracker and watch your discipline score.']],
    faq: [
      { q: 'Is the AI coach free?', a: 'Starter includes a few AI credits every month for free. Pro and Ultra include many more. Each question, plan or review uses a small number of credits, and failed answers use none.' },
      { q: 'Does the AI make up numbers?', a: 'No. Code calculates every statistic from your trades and the AI only explains them. When a question needs a filter, such as one symbol on one weekday, the AI asks for that query and code runs it.' },
      { q: 'Does it give trading signals?', a: 'No. It never tells you to buy or sell and does not predict markets. It coaches your process: risk, rules, timing and habits.' },
      { q: 'Can it see my charts?', a: 'No. It works from your trade data, tags and notes. It will tell you when a question needs chart reading.' },
    ],
    related: ['trading-journal', 'prop-firm-trading-journal', 'trading-mistakes-to-track', 'how-to-keep-a-trading-journal'],
  },
  {
    slug: 'prop-firm-trading-journal',
    title: 'Prop Firm Trading Journal – Pass FTMO and FundedNext',
    desc: 'A trading journal for prop firm challenges: track daily drawdown, get a stop-trading alert at your loss limit and fix the habits that fail accounts.',
    h1: 'The trading journal built to help you pass a prop firm challenge',
    kicker: 'Prop firm trading journal',
    intro: 'Most prop firm challenges are not failed by a bad strategy. They are failed on one day: a revenge trade after two losses, a position that was too big, a daily loss limit crossed by a few dollars. TradeLogView tracks every challenge separately, warns you before the daily limit and shows exactly which habits put the account at risk.',
    sections: [
      { h: 'Made for challenge rules', p: 'Keep every prop account and phase separate, and watch the numbers the firm watches.', list: [
        'Separate accounts for each challenge, verification and funded account',
        'Free prop firm challenge tracker for daily loss and maximum drawdown (FTMO, FundedNext, The5ers and others)',
        'Progress tracker with a daily loss limit, max trades per day and “stop after 2 losses in a row” rules, checked automatically on every trade',
        'A “stop trading for today” alert on your dashboard as soon as a rule is hit',
        'Reports by symbol, hour and setup, so you trade the conditions where you actually make money',
      ] },
      { h: 'See what your mistakes cost', p: 'Tag mistakes such as FOMO, moved stop or oversized position and TradeLogView adds up what each one cost. The Progress tracker also shows what your P&L would have been without the trades that broke your rules, which is usually the difference between failing and passing.' },
      { h: 'An AI coach for the challenge', p: 'Ask the AI coach “what is putting my challenge at risk?” and get an answer from your own trades. Start my day gives you one focus rule before the session, and Review my day grades the session and prices every mistake.' },
    ],
    steps: [['Add your challenge account', 'Name it after the firm and phase.'], ['Import your trades', 'Upload the MT4/MT5 history from the challenge account.'], ['Set your rules', 'Add a daily loss limit below the firm’s limit and a max number of trades.'], ['Follow the alerts', 'Stop when the dashboard tells you to. Review the day after.']],
    faq: [
      { q: 'Which prop firms does it work with?', a: 'Any firm whose platform exports a trade history: FTMO, FundedNext, The5ers and others on MT4, MT5 or cTrader.' },
      { q: 'Can it stop me from trading?', a: 'It cannot close your platform, but it shows a clear “stop trading for today” alert when your daily loss limit, trade limit or loss-streak rule is reached.' },
      { q: 'Is it free?', a: 'Yes. Starter is free forever with unlimited trades and 3 Progress tracker rules. Pro adds unlimited rules and more AI credits.' },
    ],
    related: ['how-to-pass-ftmo-challenge', 'prop-firm-daily-drawdown-explained', 'ftmo-vs-fundednext-vs-the5ers', 'ai-trading-journal'],
  },
  {
    slug: 'gold-trading-journal',
    title: 'Gold Trading Journal – Track XAUUSD Trades',
    desc: 'A gold (XAUUSD) trading journal: imports MT4/MT5 with suffixes like XAUUSDm, tracks P&L, best hours and setups, and shows what costs you money.',
    h1: 'A trading journal for gold (XAUUSD) traders',
    kicker: 'Gold trading journal',
    intro: 'Gold moves fast, and one careless trade can undo a week of good ones. A gold trading journal shows you which sessions, setups and position sizes actually work for you on XAUUSD, so you stop repeating the expensive ones.',
    sections: [
      { h: 'Built for XAUUSD', p: 'TradeLogView understands how gold is traded on retail platforms.', list: [
        'Imports MT4/MT5 history, including broker symbol suffixes such as XAUUSDm, XAUUSD.r or GOLD',
        'Profit and loss in money and in R-multiples, using the stop loss you set',
        'Results by hour of day, so you see whether London, New York or Asian hours pay you',
        'Tags for setups and mistakes, with the total P&L of each one',
        'Free gold pip value and position size calculators',
      ] },
      { h: 'Why gold traders need a journal', p: 'Gold’s volatility rewards discipline and punishes size mistakes. A journal shows how often you widened a stop, doubled size after a loss or traded the news. TradeLogView’s Progress tracker can check rules like max risk per trade and trading hours on every gold trade automatically.' },
      { h: 'Ask the AI coach about your gold trades', p: 'Ask “How do my XAUUSD shorts do by hour?” or “What is my best gold setup?” and get an answer with a chart, calculated from your own trades.' },
      { h: 'What to review after a week of gold trades', p: 'Open your reports filtered to XAUUSD and look at three things. First, results by hour: many gold traders find one session pays and another quietly bleeds. Second, average loss against average win: gold’s fast moves punish stops that drift wider. Third, your mistake tags: if “moved stop” or “traded the news” keeps appearing on losers, make it a Progress tracker rule for next week.' },
    ],
    faq: [
      { q: 'How are gold pips counted?', a: 'TradeLogView’s calculators count one gold pip as a 0.10 price move, so a move from 2000.00 to 1996.50 is 35 pips. Some brokers call a 0.01 move a pip, so check how your platform counts it. In the journal, results are shown in money and R, which avoids the confusion.' },
      { q: 'Does it work with Exness gold symbols like XAUUSDm?', a: 'Yes. Suffixes and cent accounts are handled when you import, so your gold trades are grouped together in reports.' },
      { q: 'Can I journal gold and forex together?', a: 'Yes. Journal every symbol in one place and filter reports to gold whenever you want.' },
      { q: 'Is it free?', a: 'Yes. Starter is free forever, with unlimited trades and every report.' },
    ],
    related: ['forex-trading-journal', 'mt5-trading-journal', 'export-exness-trade-history', 'ai-trading-journal'],
  },
  {
    slug: 'crypto-trading-journal',
    title: 'Crypto Trading Journal – Track Bitcoin and Altcoin Trades',
    desc: 'A crypto trading journal for spot and futures: import a CSV, track win rate, profit factor and R-multiples, and see results by coin and hour.',
    h1: 'A crypto trading journal for Bitcoin and altcoin traders',
    kicker: 'Crypto trading journal',
    intro: 'Crypto trades around the clock, which makes it easy to overtrade and hard to see what is really working. A crypto trading journal records every trade with the reason and the result, so you can see which coins, hours and setups make you money and which habits cost you.',
    sections: [
      { h: 'What you can track', p: 'Bring in your trade history and TradeLogView does the statistics.', list: [
        'Import trades from a CSV file; you match the columns once and duplicates are skipped',
        'Win rate, profit factor, expectancy, drawdown and R-multiples for every coin',
        'Results by hour and weekday, which matters in a market that never closes',
        'Tags for setups, mistakes and emotions such as FOMO, with the total P&L of each',
        'A Progress tracker that checks rules like max trades per day and a daily loss limit automatically',
      ] },
      { h: 'Stop overtrading a 24/7 market', p: 'The most common crypto mistake is simply trading too much: late at night, after a loss, or out of boredom. TradeLogView shows what your fifth trade of the day and your trades right after a loss really earn, and the AI coach can turn that into a rule you follow.' },
      { h: 'What to review after a week of crypto trades', p: 'Look at your results by coin, by hour and by trade number of the day. Many crypto traders find that a couple of coins and a few hours make most of their profit, while late-night trades and the fifth or sixth trade of the day lose. Tag fees-heavy scalps and FOMO entries so their total cost becomes visible.' },
    ],
    faq: [
      { q: 'Can I journal futures with leverage?', a: 'Yes. Import the realized profit or loss of each trade as your exchange reports it, including fees. Record your stop loss to get R-multiples, which compare trades fairly whatever the leverage.' },
      { q: 'Which exchanges are supported?', a: 'Any exchange or broker that can export trade history as a CSV file. You match the columns once when importing.' },
      { q: 'Do you need my exchange API keys?', a: 'No. You upload a history file. We never ask for API keys or passwords.' },
      { q: 'Is it free?', a: 'Yes. Starter is free forever, with unlimited trades and every report.' },
    ],
    related: ['trading-journal', 'ai-trading-journal', 'trading-mistakes-to-track', 'win-rate-vs-risk-reward'],
  },
];

export const landing = (slug: string) => LANDINGS.find((l) => l.slug === slug);
