// Server-rendered SEO pages: keyword landings and guides. No client state, so search engines get full HTML.
import Link from 'next/link';
import { PublicShell } from './public';
import { GUIDES, Guide } from '@/lib/guides';
import { LANDINGS, Landing } from '@/lib/landings';
import { TOOLS, Tool } from '@/lib/tools';
import { COMPARES, Cmp, TOOLS_CMP, CHECKED } from '@/lib/compare';
import { PROP_CHECKED } from '@/lib/prop';
import { Calculator } from './calculators';
import { AdSlot } from './adslot';
import { crumbsLd, faqLd, ld, SITE_URL, BRAND } from '@/lib/seo';

const titleOf = (slug: string): [string, string] | null => {
  const g = GUIDES.find((x) => x.slug === slug); if (g) return [g.h1, '/guides/' + g.slug];
  const l = LANDINGS.find((x) => x.slug === slug); if (l) return [l.h1, '/' + l.slug];
  const t = TOOLS.find((x) => x.slug === slug); if (t) return [t.h1, '/tools/' + t.slug];
  const c = COMPARES.find((x) => x.slug === slug); if (c) return [c.h1, '/compare/' + c.slug];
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
      {l.downloads ? <div className="dlbox">{l.downloads.map((d) => <div key={d.href}><a className="btn pri lg" href={d.href} download>{d.label}</a><small>{d.note}</small></div>)}</div>
        : <div className="seoctab"><Link className="btn pri lg" href="/signup">Start free</Link><Link className="btn lg" href="/">Try the live demo</Link></div>}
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
      {g.sections.map((s, n) => <section key={s.h}><h2>{s.h}</h2>{s.p.filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}{s.list && <ul className="seolist">{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}{s.table && <div className="cmpwrap"><table className="cmp"><thead><tr>{s.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{s.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>)}</tr>)}</tbody></table></div>}{n === 1 && <AdSlot place="guide" n={g.slug.length} />}</section>)}
      {g.sources && <section><h2>Sources</h2><ul className="seolist">{g.sources.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noopener nofollow">{t}</a></li>)}</ul><p className="mute small">Rules checked on {new Date(g.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. Prop firms change their rules often; your account dashboard is the final word. We are not affiliated with these firms.</p></section>}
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
      <h2>Compare trading journals</h2>
      <div className="seogrid">{COMPARES.map((x) => <Link key={x.slug} href={'/compare/' + x.slug} className="seocard"><b>{x.h1}</b><span>{x.desc}</span><small>Compare →</small></Link>)}</div>
      <Cta />
    </div></section>
  </PublicShell>);
}

const ToolLinks = ({ not }: { not?: string }) => (
  <div className="seogrid">{TOOLS.filter((t) => t.slug !== not).map((t) => <Link key={t.slug} href={'/tools/' + t.slug} className="seocard"><b>{t.h1}</b><span>{t.desc}</span><small>Open tool →</small></Link>)}</div>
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
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>{t.kind === 'prop' ? t.short : t.short + ' calculator'}</span></nav>
      <span className="kick">{t.kind === 'prop' ? 'Free prop firm tool' : 'Free trading calculator'}</span>
      <h1>{t.h1}</h1>
      <p className="seolead">{t.intro}</p>
      <Calculator kind={t.kind} />
      <AdSlot place="tool" n={t.slug.length} />
      <p className="mute small">{t.kind === 'prop' ? <>Presets follow each firm&apos;s published rules as of {new Date(PROP_CHECKED + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. Firms change rules and some count limits differently, so your firm&apos;s dashboard is always the final word. Not affiliated with any prop firm. Not financial advice.</> : <>Results are estimates for planning. Contract sizes and pip conventions differ between brokers; check your broker&apos;s specifications. Not financial advice.</>}</p>
      <section><h2>How to use it</h2><ol className="seosteps">{t.steps.map(([h, p]) => <li key={h}><b>{h}</b><span>{p}</span></li>)}</ol></section>
      {t.sections.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.formula && <p className="formula"><code>{s.formula}</code></p>}{s.p.map((p, i) => <p key={i}>{p}</p>)}</section>)}
      <section className="faq"><h2>Frequently asked questions</h2>{t.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
      <Cta />
      <h2>More free tools</h2>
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
      <p className="seolead">Plan every trade before you take it: lot size from your risk, the value of a pip, margin, the risk-reward of a setup and the profit of a trade. Track a prop firm challenge, compound your account and see what a drawdown takes to recover. Free, no sign-up, for forex, gold, indices and crypto.</p>
      <ToolLinks />
      <Cta />
    </div></section>
  </PublicShell>);
}

