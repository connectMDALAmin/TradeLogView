'use client';
// Cookie consent banner. Shows only to visitors who need it (Europe), or when they open "Cookie settings".
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { needsConsent, readConsent, saveConsent } from '@/lib/consent';

export function CookieBanner() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (needsConsent() && !readConsent()) setOpen(true);
    const f = () => setOpen(true);
    window.addEventListener('tlv:cookie-settings', f); return () => window.removeEventListener('tlv:cookie-settings', f);
  }, []);
  if (!open) return null;
  const pick = (ads: boolean) => { saveConsent(ads); setOpen(false); };
  const cur = readConsent();
  return (<div className="cookiebar" role="dialog" aria-live="polite" aria-label="Cookie choices">
    <p><b>Cookies</b> We use essential browser storage to keep you signed in and remember your settings. With your OK, advertising partners such as Google may also use cookies to show personalised ads and measure our campaigns. You can change this any time under Cookie settings. <Link href="/privacy">Privacy Policy</Link></p>
    {cur && <p className="mute small">Current choice: {cur.ads ? 'all cookies accepted' : 'essential only'}.</p>}
    <div className="cookiebtns"><button className="btn" onClick={() => pick(false)}>Essential only</button><button className="btn pri" onClick={() => pick(true)}>Accept all</button></div>
  </div>);
}
