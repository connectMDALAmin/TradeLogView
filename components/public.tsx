'use client';
import { openCookieSettings } from '@/lib/consent';
import { MarketTicker } from '@/components/ticker';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { LangPicker, useT } from '@/lib/i18n';
import { Logo } from './ui';
import { fillRef } from '@/lib/plans';
import { ThemeToggle } from './theme';
import { TOOLS, toolName } from '@/lib/tools';
import { PHBadge, PHLaunchBar } from './producthunt';

const TOOL_BLURB = { size: 'Lot size from your risk and stop', pip: 'What one pip is worth', rr: 'R:R and break-even win rate', profit: 'Profit or loss of a trade', prop: 'Daily loss, max loss and target', margin: 'Margin for a position', compound: 'Grow an account over time', drawdown: 'Gain needed after a loss', ruin: 'Chance of blowing an account', fib: 'Retracement and extension levels', pivot: 'Daily support and resistance', hours: 'Sessions open now, in your time', convert: 'Daily rates for 30 currencies' } as const;


// Icons for the mega menus (simple line icons, stroke = current colour).
const P = (d: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;
const IC = {
  book: P('M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2V5zM4 19a2 2 0 0 1 2-2h13'), wrench: P('M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.6 2.6-2.4-.6-.6-2.4 2.6-2.6z'),
  grid: P('M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z'), sheet: P('M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h8M8 8h4'), page: P('M6 3h9l3 3v15H6zM9 9h6M9 13h6M9 17h4'),
  check: P('M9 11l2 2 4-4M5 4h14v16H5z'), clock: P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2'), swap: P('M4 8h13l-3-3M20 16H7l3 3'), scale: P('M12 4v16M5 8h14M7 8l-3 6a3 3 0 0 0 6 0L7 8zM17 8l-3 6a3 3 0 0 0 6 0l-3-6z'), down: P('M12 4v11M7 10l5 5 5-5M5 20h14'),
  calc: P('M6 3h12v18H6zM9 7h6M9 11h1M12 11h1M15 11h0M9 15h1M12 15h1M9 18h1M12 18h1M15 15v3'), coin: P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5c0-1 1-1.8 2.5-1.8s2.5.7 2.5 1.8-1 1.5-2.5 1.8-2.5.8-2.5 1.9 1 1.8 2.5 1.8 2.5-.8 2.5-1.8M12 6v1.7M12 16.3V18'),
  rr: P('M4 18l5-6 4 3 7-9M15 6h5v5'), target: P('M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 11.5v1'), flag: P('M5 21V4M5 4h11l-2 4 2 4H5'),
  layers: P('M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5'), trend: P('M3 17l6-6 4 4 8-8M15 7h6v6'), dd: P('M3 7l6 6 4-4 8 8M15 17h6v-6'), dice: P('M5 5h14v14H5zM9 9h0M15 15h0M15 9h0M9 15h0M12 12h0'),
  fib: P('M4 20h16M4 4h16M4 9h16M4 14h16'), pivot: P('M4 12h16M12 4v16M8 8l8 8'),
  yt: <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><rect x="2" y="5" width="20" height="14" rx="4" fill="#ff0033" /><path d="M10 9v6l5-3z" fill="#fff" /></svg>,
};
const TOOL_ICON: Record<string, React.ReactNode> = { size: IC.calc, pip: IC.coin, rr: IC.rr, profit: IC.trend, prop: IC.flag, margin: IC.layers, compound: IC.trend, drawdown: IC.dd, ruin: IC.dice, fib: IC.fib, pivot: IC.pivot, hours: IC.clock, convert: IC.swap, winrate: IC.rr };
type MItem = [string, string, string, React.ReactNode];
const RES_ITEMS: MItem[] = [
  ['/guides', 'Guides', 'Practical reading for your next session.', IC.book],
  ['/tools', 'Free tools', 'Calculate before you trade.', IC.wrench],
  ['/resources', 'Trader’s toolkit', 'Calculators, templates and checklists.', IC.grid],
  ['/trading-journal-template', 'Journal template', 'Free for Excel and Google Sheets.', IC.sheet],
  ['/resources#notion', 'Notion template', 'Start your journal in Notion.', IC.page],
  ['https://www.youtube.com/@TradeLogview', 'YouTube', 'Watch TradeLogView in action.', IC.yt],
  ['/resources#checklists', 'Trading checklists', 'Pre-market plan and daily review.', IC.check],
  ['/compare/best-trading-journal', 'Compare journals', 'TradeZella, Tradervue and more.', IC.scale],
  ['/guides/export-mt5-trade-history', 'Export your history', 'MT4, MT5, Exness, XM and more.', IC.down],
];
/** Wide dropdown under the header: a short line, then items with icon, title and one-line description. */
function Mega({ label, href, head, items, all }: { label: string; href: string; head: string; items: MItem[]; all?: [string, string] }) {
  return (<div className="navdd mega">
    <Link className="l" href={href} aria-haspopup="true">{label}<svg className="ddcaret" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>
    <div className="megap" role="menu" aria-label={label}>
      <div className="megain">
        <p className="megahead">{head}</p>
        <div className="megagrid">{items.map(([h, title, desc, icon]) => { const ext = h.startsWith('http'); const inner = <><span className="mi">{icon}</span><span><b>{title}</b><small>{desc}</small></span></>;
          return ext ? <a key={h} role="menuitem" href={h} target="_blank" rel="noopener">{inner}</a> : <Link key={h} role="menuitem" href={h}>{inner}</Link>; })}</div>
        {all && <Link role="menuitem" className="megaall" href={all[0]}>{all[1]}</Link>}
      </div>
    </div>
  </div>);
}

export function PublicNav() {
  const { config, user, profile, demo } = useApp(); const { t } = useT(); const c = config.cms;
  const signed = !!(user || demo);
  return (<>
    <PHLaunchBar />
    {c.announcement.on && c.announcement.text ? <div className="topstrip has-ann"><div className="ann">{fillRef(t(c.announcement.text), config)}</div></div> : null}
    <header className="pnav">
      <Logo name={c.siteName} />
      <nav>
        <Link className="l" href="/">{t('Home')}</Link>
        <Link className="l" href="/#features">{t('Features')}</Link>
        <Link className="l" href="/pricing">{t('Pricing')}</Link>
        <Mega label={t('Tools')} href="/tools" head={t('Calculate before you trade.')} items={TOOLS.map((x) => [ '/tools/' + x.slug, toolName(x), TOOL_BLURB[x.kind], TOOL_ICON[x.kind] ] as MItem)} all={['/tools', t('All free tools') + ' →']} />
        <Mega label={t('Resources')} href="/resources" head={t('For the work around the trade.')} items={RES_ITEMS.map(([h, a, b, i]) => [h, t(a), t(b), i] as MItem)} />
        <ThemeToggle />
        {signed ? <Link className="btn pri sm" href={profile?.role === 'admin' ? '/app/admin' : '/app'}>{t('Open app')}</Link>
          : <><Link className="btn sm" href="/login">{t('Log in')}</Link><Link className="btn pri sm" href="/signup">{t('Get started')}</Link></>}
      </nav>
    </header>
    <MarketTicker />
  </>);
}

// Decorative candles behind the closing call to action (fixed seed, so server and browser render the same).
const CANDLES = (() => { let s = 11, y = 340; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const out: [number, number, number, boolean][] = [];
  for (let x = 14; x < 1200; x += 22) { y = Math.max(70, Math.min(380, y - 4 + (r() - 0.45) * 26)); out.push([x, Math.round(y), Math.round(10 + r() * 26), r() > 0.42]); } return out; })();
const CURVE = 'M0,360 C90,350 120,330 180,338 S280,300 330,310 S420,268 480,280 S560,240 620,252 S700,200 760,214 S860,160 920,170 S1040,118 1100,120 S1170,96 1200,90';

type FLink = [string, string, string?];
const FCOLS: [string, FLink[]][] = [
  ['Product', [['/#features', 'Features'], ['/ai-trading-journal', 'AI coach', 'new'], ['/prop-firm-trading-journal', 'Progress tracker'], ['/#features', 'Reports and calendar'], ['/pricing', 'Pricing']]],
  ['Trading journal', [['/trading-journal', 'Online trading journal'], ['/forex-trading-journal', 'Forex trading journal'], ['/gold-trading-journal', 'Gold (XAUUSD) journal'], ['/crypto-trading-journal', 'Crypto trading journal'], ['/free-trading-journal', 'Free trading journal'], ['/mt5-trading-journal', 'MT5 journal'], ['/mt4-trading-journal', 'MT4 journal'], ['/exness-trading-journal', 'Exness journal'], ['/trading-performance-tracker', 'Performance tracker'], ['/prop-firm-trading-journal', 'Prop firm journal'], ['/trading-journal-template', 'Free journal template']]],
  ['Free tools', [['/tools/position-size-calculator', 'Position size calculator'], ['/tools/pip-value-calculator', 'Pip value calculator'], ['/tools/risk-reward-calculator', 'Risk-reward calculator'], ['/tools/prop-firm-challenge-tracker', 'Prop firm challenge tracker'], ['/tools/forex-market-hours', 'Forex market hours'], ['/forex-market-clock', 'Forex market clock'], ['/gold-market-hours', 'Gold market hours'], ['/forex-market-holidays', 'Forex holidays 2027'], ['/tools/currency-converter', 'Currency converter'], ['/tools/margin-calculator', 'Margin calculator'], ['/tools', `All ${TOOLS.length} free tools`, 'more']]],
  ['Resources', [['/guides', 'Guides'], ['/tools', 'Free tools'], ['/resources', 'Trader’s toolkit'], ['/trading-journal-template', 'Excel journal template'], ['/resources#notion', 'Notion template'], ['/resources#checklists', 'Trading checklists'], ['/compare/best-trading-journal', 'Compare journals']]],
  ['Company', [['/app/support', 'Help'], ['/login', 'Log in'], ['/terms', 'Terms and Conditions'], ['/privacy', 'Privacy Policy'], ['#cookies', 'Cookie settings'], ['/license', 'License']]],
];

export function Footer() {
  const { config } = useApp(); const { t } = useT(); const c = config.cms; const demo = useDemo();
  const [narrow, setNarrow] = useState(false);
  // Columns are open in the HTML (so every link is plain and visible to search engines) and fold into accordions on phones.
  useEffect(() => { const m = matchMedia('(max-width: 600px)'); const f = () => setNarrow(m.matches); f(); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []);
  return (
    <footer className="ft">
      <section className="ftcta" aria-labelledby="ftcta-h">
        <svg viewBox="0 0 1200 420" preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="ftfade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#c6ff3d" stopOpacity=".16" /><stop offset="1" stopColor="#c6ff3d" stopOpacity="0" /></linearGradient>
            <radialGradient id="ftglow" cx="50%" cy="0%" r="70%"><stop offset="0" stopColor="#c6ff3d" stopOpacity=".10" /><stop offset="1" stopColor="#c6ff3d" stopOpacity="0" /></radialGradient></defs>
          <rect width="1200" height="420" fill="url(#ftglow)" />
          <g opacity=".22">{CANDLES.map(([x, y, h, up]) => <g key={x}><line x1={x} x2={x} y1={y - h * 0.9} y2={y + h * 0.9} stroke="#8a96a3" strokeWidth="1" /><rect x={x - 4} y={y - h / 2} width="8" height={h} rx="1.5" fill={up ? '#c6ff3d' : '#3a4450'} /></g>)}</g>
          <path d={CURVE + ' L1200,420 L0,420 Z'} fill="url(#ftfade)" />
          <path className="ftline" d={CURVE} />
        </svg>
        <div className="ftin">
          <h2 id="ftcta-h">{t('Every trade leaves a clue.')} <em>{t('Start reading yours.')}</em></h2>
          <p>{t('Import your history in a minute. Your journal, reports and AI coach do the rest.')}</p>
          <div className="ftbtns"><Link className="ftbt pri" href="/signup">{t('Start free')} →</Link><button type="button" className="ftbt sec" onClick={demo}>{t('Try the demo')}</button></div>
          <div className="ftsmall">{t('Free forever · No card needed · Any broker CSV or MT4/MT5')}</div>
        </div>
      </section>

      <div className="ftidx">
        <div className="ftbrand">
          <Logo name={c.siteName} />
          <p>{t(c.footer) || t('The trading journal that shows you what is working, built with the trading community.')}</p>
          <a className="ftyt" href="https://www.youtube.com/@TradeLogview" target="_blank" rel="noopener"><svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><rect width="22" height="16" rx="4" fill="#ff0033" /><path d="M9 4.5v7l6-3.5z" fill="#fff" /></svg>Watch on YouTube</a>
          <a className="ftyt" href="https://www.pinterest.com/tradelogview/" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#e60023" /><path d="M12.3 5.5c-3.6 0-5.5 2.4-5.5 4.9 0 1.2.5 2.2 1.5 2.6.2.1.3 0 .4-.2l.1-.6c.1-.2 0-.3-.1-.5-.3-.4-.5-.9-.5-1.5 0-2 1.5-3.7 3.9-3.7 2.1 0 3.3 1.3 3.3 3 0 2.3-1 4.2-2.5 4.2-.8 0-1.4-.7-1.2-1.5.2-1 .7-2.1.7-2.8 0-.6-.3-1.2-1-1.2-.8 0-1.5.9-1.5 2 0 .7.2 1.2.2 1.2l-1 4.3c-.3 1.3 0 2.8 0 3 0 .1.1.1.2 0 .1-.1 1-1.3 1.3-2.4l.5-2c.3.5 1 .9 1.9.9 2.5 0 4.2-2.3 4.2-5.3 0-2.3-2-4.4-4.9-4.4z" fill="#fff" /></svg>Follow on Pinterest</a>
          <div className="ftchips"><a className="ftchip" href="mailto:support@tradelogview.com">support@tradelogview.com</a></div>
          <PHBadge className="foot-ph" />
        </div>
        {FCOLS.map(([h, links]) => (
          <details key={h} className="ftcol" open={!narrow}>
            <summary><h2>{t(h)}</h2></summary>
            <ul>{links.map(([href, label, kind]) => <li key={label}>{href === '#cookies'
              ? <button type="button" className="ftlinkbtn" onClick={openCookieSettings}>{label}</button>
              : <Link href={href} className={kind === 'more' ? 'more' : undefined}>{t(label)}{kind === 'more' ? ' →' : ''}</Link>}{kind === 'new' && <span className="ftnew">NEW</span>}</li>)}</ul>
          </details>
        ))}
      </div>

      <div className="ftfine">
        <p><b>Risk warning:</b> trading forex, CFDs, metals and crypto carries a high risk of losing money. {c.siteName} is a journal and analytics tool, not a broker or financial adviser, and nothing on this site is financial advice.</p>
        <div className="ftrow"><span suppressHydrationWarning>© {new Date().getFullYear()} {c.siteName}. All rights reserved.{c.dev.name ? <> Built by {c.dev.name}.</> : null}</span><LangPicker /></div>
      </div>
    </footer>
  );
}

export function PublicShell({ children }: { children: React.ReactNode }) {
  return (<><PublicNav /><main>{children}</main><Footer /></>);
}

export function useDemo() {
  const { enterDemo } = useApp(); const router = useRouter();
  return () => { enterDemo(); router.push('/app'); };
}
