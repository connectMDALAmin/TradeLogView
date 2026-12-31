# SEO log

Daily SEO runs: what changed, why, and which URLs were sent for indexing. Newest at the bottom.

## 2026-12-18
Search Console (last 28 days, to 16 Dec): 4 clicks, 1.89K impressions, avg position 60.8.
Noted: broker export guides sit at ~11 but their visible queries are mostly brand/bot "pepperstone" searches, so low value.
Gold pip calculator and country market-hours FAQs went live 17 Dec; left alone to let Google pick them up.

Changes:
- /compare/tradezella-vs-tradervue: page ranks ~31–38 for "tradervue vs tradezella" (23 impr). Title now leads with that wording; new intro with a short answer; TradeZella yearly prices; 4 new FAQs (accounts, AI, broker sync, forex). Rechecked all competitor prices on their pricing pages (no changes except TradeZella yearly prices); CHECKED = 2026-12-18.
- /compare/best-trading-journal: now links to the Tradervue vs TradeZella page.
- /guides/how-to-pass-ftmo-challenge: ranks ~35–39 for "ftmo challenge", ~10 for "how to pass ftmo 10k challenge". Title/H1 now "FTMO Challenge Rules and How to Pass It"; $10,000 account table; fee refund section (2-Step refunded with first reward, 1-Step not); new Swing-account rule from 17 Dec 2026; FAQ (rules, 10k, "hack", daily reset). Facts checked on ftmo.com 2026-12-18.

Indexing requested:
- https://tradelogview.com/compare/tradezella-vs-tradervue
- https://tradelogview.com/guides/how-to-pass-ftmo-challenge

Ideas for next runs: margin calculator (173 impr, pos ~85: "forex margin calculator", "how to calculate margin in forex"); Nigeria/Malaysia market-hours pages (many session-time queries, pos 65–85) once yesterday's FAQs are indexed; profit factor guide ("what is a good profit factor", pos ~30–77); fibonacci and pivot point calculators (pos ~75–90).

## 2026-12-19
Search Console (last 28 days): 5 clicks, 2.13K impressions, avg position 61.8.
Noted: /guides/profit-factor-explained 50 impr at ~55 ("profit factor" ~34, "what is a good profit factor" ~11, "what is profit factor in trading" ~78). /tools/expectancy-calculator 33 impr but position ~176 for "expectancy calculator trading". Margin calculator still the biggest page by impressions (180, pos ~85) but its content is already thorough; Nigeria hours page 212 impr at ~76 (FAQs from 17 Dec still settling).

Changes:
- /guides/profit-factor-explained: title/H1 now lead with "What is a good profit factor"; short answer in intro; new sections: win rate × risk-reward profit factor table, high win rate example, profit factor vs expectancy, where MT4/MT5 show it, backtest vs live, per-setup split; 6 FAQs (1.5? 2? below 1, no profit factor shown, costs). Now links to the profit factor calculator.
- /tools/expectancy-calculator: title matches "expectancy calculator for trading"; new section on expectancy in R and break-even win rate (with formula); 2 FAQs.
- /guides/trading-expectancy-explained: now links to the expectancy calculator.

Indexing requested:
- https://tradelogview.com/guides/profit-factor-explained
- https://tradelogview.com/tools/expectancy-calculator

Ideas for next runs: Nigeria/Malaysia/South Africa market-hours pages (many session-time queries, pos 65–85); fibonacci (71 impr, pos ~74) and pivot point (49 impr, pos ~86) calculators; pip value calculator (64 impr, pos ~90); "best time to trade gold" guide (pos ~82–89).

