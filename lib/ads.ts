// Ads: where they show, what shows there, and sponsor ads managed from Admin → Ads. Pure functions, unit-tested.

export const AD_PLACES = ['guide', 'tool', 'app'] as const;
export type AdPlace = (typeof AD_PLACES)[number];
/** Places a sponsor ad can be shown: the three ad slots plus the corner popup. */
export const SPONSOR_PLACES = [...AD_PLACES, 'popup'] as const;
export type SponsorPlace = (typeof SPONSOR_PLACES)[number];
export const SPONSOR_LABEL: Record<SponsorPlace, string> = { guide: 'Guides', tool: 'Calculators', app: 'Dashboard', popup: 'Corner popup' };

/**
 * The small card in the bottom-right corner (like TradingView's "Upgrade" card).
 * off · feedback (ask for a rating) · sponsor (a sponsor ad with "Corner popup" ticked) · message (your own text and link) · quote (a trading quote)
 */
export type PopupMode = 'off' | 'feedback' | 'sponsor' | 'message' | 'quote';
/** What people who already sent feedback see instead of the feedback question. */
export type AfterFeedback = 'off' | 'sponsor' | 'message' | 'quote';
export type PopupConfig = {
  mode: PopupMode; delaySec: number; where: 'all' | 'public' | 'app';
  /** Seconds before the popup hides by itself (0 = stays until closed). */
  autoHideSec: number;
  afterFeedback: AfterFeedback;
  /** One quote per line: text — author */
  quotes: string;
  /** Notice shown after feedback (when afterFeedback is 'message'); uses the same button, link and image. */
  nTitle: string; nText: string;
  title: string; text: string; cta: string; link: string; image: string;
  /** Changes whenever the popup is saved, so people who closed an older popup see the new one. */
  version: number;
};
export const DEFAULT_QUOTES = [
  'Plan your trade and trade your plan. — Trading proverb',
  'Cut your losses short and let your winners run. — Trading proverb',
  'Risk comes from not knowing what you’re doing. — Warren Buffett',
  'The trend is your friend until the end. — Trading proverb',
  'Protect your capital first. Profits come second. — Trading proverb',
  'Every loss is a lesson if you write it down. — TradeLogView',
  'Don’t trade more to win back losses. Trade better. — TradeLogView',
].join('\n');
export const DEFAULT_POPUP: PopupConfig = {
  mode: 'off', delaySec: 40, where: 'all', autoHideSec: 20, afterFeedback: 'quote', quotes: DEFAULT_QUOTES, nTitle: '', nText: '',
  title: 'How is TradeLogView working for you?', text: 'Tell us in 10 seconds what to improve next.', cta: 'Give feedback', link: '', image: '', version: 0,
};
export const PLACE_INFO: Record<AdPlace, [string, string]> = {
  guide: ['Guides', 'Inside every guide, after the second section'],
  tool: ['Calculators', 'Under each free calculator'],
  app: ['Dashboard', 'Bottom of the dashboard, Starter users only'],
};

/** off = nothing · house = our own promos · sponsor = sponsor ads from Admin → Ads (house if none is live) · adsense = Google AdSense unit */
export type AdMode = 'off' | 'house' | 'sponsor' | 'adsense';
export const AD_MODES: [AdMode, string][] = [['house', 'Our own promos'], ['sponsor', 'Sponsor ads'], ['adsense', 'Google AdSense'], ['off', 'Off']];

export type AdsConfig = {
  /** Google AdSense publisher id, ca-pub-… */
  client: string;
  /** Pro / Ultra users see no ads. */
  hidePaid: boolean;
  places: Record<AdPlace, { mode: AdMode; slot: string }>;
  popup: PopupConfig;
};
export const DEFAULT_ADS: AdsConfig = {
  client: '', hidePaid: true,
  places: { guide: { mode: 'house', slot: '' }, tool: { mode: 'house', slot: '' }, app: { mode: 'house', slot: '' } },
  popup: DEFAULT_POPUP,
};
export function mergeAds(a: Partial<AdsConfig> | undefined | null): AdsConfig {
  const p = (a && a.places) || ({} as Partial<AdsConfig['places']>);
  const places = Object.fromEntries(AD_PLACES.map((k) => [k, { ...DEFAULT_ADS.places[k], ...(p[k] || {}) }])) as AdsConfig['places'];
  return { client: (a && a.client) || '', hidePaid: a ? a.hidePaid !== false : true, places, popup: { ...DEFAULT_POPUP, ...((a && a.popup) || {}) } };
}

