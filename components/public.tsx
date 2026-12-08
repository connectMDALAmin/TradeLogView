'use client';
import { openCookieSettings } from '@/lib/consent';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { LangPicker, useT } from '@/lib/i18n';
import { Logo } from './ui';
import { fillRef } from '@/lib/plans';
import { ThemeToggle } from './theme';
import { TOOLS } from '@/lib/tools';
import { PHBadge, PHLaunchBar } from './producthunt';

const TOOL_BLURB = { size: 'Lot size from your risk and stop', pip: 'What one pip is worth', rr: 'R:R and break-even win rate', profit: 'Profit or loss of a trade', prop: 'Daily loss, max loss and target', margin: 'Margin for a position', compound: 'Grow an account over time', drawdown: 'Gain needed after a loss', ruin: 'Chance of blowing an account', fib: 'Retracement and extension levels', pivot: 'Daily support and resistance' } as const;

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
        <div className="navdd">
          <Link className="l" href="/tools" aria-haspopup="true">{t('Tools')}<svg className="ddcaret" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></Link>
          <div className="ddm" role="menu" aria-label={t('Tools')}>
            {TOOLS.map((x) => <Link key={x.slug} role="menuitem" href={'/tools/' + x.slug}><b>{x.kind === 'prop' ? x.short : x.short + ' calculator'}</b><span>{TOOL_BLURB[x.kind]}</span></Link>)}
            <Link role="menuitem" className="ddall" href="/tools">All free tools →</Link>
          </div>
        </div>
        <Link className="l" href="/guides">{t('Guides')}</Link>
        <Link className="l" href="/developer">{t('Contribute')}</Link>
        <ThemeToggle />
        {signed ? <Link className="btn pri sm" href={profile?.role === 'admin' ? '/app/admin' : '/app'}>{t('Open app')}</Link>
          : <><Link className="btn sm" href="/login">{t('Log in')}</Link><Link className="btn pri sm" href="/signup">{t('Get started')}</Link></>}
      </nav>
    </header>
  </>);
}

// Decorative candles behind the closing call to action (fixed seed, so server and browser render the same).
const CANDLES = (() => { let s = 11, y = 340; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); const out: [number, number, number, boolean][] = [];
  for (let x = 14; x < 1200; x += 22) { y = Math.max(70, Math.min(380, y - 4 + (r() - 0.45) * 26)); out.push([x, Math.round(y), Math.round(10 + r() * 26), r() > 0.42]); } return out; })();
const CURVE = 'M0,360 C90,350 120,330 180,338 S280,300 330,310 S420,268 480,280 S560,240 620,252 S700,200 760,214 S860,160 920,170 S1040,118 1100,120 S1170,96 1200,90';

type FLink = [string, string, string?];
const FCOLS: [string, FLink[]][] = [
  ['Product', [['/#features', 'Features'], ['/ai-trading-journal', 'AI coach', 'new'], ['/prop-firm-trading-journal', 'Progress tracker'], ['/#features', 'Reports and calendar'], ['/pricing', 'Pricing'], ['/developer', 'Developer']]],
  ['Trading journal', [['/trading-journal', 'Online trading journal'], ['/forex-trading-journal', 'Forex trading journal'], ['/gold-trading-journal', 'Gold (XAUUSD) journal'], ['/crypto-trading-journal', 'Crypto trading journal'], ['/mt5-trading-journal', 'MT4 / MT5 journal'], ['/prop-firm-trading-journal', 'Prop firm journal'], ['/trading-journal-template', 'Free journal template']]],
  ['Free tools', [['/tools/position-size-calculator', 'Position size calculator'], ['/tools/pip-value-calculator', 'Pip value calculator'], ['/tools/risk-reward-calculator', 'Risk-reward calculator'], ['/tools/prop-firm-challenge-tracker', 'Prop firm challenge tracker'], ['/tools/margin-calculator', 'Margin calculator'], ['/tools/risk-of-ruin-calculator', 'Risk of ruin calculator'], ['/tools', `All ${TOOLS.length} free tools`, 'more']]],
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
          <h2 id="ftcta-h">{t('Your trades already know')} <em>{t('what’s costing you.')}</em></h2>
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
          <div className="ftchips"><a className="ftchip" href="https://github.com/connectMDALAmin/TradeLogView" target="_blank" rel="noopener">GitHub</a><a className="ftchip" href="mailto:support@tradelogview.com">support@tradelogview.com</a></div>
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
        <div className="ftrow"><span>© {new Date().getFullYear()} {c.siteName}. All rights reserved. Community-built — <Link href="/developer">contribute on GitHub</Link>.{c.dev.name ? <> Built by <Link href="/developer">{c.dev.name}</Link>.</> : null}</span><LangPicker /></div>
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
