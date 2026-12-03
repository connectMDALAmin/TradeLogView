# Ads on TradeLogView

Everything is controlled from **Admin → Ads**. No code changes are needed.

## Places

| Place | Where it shows |
| --- | --- |
| Guides | Inside every guide, after the second section |
| Calculators | Under each free calculator |
| Dashboard | Bottom of the dashboard, Starter users only |

For each place choose what shows there:

- **Our own promos** – built-in promos for the calculators, the free month, referrals and the partner broker.
- **Sponsor ads** – ads you add under *Sponsor ads* (broker banners, GIFs or text ads). If none is live for that place, our own promos show.
- **Google AdSense** – an AdSense ad unit. Enter the unit ID for that place and the publisher ID (`ca-pub-…`).
- **Off** – nothing.

“Hide ads for Pro and Ultra users” is on by default.

## Sponsor ads

*+ New ad* → name, sponsor name, type (banner/GIF or text ad), image (paste an https URL or upload up to 500 KB),
link, places, start and end date, weight (higher = shown more often when several ads share a place).
Each ad is labelled “Sponsored · <sponsor>” and its link opens in a new tab with `rel="sponsored"`.

Views and clicks are counted per ad per day (`adstats` collection, written only by `/api/ads/track` on the server).
A view counts when at least half of the ad is on screen. Bots are ignored and each IP is rate-limited.
The admin tab shows views, clicks and click rate for the last 7, 30 or 90 days.

## Google AdSense

1. Apply at https://adsense.google.com with `tradelogview.com`. Approval usually needs real content and some traffic.
2. Privacy and consent are in place: the Privacy Policy (section 2a) covers AdSense and Google Ads, and visitors in Europe
   get a cookie banner (`components/cookiebanner.tsx`) wired to Google Consent Mode v2 (`lib/consent.ts`). Without consent
   AdSense is asked for non-personalised ads only.
   **For personalised ads in the EEA, UK and Switzerland Google requires a Google-certified CMP (TCF).** Our own banner is not
   certified. When AdSense is approved, open AdSense → Privacy & messaging → European regulations, create the GDPR message
   (Google's certified CMP) and publish it. Then you can hide our banner for Europe or keep it for the Google Ads tag.
3. Admin → Ads: enter the publisher ID, set a place to *Google AdSense* and enter its ad unit ID.
   `https://tradelogview.com/ads.txt` picks up the publisher ID automatically (within about 10 minutes).

AdSense views, clicks and earnings are in the AdSense account, not in our admin panel.

## Advertising TradeLogView (Google Ads campaigns)

Sign-ups can be tracked as a conversion:

1. In Google Ads create a conversion action “Sign-up” (website, manual setup).
2. In Vercel add `NEXT_PUBLIC_GADS_ID` = `AW-…` and `NEXT_PUBLIC_GADS_SIGNUP_LABEL` = the conversion label. Redeploy.
3. Nothing else: Consent Mode v2 defaults are set in `<head>` before the tag loads (denied in Europe until the visitor accepts).

Ad copy and landing pages:

- Send ads to `/`, `/pricing`, `/tools/...` or a landing page such as `/forex-trading-journal`.
- Keep broker / IB promotion off ad landing pages. Google treats ads for forex and CFD trading as
  financial services, which need extra verification in many countries.
- If an ad says “free”, the landing page must show the condition (Starter free for 1 month; Pro free with partner broker).
