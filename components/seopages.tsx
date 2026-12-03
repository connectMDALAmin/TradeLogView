// Server-rendered SEO pages: keyword landings and guides. No client state, so search engines get full HTML.
import Link from 'next/link';
import { PublicShell } from './public';
import { GUIDES, Guide } from '@/lib/guides';
import { LANDINGS, Landing } from '@/lib/landings';
import { TOOLS, Tool } from '@/lib/tools';
import { Calculator } from './calculators';
import { AdSlot } from './adslot';
import { crumbsLd, faqLd, ld, SITE_URL, BRAND } from '@/lib/seo';

const titleOf = (slug: string): [string, string] | null => {
  const g = GUIDES.find((x) => x.slug === slug); if (g) return [g.h1, '/guides/' + g.slug];
  const l = LANDINGS.find((x) => x.slug === slug); if (l) return [l.h1, '/' + l.slug];
  const t = TOOLS.find((x) => x.slug === slug); if (t) return [t.h1, '/tools/' + t.slug];
  return null;
};
const Related = ({ slugs }: { slugs: string[] }) => {
  const items = slugs.map(titleOf).filter(Boolean) as [string, string][];
  if (!items.length) return null;
  return (<aside className="seorel"><h2>Keep reading</h2><ul>{items.map(([t, h]) => <li key={h}><Link href={h}>{t} →</Link></li>)}</ul></aside>);
};
const Cta = () => (
  <div className="seocta"><div><h2>Start your trading journal today</h2><p>Import your history in a minute and see where your edge is. Free for 1 month, no card needed.</p></div>
    <div className="seoctab"><Link className="btn pri lg" href="/signup">Start free</Link><Link className="btn lg" href="/pricing">See features</Link></div></div>
);

export function LandingPage({ l }: { l: Landing }) {
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([faqLd(l.faq), crumbsLd([['Home', '/'], [l.kicker, '/' + l.slug]])])} />
    <section className="band"><div className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>{l.kicker}</span></nav>
      <span className="kick">{l.kicker}</span>
      <h1>{l.h1}</h1>
      <p className="seolead">{l.intro}</p>
      <div className="seoctab"><Link className="btn pri lg" href="/signup">Start free</Link><Link className="btn lg" href="/">Try the live demo</Link></div>
      {l.sections.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.p && <p>{s.p}</p>}{s.list && <ul className="seolist">{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}</section>)}
      {l.steps && <section><h2>How it works</h2><ol className="seosteps">{l.steps.map(([h, p]) => <li key={h}><b>{h}</b><span>{p}</span></li>)}</ol></section>}
      <section className="faq"><h2>Frequently asked questions</h2>{l.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
      <Cta />
      <Related slugs={l.related} />
    </div></section>
  </PublicShell>);
}

