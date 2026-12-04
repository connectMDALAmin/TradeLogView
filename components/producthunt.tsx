'use client';
// Product Hunt: the "Featured on Product Hunt" badge, and a bar at the top of the site on launch day.
import { useEffect, useState } from 'react';

export const PH_URL = 'https://www.producthunt.com/products/tradelogview?embed=true&utm_source=badge-featured&utm_medium=badge&utm_campaign=badge-tradelogview';
const IMG = (theme: 'light' | 'dark') => `https://api.producthunt.com/widgets/embed-image/v1/featured.svg?post_id=1343225&theme=${theme}&t=1796396073692`;
/** Launch day: Dec 8, 2026, 12:01 am Pacific time, for 24 hours. */
export const PH_LAUNCH = { start: Date.UTC(2026, 11, 8, 8, 1), end: Date.UTC(2026, 11, 9, 8, 1) };
export const phLive = (now: number) => now >= PH_LAUNCH.start && now < PH_LAUNCH.end;

export function PHBadge({ className = '' }: { className?: string }) {
  return (<a className={'phbadge ' + className} href={PH_URL} target="_blank" rel="noopener noreferrer">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="phl" alt="TradeLogView - Free trading journal for forex, gold and prop firm traders | Product Hunt" width={250} height={54} src={IMG('light')} loading="lazy" />
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img className="phd" alt="" aria-hidden="true" width={250} height={54} src={IMG('dark')} loading="lazy" />
  </a>);
}

/** Shown only during the 24 launch hours (decided in the browser, so the page itself stays cacheable). */
export function PHLaunchBar() {
  const [on, setOn] = useState(false);
  useEffect(() => { const f = () => setOn(phLive(Date.now())); f(); const t = setInterval(f, 60000); return () => clearInterval(t); }, []);
  if (!on) return null;
  return (<a className="phbar" href={PH_URL} target="_blank" rel="noopener noreferrer">
    <span>🚀 <b>We’re live on Product Hunt today!</b> Your upvote and feedback help a lot.</span><span className="phgo">Support us →</span>
  </a>);
}
