'use client';
// Ad space. Today it shows our own "house" ads. To switch a slot to Google AdSense later, set in Vercel:
//   NEXT_PUBLIC_ADSENSE_CLIENT = ca-pub-XXXXXXXXXXXXXXXX
//   NEXT_PUBLIC_ADSENSE_SLOT_GUIDE / _TOOL / _APP = the ad unit id for that place
// Slots without an AdSense unit keep showing house ads. People on an active Pro or Ultra plan see no ads.
// Before turning AdSense on, read docs/ADS.md (privacy policy and consent).
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';

export type AdPlace = 'guide' | 'tool' | 'app';

const CLIENT = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';
const SLOTS: Record<AdPlace, string> = {
  guide: process.env.NEXT_PUBLIC_ADSENSE_SLOT_GUIDE || '',
  tool: process.env.NEXT_PUBLIC_ADSENSE_SLOT_TOOL || '',
  app: process.env.NEXT_PUBLIC_ADSENSE_SLOT_APP || '',
};

type House = { k: string; h: string; p: string; cta: string; href: string };
const HOUSE: Record<AdPlace, House[]> = {
  guide: [
    { k: 'Free tool', h: 'Size every trade in seconds', p: 'Our free position size calculator turns your risk % and stop loss into the right lot size.', cta: 'Open the calculator', href: '/tools/position-size-calculator' },
    { k: 'TradeLogView', h: 'Put this guide into practice', p: 'Import your MT4/MT5 or broker history and see your win rate, profit factor and R-multiples. Free for 1 month.', cta: 'Start free', href: '/signup' },
    { k: 'Free tool', h: 'Is your setup worth taking?', p: 'Check the risk-reward and the win rate you need to break even before you enter.', cta: 'Risk-reward calculator', href: '/tools/risk-reward-calculator' },
  ],
  tool: [
    { k: 'TradeLogView', h: 'Planned 1% risk. Did you stick to it?', p: 'Journal every trade and compare planned risk with what really happened. Free for 1 month, no card.', cta: 'Start your journal', href: '/signup' },
    { k: 'Refer & earn', h: 'Invite a friend, both get a free month', p: 'Every friend who starts journaling gives you both an extra month of Pro.', cta: 'See how it works', href: '/pricing' },
  ],
  app: [
    { k: 'Refer & earn', h: 'Get another free month of Pro', p: 'Share your invite link. You and each friend who starts journaling get +1 month.', cta: 'Get your link', href: '/app/referrals' },
    { k: 'Partner broker', h: 'Pro free, every month', p: 'Trade through our partner broker and keep Pro free while you meet the monthly lot target.', cta: 'See details', href: '/app/billing' },
  ],
};

let scriptAdded = false;
function AdSense({ slot }: { slot: string }) {
  const ref = useRef<HTMLModElement>(null);
  useEffect(() => {
    if (!scriptAdded) {
      const s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
      document.head.appendChild(s); scriptAdded = true;
    }
    try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch {}
  }, []);
  return (<div className="adslot ads"><span className="adlbl">Advertisement</span>
    <ins ref={ref} className="adsbygoogle" style={{ display: 'block' }} data-ad-client={CLIENT} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" /></div>);
}

export function AdSlot({ place, n = 0 }: { place: AdPlace; n?: number }) {
  const { profile } = useApp();
  // Rotate house ads after the page loads; the first render is fixed so server and browser HTML match.
  const list = HOUSE[place]; const [i, setI] = useState(n % list.length);
  useEffect(() => { setI((n + Math.floor(Math.random() * list.length)) % list.length); }, [n, list.length]);
  const a = profile && profile.role !== 'admin' ? access(profile) : null;
  if (profile?.role === 'admin' && place === 'app') return null;
  if (a && a.active && a.plan !== 'free') return null; // paying / partner / referral Pro users: no ads
  if (CLIENT && SLOTS[place]) return <AdSense slot={SLOTS[place]} />;
  const h = list[i];
  return (<aside className="adslot house" aria-label="From TradeLogView">
    <span className="adlbl">{h.k}</span>
    <div><b>{h.h}</b><p>{h.p}</p></div>
    <Link className="btn sm pri" href={h.href}>{h.cta} →</Link>
  </aside>);
}