const ROWS: [string, 'price' | 'free' | 'trial' | 'sync' | 'replay' | 'ai'][] = [['Price', 'price'], ['Free plan', 'free'], ['Trial / refund', 'trial'], ['Broker auto-sync', 'sync'], ['Trade replay', 'replay'], ['AI features', 'ai']];
const checkedOn = new Date(CHECKED + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function ComparePage({ c }: { c: Cmp }) {
  const tools = c.tools.map((id) => TOOLS_CMP[id]);
  const others = COMPARES.filter((x) => x.slug !== c.slug);
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([faqLd(c.faq), crumbsLd([['Home', '/'], ['Compare', '/compare'], [c.h1, '/compare/' + c.slug]])])} />
    <section className="band"><article className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/compare">Compare</Link> <span aria-hidden="true">/</span> <span>{c.kicker}</span></nav>
      <span className="kick">{c.kicker}</span>
      <h1>{c.h1}</h1>
      <p className="mute small">Prices checked <time dateTime={CHECKED}>{checkedOn}</time> on each company&apos;s own pricing page. Prices change, so confirm on their site before you buy.</p>
      <p className="seolead">{c.intro}</p>
      <section><h2>Side-by-side comparison</h2>
        <div className="cmpwrap"><table className="cmp"><thead><tr><th scope="col">Feature</th>{tools.map((t) => <th key={t.id} scope="col" className={t.id === 'tradelogview' ? 'us' : ''}>{t.name}</th>)}</tr></thead>
          <tbody>{ROWS.map(([label, k]) => <tr key={k}><th scope="row">{label}</th>{tools.map((t) => <td key={t.id} className={t.id === 'tradelogview' ? 'us' : ''}>{t[k]}</td>)}</tr>)}</tbody></table></div>
      </section>
      <section><h2>Which one should you choose?</h2>{c.verdict.map((v) => <div key={v.h} className="seokey"><b>{v.h}</b><p>{v.p}</p></div>)}</section>
      {tools.map((t, i) => <section key={t.id}><h2>{t.name}{t.id === 'tradelogview' ? ' (our product)' : ''}</h2>
        <div className="procon"><div><b>Good for</b><ul className="seolist">{t.good.map((x) => <li key={x}>{x}</li>)}</ul></div><div><b>Watch out for</b><ul className="seolist">{t.watch.map((x) => <li key={x}>{x}</li>)}</ul></div></div>
        {i === 1 && <AdSlot place="guide" n={c.slug.length} />}
      </section>)}
      <section className="faq"><h2>Frequently asked questions</h2>{c.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
      <section><h2>Sources</h2><ul className="seolist">{c.sources.map(([n, u]) => <li key={u}><a href={u} target="_blank" rel="noopener nofollow">{n}</a></li>)}</ul>
        <p className="mute small">We make TradeLogView, so we have tried to keep this fair: the limits of our own product are listed above. Product names are trademarks of their owners; {BRAND} is not affiliated with them. Spotted something out of date? Email support@tradelogview.com.</p></section>
      <Cta />
      {others.length > 0 && <><h2>More comparisons</h2><div className="seogrid">{others.map((x) => <Link key={x.slug} href={'/compare/' + x.slug} className="seocard"><b>{x.h1}</b><span>{x.desc}</span><small>Compare →</small></Link>)}</div></>}
      <Related slugs={c.related} />
    </article></section>
  </PublicShell>);
}

export function CompareIndex() {
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld(crumbsLd([['Home', '/'], ['Compare', '/compare']]))} />
    <section className="band"><div className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Compare</span></nav>
      <h1>Trading journal comparisons</h1>
      <p className="seolead">Honest, side-by-side comparisons of popular trading journals: TradeZella, Tradervue, Edgewonk, TraderSync and TradeLogView. Prices come from each company&apos;s own pricing page.</p>
      <div className="seogrid">{COMPARES.map((x) => <Link key={x.slug} href={'/compare/' + x.slug} className="seocard"><b>{x.h1}</b><span>{x.desc}</span><small>Compare →</small></Link>)}</div>
      <Cta />
    </div></section>
  </PublicShell>);
}
