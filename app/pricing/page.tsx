import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public';
import { PlanCards } from '@/components/plans';
import { BRAND, SITE_URL, crumbsLd, faqLd, ld, social } from '@/lib/seo';
import { DEFAULT_CONFIG } from '@/lib/plans';
import { PRICING_FAQ } from '@/lib/pricing';

const title = 'Pricing – Free Trading Journal: Starter Free for 1 Month, Pro Free with Partner Broker';
const description = 'TradeLogView pricing. Starter is free forever with no card. Pro and Ultra are free when you trade through our partner broker, or paid monthly. Invite a friend and you both get a free month.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/pricing' }, ...social(title, description, '/pricing') };

const offers = DEFAULT_CONFIG.plans.filter((p) => !p.hidden).map((p) => ({
  '@type': 'Offer', name: p.name, price: String(p.m), priceCurrency: 'USD', url: `${SITE_URL}/pricing`,
  description: p.m ? `${p.name}: free with our partner broker (${p.ibLots}+ lots a month) or $${p.m} per month` : `${p.name}: free forever`,
}));
const app = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: BRAND, url: SITE_URL, applicationCategory: 'FinanceApplication', operatingSystem: 'Web, Android, iOS (browser)', offers };

const WAYS: [string, string, string][] = [
  ['Free forever', 'Starter', 'Unlimited trades, every report and CSV or MT4/MT5 import. No card needed.'],
  ['Invite friends', '+1 month each', 'You and every friend who starts journaling get a free month of Pro.'],
  ['Partner broker', 'Pro or Ultra free', 'Trade through our partner broker and keep the plan free while you meet the monthly lot target.'],
];

export default function Page() {
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app, faqLd(PRICING_FAQ), crumbsLd([['Home', '/'], ['Pricing', '/pricing']])])} />
    <section className="band"><div className="wrap">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Pricing</span></nav>
      <div className="seo" style={{ maxWidth: 760 }}>
        <span className="kick">Pricing</span>
        <h1>A trading journal you can use for free</h1>
        <p className="seolead">Starter is free forever, with no card and no time limit. When you want more accounts, higher limits and no ads, get Pro free through our partner broker or by inviting friends, or pay monthly.</p>
      </div>
      <div className="ways3">{WAYS.map(([h, b, p]) => <div key={h} className="card"><span className="mute small">{h}</span><b>{b}</b><p className="mute small">{p}</p></div>)}</div>
      <PlanCards ctx="home" />
      <div className="seo" style={{ maxWidth: 820, marginTop: 40 }}>
        <section className="faq"><h2>Pricing questions</h2>{PRICING_FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
        <p className="mute small" style={{ marginTop: 24 }}>Trading carries a high risk of loss. TradeLogView is a journal and analytics tool, not a broker or financial adviser.</p>
      </div>
    </div></section>
  </PublicShell>);
}
