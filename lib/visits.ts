// Website visitor counts. Only daily totals are stored (visits/{YYYYMMDD}); no IPs, names or per-person records.
// Pure helpers, unit-tested. The server endpoint is app/api/visit/route.ts, the browser side components/visittracker.tsx.

export type VisitDay = {
  day: string; views: number; visitors: number; newVisitors: number;
  paths?: Record<string, number>; sources?: Record<string, number>; countries?: Record<string, number>; devices?: Record<string, number>;
};

/** Groups a URL path into a short, safe key: app pages become "/app", query strings and long paths are cut. */
export function pathKey(p: string): string {
  let s = (p || '/').split(/[?#]/)[0].toLowerCase();
  if (!s.startsWith('/')) s = '/' + s;
  if (s.startsWith('/app')) return '/app';
  if (s.startsWith('/r/')) return '/r (invite link)';
  s = s.replace(/[^a-z0-9/_-]/g, '').replace(/\/+$/, '') || '/';
  return s.slice(0, 60);
}

const SOURCES: [RegExp, string][] = [
  [/(^|\.)google\./, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'], [/(^|\.)yahoo\./, 'Yahoo'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'Facebook'], [/(^|\.)(instagram\.com)$/, 'Instagram'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X / Twitter'], [/(^|\.)reddit\.com$/, 'Reddit'], [/(^|\.)(t\.me|telegram\.org|web\.telegram\.org)$/, 'Telegram'],
  [/(^|\.)linkedin\.com$/, 'LinkedIn'], [/(^|\.)github\.com$/, 'GitHub'], [/(^|\.)forexfactory\.com$/, 'ForexFactory'], [/(^|\.)tradingview\.com$/, 'TradingView'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WhatsApp'], [/(^|\.)chatgpt\.com$|(^|\.)openai\.com$/, 'ChatGPT'],
];

/** Where a visit came from: a named site, "Direct", or the other site's domain. Our own domains count as Direct. */
export function sourceOf(referrer: string, ownHosts: string[] = ['tradelogview.com', 'www.tradelogview.com', 'tradelogview.vercel.app']): string {
  // Campaign links (?utm_source=reddit) win over the referrer, so posts can be told apart.
  if (referrer.startsWith('utm:')) { const u = referrer.slice(4).toLowerCase().replace(/[^a-z0-9._-]/g, '').slice(0, 30); if (u) return 'utm: ' + u; }
  let h = '';
  try { h = new URL(referrer).hostname.toLowerCase(); } catch { return 'Direct'; }
  if (!h || ownHosts.includes(h)) return 'Direct';
  for (const [re, name] of SOURCES) if (re.test(h)) return name;
  return h.replace(/^www\./, '').slice(0, 40);
}

/** Phone, tablet or desktop from the browser's user agent. */
export function deviceKind(ua: string): 'Mobile' | 'Tablet' | 'Desktop' {
  if (/ipad|tablet|kindle|silk|playbook|(android(?!.*mobile))/i.test(ua)) return 'Tablet';
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return 'Mobile';
  return 'Desktop';
}

/** Firestore map keys must not contain dots; keep them short and plain. */
export const mapKey = (s: string) => (s || 'Unknown').replace(/[.~*[\]`]/g, '_').slice(0, 60) || 'Unknown';

/** Totals over several days, with each map merged and sorted (largest first). */
export function sumVisits(days: VisitDay[]) {
  const t = { views: 0, visitors: 0, newVisitors: 0, paths: {} as Record<string, number>, sources: {} as Record<string, number>, countries: {} as Record<string, number>, devices: {} as Record<string, number> };
  for (const d of days) {
    t.views += d.views || 0; t.visitors += d.visitors || 0; t.newVisitors += d.newVisitors || 0;
    for (const k of ['paths', 'sources', 'countries', 'devices'] as const) for (const [n, v] of Object.entries(d[k] || {})) t[k][n] = (t[k][n] || 0) + (v || 0);
  }
  const top = (m: Record<string, number>, n = 8) => Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, n);
  return { ...t, top };
}

/** Day keys from `from` to `to` (inclusive), oldest first, UTC. */
export function dayRange(toMs: number, n: number): string[] {
  return Array.from({ length: n }, (_, i) => new Date(toMs - (n - 1 - i) * 86400000).toISOString().slice(0, 10).replace(/-/g, ''));
}

/** Percent change from `prev` to `cur`; null when there is nothing to compare with. */
export const change = (cur: number, prev: number): number | null => (prev ? (cur - prev) / prev : cur ? null : 0);
