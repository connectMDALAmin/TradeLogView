// Free trading calculators (/tools). Page text lives here; the math is in lib/calc.ts.

export type ToolKind = 'size' | 'pip' | 'rr' | 'profit' | 'prop';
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
    title: 'Prop Firm Challenge Tracker – FTMO & FundedNext Daily Loss Calculator',
    desc: 'Free prop firm challenge tracker. See how much you can still lose today, how far you are from max loss and the profit target, for FTMO, FundedNext or custom rules.',
    h1: 'Prop firm challenge tracker',
    intro: 'Know exactly where you stand in your prop firm challenge. Pick your firm or enter your own rules, add your balance, and see how much you can still lose today before the daily loss limit, how far you are from the max loss, and how close you are to the profit target.',
    steps: [
      ['Pick your challenge', 'Choose FTMO, FundedNext or custom rules. The profit target, daily loss and max loss fill in; edit them if your account differs.'],
      ['Enter your numbers', 'Your account size, closed balance, and if you have open trades, your equity. Add the balance you had at the start of today.'],
      ['Read your room', 'See the money left before each limit and how many losing trades in a row you can take at your risk per trade. Your entries stay saved in this browser.'],
    ],
    sections: [
      { h: 'How the limits are calculated', p: ['Most two-step challenges size both loss limits on the initial account size. The max loss is a fixed floor that never moves. The daily loss is counted from the balance at the start of each day, and it includes open trades, swaps and commission.', 'FTMO resets the daily limit at midnight Prague time and FundedNext at midnight server time, so “start of today” means the balance at that moment.'], formula: 'Daily floor = Balance at start of day − Daily loss % × Account size\nMax floor = Account size × (1 − Max loss %)' },
      { h: 'Example', p: ['A $100,000 FTMO Challenge has a 5% daily loss and 10% max loss. You started today at $104,000 and your equity is now $102,000. The daily floor is $104,000 − $5,000 = $99,000, so you can lose $3,000 more today. The max floor is $90,000, so you have $12,000 in total. Today the daily limit binds first: at 1% ($1,000) risk per trade you can take three losses in a row.'] },
      { h: 'Why most challenges are lost on the daily limit', p: ['One bad day ends more challenges than a slow drawdown does. Open trades count, so a position that goes against you can breach the limit before you close anything.', 'Set your risk per trade so that at least three or four losses in a row still fit inside the daily room. Log every challenge trade in a journal so you can see which setups and sessions keep you inside the limits.'] },
      { h: 'Rules at popular firms', p: ['FTMO 2-Step: 10% target in the Challenge and 5% in Verification, 5% daily loss, 10% max loss, at least 4 trading days. FTMO 1-Step: 10% target, 3% daily loss, 10% max loss.', 'FundedNext Stellar 2-Step: 8% then 5% target, 5% daily loss, 10% max loss, 5 trading days per phase. Stellar 1-Step: 10% target, 3% daily, 6% max. Stellar Lite: 8% then 4%, 4% daily, 8% max.', 'Firms change rules and add options such as trailing drawdown or best-day rules. Always check your own account dashboard.'] },
    ],
    faq: [
      { q: 'Does the daily loss include open trades?', a: 'At FTMO and FundedNext, yes. The limit applies to equity, which is your balance plus open profit or loss, swaps and commission. That is why the tracker asks for equity if you have open trades.' },
      { q: 'Is the daily loss based on my current balance or the starting balance?', a: 'On both firms the amount is a percentage of the initial account size, so on a $100,000 account it is always $5,000 at 5%. It is measured from the balance you had at the start of the day.' },
      { q: 'What happens when I hit the profit target before the minimum trading days?', a: 'You usually have to keep trading, often with small trades, until you reach the minimum number of days. The tracker shows how many days you still need.' },
      { q: 'Does it work for other prop firms?', a: 'Yes. Choose “Custom rules” and enter your firm’s profit target, daily loss, max loss and minimum days. It suits firms with a static max loss; trailing drawdowns work differently.' },
    ],
    related: ['position-size-calculator', 'r-multiple-explained', 'trading-mistakes-to-track'],
  },
];

export const findTool = (slug: string) => TOOLS.find((t) => t.slug === slug);
