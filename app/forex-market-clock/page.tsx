import type { Metadata } from 'next';
import { MarketClock } from '@/components/marketclock';
import { ld, social, SITE_URL, BRAND, crumbsLd } from '@/lib/seo';

const title = 'Forex Market Clock: Full-Screen Live Session Clock';
const description = 'Free full-screen forex market clock for a second monitor: Sydney, Tokyo, London and New York sessions on one live 24-hour dial in your time zone.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/forex-market-clock' }, ...social(title, description, '/forex-market-clock') };

const app = {
  '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Forex Market Clock', alternateName: ['Forex clock', 'Forex session clock', 'Forex market time clock', 'Forex market hours clock'],
  url: SITE_URL + '/forex-market-clock', description, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL },
};

export default function Page() {
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app, crumbsLd([['Home', '/'], ['Forex market clock', '/forex-market-clock']])])} />
    <MarketClock />
  </>);
}
