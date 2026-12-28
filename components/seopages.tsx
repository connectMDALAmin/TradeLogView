// Server-rendered SEO pages: keyword landings and guides. No client state, so search engines get full HTML.
import Link from 'next/link';
import { PublicShell } from './public';
import { GUIDES, Guide } from '@/lib/guides';
import { LANDINGS, Landing } from '@/lib/landings';
import { TOOLS, Tool, toolName } from '@/lib/tools';
import { COMPARES, Cmp, TOOLS_CMP, CHECKED } from '@/lib/compare';
import { PROP_CHECKED } from '@/lib/prop';
import { Calculator } from './calculators';
import { AdSlot } from './adslot';
import { MarketHours } from './markethours';
import { HoursTables, placeFacts } from './hoursseo';
import { PLACES, Place, placeShort, placeText } from '@/lib/places';
import { HoursLinks, PlaceLocal, YearSessions, placeFaq } from './marketpages';
import { crumbsLd, faqLd, ld, SITE_URL, BRAND } from '@/lib/seo';
import { CLUSTERS, Cluster, EXTRA_PAGES, clusterOfGuide, clusterOfTool } from '@/lib/clusters';

const titleOf = (slug: string): [string, string] | null => {
  const g = GUIDES.find((x) => x.slug === slug); if (g) return [g.h1, '/guides/' + g.slug];
  const l = LANDINGS.find((x) => x.slug === slug); if (l) return [l.h1, '/' + l.slug];
  const t = TOOLS.find((x) => x.slug === slug); if (t) return [t.h1, '/tools/' + t.slug];
  const c = COMPARES.find((x) => x.slug === slug); if (c) return [c.h1, '/compare/' + c.slug];
  const e = EXTRA_PAGES.find((x) => x.slug === slug); if (e) return [e.h1, e.href];
  return null;
};
const Related = ({ slugs }: { slugs: string[] }) => {
  const items = slugs.map(titleOf).filter(Boolean) as [string, string][];
  if (!items.length) return null;
  return (<aside className="seorel"><h2>Keep reading</h2><ul>{items.map(([t, h]) => <li key={h}><Link href={h}>{t} →</Link></li>)}</ul></aside>);
};
/** Other pages in the same topic, so every guide and tool links to its neighbours. */
const TopicLinks = ({ c, not, skip = [] }: { c?: Cluster; not: string; skip?: string[] }) => {
  if (!c) return null;
  const items = [...c.guides, ...c.tools, ...c.landings].filter((x, i, a) => x !== not && !skip.includes(x) && a.indexOf(x) === i).map(titleOf).filter(Boolean) as [string, string][];
  if (!items.length) return null;
  return (<aside className="seorel"><h2>More on {c.name.toLowerCase()}</h2><ul>{items.slice(0, 8).map(([t, h]) => <li key={h}><Link href={h}>{t} →</Link></li>)}</ul><p className="small"><Link href={'/guides#' + c.id}>All {c.name.toLowerCase()} guides →</Link></p></aside>);
};
// The closing call to action now lives in the footer of every public page.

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
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([article, ...(g.faq?.length ? [faqLd(g.faq)] : []), crumbsLd([['Home', '/'], ['Guides', '/guides'], [g.h1, '/guides/' + g.slug]])])} />
    <section className="band"><article className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/guides">Guides</Link> <span aria-hidden="true">/</span> <span>{g.title.split(':')[0].split('(')[0].trim()}</span></nav>
      <h1>{g.h1}</h1>
      <p className="mute small">{BRAND} guide · {g.minutes} min read · Updated <time dateTime={g.date}>{new Date(g.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}</time></p>
      <p className="seolead">{g.intro}</p>
      <div className="seokey"><b>Key takeaways</b><ul>{g.takeaways.map((t) => <li key={t}>{t}</li>)}</ul></div>
      {g.sections.map((s, n) => <section key={s.h}><h2>{s.h}</h2>{s.p.filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}{s.list && <ul className="seolist">{s.list.map((x) => <li key={x}>{x}</li>)}</ul>}{s.table && <div className="cmpwrap"><table className="cmp"><thead><tr>{s.table.head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{s.table.rows.map((r) => <tr key={r[0]}>{r.map((c, i) => i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>)}</tr>)}</tbody></table></div>}{n === 1 && <AdSlot place="guide" n={g.slug.length} />}</section>)}
      {g.sources && <section><h2>Sources</h2><ul className="seolist">{g.sources.map(([t, u]) => <li key={u}><a href={u} target="_blank" rel="noopener nofollow">{t}</a></li>)}</ul><p className="mute small">Rules checked on {new Date(g.date + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. Prop firms change their rules often; your account dashboard is the final word. We are not affiliated with these firms.</p></section>}
      {g.faq && <section className="faq"><h2>Frequently asked questions</h2>{g.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>}
      <p className="mute small">This guide is educational and is not financial advice. Trading carries a high risk of loss.</p>
      <Related slugs={g.related} />
      <TopicLinks c={clusterOfGuide(g.slug)} not={g.slug} skip={g.related} />
    </article></section>
  </PublicShell>);
}

export function GuidesIndex() {
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld(crumbsLd([['Home', '/'], ['Guides', '/guides']]))} />
    <section className="band"><div className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Guides</span></nav>
      <h1>Trading journal guides</h1>
      <p className="seolead">Practical, plain-language guides to journaling your trades and reading your numbers, grouped by topic: journaling, statistics, risk, psychology, MetaTrader and prop firms.</p>
      <nav className="chips" aria-label="Topics" style={{ marginBottom: 8 }}>{CLUSTERS.map((c) => <a key={c.id} className="chip" href={'#' + c.id}>{c.name}</a>)}</nav>
      {CLUSTERS.map((c) => { const tl = c.tools.map(titleOf).filter(Boolean) as [string, string][]; return (<section key={c.id} id={c.id} style={{ scrollMarginTop: 80 }}>
        <h2>{c.name}</h2><p className="mute">{c.intro}</p>
        <div className="seogrid">{c.guides.map((s) => GUIDES.find((g) => g.slug === s)).filter((g): g is Guide => !!g).map((g) => <Link key={g.slug} href={'/guides/' + g.slug} className="seocard"><b>{g.h1}</b><span>{g.desc}</span><small>{g.minutes} min read →</small></Link>)}</div>
        {tl.length > 0 && <p className="small">Free tools: {tl.map(([t, h], i) => <span key={h}>{i ? ' · ' : ''}<Link href={h}>{t.replace(/ \(.*\)$/, '')}</Link></span>)}</p>}
      </section>); })}
      <h2>Trading journal for your market</h2>
      <div className="seogrid">{LANDINGS.map((l) => <Link key={l.slug} href={'/' + l.slug} className="seocard"><b>{l.h1}</b><span>{l.desc}</span><small>Learn more →</small></Link>)}</div>
      <h2>Compare trading journals</h2>
      <div className="seogrid">{COMPARES.map((x) => <Link key={x.slug} href={'/compare/' + x.slug} className="seocard"><b>{x.h1}</b><span>{x.desc}</span><small>Compare →</small></Link>)}</div>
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
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/tools">Tools</Link> <span aria-hidden="true">/</span> <span>{toolName(t)}</span></nav>
      <span className="kick">{t.kind === 'prop' ? 'Free prop firm tool' : t.kind === 'hours' || t.kind === 'convert' ? 'Free trading tool' : 'Free trading calculator'}</span>
      <h1>{t.h1}</h1>
      <p className="seolead">{t.intro}</p>
      <Calculator kind={t.kind} sym={t.sym} />
      <AdSlot place="tool" n={t.slug.length} />
      {t.kind === 'hours' && <><HoursTables /><YearSessions /></>}
      <p className="mute small">{t.kind === 'prop' ? <>Presets follow each firm&apos;s published rules as of {new Date(PROP_CHECKED + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })}. Firms change rules and some count limits differently, so your firm&apos;s dashboard is always the final word. Not affiliated with any prop firm. Not financial advice.</> : <>Results are estimates for planning. Contract sizes and pip conventions differ between brokers; check your broker&apos;s specifications. Not financial advice.</>}</p>
      <section><h2>How to use it</h2><ol className="seosteps">{t.steps.map(([h, p]) => <li key={h}><b>{h}</b><span>{p}</span></li>)}</ol></section>
      {t.sections.map((s) => <section key={s.h}><h2>{s.h}</h2>{s.formula && <p className="formula"><code>{s.formula}</code></p>}{s.p.map((p, i) => <p key={i}>{p}</p>)}</section>)}
      <section className="faq"><h2>Frequently asked questions</h2>{t.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</section>
      {t.kind === 'hours' && <HoursLinks not="main" />}
      <Related slugs={t.related} />
      <TopicLinks c={clusterOfTool(t.slug)} not={t.slug} skip={t.related} />
      <h2>More free tools</h2>
      <ToolLinks not={t.slug} />
    </div></section>
  </PublicShell>);
}

export function HoursPlacePage({ pl }: { pl: Place }) {
  const f = placeFacts(pl), cname = placeText(pl), Cname = placeShort(pl);
  const path = `/tools/forex-market-hours/${pl.slug}`, h1 = `Forex market hours in ${cname} (${pl.zone.replace(/ \((.*)\)$/, ', $1')})`;
  const faq = [
    { q: `What time does the forex market open in ${cname}?`, a: `The forex week opens on ${f.openWin} ${pl.city} time in northern winter and ${f.openSum} in northern summer, when New York reaches Sunday 17:00.` },
    { q: `What time does the forex market close in ${cname}?`, a: `It closes on ${f.closeWin} ${pl.city} time in northern winter and ${f.closeSum} in northern summer, which is Friday 17:00 in New York.` },
    { q: `What is the best time to trade forex in ${cname}?`, a: `For EURUSD, GBPUSD, gold and US indices, the London–New York overlap: ${f.overlapWin} in northern winter and ${f.overlapSum} in northern summer, ${pl.city} time. Volume and moves are usually largest then.` },
    { q: `When is the London session in ${cname}?`, a: `${f.rows.find((r) => r.s.id === 'london')!.win} in northern winter and ${f.rows.find((r) => r.s.id === 'london')!.sum} in northern summer, ${pl.city} time.` },
    { q: `When is the New York session in ${cname}?`, a: `${f.rows.find((r) => r.s.id === 'newyork')!.win} in northern winter and ${f.rows.find((r) => r.s.id === 'newyork')!.sum} in northern summer, ${pl.city} time.` },
    { q: `What time does the gold market open in ${cname}?`, a: `At most brokers gold (XAUUSD) opens about an hour after forex, at Sunday 18:00 New York time: ${f.goldOpenWin} ${pl.city} time in northern winter and ${f.goldOpenSum} in northern summer. It then pauses for about an hour each day, ${f.goldPauseWin} in northern winter and ${f.goldPauseSum} in northern summer. The busiest gold hours are the London–New York overlap. Check your broker's trading hours, as some differ by a few minutes.` },
    { q: `Is the forex market open today in ${cname}?`, a: `It is open from ${f.openWin} to ${f.closeWin} ${pl.city} time in northern winter (${f.openSum} to ${f.closeSum} in northern summer), every week. The live clock at the top of this page shows whether each session is open right now.` },
    { q: `When is the Tokyo (Asian) session in ${cname}?`, a: `${f.rows.find((r) => r.s.id === 'tokyo')!.win} in northern winter and ${f.rows.find((r) => r.s.id === 'tokyo')!.sum} in northern summer, ${pl.city} time. Tokyo does not use daylight saving, but its hours in ${pl.zone} can still shift if ${cname} changes its clocks.` },

    ...placeFaq(pl),
  ];
  const app = { '@context': 'https://schema.org', '@type': 'WebApplication', name: h1, url: SITE_URL + path, applicationCategory: 'FinanceApplication', operatingSystem: 'Any (web browser)', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }, publisher: { '@type': 'Organization', name: BRAND, url: SITE_URL } };
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([app, faqLd(faq), crumbsLd([['Home', '/'], ['Tools', '/tools'], ['Forex market hours', '/tools/forex-market-hours'], [Cname, path]])])} />
    <section className="band"><div className="wrap seo seotool">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <Link href="/tools">Tools</Link> <span aria-hidden="true">/</span> <Link href="/tools/forex-market-hours">Forex market hours</Link> <span aria-hidden="true">/</span> <span>{Cname}</span></nav>
      <span className="kick">Live forex session clock · {pl.zone}</span>
      <h1>{h1}</h1>
      <p className="seolead">See which forex sessions are open right now. The clock below uses your own time zone; the tables show {pl.city} time ({pl.zone}). In {cname} the busiest window, the London–New York overlap, runs {f.overlapWin} in northern winter (about November to March) and {f.overlapSum} in northern summer (about April to October). The forex week opens {f.openWin} and closes {f.closeWin} ({pl.zone}, northern winter).</p>
      {pl.idPage && <p className="mute small" lang="id">Baca dalam bahasa Indonesia: <Link href={pl.idPage} hrefLang="id">Jadwal sesi forex dalam WIB</Link></p>}
      <MarketHours />
      <PlaceLocal pl={pl} />
      <section><h2>Trading the sessions from {cname}</h2>
        <p>Plan your day around the sessions you can actually watch. Many traders in {cname} focus on one session, test it for a few weeks in their journal and compare the results with other sessions before trading more hours.</p>
        <p>Gold (XAUUSD) follows almost the same week as forex, but at most brokers it opens about an hour later on Sunday ({f.goldOpenWin} in {cname}, northern winter) and pauses for about an hour each day ({f.goldPauseWin}). Its biggest moves usually come in the London session and the London–New York overlap.</p>
        <p>Log the session of every trade. TradeLogView tags your trades by time and shows your profit by hour and weekday, so you can see which session suits you best.</p></section>
      <section className="faq"><h2>Frequently asked questions</h2>{faq.map((x) => <details key={x.q}><summary>{x.q}</summary><p>{x.a}</p></details>)}</section>
      <h2>Forex market hours in other countries</h2>
      <div className="mhplaces">{PLACES.filter((x) => x.slug !== pl.slug).map((x) => <Link key={x.slug} href={`/tools/forex-market-hours/${x.slug}`}>{x.country.replace(/^the /, '').replace(/^./, (c) => c.toUpperCase())} <small>{x.zone}</small></Link>)}</div>
      <HoursLinks />
      <h2>More free tools</h2>
      <ToolLinks not="forex-market-hours" />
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
    </div></section>
  </PublicShell>);
}

