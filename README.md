# TradeLogView

**Track all your trades — a community-built trading journal.** Start free for 1 month at the official website: https://tradelogview.com Import your trades from any broker CSV, see where your edge is, and fix what costs you money.

- **CSV import** for closed-trade history (MetaTrader, Exness) and executions/fills (IBKR, TradingView). Cent accounts, swaps, commissions and symbol suffixes are handled. Re-importing the same file skips duplicates.
- **Dashboard**: net P&L, win %, profit factor, day win %, edge score, equity curve, daily P&L, P&L calendar, what-if tests and insights.
- **Reports** by hour, weekday, hold time, setup, mistake, symbol, side and account.
- **Journal**: daily plan, review, mood and "followed my plan", next to that day's trades.
- **Plans**: Starter free for 1 month (plus a free month of Pro for both people on every referral), then Pro or Ultra by manual payment (USDT ERC20, bKash, Nagad) or free through the IB partner (monthly lot target).
- **Admin panel**: approve payments and IB claims, track IB lots and renew, grant plans, edit plans and prices, payment methods, partner brokers, site content, FAQ and developer info.
- **10 languages** (English, Español, Português, Français, العربية, हिन्दी, বাংলা, Bahasa Indonesia, Русский, 中文), mobile and desktop.

## Refer & earn

Every user gets a personal invite link (`/r/CODE`). Friends who join with it get **1 month of Pro free**, and the inviter gets **+1 month of Pro** for every friend who adds their first trade. Rewards stack.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Firebase Authentication (email and Google) · Cloud Firestore (free Spark plan) · Vercel.

## Contribute — and get lifetime Ultra free

TradeLogView is built by its community. Anyone can improve it on GitHub:

1. Fork the repo, make your change on a branch, and open a pull request.
2. When your pull request is merged, it goes live for every user on the official site.
3. You get **lifetime Ultra for free** and **your name on the website's Developer page**.

Read **[CONTRIBUTING.md](CONTRIBUTING.md)** for the full guide and the list of wanted features.

### Run locally for development

```bash
npm install
cp .env.example .env.local   # point it to your own Firebase project for testing
npm run dev
```

Local runs are for developing and testing contributions only. **Please do not host your own public copy** — there is one official, free website for everyone (see [LICENSE](LICENSE)).

## Data model

| Path | What |
| --- | --- |
| `config/site` | Plans, payment methods, IB settings, site content (public read, admin write) |
| `users/{uid}` | Profile, role, access (`sub`: plan, via, endMs, lots) |
| `users/{uid}/trades/{YYYY-MM}` | That month's trades (`items`), split into parts if very large |
| `users/{uid}/journal/{YYYY-MM}` | Journal entries by day |
| `users/{uid}/imports/{id}` | Import history (undo supported) |
| `requests/{id}` | Manual payment and IB claims |

## Roadmap

AI coach (Gemini), backtesting and trade replay, mentor mode, progress tracker, direct broker sync.

## License

TradeLogView is **source-available** under the [TradeLogView Community License](LICENSE):

- ✅ Read the code, fork it, run it locally to develop and test, and send pull requests.
- ❌ Do not deploy or host it (publicly or privately), sell it, or rebrand it without written permission.
- The TradeLogView name and logo are reserved — see [TRADEMARK.md](TRADEMARK.md).
- Users of the official site are covered by its Terms and Conditions (`/terms`) and Privacy Policy (`/privacy`).

Contact: **support@tradelogview.com**

Not financial advice. Trading carries a high risk of loss.