/** A sponsor ad (Firestore: ads/{id}). Banner = an image or GIF; card = text with a button. */
export type Ad = {
  id: string; name: string; sponsor: string; kind: 'banner' | 'card';
  image: string; alt: string; title: string; text: string; cta: string; link: string;
  places: SponsorPlace[]; active: boolean; startMs: number; endMs: number; weight: number; createdMs: number;
};
export const blankAd = (): Omit<Ad, 'id'> => ({
  name: '', sponsor: '', kind: 'banner', image: '', alt: '', title: '', text: '', cta: 'Learn more', link: '',
  places: ['guide', 'tool'], active: true, startMs: Date.now(), endMs: 0, weight: 1, createdMs: Date.now(),
});

export type AdStatus = 'live' | 'paused' | 'scheduled' | 'ended';
export function adStatus(a: Ad, now = Date.now()): AdStatus {
  if (!a.active) return 'paused';
  if (a.startMs && a.startMs > now) return 'scheduled';
  if (a.endMs && a.endMs <= now) return 'ended';
  return 'live';
}

/** Links must be http(s); anything else (javascript:, data:) is rejected. */
export const safeLink = (u: string) => /^https?:\/\/[^\s]+$/i.test((u || '').trim()) ? u.trim() : '';
/** Images may be https URLs or an uploaded image stored as a data URL. */
export const safeImage = (u: string) => {
  const s = (u || '').trim();
  return /^https:\/\/[^\s]+$/i.test(s) || /^data:image\/(png|jpe?g|gif|webp);base64,[a-z0-9+/=]+$/i.test(s) ? s : '';
};
export const adProblems = (a: Omit<Ad, 'id'>): string[] => {
  const p: string[] = [];
  if (!a.name.trim()) p.push('Give the ad a name');
  if (!safeLink(a.link)) p.push('Link must start with https://');
  if (a.kind === 'banner' && !safeImage(a.image)) p.push('Add an image URL (https://) or upload an image');
  if (a.kind === 'card' && !a.title.trim()) p.push('Add a title for the text ad');
  if (!a.places.length) p.push('Choose at least one place');
  if (a.endMs && a.startMs && a.endMs <= a.startMs) p.push('End date must be after the start date');
  return p;
};

/** Picks one live ad for a place, weighted by `weight`. `r` is a random number in [0, 1). */
export function pickAd(ads: Ad[], place: SponsorPlace, now: number, r: number): Ad | null {
  const ok = ads.filter((a) => a.places.includes(place) && adStatus(a, now) === 'live' && (a.kind === 'card' ? !!a.title : !!safeImage(a.image)) && !!safeLink(a.link));
  if (!ok.length) return null;
  const total = ok.reduce((s, a) => s + Math.max(1, a.weight || 1), 0);
  let x = r * total;
  for (const a of ok) { x -= Math.max(1, a.weight || 1); if (x < 0) return a; }
  return ok[ok.length - 1];
}

/** UTC day key used for the daily stats documents: 20261203. */
export const dayKey = (ms: number) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');
export const AD_ID = /^[A-Za-z0-9_-]{6,40}$/;

export type AdStat = { ad: string; day: string; imp: number; clk: number };
/** Totals per ad over the last `days` days (days = 0: all time). */
export function sumStats(rows: AdStat[], days: number, now = Date.now()): Record<string, { imp: number; clk: number; ctr: number }> {
  const from = days ? dayKey(now - (days - 1) * 86400000) : '';
  const out: Record<string, { imp: number; clk: number; ctr: number }> = {};
  for (const r of rows) {
    if (from && r.day < from) continue;
    const o = (out[r.ad] = out[r.ad] || { imp: 0, clk: 0, ctr: 0 });
    o.imp += r.imp || 0; o.clk += r.clk || 0;
  }
  for (const k in out) out[k].ctr = out[k].imp ? out[k].clk / out[k].imp : 0;
  return out;
}

