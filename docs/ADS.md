# Ads on TradeLogView

There are two separate things here.

## 1. Showing ads on our site (Google AdSense)

Ad space already exists in three places:

| Place | Where it shows | Env var for its AdSense unit |
| --- | --- | --- |
| `guide` | Inside every guide, after the second section | `NEXT_PUBLIC_ADSENSE_SLOT_GUIDE` |
| `tool` | Under each calculator | `NEXT_PUBLIC_ADSENSE_SLOT_TOOL` |
| `app` | Bottom of the dashboard, Starter users only | `NEXT_PUBLIC_ADSENSE_SLOT_APP` |

Until AdSense is set up, these slots show our own house ads (calculators, free month, referral, partner broker).
People on an active Pro or Ultra plan never see ads.

To switch on AdSense:

1. Apply at https://adsense.google.com with `tradelogview.com`. Approval usually needs real content and some traffic.
2. Before going live, update the Privacy Policy (`lib/legal.ts`) to say that Google sets advertising cookies,
   and add a cookie-consent banner for visitors from the EEA/UK (AdSense requires a certified consent tool there).
3. In Vercel → Settings → Environment Variables add `NEXT_PUBLIC_ADSENSE_CLIENT` = `ca-pub-…` and the slot ids above.
   Redeploy. `https://tradelogview.com/ads.txt` then lists the publisher id automatically.

Any slot without its own unit id keeps showing house ads.

## 2. Advertising TradeLogView (Google Ads campaigns)

Sign-ups can be tracked as a conversion:

1. In Google Ads create a conversion action "Sign-up" (website, manual setup).
2. In Vercel add `NEXT_PUBLIC_GADS_ID` = `AW-…` and `NEXT_PUBLIC_GADS_SIGNUP_LABEL` = the conversion label. Redeploy.
3. Same privacy/consent step as above.

Ad copy and landing pages:

- Send ads to `/`, `/pricing`, `/tools/...` or a landing page such as `/forex-trading-journal`.
- Keep broker / IB promotion off ad landing pages. Google treats ads for forex and CFD trading as
  financial services, which need extra verification in many countries.
- If an ad says "free", the landing page must show the condition (Starter free for 1 month; Pro free with partner broker).
