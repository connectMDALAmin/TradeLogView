# TradeLogView

**The open-source trading journal.** Import your trades from any broker CSV, see where your edge is, and fix what costs you money.

- **CSV import** for closed-trade history (MetaTrader, Exness) and executions/fills (IBKR, TradingView). Cent accounts, swaps, commissions and symbol suffixes are handled. Re-importing the same file skips duplicates.
- **Dashboard**: net P&L, win %, profit factor, day win %, edge score, equity curve, daily P&L, P&L calendar, what-if tests and insights.
- **Reports** by hour, weekday, hold time, setup, mistake, symbol, side and account.
- **Journal**: daily plan, review, mood and "followed my plan", next to that day's trades.
- **Plans**: 7-day free trial, then Pro or Ultra by manual payment (USDT ERC20, bKash, Nagad) or free through the IB partner (monthly lot target).
- **Admin panel**: approve payments and IB claims, track IB lots and renew, grant plans, edit plans and prices, payment methods, partner brokers, site content, FAQ and developer info.
- **10 languages** (English, Español, Português, Français, العربية, हिन्दी, বাংলা, Bahasa Indonesia, Русский, 中文), mobile and desktop.

## Stack

Next.js 15 (App Router) · React 19 · TypeScript · Firebase Authentication (email and Google) · Cloud Firestore (free Spark plan) · Vercel.

## Run locally

```bash
npm install
cp .env.example .env.local   # optional: the default Firebase project is built in
npm run dev
```

## Deploy your own copy

1. Create a Firebase project. Enable **Authentication → Email/Password and Google**, and create a **Firestore** database.
2. Publish `firestore.rules` (Firestore → Rules → paste → Publish).
3. Put your web app config in the `NEXT_PUBLIC_FIREBASE_*` environment variables (see `.env.example`).
4. Import the repo in Vercel and deploy.
5. Add your Vercel domain in **Firebase → Authentication → Settings → Authorized domains**.
6. Sign up, then in Firestore set `users/{your uid}.role` to `"admin"`.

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

## License, name and legal

- Code: [MIT License](LICENSE). Copyright (c) 2026 TradeLogView.
- The TradeLogView name and logo are not covered by the MIT License — see [TRADEMARK.md](TRADEMARK.md).
- Hosted service: Terms and Conditions at `/terms`, Privacy Policy at `/privacy`, license page at `/license`.
- If you self-host, you are responsible for your own terms, privacy policy and users.

Not financial advice. Trading carries a high risk of loss.