export type ParsedAdCode = { link: string; image: string; alt: string; width: number; height: number; sponsor: string };
const attr = (tag: string, name: string) => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'));
  return m ? (m[2] ?? m[3] ?? m[4] ?? '').trim().replace(/&amp;/g, '&') : '';
};
const KNOWN_SPONSORS: [RegExp, string][] = [[/exness/i, 'Exness'], [/xm(global)?\b|xmtrading/i, 'XM'], [/icmarkets/i, 'IC Markets'], [/octa/i, 'Octa'], [/fbs\./i, 'FBS'], [/hfm|hotforex/i, 'HFM'], [/fxtm|forextime/i, 'FXTM'], [/pepperstone/i, 'Pepperstone'], [/binance/i, 'Binance'], [/bybit/i, 'Bybit']];

/**
 * Reads a broker's or partner's banner code (<a href="…"><img src="…" width height alt></a>) and returns the parts.
 * The HTML itself is never shown on the site — only the safe link and image taken from it.
 */
export function parseAdCode(html: string): ParsedAdCode | null {
  const a = (html || '').match(/<a\b[^>]*>/i)?.[0] || '', img = (html || '').match(/<img\b[^>]*>/i)?.[0] || '';
  const link = safeLink(attr(a, 'href')), image = safeImage(attr(img, 'src'));
  if (!link && !image) return null;
  const host = (() => { try { return new URL(link || image).hostname; } catch { return ''; } })();
  const sponsor = (KNOWN_SPONSORS.find(([re]) => re.test(link) || re.test(host)) || [, ''])[1] as string;
  return { link, image, alt: attr(img, 'alt'), width: parseInt(attr(img, 'width')) || 0, height: parseInt(attr(img, 'height')) || 0, sponsor };
}

/**
 * Should the corner popup show now? `closedAt` is when this person last closed or answered it (0 = never),
 * `closedVersion` the popup version they closed.
 */
export function popupDue(p: PopupConfig, path: string, closed: boolean): boolean {
  if (p.mode === 'off' || closed) return false;
  const inApp = path.startsWith('/app');
  if (path.startsWith('/app/admin') || path === '/login' || path === '/signup') return false;
  if ((p.where === 'public' && inApp) || (p.where === 'app' && !inApp)) return false;
  return true;
}

/** People who sent feedback are not asked again for this long. */
export const FEEDBACK_QUIET_DAYS = 90;
/** Visitors who are not logged in see a closed popup again after this long; logged-in users see it again after their next login. */
export const ANON_CLOSE_HOURS = 24;
export type PopClosed = { v: number; s: string; at: number };
/**
 * Has this person closed the current popup? `stamp` is the time of their last login (or 'anon').
 * Closing lasts until the next login, until a newer popup is saved, or for a day when not logged in.
 */
export function isClosed(c: PopClosed | null, version: number, stamp: string, now: number): boolean {
  if (!c || c.v !== version || c.s !== stamp) return false;
  return stamp !== 'anon' || now - c.at < ANON_CLOSE_HOURS * 3600000;
}
/** The mode to show this person: feedback turns into the "after feedback" choice for 90 days after they sent some. */
export function modeFor(p: PopupConfig, feedbackAt: number, now: number): PopupMode {
  if (p.mode === 'feedback' && feedbackAt && now - feedbackAt < FEEDBACK_QUIET_DAYS * 86400000) return p.afterFeedback;
  return p.mode;
}
/** "text — author" lines into quotes. */
export function parseQuotes(s: string): { q: string; a: string }[] {
  return (s || '').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => { const i = l.lastIndexOf(' — '); return i > 0 ? { q: l.slice(0, i).trim(), a: l.slice(i + 3).trim() } : { q: l, a: '' }; });
}

export type Feedback = { id?: string; rating: number; text: string; page: string; at: number; uid?: string; name?: string; email?: string; country?: string; device?: string };
export const FEEDBACK_MAX = 1000;
