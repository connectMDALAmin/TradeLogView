// Free trading calculators (/tools). Page text lives here; the math is in lib/calc.ts.

export type ToolKind = 'size' | 'pip' | 'rr' | 'profit' | 'prop' | 'margin' | 'compound' | 'drawdown' | 'ruin' | 'fib' | 'pivot';
export type Tool = {
  slug: string; kind: ToolKind; short: string; title: string; desc: string; h1: string; intro: string;
  steps: [string, string][]; sections: { h: string; p: string[]; formula?: string }[];
  faq: { q: string; a: string }[]; related: string[];
};

export const TOOLS: Tool[] = [
  {
    slug: 'position-size-calculator', kind: 'size', short: 'Position size',
    title: 'Position Size Calculator – Lot Size for Forex, Gold & Indices',
    desc: 'Free position size and lot size calculator. Enter your balance, risk % and stop loss in pips to get the right lot size for forex, gold (XAUUSD), indices and crypto.',
    h1: 'Position size calculator (lot size calculator)',
    intro: 'Find the lot size that risks exactly the amount you choose. Enter your account balance, how much you want to risk and your stop loss in pips. The calculator rounds down to the nearest 0.01 lot, so you never risk more than you planned.',
    steps: [
      ['Pick the instrument', 'Choose the pair or market you trade, such as EURUSD, XAUUSD or US30, and your account currency.'],
      ['Set your risk', 'Enter your balance and the percent you will risk, for example 1%. Or switch to a fixed amount.'],
      ['Enter the stop loss', 'Type the distance from entry to stop in pips. The lot size updates as you type.'],
    ],
    sections: [
      { h: 'How the lot size is calculated', p: ['First the calculator works out how much money you are risking. Then it divides that by the value of your stop loss for one standard lot.'], formula: 'Lot size = Risk amount ÷ (Stop loss in pips × Pip value per lot)' },
      { h: 'Example', p: ['You have $1,000 and risk 1%, so $10. On EURUSD one pip is worth $10 for a standard lot. With a 20-pip stop, 1 lot would lose $200. To lose only $10 you trade 10 ÷ 200 = 0.05 lots.', 'On gold (XAUUSD) a pip here is a 0.10 move, worth $10 per lot. A $100 risk with a 35-pip stop gives 0.2857, rounded down to 0.28 lots.'] },
      { h: 'Why fixed-percent risk matters', p: ['Risking the same small percent on every trade keeps one bad day from wiping out weeks of work. Ten losses in a row at 1% cost about 10% of the account; at 5% they cost about 40%.', 'Log each trade in your journal with its planned risk. Then you can check whether you actually stuck to it.'] },
    ],
    faq: [
      { q: 'What lot size should I use for a $100 account?', a: 'At 1% risk you can lose $1 per trade. With a 20-pip stop on EURUSD that is 0.005 lots, below the usual 0.01 minimum. Use a wider stop only if your setup needs it, or use a cent account, where 0.01 lot is much smaller.' },
      { q: 'Why does the calculator round down?', a: 'Brokers accept lots in steps of 0.01. Rounding up would risk more than you set, so the calculator always rounds down and shows the risk you actually take.' },
      { q: 'How many pips is a gold stop loss?', a: 'In this calculator one gold pip is a 0.10 price move. A move from 2000.00 to 1996.50 is 35 pips. Some brokers call a 0.01 move a pip instead, so check how your platform counts it.' },
      { q: 'Do contract sizes differ between brokers?', a: 'Yes, mainly for indices, oil and crypto. The calculator uses common sizes. If your broker differs, choose "Custom instrument" and enter its contract size and pip size.' },
    ],
    related: ['r-multiple-explained', 'win-rate-vs-risk-reward', 'trading-mistakes-to-track'],
  },
  {
    slug: 'pip-value-calculator', kind: 'pip', short: 'Pip value',
    title: 'Pip Value Calculator – Forex, Gold (XAUUSD) & Indices',
    desc: 'Free pip value calculator. See how much one pip is worth for any lot size on forex pairs, gold, silver, oil, indices and crypto, in USD or your account currency.',
    h1: 'Pip value calculator',
    intro: 'See how much one pip is worth for your lot size, in your account currency. Use it to size trades, set stop losses in money and compare instruments.',
    steps: [
      ['Pick the instrument', 'Choose the pair or market and your account currency.'],
      ['Enter the lot size', '1 is a standard lot, 0.1 a mini lot and 0.01 a micro lot.'],
      ['Add a price if asked', 'Some pairs need the current price or an exchange rate to convert to your account currency.'],
    ],
    sections: [
      { h: 'Pip value formula', p: ['The value of one pip is the contract size times the pip size times your lots. That gives the value in the quote currency, the second currency of the pair.'], formula: 'Pip value = Contract size × Pip size × Lots' },
      { h: 'Converting to your account currency', p: ['If the quote currency is your account currency, as with EURUSD on a USD account, no conversion is needed: one standard lot is $10 per pip.', 'If your account currency is the first currency, as with USDJPY on a USD account, divide by the current price. At 150.00 one pip on 1 lot is 1,000 JPY ÷ 150 = $6.67.', 'For any other pair, such as EURGBP on a USD account, multiply by the rate of the quote currency in your account currency (GBP in USD).'] },
      { h: 'Common pip values for 1 standard lot (USD account)', p: ['EURUSD, GBPUSD, AUDUSD, NZDUSD: $10. XAUUSD (0.10 move): $10. XAGUSD (0.01 move): $50. US30, NAS100, US500 (1 point): $1 per lot at a contract size of 1; many brokers use other sizes.'] },
    ],
    faq: [
      { q: 'How much is 1 pip on 0.01 lot?', a: 'On EURUSD and other USD-quoted pairs, 1 pip on 0.01 lot is $0.10. On gold it is also $0.10 per 0.10 move.' },
      { q: 'Why is the pip value different on USDJPY?', a: 'The profit is first made in Japanese yen, then converted to dollars at the current price. As the price changes, the dollar value of a pip changes slightly.' },
      { q: 'What is a pip on JPY pairs?', a: 'For pairs quoted in yen, one pip is 0.01. For most other pairs it is 0.0001.' },
    ],
    related: ['r-multiple-explained', 'export-mt5-trade-history', 'how-to-keep-a-trading-journal'],
  },
  {
    slug: 'risk-reward-calculator', kind: 'rr', short: 'Risk-reward',
    title: 'Risk Reward Ratio Calculator – With Break-even Win Rate',
    desc: 'Free risk-reward calculator. Enter entry, stop loss and take profit to get the R:R ratio, pips at risk and the win rate you need to break even.',
    h1: 'Risk-reward ratio calculator',
    intro: 'Enter your entry, stop loss and take profit to see the risk-reward ratio of a trade and the win rate you need to break even. Long or short is detected from where your stop is.',
    steps: [
      ['Pick the instrument', 'This sets the pip size, for example 0.0001 on EURUSD or 0.10 on gold.'],
      ['Enter three prices', 'Entry, stop loss and take profit. A stop below entry means a buy; above entry means a sell.'],
      ['Read the result', 'You get the ratio, pips at risk and to target, and the break-even win rate. Add a lot size to see it in money.'],
    ],
    sections: [
      { h: 'Risk-reward formula', p: ['Risk is the distance from entry to stop. Reward is the distance from entry to target. The ratio is reward divided by risk.'], formula: 'R:R = |Target − Entry| ÷ |Entry − Stop|' },
      { h: 'Break-even win rate', p: ['A higher ratio lets you lose more often and still break even. With 1:2 you need to win only one trade in three, about 33%. With 1:1 you need 50%, before costs.'], formula: 'Break-even win rate = 1 ÷ (1 + R:R)' },
      { h: 'Plan versus reality', p: ['A 1:3 plan means little if you move your stop or close early. Record the planned and the actual R of every trade in a journal. The gap between them often explains why a good strategy loses money.'] },
    ],
    faq: [
      { q: 'What is a good risk-reward ratio?', a: 'There is no single best number. It depends on your win rate. A 1:1.5 strategy that wins 50% of the time makes money; a 1:3 strategy that wins 20% loses money. Use the break-even win rate to compare.' },
      { q: 'Does the calculator include spread and commission?', a: 'No. Costs make the real ratio slightly worse, especially on short-term trades with small stops.' },
      { q: 'What does 2R mean?', a: 'R is the amount you risk. A 2R win means you made twice what you risked. Tracking results in R makes trades of different sizes comparable.' },
    ],
    related: ['win-rate-vs-risk-reward', 'r-multiple-explained', 'profit-factor-explained'],
  },
  {
    slug: 'profit-calculator', kind: 'profit', short: 'Profit',
    title: 'Forex Profit Calculator – Profit & Loss in Pips and Money',
    desc: 'Free forex profit calculator. Enter lot size, open and close price to get profit or loss in pips and in your account currency for forex, gold, indices and crypto.',
    h1: 'Forex profit calculator',
    intro: 'Work out the profit or loss of a trade from the lot size, open price and close price. You get the result in pips and in your account currency, before commission and swap.',
    steps: [
      ['Pick the instrument and direction', 'Choose the market, buy or sell, and your account currency.'],
      ['Enter size and prices', 'Your lot size, the price you opened at and the price you closed at (or are aiming for).'],
      ['Check the result', 'Profit or loss in pips and money. Use it to plan targets or check a broker statement.'],
    ],
    sections: [
      { h: 'Profit formula', p: ['The price move times the contract size times your lots gives the profit in the quote currency. For a sell, a falling price is a profit.'], formula: 'Profit = (Close − Open) × Contract size × Lots   (× −1 for a sell)' },
      { h: 'Example', p: ['Buy 0.5 lots of EURUSD at 1.1000 and close at 1.1050. The move is 0.0050, or 50 pips. 0.0050 × 100,000 × 0.5 = $250.', 'Sell 0.1 lots of gold at 2000.00 and it rises to 2010.00. That is −100 pips: 10.00 × 100 × 0.1 = −$100.'] },
      { h: 'What the number leaves out', p: ['Commission, swap and slippage are not included. On a statement they can turn a small winner into a loss. A trading journal that imports your history shows net results after all costs.'] },
    ],
    faq: [
      { q: 'How do I calculate profit on gold?', a: 'Multiply the price move by 100 ounces per lot and by your lots. A 5.00 move on 0.2 lots is 5 × 100 × 0.2 = $100.' },
      { q: 'Why does my broker show a slightly different number?', a: 'Brokers add commission and swap, and for pairs not quoted in your account currency they convert at their own rate at close.' },
      { q: 'Can I use it for cent accounts?', a: 'Yes. Enter the lot size as your platform shows it and read the result in cents instead of dollars.' },
    ],
    related: ['profit-factor-explained', 'how-to-keep-a-trading-journal', 'trading-mistakes-to-track'],
  },
  {
    slug: 'prop-firm-challenge-tracker', kind: 'prop', short: 'Prop firm challenge tracker',
    title: 'Prop Firm Challenge Tracker – FTMO, FundedNext & The5ers Daily Loss Calculator',
    desc: 'Free prop firm challenge tracker. See how much you can still lose today, how far you are from max loss and the profit target, for FTMO, FundedNext, The5ers or custom rules.',
    h1: 'Prop firm challenge tracker',
    intro: 'Know exactly where you stand in your prop firm challenge. Pick your firm or enter your own rules, add your balance, and see how much you can still lose today before the daily loss limit, how far you are from the max loss, and how close you are to the profit target.',
    steps: [
      ['Pick your challenge', 'Choose FTMO, FundedNext, The5ers or custom rules. The profit target, daily loss and max loss fill in; edit them if your account differs.'],
      ['Enter your numbers', 'Your account size, closed balance, and if you have open trades, your equity. Add the balance you had at the start of today.'],
      ['Read your room', 'See the money left before each limit and how many losing trades in a row you can take at your risk per trade. Your entries stay saved in this browser.'],
    ],
    sections: [
      { h: 'How the limits are calculated', p: ['At FTMO, FundedNext and The5ers High Stakes the daily loss is a fixed share of the initial account size, measured from the balance at the start of each day. It is checked against equity, so open trades, swaps and commission count.', 'FTMO resets the daily limit at midnight Prague time (CE(S)T) and FundedNext at midnight server time, so “start of today” means the balance at that moment. Most two-step max losses are static. FTMO’s 1-Step max loss trails: it moves up with the highest end-of-day balance and never comes down.'], formula: 'Daily floor = Balance at start of day − Daily loss % × Account size\nStatic max floor = Account size × (1 − Max loss %)\nTrailing max floor = Highest end-of-day balance − Max loss % × Account size' },
      { h: 'Example', p: ['A $100,000 FTMO Challenge has a 5% daily loss and 10% max loss. You started today at $104,000 and your equity is now $102,000. The daily floor is $104,000 − $5,000 = $99,000, so you can lose $3,000 more today. The max floor is $90,000, so you have $12,000 in total. Today the daily limit binds first: at 1% ($1,000) risk per trade you can take three losses in a row.'] },
      { h: 'Why the daily limit is the one to watch', p: ['A single bad day can end a challenge that was otherwise on track. Open trades count, so a position that goes against you can breach the limit before you close anything.', 'Set your risk per trade so that at least three or four losses in a row still fit inside the daily room. Log every challenge trade in a journal so you can see which setups and sessions keep you inside the limits.'] },
      { h: 'Rules at popular firms', p: ['FTMO 2-Step: 10% target in the Challenge and 5% in Verification, 5% daily loss, 10% static max loss, at least 4 trading days. FTMO 1-Step: 10% target, 3% daily loss, 10% end-of-day trailing max loss, and a best day rule: your best day must not exceed 50% of total profit.', 'FundedNext Stellar 2-Step: 8% then 5% target, 5% daily loss, 10% max loss, 5 trading days. Stellar 1-Step: 10% target, 3% daily, 6% max, 2 days. Stellar Lite: 8% then 4%, 4% daily, 8% max, 5 days.', 'The5ers High Stakes: 10% then 5% target, 5% daily loss, 10% max loss, 3 profitable days per step (days closing at least 0.5% up). Hyper Growth: 10% target, 3% daily limit that pauses trading for the day, 6% stop-out, no minimum days.', 'Firms change rules and add options. Always check your own account dashboard.'] },
    ],
    faq: [
      { q: 'Does the daily loss include open trades?', a: 'At FTMO and FundedNext, yes. The limit applies to equity, which is your balance plus open profit or loss, swaps and commission. That is why the tracker asks for equity if you have open trades.' },
      { q: 'Is the daily loss based on my current balance or the starting balance?', a: 'On both firms the amount is a percentage of the initial account size, so on a $100,000 account it is always $5,000 at 5%. It is measured from the balance you had at the start of the day.' },
      { q: 'What happens when I hit the profit target before the minimum trading days?', a: 'You usually have to keep trading, often with small trades, until you reach the minimum number of days. The tracker shows how many days you still need.' },
      { q: 'Does it work for other prop firms?', a: 'Yes. Choose “Custom rules” and enter your firm’s profit target, daily loss, max loss and minimum days. Tick the trailing box if your max loss follows your highest end-of-day balance. Intraday trailing drawdowns (which follow equity during the day) are not covered.' },
    ],
    related: ['how-to-pass-ftmo-challenge', 'prop-firm-daily-drawdown-explained', 'ftmo-vs-fundednext-vs-the5ers'],
  },
  {
    slug: 'margin-calculator', kind: 'margin', short: 'Margin',
    title: 'Forex Margin Calculator – Required Margin for Forex, Gold & Indices',
    desc: 'Free forex margin calculator. Enter lot size, price and leverage to see the margin a trade needs, plus margin level and the most you can open with your equity.',
    h1: 'Forex margin calculator',
    intro: 'Find out how much margin a trade will lock up before you open it. Pick the instrument, enter the lot size, price and your leverage. Add your equity to see the margin level and the largest position your account can hold.',
    steps: [
      ['Pick the instrument', 'Forex pairs, gold, silver, oil, indices or crypto, or a custom contract size. Choose your account currency.'],
      ['Enter lots, price and leverage', 'Use the current price and the leverage your broker gives for that instrument.'],
      ['Check your margin level', 'Add your equity to see margin level, free margin and the maximum lots you could open.'],
    ],
    sections: [
      { h: 'How margin is calculated', p: ['Margin is the deposit your broker holds while a trade is open. It is the position value divided by your leverage, converted to your account currency.'], formula: 'Margin = Lots × Contract size × Price ÷ Leverage' },
      { h: 'Example', p: ['1 lot of EURUSD at 1.1000 is 100,000 × 1.1000 = $110,000 of currency. At 1:100 leverage the margin is $1,100. At 1:500 it is $220. 0.1 lot of gold at $2,000 is 10 ounces, worth $20,000; at 1:200 that needs $100 of margin.'] },
      { h: 'Margin level and margin calls', p: ['Margin level is equity divided by used margin, as a percentage. Brokers send a margin call when it falls to a set level, often 100%, and start closing trades at the stop-out level, often 20–50%. Check your broker’s numbers.', 'Low margin does not mean low risk. Leverage changes how much money is locked up, not how much you lose per pip. Size trades by your stop loss with the position size calculator.'] },
      { h: 'Leverage limits', p: ['Brokers and regulators set different leverage for different markets. Retail traders in the EU and UK, for example, are limited to 1:30 on major currency pairs and less on gold, indices and crypto. Many brokers also lower leverage around news or on large accounts.'] },
    ],
    faq: [
      { q: 'What is the margin for 1 lot of EURUSD?', a: 'At a price of 1.1000 it is $1,100 with 1:100 leverage, $220 with 1:500 and about $3,667 with 1:30.' },
      { q: 'Does higher leverage mean more risk?', a: 'Not by itself. Your loss per pip depends on lot size, not leverage. High leverage lets you open bigger positions with the same money, which is where the risk comes from.' },
      { q: 'What margin level is safe?', a: 'There is no single number, but staying well above your broker’s margin call level (for example above 500%) leaves room for a few losing trades without a forced close.' },
    ],
    related: ['position-size-calculator', 'pip-value-calculator', 'forex-trading-journal'],
  },
  {
    slug: 'compounding-calculator', kind: 'compound', short: 'Compounding',
    title: 'Trading Compounding Calculator – Grow Your Account Month by Month',
    desc: 'Free compounding calculator for traders. See how a starting balance grows at a fixed % per day, week or month, with optional deposits and a period-by-period table.',
    h1: 'Trading compounding calculator',
    intro: 'See how your account could grow if you reinvest your profits. Enter a starting balance, an average gain per period and how long, add regular deposits if you like, and get the final balance with a period-by-period table.',
    steps: [
      ['Enter your starting balance', 'The money in your trading account today.'],
      ['Set the gain and the period', 'Your average % gain per day, week, month or year, and how many periods.'],
      ['Add deposits if you top up', 'A fixed amount added at the end of every period. Read the final balance and the table.'],
    ],
    sections: [
      { h: 'How compounding works', p: ['Each period you earn a percentage of the current balance, not the starting one, so gains grow on top of earlier gains.'], formula: 'Final balance = Start × (1 + r)^n   (without deposits)' },
      { h: 'Example', p: ['$1,000 growing 5% a month becomes about $1,796 after 12 months and $3,225 after 24. At 10% a month it would be $3,138 after a year, which shows how sensitive the result is to the rate.'] },
      { h: 'Keep the numbers realistic', p: ['Compounding tables can make small daily gains look easy. In real trading, returns vary from month to month and losing months reduce the base you compound from. A drawdown of 20% needs a 25% gain just to get back to where you were.', 'Use your journal’s real average monthly return, after losses and fees, rather than a target.'] },
    ],
    faq: [
      { q: 'How long does it take to double an account?', a: 'At 2% a month about 35 months, at 5% about 14 months, at 10% a little over 7 months. The calculator shows the exact figure for your rate.' },
      { q: 'Should I withdraw profits or compound them?', a: 'Compounding grows the account faster, but withdrawing some profit protects it. Many traders do both, for example withdrawing a set share each month.' },
      { q: 'Is 1% a day realistic?', a: 'Very few traders sustain it. 1% a day compounds to over 1,000% a year. Base your plan on your tracked results, not on a daily target.' },
    ],
    related: ['drawdown-recovery-calculator', 'profit-factor-explained', 'position-size-calculator'],
  },
  {
    slug: 'drawdown-recovery-calculator', kind: 'drawdown', short: 'Drawdown recovery',
    title: 'Drawdown Recovery Calculator – Gain Needed to Recover a Loss',
    desc: 'Free drawdown calculator: see the % gain needed to get back to your peak after a loss, how long recovery takes, and how big a losing streak gets at your risk per trade.',
    h1: 'Drawdown recovery calculator',
    intro: 'A 50% loss needs a 100% gain to recover. Enter your drawdown to see the gain you need, how many months it may take at your usual return, and how deep a losing streak can take you at your risk per trade.',
    steps: [
      ['Enter the drawdown', 'How far your account is below its peak, in %. Add the peak balance to see the amounts.'],
      ['Add your usual monthly gain', 'The calculator estimates how long recovery takes at that pace.'],
      ['Check a losing streak', 'Enter your risk per trade and a number of losses in a row to see the drawdown it causes.'],
    ],
    sections: [
      { h: 'Why losses hurt more than gains help', p: ['After a loss you are trading a smaller balance, so the same % gain makes back less money.'], formula: 'Gain needed = Drawdown ÷ (100% − Drawdown)' },
      { h: 'Example', p: ['From $10,000 down 20% is $8,000. To get back to $10,000 you need $2,000, which is 25% of $8,000. At 3% a month that takes about 7.5 months.'] },
      { h: 'Keep losing streaks small', p: ['Ten losses in a row happen to most traders sooner or later. At 1% risk per trade they cost about 9.6%; at 2% about 18.3%; at 5% about 40%, which needs a 67% gain to recover.', 'Track your longest losing streak in your journal and size your risk so that streak stays a drawdown you can recover from.'] },
    ],
    faq: [
      { q: 'How much do I need to recover a 50% loss?', a: 'A 100% gain: from $5,000 back to $10,000 means doubling the account.' },
      { q: 'What is a normal drawdown?', a: 'It depends on the strategy, but many professional traders aim to keep drawdowns under 10–20%. Prop firm challenges usually stop you at 5–10%.' },
      { q: 'Should I increase risk to recover faster?', a: 'Usually not. Bigger risk after losses is how a drawdown turns into a blown account. Keep risk the same or lower it until you are back near your peak.' },
    ],
    related: ['compounding-calculator', 'prop-firm-challenge-tracker', 'r-multiple-explained'],
  },
  {
    slug: 'risk-of-ruin-calculator', kind: 'ruin', short: 'Risk of ruin',
    title: 'Risk of Ruin Calculator for Traders – Chance of Blowing Your Account',
    desc: 'Free risk of ruin calculator. Enter win rate, reward-to-risk and risk per trade to see the chance of hitting a big drawdown, your breakeven win rate and expectancy.',
    h1: 'Risk of ruin calculator',
    intro: 'How likely is your strategy to lose half the account, or fail a prop firm challenge, before it works out? Enter your win rate, average win compared with average loss, and risk per trade. The calculator runs thousands of simulated trade sequences and counts how many hit your ruin level.',
    steps: [
      ['Enter your edge', 'Your win rate and how big your average winner is compared with your average loser (the R ratio). Take both from your journal.'],
      ['Set your risk and your ruin level', 'Risk per trade as a % of the balance, and the drawdown you could not recover from, for example 50%, or 10% in a prop challenge.'],
      ['Read the result', 'The share of simulations that hit ruin, plus the breakeven win rate, expectancy and the longest losing streak seen.'],
    ],
    sections: [
      { h: 'How it is calculated', p: ['Each simulated trade wins with your win rate. A win adds risk × R to the balance; a loss takes away risk. Because risk is a % of the current balance, positions shrink after losses and grow after wins, as they do when you size by percentage. The calculator runs 4,000 sequences of your chosen length and reports how many touched the ruin level at any point.'], formula: 'Breakeven win rate = 1 ÷ (1 + R)\nExpectancy per trade = Win rate × R − (1 − Win rate)' },
      { h: 'Example', p: ['A 45% win rate with winners 1.5 times the size of losers has a breakeven win rate of 40% and an expectancy of +0.125R per trade: a small edge. Over 500 trades at 2% risk per trade, about 0.5% of simulations hit a 50% drawdown. At 5% risk it is about 18%. The edge did not change; only the position size did.'] },
      { h: 'What to do with the number', p: ['If the risk of ruin is more than a few percent, lower your risk per trade before changing anything else; it is the one input you fully control. Then improve the edge: cut the setups your journal shows are losing, and let winners reach their targets.', 'Simulations assume each trade is independent and your win rate stays the same. Real results vary more, so treat the output as a guide, not a guarantee.'] },
    ],
    faq: [
      { q: 'What is a good risk of ruin?', a: 'As close to zero as you can get. Many traders aim for under 1% chance of a 50% drawdown. For a prop firm challenge, set the ruin level to the firm’s max loss.' },
      { q: 'Why does risk per trade matter so much?', a: 'Losses compound. At 2% risk, ten losses in a row cost about 18%; at 5% they cost about 40%, which needs a 67% gain to recover. Smaller risk keeps a bad streak survivable.' },
      { q: 'Where do I get my win rate and R ratio?', a: 'From your trading journal, over at least 30–50 trades. TradeLogView shows both on the dashboard: win rate and average win ÷ average loss.' },
    ],
    related: ['drawdown-recovery-calculator', 'position-size-calculator', 'r-multiple-explained'],
  },
  {
    slug: 'fibonacci-calculator', kind: 'fib', short: 'Fibonacci',
    title: 'Fibonacci Retracement Calculator – Levels for Forex, Gold & Stocks',
    desc: 'Free Fibonacci calculator. Enter a swing high and low to get the 23.6%, 38.2%, 50%, 61.8% and 78.6% retracements and 127.2%–261.8% extensions.',
    h1: 'Fibonacci retracement calculator',
    intro: 'Enter where a price swing started and where it ended. The calculator gives the standard Fibonacci retracement levels, where pullbacks often pause, and the extension levels traders use as profit targets.',
    steps: [
      ['Find a clear swing', 'For an up move, the swing low and then the swing high. For a down move, the high and then the low.'],
      ['Enter start and end', 'Type the start price first and the end price second. The direction is worked out for you.'],
      ['Use the levels', 'Retracements show where a pullback might stop; extensions show where the next leg might reach.'],
    ],
    sections: [
      { h: 'How the levels are calculated', p: ['Each retracement is the end of the swing minus a fraction of the swing. Extensions project the swing beyond its end.'], formula: 'Retracement = End − (End − Start) × ratio\nExtension = Start + (End − Start) × ratio' },
      { h: 'Example', p: ['EURUSD rises from 1.0800 to 1.1000, a 200-pip swing. The 38.2% retracement is 1.0924, 50% is 1.0900 and 61.8% is 1.0876. The 161.8% extension, a common target for the next leg up, is 1.1124.'] },
      { h: 'Using Fibonacci levels well', p: ['Levels work best where they line up with something else: a previous support or resistance, a round number or a moving average. On their own they are areas to watch, not signals.', 'Tag your Fibonacci setups in your journal. After 30 or more trades you will know whether 50% or 61.8% pullbacks actually work for you.'] },
    ],
    faq: [
      { q: 'Which Fibonacci level is the most important?', a: 'Many traders watch 61.8% and 50% most closely. 50% is not a Fibonacci ratio, but it is widely used.' },
      { q: 'Do I draw from high to low or low to high?', a: 'Draw in the direction of the move: low to high for an up move, high to low for a down move. Here you just enter start then end.' },
      { q: 'What timeframe should I use?', a: 'Any. Swings on higher timeframes (4-hour, daily) tend to give levels more traders watch.' },
    ],
    related: ['pivot-point-calculator', 'risk-reward-calculator', 'position-size-calculator'],
  },
  {
    slug: 'pivot-point-calculator', kind: 'pivot', short: 'Pivot point',
    title: 'Pivot Point Calculator – Classic, Fibonacci, Camarilla, Woodie & DeMark',
    desc: 'Free pivot point calculator. Enter yesterday’s high, low and close to get today’s pivot, support and resistance levels in five methods.',
    h1: 'Pivot point calculator',
    intro: 'Pivot points turn yesterday’s high, low and close into today’s support and resistance levels. Enter the previous day’s prices and get the levels in five common methods at once.',
    steps: [
      ['Take the previous period', 'Yesterday’s high, low and close for day trading, or last week’s for swing trading. Use your broker’s daily candle.'],
      ['Enter the prices', 'High, low and close. Add today’s open if you want DeMark pivots.'],
      ['Mark the levels', 'Draw the pivot, R1–R3 and S1–S3 on your chart before the session starts.'],
    ],
    sections: [
      { h: 'How classic pivots are calculated', p: ['The pivot is the average of the previous high, low and close. Support and resistance levels are measured from it using the previous range.'], formula: 'Pivot = (High + Low + Close) ÷ 3\nR1 = 2 × Pivot − Low     S1 = 2 × Pivot − High\nR2 = Pivot + (High − Low)     S2 = Pivot − (High − Low)' },
      { h: 'The other methods', p: ['Fibonacci pivots space the levels at 38.2%, 61.8% and 100% of the range from the pivot. Camarilla levels sit close to the previous close and are popular for intraday reversals. Woodie pivots give the close extra weight. DeMark pivots depend on whether the close was above or below the open.'] },
      { h: 'Example', p: ['Yesterday EURUSD traded between 1.0950 and 1.1050 and closed at 1.1020. The classic pivot is 1.1007, R1 is 1.1063 and S1 is 1.0963. Price opening above the pivot is often read as a bullish bias for the day.'] },
    ],
    faq: [
      { q: 'Which pivot method is best?', a: 'Classic pivots are the most widely watched. Camarilla suits short-term reversal trading. Test them in your journal by tagging trades taken at each level.' },
      { q: 'What close should I use for forex?', a: 'Forex trades around the clock, so the daily close depends on your broker’s server time. Many brokers close the day at 17:00 New York time.' },
      { q: 'Can I use weekly pivots?', a: 'Yes. Enter last week’s high, low and close to get weekly levels for swing trades.' },
    ],
    related: ['fibonacci-calculator', 'risk-reward-calculator', 'trading-mistakes-to-track'],
  },
];

export const findTool = (slug: string) => TOOLS.find((t) => t.slug === slug);