export function GuidePage({ g }: { g: Guide }) {
  const article = {
    '@context': 'https://schema.org', '@type': 'Article', headline: g.h1, description: g.desc, datePublished: g.date, dateModified: g.date,
    author: { '@type': 'Organization', name: BRAND, url: SITE_URL }, publisher: { '@type': 'Organization', name: BRAND, logo: { '@type': 'ImageObject', url: `${SITE_URL}/icon-512.png` } },
    mainEntityOfPage: `${SITE_URL}/guides/${g.slug}`, image: `${SITE_URL}/opengraph-image`,
  };
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([article, crumbsLd([['Home', '/'], ['Guides', '/guides'], [g.h1, '/guides/' + g.slug]])])} />
    <section className="band"><article className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/guides">Guides</Link> <span aria-hidden="true">/</span> <span>{g.title.split(':')[0].split('(')[0].trim()}</span></nav>
      <h1>{g.h1}</h1>
      <p className="mute small">{BRAND} guide · {g.minutes} min read · Updated <time dateTime={g.date}>{new Date(g.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></p>
      <p className="seolead">{g.intro}</p>
      <div className="seokey"><b>Key takeaways</b><ul>{g.takeaways.map((t) => <li key={t}>{t}</li>)}</ul></div>
      {g.sections.map((s, n) => <section key={s.h}><h2>{s.h}</h2>{s.p.filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}{s.list && <ul className="seolist">{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}{n === 1 && <AdSlot place="guide" n={g.slug.length} />}</section>)}
      <p className="mute small">This guide is educational and is not financial advice. Trading carries a high risk of loss.</p>
      <Cta />
      <Related slugs={g.related} />
    </article></section>
  </PublicShell>);
}

export function GuidesIndex() {
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld(crumbsLd([['Home', '/'], ['Guides', '/guides']]))} />
    <section className="band"><div className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Guides</span></nav>
      <h1>Trading journal guides</h1>
      <p className="seolead">Practical, plain-language guides to journaling your trades and reading your numbers: profit factor, R-multiples, win rate, common mistakes and exporting your MetaTrader history.</p>
      <div className="seogrid">{GUIDES.map((g) => <Link key={g.slug} href={'/guides/' + g.slug} className="seocard"><b>{g.h1}</b><span>{g.desc}</span><small>{g.minutes} min read →</small></Link>)}</div>
      <h2>Trading journal for your market</h2>
      <div className="seogrid">{LANDINGS.map((l) => <Link key={l.slug} href={'/' + l.slug} className="seocard"><b>{l.h1}</b><span>{l.desc}</span><small>Learn more →</small></Link>)}</div>
      <Cta />
    </div></section>
  </PublicShell>);
}

const ToolLinks = ({ not }: { not?: string }) => (
  <div className="seogrid">{TOOLS.filter((t) => t.slug !== not).map((t) => <Link key={t.slug} href={'/tools/' + t.slug} className="seocard"><b>{t.h1}</b><span>{t.desc}</span><small>Open calculator →</small></Link>)}</div>
);

export function ToolPage({ t }: { t: Tool }) {
  const app = {
    '@context': 'https://schema.org', '@type': 'WebApplication', name: t.h1, url: `${SITE_URL}/tools/${t.slug}`, description: t.desc,
    applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL },
  };
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app, faqLd(t.faq), crumbsLd([['Home', '/'], ['Tools', '/tools'], [t.h1, '/tools/' + t.slug]])])} />
    <section className="band"><div className="wrap seo seotool">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>{t.short} calculator</span></nav>
      <span className="kick">Free trading calculator</span>
      <h1>{t.h1}</h1>
      <p className="seolead">{t.intro}</p>
      <Calculator kind={t.kind} />
      <AdSlot place="tool" n={t.slug.length} />
      <p className="mute small">Results are estimates for planning. Contract sizes and pip conventions differ between brokers; check your broker&apos;s specifications. Not financial advice.</p>
      <section><h2>How to use it</h2><ol className="seosteps">{t.steps.map(([h, p]) => <li key={h}><b>{h}</b><span>{p}</span></li>)}</ol></section>
      {t.sections.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.formula && <p className="formula"><code>{s.formula}</code></p>}{s.p.map((p, i) => <p key={i}>{p}</p>)}</section>)}
      <section className="faq"><h2>Frequently asked questions</h2>{t.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
      <Cta />
      <h2>More free calculators</h2>
      <ToolLinks not={t.slug} />
      <Related slugs={t.related} />
    </div></section>
  </PublicShell>);
}

export function ToolsIndex() {
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld(crumbsLd([['Home', '/'], ['Tools', '/tools']]))} />
    <section className="band"><div className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Tools</span></nav>
      <h1>Free trading calculators</h1>
      <p className="seolead">Plan every trade before you take it: lot size from your risk, the value of a pip, the risk-reward of a setup and the profit of a trade. Free, no sign-up, for forex, gold, indices and crypto.</p>
      <ToolLinks />
      <Cta />
    </div></section>
  </PublicShell>);
}
