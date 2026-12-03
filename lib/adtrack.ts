'use client';
// Google Ads conversion tracking, for when we run ad campaigns. Does nothing until these are set in Vercel:
//   NEXT_PUBLIC_GADS_ID            = AW-XXXXXXXXXX
//   NEXT_PUBLIC_GADS_SIGNUP_LABEL  = the conversion label for "Sign-up"
// See docs/ADS.md before turning it on.
const ID = process.env.NEXT_PUBLIC_GADS_ID || '';
const SIGNUP = process.env.NEXT_PUBLIC_GADS_SIGNUP_LABEL || '';
let loaded = false;

function gtag(...args: any[]) { const w = window as any; w.dataLayer = w.dataLayer || []; w.dataLayer.push(args); }

export function loadAdTracking() {
  if (!ID || loaded || typeof window === 'undefined') return; loaded = true;
  const s = document.createElement('script'); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`; document.head.appendChild(s);
  (window as any).gtag = gtag; gtag('js', new Date()); gtag('config', ID);
}

/** Call once when a new account is created. */
export function trackSignup() {
  if (!ID || !SIGNUP || typeof window === 'undefined') return;
  loadAdTracking(); gtag('event', 'conversion', { send_to: `${ID}/${SIGNUP}` });
}
