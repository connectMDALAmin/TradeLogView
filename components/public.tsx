'use client';
import { openCookieSettings } from '@/lib/consent';
import Link from 'next/link';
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
    <div className={'topstrip' + (c.announcement.on && c.announcement.text ? ' has-ann' : '')}>
      {c.announcement.on && c.announcement.text ? <div className="ann">{fillRef(t(c.announcement.text), config)}</div> : <span />}
      <LangPicker />
    </div>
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

export function Footer() {
  const { config } = useApp(); const { t } = useT(); const c = config.cms;
  return (
    <footer>
      <span>{t(c.footer)}</span>
      <nav className="foot-links"><Link href="/#features">{t('Features')}</Link><Link href="/pricing">{t('Pricing')}</Link><Link href="/developer">{t('Developer')}</Link><a href="https://github.com/connectMDALAmin/TradeLogView" target="_blank" rel="noopener noreferrer">GitHub</a><Link href="/terms">Terms &amp; Conditions</Link><Link href="/privacy">Privacy Policy</Link><button type="button" className="linkbtn" onClick={openCookieSettings}>Cookie settings</button><Link href="/license">License</Link><Link href="/app/support">Help</Link><a href="mailto:support@tradelogview.com">support@tradelogview.com</a><Link href="/login">{t('Log in')}</Link></nav>
      <nav className="foot-seo" aria-label="Learn">
        <b>Trading journal</b><Link href="/trading-journal">Online trading journal</Link><Link href="/forex-trading-journal">Forex trading journal</Link><Link href="/mt5-trading-journal">MT5 trading journal</Link><Link href="/ai-trading-journal">AI trading journal</Link><Link href="/prop-firm-trading-journal">Prop firm trading journal</Link><Link href="/gold-trading-journal">Gold trading journal</Link><Link href="/crypto-trading-journal">Crypto trading journal</Link><Link href="/tradezella-alternative">TradeZella alternative</Link><Link href="/trading-journal-template">Trading journal template</Link><Link href="/compare/best-trading-journal">Best trading journals</Link><Link href="/compare/tradezella-vs-tradervue">TradeZella vs Tradervue</Link><Link href="/compare/tradezella-vs-edgewonk">TradeZella vs Edgewonk</Link>
        <b>Guides</b><Link href="/guides/how-to-keep-a-trading-journal">How to keep a trading journal</Link><Link href="/guides/profit-factor-explained">Profit factor explained</Link><Link href="/guides/r-multiple-explained">R-multiple explained</Link><Link href="/guides/export-mt5-trade-history">Export MT5 history</Link><Link href="/guides/export-exness-trade-history">Export Exness history</Link><Link href="/guides">All guides</Link>
        <b>Free tools</b><Link href="/tools/position-size-calculator">Position size calculator</Link><Link href="/tools/pip-value-calculator">Pip value calculator</Link><Link href="/tools/risk-reward-calculator">Risk-reward calculator</Link><Link href="/tools/profit-calculator">Profit calculator</Link><Link href="/tools/prop-firm-challenge-tracker">Prop firm challenge tracker</Link><Link href="/tools/margin-calculator">Margin calculator</Link><Link href="/tools/compounding-calculator">Compounding calculator</Link><Link href="/tools/drawdown-recovery-calculator">Drawdown calculator</Link><Link href="/tools/risk-of-ruin-calculator">Risk of ruin calculator</Link><Link href="/tools/fibonacci-calculator">Fibonacci calculator</Link><Link href="/tools/pivot-point-calculator">Pivot point calculator</Link>
      </nav>
      <PHBadge className="foot-ph" />
      <span>© {new Date().getFullYear()} {c.siteName}. All rights reserved. Community-built — <Link href="/developer">contribute on GitHub</Link>.{c.dev.name ? <> Built by <Link href="/developer">{c.dev.name}</Link>.</> : null}</span>
      <p className="riskline">Risk warning: trading forex, CFDs, metals and crypto carries a high risk of losing money. {c.siteName} is a journal and analytics tool, not a broker or financial adviser, and nothing on this site is financial advice.</p>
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