Pinterest (19 Dec):
- Profile photo changed to the TradeLogView logo.
- 3 new pin images added to /media/pins and /pins (not posted yet, waiting for the owner's yes): 12-profit-factor (/guides/profit-factor-explained), 13-pip-value (/tools/pip-value-calculator), 14-win-rate-rr (/guides/win-rate-vs-risk-reward).
- Pins 12–14 re-posted by image upload so each links to its own page (utm_source=pinterest); the first Save-from-URL versions linked to /pins and were deleted.
- Pinterest account converted to a business account (by the owner); Pinterest's p:domain_verify meta tag added to the site head to claim tradelogview.com.

## 2026-12-19 (evening): week 1 of the 30-day plan, all done in one day
Owner asked to do all of week 1 (market clock foundation) today. Search Console (28 days): country queries come from Nigeria (136 impr), South Africa (61), Malaysia (45), UK/London; no impressions yet for any country we did not have a page for, so the 6 new countries were picked for search demand and for time zones no existing page covers.

Facts checked 19 Dec on: Federal Reserve K.8 holidays, NYSE holidays and hours, GOV.UK bank holidays, JPX market holidays, CME trading hours and gold fact card, OANDA and Admirals holiday schedules, NIST (US DST rule), European Commission notice C/2026/1660 (EU summer time 2027: 28 Mar to 31 Oct). All session, holiday-close and DST times on the pages are computed from the time-zone database (lib/hoursfacts.ts), not typed.

New pages:
- /forex-market-holidays: Christmas and New Year 2026-27 hours (forex, gold, other markets), closing and reopening times by country, 2027 US/UK/Japan holiday table, how to trade holidays, DST 2027, FAQ, sources (lib/holidays.ts).
- /gold-market-hours: live gold status (open, daily break, weekend) in the visitor's time zone, gold hours by country, CME schedule explained, best and worst hours, holiday hours, FAQ, sources.
- 6 new country pages: Japan, Hong Kong, New Zealand, Brazil, Mexico, Colombia (/tools/forex-market-hours/<slug>).

Improved:
- /tools/forex-market-hours: title "Forex Market Hours Today: Live Market Clock in Your Time Zone", new intro (answer first), session times in UTC for every period of 2027 with the DST dates, 5 new FAQs (open today, Monday open, weekends, holidays, clock changes 2027), links to gold, holidays, clock, journal. Reference dates moved to 2027.
- All 29 country pages: new local answer box (London, New York, overlap, week open/close, gold open and daily break in local time, each with the 2027 dates it applies to), a 2027 session table, Christmas/New Year hours, 2 computed FAQs (DST in that country, Christmas and New Year), links to the market hours family.
- Live clock: shows "most brokers are closed" on 25 Dec and 1 Jan and an early-close note on 24 and 31 Dec.
- /trading-journal-template: now Excel, Google Sheets and Notion (new Notion CSV with session, R, plan check, mistakes, emotion), Google Sheets and Notion steps, 2 new FAQs. Title "Free Trading Journal Template: Excel, Google Sheets & Notion".
- Footer: links to gold market hours and forex holidays 2027.
- Pins 15 (market clock), 16 (Nigeria sessions), 17 (Malaysia sessions) added to /media/pins and /pins; not posted, waiting for the owner's yes.

Indexing requested (Google daily limit reached after these):
- https://tradelogview.com/forex-market-holidays
- https://tradelogview.com/gold-market-hours
- https://tradelogview.com/tools/forex-market-hours
- https://tradelogview.com/tools/forex-market-hours/nigeria
- https://tradelogview.com/tools/forex-market-hours/malaysia
- https://tradelogview.com/trading-journal-template
- https://tradelogview.com/tools/forex-market-hours/south-africa
Sitemap resubmitted. Still to request (quota): japan, hong-kong, new-zealand, brazil, mexico, colombia, then the other country pages.

Not done: Bing Webmaster Tools (not signed in; signing up means accepting Microsoft's terms, owner's step). YouTube Short skipped. Platform posts (pins, 2 Quora answers, Facebook holiday post, AlternativeTo and SaaSHub listings) drafted for the owner's yes.

For the next daily runs: week 1 website tasks are all done; do not redo them. Next plan item is week 2 (MT5 trading journal page upgrade). Recheck the holiday table on 2 Jan (year change) and set HOLIDAYS_CHECKED when rechecked.
Posted 19 Dec on the owner's yes:
- Pinterest (board Forex and Gold Trading Calculators, image upload, utm_source=pinterest): pin 207236020351432395 market clock -> /tools/forex-market-hours; 207236020351432396 Nigeria sessions -> /tools/forex-market-hours/nigeria; 207236020351432399 Malaysia hours -> /tools/forex-market-hours/malaysia. Profile now 17 pins.
- Quora answer from the TradeLogView profile, with disclosure: https://www.quora.com/What-is-the-Forex-trading-session-in-Nigeria-time/answer/TradeLogView
- SaaSHub (owner's yes): tagline, description and features updated from 11 to 18 free trading tools (now lists all tools incl. market hours clock and currency converter).
- Facebook page TradeLogview: holiday hours post (Christmas/New Year) with link to /forex-market-holidays?utm_source=facebook.
- AlternativeTo: form filled, not submitted yet (source-code field question open with the owner).

## 2026-12-19 (night): recheck of today's work
Checked live: /forex-market-holidays, /gold-market-hours, /tools/forex-market-hours, /trading-journal-template and the country pages (incl. the 6 new ones). All return 200, one H1, self canonical, index/follow, in the sitemap (100 URLs), JSON-LD parses (FAQPage, BreadcrumbList, WebApplication). Holiday dates for 2027 rechecked by calendar rule (MLK 18 Jan, Presidents' Day 15 Feb, Good Friday 26 Mar, Memorial/Spring bank holiday 31 May, Juneteenth observed 18 Jun, 4 July observed 5 Jul, Labor Day 6 Sep, Thanksgiving 25 Nov, Christmas observed 24 Dec, UK substitute days 27–28 Dec, Japan list). Brazil session times rechecked by hand against UTC offsets.

Fixed:
- Country pages: names like "Brazil (Brasília time)", "Mexico (Mexico City)", "USA (Eastern Time)" and "Australia (Sydney)" were repeated inside titles, H1s and sentences ("Does Brazil (Brasília time) use daylight saving time?"). Titles, H1s, breadcrumbs, FAQs and text now use the plain country name; the city/time zone is explained once in a note (Brazil: Brasília time, no DST since 2019; Mexico: no DST since 2022 except some border municipalities; USA: Eastern Time; Australia: Sydney time, QLD/NT/WA without DST). Country lists in tables keep the full label.
- Country pages: "in winter / in summer" now reads "in northern winter (about November to March) / northern summer (about April to October)", which was confusing for Brazil, Australia, New Zealand, South Africa and countries near the equator.
- Country page meta descriptions shortened from 165–190 to about 140–150 characters so Google does not cut them.
- /resources: the Notion card linked to the plain CSV; now links to the Notion CSV (/templates/trading-journal-notion.csv).
- Internal links: /gold-market-hours is now in "Keep reading" on /guides/best-time-to-trade-gold, /tools/gold-pip-calculator and /gold-trading-journal (new EXTRA_PAGES list in lib/clusters.ts lets related lists link to stand-alone pages).
- /tools/forex-market-hours/uk: Search Console shows "what time does london trading session open" at position ~3.6 with 13 impressions and no clicks. Title is now "London Session Time: Forex Market Hours in the UK (GMT/BST)" and the description opens with the answer (08:00 to 17:00 UK time). Places can now carry their own title/description (lib/places.ts).
- Country page H1s: "Forex market hours in UK (GMT/BST)" now reads "in the UK", and zones with brackets no longer double them ("Mexico (CST, UTC−6)" instead of "(CST (UTC−6))").

## 2026-12-19 (night, owner said do all three suggestions)
Clock clash: /forex-market-clock and /tools/forex-market-hours both used "live market clock" in title and H1 and showed up for the same queries ("forex market hours clock" 17 impr ~87, "forex market hours" 25 impr ~92). No page removed, no redirect; each now has its own job:
- /tools/forex-market-hours = the reference page for "forex market hours / trading hours / is forex open today": title "Forex Market Hours Today: Session Times in Your Time Zone", H1 "Forex market hours today: session times in your time zone", description without "market clock". Link text to it in the market-hours link block now "Forex market hours today (session times)".
- /forex-market-clock = the full-screen tool for "forex market clock / forex clock": title "Forex Market Clock: Full-Screen Live Session Clock", description leads with "full-screen ... for a second monitor", schema alternateName adds "Forex market hours clock". (No text added under the clock: the page is a fixed full-screen view, so extra text would be hidden from visitors.)

Country titles from Search Console queries (times checked against the time-zone database by hand):
- /bangladesh ("forex market opening time in bangladesh" ~8, "new york session open time in bangladesh"): "Forex Market Time in Bangladesh: Opening and Session Times"; description gives Monday 04:00 BD open (03:00 summer), London 14:00–23:00, New York 19:00–04:00.
- /indonesia ("jadwal forex indonesia" ~9, "us session forex time indonesia" ~11): "Jadwal Forex Indonesia (WIB): Forex Market Hours in Indonesia"; Indonesian description with London 15:00–00:00 and New York 20:00–05:00 WIB.
- /philippines (pos ~22): "Forex Trading Hours in the Philippines (PHT): Session Times"; Monday 06:00 open, London 16:00–01:00, New York 21:00–06:00.
- /pakistan ("london session forex time in pakistan", "asian session forex time in pakistan"): "Forex Session Times in Pakistan (PKT): London, New York & Asian"; London 13:00–22:00, New York 18:00–03:00, Tokyo 05:00–14:00 PKT.
Indexing requested (19 Dec night): /tools/forex-market-hours/uk, /japan, /tools/forex-market-hours, /forex-market-clock, /bangladesh, /indonesia, /philippines, /pakistan. Still to request: hong-kong, new-zealand, brazil, mexico, colombia.
Directory list for the owner (sign-ups are his): Bing Webmaster (import from Search Console), G2 (also feeds Capterra), Product Hunt, Crunchbase, Uneed free queue. BetaList skipped: no free option any more.
Listings (19 Dec night, on the owner's yes): Crunchbase company profile live at https://www.crunchbase.com/organization/tradelogview. Uneed: in the free waiting line, launch scheduled for 6 Oct 2027 (no paid options); images include the market clock.

## 2026-12-20
Search Console (last 28 days): 5 clicks, 2.52K impressions, avg position 63.7. /mt5-trading-journal ranks ~19–24 for "mt5 trading journal" / "metatrader 5 trading journal" (21 impr, 1 click). /guides/export-pepperstone-trade-history pos ~11 (86 impr, mostly brand queries).

Changed (week 2 plan item: MT5 trading journal page upgrade):
- /mt5-trading-journal: new title "MT5 Trading Journal: Import Your MetaTrader 5 History Free" and description; intro answers what it is; new sections: what is read from the MT5 report (Positions table columns, UTF-16, balance rows skipped; matches lib/report.ts), MT5 report vs a journal, the MT5 "Journal" tab is only a terminal log, prop firm MT5 accounts, mobile app has no report export; 4-step "How it works"; 4 new FAQs (free, no password, mobile export, Excel/XML report). Related links now include MT4 journal, prop firm journal and R-multiple guide.
- Broker export guides (Exness, XM, IC Markets, Pepperstone): MT4/MT5 steps said to convert the report to CSV, but the importer reads the MetaTrader HTML report directly. Steps now say Report → HTML and import it as is (CSV steps kept for other journals); "Import the CSV" section renamed "Import the file" and notes that cTrader's Excel export must be saved as CSV (importer does not read .xlsx). Dates set to 20 Dec.
- SITE_UPDATED 2026-12-20.
Indexing requested (20 Dec): /mt5-trading-journal, /guides/export-pepperstone-trade-history, /guides/export-ic-markets-trade-history. /tools/forex-market-hours/hong-kong was clicked but the computer went offline before the result showed (unconfirmed). Still to request: hong-kong (recheck), new-zealand, brazil, mexico, colombia, and /guides/export-exness-trade-history, /guides/export-xm-trade-history.
Ideas for next runs (from today's queries): "tradervue vs tradezella" 30 impr at ~43 (/compare/tradezella-vs-tradervue), "expectancy calculator trading" 36 impr at ~168, "profit factor" ~34, "ftmo challenge" ~39, "xauusd stop loss calculator" ~166 (no dedicated page).

## 2026-12-23 (cloud run, 9 PM Dhaka) — push refused then; went live 28 Dec with the 24 Dec work
Search Console not checked (no built-in browser).
Changed:
- /compare/tradezella-vs-tradervue: rechecked both pricing pages on 23 Dec (prices unchanged: TradeZella Essential $35/mo or $315/yr, Pro $59/mo or $531/yr; Tradervue Silver $29.95, Gold $49.95). Added manual backtesting on both TradeZella plans and auto-sync for 500+ brokers incl. MT5; 2 new FAQs (backtesting, MT5); related links add TradeZella vs Edgewonk and MT5 journal. CHECKED = 2026-12-23.
- Internal links to /tools/expectancy-calculator from /tools/win-rate-calculator, /guides/profit-factor-explained, /guides/win-rate-vs-risk-reward.

## 2026-12-24 (cloud run, 9 PM Dhaka)
Search Console not checked (no built-in browser). Push to main refused again by the cloud git proxy (repo not in this routine's authorized repos).
Changed:
- New /tools/gold-lot-size-calculator (query "xauusd stop loss calculator" ~166 on 20 Dec, no dedicated page): XAUUSD position size from balance, risk and stop in pips; uses the existing size calculator with gold preselected; worked examples checked against lib/calc.ts positionSize (rounds down to 0.01).
- Linked it from /tools/gold-pip-calculator, /tools/position-size-calculator, /guides/best-time-to-trade-gold, the gold trading journal landing and the risk tools cluster.
- SITE_UPDATED 2026-12-24.

Indexing owed (submit on the next run that has Search Console):
- https://tradelogview.com/tools/gold-lot-size-calculator
- https://tradelogview.com/compare/tradezella-vs-tradervue
- https://tradelogview.com/tools/expectancy-calculator
- https://tradelogview.com/tools/forex-market-hours/hong-kong (unconfirmed on 20 Dec)
- https://tradelogview.com/tools/forex-market-hours/new-zealand
- https://tradelogview.com/tools/forex-market-hours/brazil
- https://tradelogview.com/tools/forex-market-hours/mexico
- https://tradelogview.com/tools/forex-market-hours/colombia
- https://tradelogview.com/guides/export-exness-trade-history
- https://tradelogview.com/guides/export-xm-trade-history

Next: day 11 Indonesian market clock page, day 12 crypto journal check; plan day 9 (embeddable widget) touches app code, ask the owner first. Recheck holiday table on 2 Jan.

## 2026-12-28 (task thread, owner's Chrome)
Saved 23–24 Dec patch applied on main dcb78e3 and pushed (b8640af); deploy confirmed, /tools/gold-lot-size-calculator live (title, H1, XAUUSD preselected, self canonical).
Indexing requested: /tools/gold-lot-size-calculator ("Indexing requested" shown). /compare/tradezella-vs-tradervue (already indexed): request clicked, then the owner's computer went offline, result unconfirmed.
Plan day 11 (Indonesian market clock page):
- New /id/jadwal-forex: Indonesian-language page ("jadwal forex", "jam buka pasar forex"), live clock set to Asia/Jakarta, WIB session table (winter/summer), 2027 clock-change dates (NY 14 Mar/7 Nov, London 28 Mar/31 Oct; 5-hour overlap 14–27 Mar and 31 Oct–6 Nov), weekly open/close, gold hours, WITA/WIT note, 8 FAQs (FAQPage JSON-LD), lang="id". All WIB times checked with the tz database.
- hreflang pair with /tools/forex-market-hours/indonesia (en, id, x-default=en); each page links to the other. The English page's title/description were Indonesian ("Jadwal Forex Indonesia ..."); now English so the two don't compete.
- Added to sitemap. SITE_UPDATED 2026-12-28.
Indexing owed: /id/jadwal-forex, /tools/forex-market-hours/indonesia, /tools/expectancy-calculator, hong-kong (recheck), new-zealand, brazil, mexico, colombia, /guides/export-exness-trade-history, /guides/export-xm-trade-history, /compare/tradezella-vs-tradervue (recheck).
Not done (need the owner): day 9 embeddable clock widget touches app code; Medium article and outreach emails are public/outreach; day 12 Reddit item skipped (owner's rule: no Reddit or forums).

## 2026-12-30 (task thread, plan day 12: crypto trading journal page)
Search Console (28 days to 28 Dec), /crypto-trading-journal: 31 impressions, 0 clicks, avg position 74.5. Queries: "crypto trading journal" 5, "crypto journal" 2, "crypto trading journal software" 2, "free crypto trading journal", "cryptocurrency trading journal", "cryptocurrency trading log and journal", "crypto post trade analytics" (1 each).
Changed /crypto-trading-journal:
- Title "Crypto Trading Journal (Free): Track Spot & Futures Trades"; H1 adds "Free"; description names spot and futures and the CSV import; intro answers what a crypto journal is and that it needs no API keys.
- New sections: spot vs futures exports (fills are paired into trades; closed positions with realized P&L; fees and funding; .xlsx must be saved as CSV, matching lib/csv.ts); R-multiples with leverage (worked BTC example: 0.05 BTC, $600 stop distance = $30 = 1R, +$60 = +2R); spreadsheet template link.
- 4-step "How it works"; 2 new FAQs (free crypto journal, spreadsheet crypto log) and one for forex/gold in the same account (reports break down by symbol). Related links add the template and the R-multiple guide.
- SITE_UPDATED 2026-12-30.
Indexing requested (30 Dec, "Indexing requested" shown for each): /crypto-trading-journal, /id/jadwal-forex (was "Discovered – currently not indexed"), /tools/forex-market-hours/indonesia, /compare/tradezella-vs-tradervue, /tools/expectancy-calculator, /tools/forex-market-hours/hong-kong.
Checked, already indexed and unchanged (no request): new-zealand, brazil, mexico, colombia, /guides/export-exness-trade-history, /guides/export-xm-trade-history. The indexing backlog from 20–24 Dec is cleared.
Next: day 13 on 1 Jan (2026 → 2027 in titles and pages, recheck holiday table); day 9 widget waits for the owner (app code).

## 2026-12-30 (Pinterest)
Posted the 3 pins prepared on 23 Dec, on the owner's yes, by image upload in the pin creation tool (links checked on each pin page):
- Free MT5 Trading Journal -> /mt5-trading-journal (utm_campaign=mt5-journal), board Trading Journal Tips.
- Trading Expectancy Calculator -> /tools/expectancy-calculator (utm_campaign=expectancy), board Forex and Gold Trading Calculators.
- How to Pass the FTMO Challenge -> /guides/how-to-pass-ftmo-challenge (utm_campaign=ftmo), board Prop Firm Challenge Tips.
Profile now has 24 pins.

## 2027-01-01 (task thread, plan day 13: year change)
Rechecked on official sources today: Federal Reserve and NYSE 2027–28 holidays, GOV.UK 2027 bank holidays, Japan Cabinet Office 2027 holidays (all match the 2027 table); TradeZella, Tradervue, Edgewonk, TraderSync, TradeTally pricing pages; FTMO, FundedNext and The5ers program rules.
- /forex-market-holidays: title "Forex Market Holidays 2027: Bank Holiday Trading Hours Calendar"; the 2027 holiday table now comes first; new "Christmas and New Year 2027–28" section (Christmas and New Year's Day both Saturdays; NYSE closed Fri 24 Dec 2027, no New Year 2028 holiday; UK 27–28 Dec; Tokyo 31 Dec); 2026–27 festive tables kept as a past record; FAQ adds MLK Day 2027, Christmas 2027 and New Year 2028. HOLIDAYS_CHECKED 2027-01-01.
- Country market-hours pages: holiday section and Christmas FAQ now about 2027 (no more 2026 dates). Gold hours page holiday section now 2027.
- Comparisons: "2026" → "2027" in titles of best-trading-journal, tradezella-vs-tradervue, tradezella-vs-edgewonk, tradetally-vs-tradelogview. Prices unchanged. Fix: TraderSync now lists a free Basic plan (30 file-imported executions a month) and a 7-day trial that needs a card; table, "start free" verdict and free-journal FAQ updated. CHECKED 2027-01-01.
- Prop guides: "2026" → "2027" in the FTMO guide and FTMO vs FundedNext vs The5ers titles (rules unchanged). Hyper Growth minimum days now says The5ers' page lists both none and 3 profitable days.
- SITE_UPDATED 2027-01-01.
Indexing owed (owner's Chrome needed): /forex-market-holidays, /compare/best-trading-journal, /compare/tradezella-vs-tradervue, /guides/how-to-pass-ftmo-challenge, /guides/ftmo-vs-fundednext-vs-the5ers.