/* ---------- Trader's toolkit (/resources): every free tool, template, checklist and guide in one place ---------- */
const RES_FAQ = [
  { q: 'Is everything in the toolkit free?', a: 'Yes. The calculators, templates, checklists and guides are free and need no sign-up. The TradeLogView journal itself is also free on the Starter plan.' },
  { q: 'Can I use the trading journal template in Notion?', a: 'Yes. Download the CSV template, then in Notion choose Import → CSV. Notion turns it into a database; set the date, number and select property types once and it works like a journal.' },
  { q: 'Which template should I start with?', a: 'Use the Excel or Google Sheets template if you want formulas and a summary without setup. Use the Notion import if you already plan your trading in Notion. When you pass about 100 trades, import the same file into TradeLogView for charts and reports.' },
];
const PRE = ['Checked the economic calendar for high-impact news', 'Marked key levels on my charts', 'Wrote my bias and the setups I will trade', 'Set my max loss and max trades for the day', 'Only A+ setups from my playbook', 'Slept well and feel focused'];
const POST = ['What went well?', 'What went wrong, and what did it cost?', 'Did I follow my rules and my plan?', 'Which trade would I take again, and which not?', 'One thing to improve tomorrow'];
const RULES_STARTER = ['A stop loss on every trade, set before entry', 'Risk the same small percent on every trade (for example 0.5–1%)', 'A daily loss limit: when it is hit, stop for the day', 'A maximum number of trades per day', 'Stop after two losses in a row', 'Wait 15 minutes after any loss before the next trade'];

