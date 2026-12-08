// Shared SEO settings. NEXT_PUBLIC_SITE_URL can override the domain (for example on a staging copy).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://tradelogview.com').replace(/\/$/, '');
export const BRAND = 'TradeLogView';
export const DEFAULT_TITLE = 'TradeLogView – Trading Journal for Forex, Gold, MT4/MT5 & Crypto';
export const DEFAULT_DESC = 'TradeLogView is a community-built trading journal. Import trades from any broker CSV or MT4/MT5, see your win rate, profit factor and R-multiples, tag mistakes and find your edge. Free forever, no card needed.';
/** Date the public pages last changed in a meaningful way. Update it when you edit page copy, so the sitemap's lastmod stays honest. */
export const SITE_UPDATED = '2026-12-08';
export const YOUTUBE = 'https://www.youtube.com/@TradeLogview';
export const GITHUB = 'https://github.com/connectMDALAmin/TradeLogView';

/** JSON-LD script tag content (escaped so it cannot break out of the script). */
export const ld = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });

export const orgLd = {
  '@context': 'https://schema.org', '@type': 'Organization', '@id': `${SITE_URL}/#org`, name: BRAND, url: SITE_URL,
  logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png`, width: 512, height: 512 },
  email: 'support@tradelogview.com', sameAs: [GITHUB, 'https://www.producthunt.com/products/tradelogview', YOUTUBE],
};
export const siteLd = { '@context': 'https://schema.org', '@type': 'WebSite', '@id': `${SITE_URL}/#website`, name: BRAND, alternateName: 'TradeLogView trading journal', url: SITE_URL, inLanguage: 'en', publisher: { '@id': `${SITE_URL}/#org` } };
export const appLd = {
  '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: BRAND, url: SITE_URL, applicationCategory: 'FinanceApplication', operatingSystem: 'Web, Android, iOS (browser)',
  description: DEFAULT_DESC, publisher: { '@id': `${SITE_URL}/#org` },
  featureList: ['Import from any broker CSV and MT4/MT5', 'Win rate, profit factor, expectancy, drawdown and R-multiple reports', 'P&L calendar and daily journal', 'Playbooks and tags for setups and mistakes', 'Progress tracker with automatic rule checks', 'AI coach: Ask AI, daily plan, session review and AI trade review', 'Free trading calculators'],
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', description: 'Starter is free forever; Pro and Ultra are free with our partner broker' },
};
export const faqLd = (items: { q: string; a: string }[]) => ({
  '@context': 'https://schema.org', '@type': 'FAQPage',
  mainEntity: items.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
});
export const crumbsLd = (items: [string, string][]) => ({
  '@context': 'https://schema.org', '@type': 'BreadcrumbList',
  itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: SITE_URL + path })),
});

/** Open Graph + Twitter block for a page, always with the share image (page-level openGraph replaces the root one). */
export const social = (title: string, description: string, url: string, type: 'website' | 'article' = 'website', extra: Record<string, unknown> = {}) => ({
  openGraph: { title, description, url, type, siteName: BRAND, images: [{ url: '/opengraph-image', width: 1200, height: 630, alt: title }], ...extra },
  twitter: { card: 'summary_large_image' as const, title, description, images: ['/opengraph-image'] },
});
