'use client';
import Link from 'next/link';
import { PublicShell } from './public';
import { useApp } from '@/lib/store';
import { CONTACT_EMAIL } from '@/lib/plans';
import { LEGAL_UPDATED, Section, terms, privacy, license } from '@/lib/legal';

const DOCS = { terms: ['Terms and Conditions', terms], privacy: ['Privacy Policy', privacy], license: ['Copyright and License', license] } as const;

export function Legal({ doc }: { doc: keyof typeof DOCS }) {
  const { config } = useApp(); const c = config.cms;
  const ctx = { site: c.siteName || 'TradeLogView', owner: c.dev.name || `the ${c.siteName || 'TradeLogView'} team`, email: CONTACT_EMAIL };
  const [title, fn] = DOCS[doc]; const secs: Section[] = fn(ctx);
  return (<PublicShell><section className="band"><div className="wrap legal">
    <nav className="legalnav">{(Object.keys(DOCS) as (keyof typeof DOCS)[]).map((k) => <Link key={k} href={'/' + k} className={k === doc ? 'on' : ''}>{DOCS[k][0]}</Link>)}</nav>
    <h1>{title}</h1><p className="mute small">Last updated: {LEGAL_UPDATED}</p>
    {doc !== 'license' && <div className="legalsum"><b>In short:</b> {doc === 'terms'
      ? <>{ctx.site} is a journal, not a broker or adviser. Nothing here is financial advice, trading is risky, and you are responsible for your own decisions and data accuracy. Payments are manual and generally non-refundable. Bangladesh law applies.</>
      : <>We collect what you give us (account, trades, payments, tickets) plus security data such as your IP address. We use it to run and protect the Service, never sell it, and you can export or delete your data.</>}</div>}
    <ol className="legaltoc">{secs.map((s, i) => <li key={i}><a href={'#s' + i}>{s.h.replace(/^\d+\.\s*/, '')}</a></li>)}</ol>
    {secs.map((s, i) => <section key={i} id={'s' + i} className="legalsec"><h3>{s.h}</h3>{s.p.map((p, j) => <p key={j}>{p}</p>)}</section>)}
  </div></section></PublicShell>);
}
