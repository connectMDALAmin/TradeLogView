'use client';
import { adsAllowed } from '@/lib/consent';
// Ad space, controlled from Admin → Ads. Each place shows one of: our own promos (house), sponsor ads
// (banners/GIFs or text cards added in the admin panel), Google AdSense, or nothing.
// Sponsor-ad views and clicks are counted by /api/ads/track. AdSense reports its own numbers.
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { appCheckOn, db } from '@/lib/firebase';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { Ad, AdPlace, SponsorPlace, pickAd, safeImage, safeLink } from '@/lib/ads';

export type { AdPlace };

type House = { k: string; h: string; p: string; cta: string; href: string };
const HOUSE: Record<AdPlace, House[]> = {
  guide: [
    { k: 'Free tool', h: 'Size every trade in seconds', p: 'Our free position size calculator turns your risk % and stop loss into the right lot size.', cta: 'Open the calculator', href: '/tools/position-size-calculator' },
    { k: 'TradeLogView', h: 'Put this guide into practice', p: 'Import your MT4/MT5 or broker history and see your win rate, profit factor and R-multiples. Free forever.', cta: 'Start free', href: '/signup' },
    { k: 'Free tool', h: 'Is your setup worth taking?', p: 'Check the risk-reward and the win rate you need to break even before you enter.', cta: 'Risk-reward calculator', href: '/tools/risk-reward-calculator' },
  ],
  tool: [
    { k: 'TradeLogView', h: 'Planned 1% risk. Did you stick to it?', p: 'Journal every trade and compare planned risk with what really happened. Free forever, no card.', cta: 'Start your journal', href: '/signup' },
    { k: 'Refer & earn', h: 'Invite a friend, both get a free month', p: 'Every friend who starts journaling gives you both an extra month of Pro.', cta: 'See how it works', href: '/pricing' },
  ],
  app: [
    { k: 'Refer & earn', h: 'Get another free month of Pro', p: 'Share your invite link. You and each friend who starts journaling get +1 month.', cta: 'Get your link', href: '/app/referrals' },
    { k: 'Partner broker', h: 'Pro free, every month', p: 'Trade through our partner broker and keep Pro free while you meet the monthly lot target.', cta: 'See details', href: '/app/billing' },
  ],
};

// Live sponsor ads. Shared by all slots on a page and fetched again after a minute, so an ad
// created or paused in Admin → Ads shows up without a full page reload.
let adsP: Promise<Ad[]> | null = null, adsAt = 0;
export const loadAds = () => {
  if (!adsP || Date.now() - adsAt > 60000) {
    adsAt = Date.now();
    adsP = (appCheckOn()
      ? getDocs(query(collection(db, 'ads'), where('active', '==', true))).then((s) => s.docs.map((d) => ({ ...(d.data() as Omit<Ad, 'id'>), id: d.id })))
      : fetch('/api/public').then((r) => r.json()).then((j) => (j?.ads || []) as Ad[]))
      .catch(() => { adsP = null; return []; });
  }
  return adsP;
};

export const track = (id: string, place: SponsorPlace, ev: 'imp' | 'clk') => {
  const body = JSON.stringify({ id, place, ev });
  try { if (navigator.sendBeacon && navigator.sendBeacon('/api/ads/track', body)) return; } catch {}
  fetch('/api/ads/track', { method: 'POST', body, keepalive: true }).catch(() => {});
};

