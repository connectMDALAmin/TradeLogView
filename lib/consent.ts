// Cookie consent for advertising cookies (AdSense, Google Ads). Essential storage (sign-in, settings) needs no consent.
// Google Consent Mode v2: ads storage defaults to "denied" for visitors in Europe (EEA, UK, Switzerland) until they accept,
// and to "granted" elsewhere. The banner only shows where consent is required.

export const CONSENT_KEY = 'tlv.cookies';
export type Consent = { ads: boolean; at: number };

/** EEA + UK + Switzerland as ISO codes, for Google Consent Mode's region setting. */
export const CONSENT_REGIONS = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO', 'GB', 'CH'];

/** Runs in <head> before any Google tag: sets Consent Mode defaults and re-applies a saved choice. */
export const CONSENT_SCRIPT = `(function(){var w=window;w.dataLayer=w.dataLayer||[];function g(){w.dataLayer.push(arguments)}w.gtag=w.gtag||g;
var d={ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500,region:${JSON.stringify(CONSENT_REGIONS)}};
g('consent','default',d);g('consent','default',{ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',analytics_storage:'granted'});
try{var c=JSON.parse(localStorage.getItem('${CONSENT_KEY}')||'null');if(c){var v=c.ads?'granted':'denied';g('consent','update',{ad_storage:v,ad_user_data:v,ad_personalization:v,analytics_storage:v});}}catch(e){}})();`;

/** Visitors whose time zone is in Europe get the banner (covers the EEA, UK and Switzerland without a server lookup). */
export function needsConsent(): boolean {
  try { return /^(Europe|Atlantic\/(Reykjavik|Canary|Madeira|Azores|Faroe))\//.test(Intl.DateTimeFormat().resolvedOptions().timeZone || ''); } catch { return true; }
}

export function readConsent(): Consent | null {
  try { const c = JSON.parse(localStorage.getItem(CONSENT_KEY) || 'null'); return c && typeof c.ads === 'boolean' ? c : null; } catch { return null; }
}

/** May ad partners use cookies to personalise ads for this visitor? */
export function adsAllowed(): boolean { const c = readConsent(); return c ? c.ads : !needsConsent(); }

/** Has the visitor answered, or do they not need to? (Other popups wait for this.) */
export function consentSettled(): boolean { return !!readConsent() || !needsConsent(); }

export function saveConsent(ads: boolean) {
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ ads, at: Date.now() })); } catch { /* private mode */ }
  const w = window as any, v = ads ? 'granted' : 'denied';
  if (typeof w.gtag === 'function') w.gtag('consent', 'update', { ad_storage: v, ad_user_data: v, ad_personalization: v, analytics_storage: v });
  window.dispatchEvent(new Event('tlv:consent'));
}

export const openCookieSettings = () => window.dispatchEvent(new Event('tlv:cookie-settings'));
