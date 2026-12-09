import type { Metadata } from 'next';
import { MarketClock } from '@/components/marketclock';
import { ld, social, SITE_URL, BRAND, crumbsLd } from '@/lib/seo';

const title = 'Forex Market Clock – Live 24-Hour Session Clock (Full Screen)';
const description = 'Free live forex market clock: Sydney, Tokyo, London and New York sessions on one animated 24-hour clock in your time zone. Open it full screen and keep it on a second monitor.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/forex-market-clock' }, ...social(title, description, '/forex-market-clock') };

const app = {
  '@context': 'https://schema.org', '@type': 'WebApplication', name: 'Forex Market Clock', alternateName: ['Forex clock', 'Forex session clock', 'Forex market time clock'],
  url: SITE_URL + '/forex-market-clock', description, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true,
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL },
};

export default function Page() {
  return (<>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app, crumbsLd([['Home', '/'], ['Forex market clock', '/forex-market-clock']])])} />
    <MarketClock />
  </>);
}