let adsenseClient = '';
function AdSense({ client, slot }: { client: string; slot: string }) {
  useEffect(() => {
    if (adsenseClient !== client) {
      // Without consent (Europe) ask Google for non-personalised ads only.
      if (!adsAllowed()) ((window as any).adsbygoogle = (window as any).adsbygoogle || []).requestNonPersonalizedAds = 1;
      const s = document.createElement('script');
      s.async = true; s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
      document.head.appendChild(s); adsenseClient = client;
    }
    try { ((window as any).adsbygoogle = (window as any).adsbygoogle || []).push({}); } catch {}
  }, [client, slot]);
  return (<div className="adslot ads"><span className="adlbl">Advertisement</span>
    <ins className="adsbygoogle" style={{ display: 'block' }} data-ad-client={client} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" /></div>);
}

function Sponsor({ ad, place }: { ad: Ad; place: AdPlace }) {
  const ref = useRef<HTMLElement>(null);
  // Count a view once at least half of the ad has been on screen.
  useEffect(() => {
    const el = ref.current; if (!el) return;
    let done = false;
    const io = new IntersectionObserver((es) => { if (!done && es.some((e) => e.isIntersecting)) { done = true; track(ad.id, place, 'imp'); io.disconnect(); } }, { threshold: 0.5 });
    io.observe(el); return () => io.disconnect();
  }, [ad.id, place]);
  const link = safeLink(ad.link), click = () => track(ad.id, place, 'clk');
  const rel = 'sponsored noopener noreferrer';
  if (ad.kind === 'banner') {
    return (<aside ref={ref} className="adslot sponsor banner" aria-label={`Sponsored${ad.sponsor ? ' by ' + ad.sponsor : ''}`}>
      <span className="adlbl">Sponsored{ad.sponsor ? ' · ' + ad.sponsor : ''}</span>
      <a href={link} target="_blank" rel={rel} onClick={click}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={safeImage(ad.image)} alt={ad.alt || ad.title || ad.sponsor || 'Sponsored'} loading="lazy" />
      </a>
    </aside>);
  }
  return (<aside ref={ref} className="adslot house sponsor" aria-label={`Sponsored${ad.sponsor ? ' by ' + ad.sponsor : ''}`}>
    <span className="adlbl">Sponsored{ad.sponsor ? ' · ' + ad.sponsor : ''}</span>
    {safeImage(ad.image) && /* eslint-disable-next-line @next/next/no-img-element */ <img className="adlogo" src={safeImage(ad.image)} alt="" loading="lazy" />}
    <div><b>{ad.title}</b>{ad.text && <p>{ad.text}</p>}</div>
    <a className="btn sm pri" href={link} target="_blank" rel={rel} onClick={click}>{ad.cta || 'Learn more'} →</a>
  </aside>);
}

function HouseAd({ place, n }: { place: AdPlace; n: number }) {
  // Rotate after the page loads; the first pick is fixed so server and browser HTML match.
  const list = HOUSE[place]; const [i, setI] = useState(n % list.length);
  useEffect(() => { setI((n + Math.floor(Math.random() * list.length)) % list.length); }, [n, list.length]);
  const h = list[i];
  return (<aside className="adslot house" aria-label="From TradeLogView">
    <span className="adlbl">{h.k}</span>
    <div><b>{h.h}</b><p>{h.p}</p></div>
    <Link className="btn sm pri" href={h.href}>{h.cta} →</Link>
  </aside>);
}

export function AdSlot({ place, n = 0 }: { place: AdPlace; n?: number }) {
  const { profile, config, cfgReady } = useApp();
  const set = config.ads.places[place], mode = set.mode;
  const [ad, setAd] = useState<Ad | null | undefined>(undefined);
  useEffect(() => {
    if (mode !== 'sponsor') return;
    let live = true; loadAds().then((list) => { if (live) setAd(pickAd(list, place, Date.now(), Math.random())); });
    return () => { live = false; };
  }, [mode, place]);
  if (!cfgReady || mode === 'off') return null;
  if (profile?.role === 'admin' && place === 'app') return null;
  if (config.ads.hidePaid && profile && profile.role !== 'admin') { const a = access(profile); if (a.active && a.plan !== 'free') return null; }
  if (mode === 'adsense') {
    const client = config.ads.client || process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';
    return client && set.slot ? <AdSense client={client} slot={set.slot} /> : <HouseAd place={place} n={n} />;
  }
  if (mode === 'sponsor') { if (ad === undefined) return null; if (ad) return <Sponsor ad={ad} place={place} />; }
  return <HouseAd place={place} n={n} />;
}
