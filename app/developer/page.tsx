'use client';
import Link from 'next/link';
import { PublicShell } from '@/components/public';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { initials } from '@/lib/format';
import { CONTACT_EMAIL } from '@/lib/plans';

const REPO = 'https://github.com/connectMDALAmin/TradeLogView';
const safeUrl = (u: string) => (/^https?:\/\/[^\s"<>]+$/i.test(u || '') ? u : '');
const ghUser = (g: string) => (g || '').replace(/^https?:\/\/github\.com\//i, '').replace(/[^A-Za-z0-9-]/g, '');

const PERKS: [string, string, string][] = [
  ['🏆', 'Lifetime Ultra, free', 'Every developer whose pull request is merged gets the Ultra plan free for life.'],
  ['🌍', 'Your name on this page', 'We list you publicly with your GitHub profile and what you built.'],
  ['🏷️', 'Contributor badge', 'A badge on your TradeLogView profile that shows you helped build it.'],
  ['📈', 'Real-world portfolio', 'Ship features that thousands of traders use every day.'],
];
const WANTED: [string, string][] = [
  ['Broker import', 'CSV parsers for cTrader, NinjaTrader, Binance, Bybit, IBKR and more'],
  ['AI coach', 'Trade reviews and weekly summaries with an LLM'],
  ['Backtesting & replay', 'Candle replay and a strategy tester'],
  ['Translations', 'Improve Bangla, Hindi, Arabic, Spanish and add new languages'],
  ['Design & mobile', 'Polish screens, charts and accessibility'],
  ['Bugs & tests', 'Fix issues and add automated tests'],
];
const STEPS: [string, string][] = [
  ['Fork on GitHub', 'Fork the repository and create a branch for your change.'],
  ['Build locally', 'Run it on your computer with your own test Firebase project.'],
  ['Open a pull request', 'Describe your change and add screenshots.'],
  ['Merged = live', 'After review it goes live for every user — and you get lifetime Ultra.'],
];

export default function Developer() {
  const { config } = useApp(); const { t } = useT(); const d = config.cms.dev;
  const people = config.cms.contributors || [];
  const real = people.filter((p) => !p.example), examples = people.filter((p) => p.example);
  const links = [['Website', safeUrl(d.website)], ['GitHub', safeUrl(d.github)], ['LinkedIn', safeUrl(d.linkedin)]].filter((x) => x[1]);
  return (
    <PublicShell>
      <section className="band devhero"><div className="wrap" style={{ maxWidth: 980 }}>
        <span className="kick">{t('Community-built')}</span>
        <h1>{t('Build TradeLogView with us')}</h1>
        <p className="mute" style={{ fontSize: 18, maxWidth: 680 }}>{t('TradeLogView is free for traders and built in the open. Anyone can improve it on GitHub. If your work is merged, you get lifetime Ultra free and your name on this page.')}</p>
        <div className="ctas"><a className="btn pri lg" href={REPO} target="_blank" rel="noopener noreferrer">{t('Start on GitHub')} →</a><a className="btn lg" href={REPO + '/blob/main/CONTRIBUTING.md'} target="_blank" rel="noopener noreferrer">{t('Read the contributing guide')}</a></div>
      </div></section>

      <section className="band" style={{ paddingTop: 0 }}><div className="wrap" style={{ maxWidth: 980 }}>
        <div className="perks">{PERKS.map(([i, h, p]) => <div className="card perk" key={h}><span className="pi">{i}</span><h3>{t(h)}</h3><p className="mute">{t(p)}</p></div>)}</div>

        <h2 style={{ margin: '42px 0 14px' }}>{t('How it works')}</h2>
        <div className="steps">{STEPS.map(([h, p], i) => <div key={h}><b>{i + 1}</b><h3>{t(h)}</h3><p className="mute" style={{ margin: '6px 0 0' }}>{t(p)}</p></div>)}</div>
        <p className="mute small" style={{ marginTop: 12 }}>{t('After your PR is merged, open a support ticket with your GitHub username and the PR link to activate lifetime Ultra.')} Questions: <a href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a></p>

        <h2 style={{ margin: '42px 0 14px' }}>{t('What we need help with')}</h2>
        <div className="wanted">{WANTED.map(([h, p]) => <div className="card" key={h}><b>{t(h)}</b><p className="mute small" style={{ margin: '4px 0 0' }}>{t(p)}</p></div>)}</div>

        <h2 style={{ margin: '42px 0 6px' }}>{t('Contributors')}</h2>
        <p className="mute" style={{ marginTop: 0 }}>{real.length ? t('The people who build TradeLogView. Thank you!') : t('Be one of the first names on this wall.')}</p>
        <div className="cwall">
          {real.map((p, i) => { const g = ghUser(p.github); return (
            <a key={'r' + i} className="card ccard" href={g ? `https://github.com/${g}` : undefined} target="_blank" rel="noopener noreferrer">
              {g ? <img src={`https://github.com/${g}.png?size=96`} alt="" width="48" height="48" loading="lazy" /> : <span className="cav">{initials(p.name)}</span>}
              <span><b>{p.name}</b><span className="crole">{p.role}</span><span className="mute small">{p.work}</span>{g && <span className="small cgh">@{g}</span>}</span>
              <span className="tag ok">Lifetime Ultra</span>
            </a>); })}
          {examples.map((p, i) => (
            <div key={'e' + i} className="card ccard example">
              <span className="cav">＋</span>
              <span><b>{t('Your name here')}</b><span className="crole">{p.role}</span><span className="mute small">{t('Example')}: {p.work}</span></span>
              <span className="tag">{t('Example')}</span>
            </div>))}
        </div>

        <h2 style={{ margin: '48px 0 14px' }}>{t('About the developer')}</h2>
        {!d.name ? <p className="mute">{t('Developer details coming soon.')}</p> :
          <div className="card devcard"><div className="dav" aria-hidden="true">{initials(d.name)}</div><div>
            <h3 style={{ margin: 0 }}>{d.name}</h3>{d.role && <p className="mute" style={{ margin: '4px 0 12px' }}>{d.role}</p>}
            {d.bio && <p style={{ whiteSpace: 'pre-line' }}>{d.bio}</p>}
            {links.length > 0 && <div className="chips">{links.map((x) => <a key={x[0]} className="chip" href={x[1]} target="_blank" rel="noopener noreferrer">{x[0]}</a>)}</div>}
            <p className="small" style={{ margin: '12px 0 0' }}>Email: <a href={'mailto:' + CONTACT_EMAIL}><b>{CONTACT_EMAIL}</b></a></p>
          </div></div>}
        <p className="mute small" style={{ marginTop: 22 }}>The code is source-available under the <Link href="/license">TradeLogView Community License</Link>: you can read it, run it locally to develop, and send pull requests, but please don’t host your own copy — there is one free, official site for everyone.</p>
      </div></section>
    </PublicShell>
  );
}