export function ResourcesPage() {
  const exportGuides = GUIDES.filter((g) => g.slug.startsWith('export-'));
  const otherGuides = GUIDES.filter((g) => !g.slug.startsWith('export-'));
  return (<PublicShell>
    <script type="application/ld+json" dangerouslySetInnerHTML={ld([faqLd(RES_FAQ), crumbsLd([['Home', '/'], ["Trader's toolkit", '/resources']])])} />
    <section className="band"><div className="wrap seo">
      <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> <span aria-hidden="true">/</span> <span>Trader&apos;s toolkit</span></nav>
      <span className="kick">Free resources</span>
      <h1>Trader&apos;s toolkit: free calculators, templates and checklists</h1>
      <p className="seolead">Everything you need to plan, record and review your trading, free and without sign-up: {TOOLS.length} calculators, a trading journal template for Excel, Google Sheets and Notion, daily checklists, a starter set of trading rules and step-by-step guides.</p>
      <nav className="resnav" aria-label="On this page"><a href="#calculators">Calculators</a><a href="#templates">Templates</a><a href="#checklists">Checklists</a><a href="#rules">Trading rules</a><a href="#guides">Guides</a><a href="#export">Export your history</a></nav>

      <h2 id="calculators">Free trading calculators</h2>
      <p>Size every position from your risk, check margin and pip value, and see what a setup or a drawdown really means before you trade.</p>
      <ToolLinks />

      <h2 id="templates">Trading journal templates</h2>
      <p>Start with a spreadsheet if you like. Each template has the same columns, so you can import it into TradeLogView later without retyping.</p>
      <div className="seogrid">
        <a className="seocard" href="/templates/trading-journal-template.xlsx"><b>Excel template (.xlsx)</b><span>Trades, Summary and Lists sheets with formulas: net P&amp;L, R multiple, win rate, profit factor and results by setup and mistake.</span><small>Download →</small></a>
        <a className="seocard" href="/templates/trading-journal-template.xlsx"><b>Google Sheets</b><span>Upload the .xlsx to Google Drive and open it with Google Sheets. The formulas, dropdowns and summary keep working.</span><small>Download →</small></a>
        <a className="seocard" href="/templates/trading-journal-notion.csv" id="notion"><b>Notion template (CSV import)</b><span>Download the CSV, then in Notion choose Import → CSV. Notion creates a trading journal database from it.</span><small>Download CSV →</small></a>
      </div>
      <h3>Set up the Notion journal in 2 minutes</h3>
      <ol>
        <li>Download the CSV template above.</li>
        <li>In Notion, open the page where you want the journal and choose <b>Import → CSV</b>.</li>
        <li>Change the property types once: Open Time and Close Time to <b>Date</b>; Lots, prices, Commission, Swap and Profit to <b>Number</b>; Side and Setup to <b>Select</b>; Mistakes to <b>Multi-select</b>.</li>
        <li>Delete the example rows and add a row after every trade. Group by Setup or filter by Mistakes to review your week.</li>
      </ol>
      <p>Prefer the full guide? See the <Link href="/trading-journal-template">free trading journal template</Link> page.</p>

      <h2 id="checklists">Daily checklists</h2>
      <div className="reschk">
        <div><h3>Pre-market checklist</h3><ul>{PRE.map((x) => <li key={x}>{x}</li>)}</ul></div>
        <div><h3>Post-session review</h3><ul>{POST.map((x) => <li key={x}>{x}</li>)}</ul></div>
      </div>
      <p>In TradeLogView the daily journal has both built in, next to the numbers the day produced.</p>

      <h2 id="rules">A starter set of trading rules</h2>
      <p>Most losses come from broken rules, not a bad strategy. Start with these, then adjust the numbers to your own history.</p>
      <ul>{RULES_STARTER.map((x) => <li key={x}>{x}</li>)}</ul>
      <p>TradeLogView&apos;s Progress tracker checks rules like these on every trade and shows what breaking them costs. Read <Link href="/guides/how-to-stop-revenge-trading">how to stop revenge trading</Link> for the reasoning behind the last three.</p>

      <h2 id="guides">Guides</h2>
      <div className="seogrid">{otherGuides.map((g) => <Link key={g.slug} href={'/guides/' + g.slug} className="seocard"><b>{g.h1}</b><span>{g.desc}</span><small>{g.minutes} min read →</small></Link>)}</div>

      <h2 id="export">Export your trade history</h2>
      <p>Step-by-step guides to get a CSV out of your platform, ready for a spreadsheet or for TradeLogView.</p>
      <ul>{exportGuides.map((g) => <li key={g.slug}><Link href={'/guides/' + g.slug}>{g.h1}</Link></li>)}</ul>

      <h2>Frequently asked questions</h2>
      <div className="faq">{RES_FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
    </div></section>
  </PublicShell>);
}
