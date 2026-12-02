# Contributing to TradeLogView

TradeLogView is a **community-built** trading journal. The code is public on GitHub so that traders and developers everywhere can help make it better. There is **one official website** that everyone uses for free — please don't host your own copy (see [LICENSE](LICENSE)).

## Why contribute

- 🏆 **Lifetime Ultra plan, free** — anyone whose pull request is merged gets lifetime Ultra on the official site.
- 🌍 **Your name on the website** — merged contributors are listed on the public **Developer** page with their GitHub profile and what they built.
- 🏷️ **Contributor badge** on your TradeLogView profile.
- 📈 Help thousands of traders, and build a real portfolio project.

## What we need

| Area | Examples |
| --- | --- |
| Broker import | Parsers for new broker CSVs (cTrader, NinjaTrader, Binance, Bybit, Interactive Brokers…) |
| AI coach | Trade review and weekly summaries using an LLM |
| Backtesting & replay | Candle replay, strategy tester |
| Translations | Improve or add languages (Bangla, Hindi, Arabic, Spanish…) |
| Design & UX | Mobile polish, accessibility, charts |
| Bugs & tests | Fix issues, add tests |
| Docs | Guides, screenshots, FAQ |

Look for issues labelled **good first issue** or **help wanted**, or open a new issue to discuss your idea first.

## How to contribute (step by step)

1. **Fork** this repository on GitHub.
2. **Clone** your fork and create a branch: `git checkout -b feature/my-change`
3. **Run locally for development** (allowed by the License):
   ```bash
   npm install
   npm run dev
   ```
   Use your own Firebase project for testing (copy `.env.example` to `.env.local`).
4. **Make your change.** Keep it focused; follow the existing code style (TypeScript, plain CSS in `app/globals.css`).
5. **Commit** with a clear message and **open a pull request** to `main`. Describe what you changed and add screenshots for UI changes.
6. A maintainer reviews it. When it's **merged**, the change goes live on the official site and you are added to the contributors list.

## After your PR is merged

1. Create a free account on the official website with the email you want to use.
2. Open a **support ticket** (topic: *Other*) with your GitHub username and the PR link.
3. We turn on **lifetime Ultra** for your account and add you to the **Developer** page.

## Contact

Questions about contributing: **ConnectMDALamin@gmail.com** or a GitHub issue.

## Rules

- Be respectful. No harassment or spam.
- Only submit work you have the right to share. By contributing you accept section 4 of the [LICENSE](LICENSE).
- Never commit secrets (API keys, service accounts, passwords).
- Do not deploy your fork publicly — test locally, then send a PR.
