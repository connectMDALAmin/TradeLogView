'use client';
import { useState } from 'react';
import Link from 'next/link';
import { FAQS, START_STEPS, TIPS } from '@/lib/guide';
import { CONTACT_EMAIL } from '@/lib/plans';
import { Ico } from '@/components/ui';
import { GetStarted, startTour, useG } from '@/components/guide';

export default function Help() {
  const g = useG(); const [q, setQ] = useState('');
  const m = (...s: string[]) => !q.trim() || s.some((x) => (x + ' ' + g(x)).toLowerCase().includes(q.trim().toLowerCase()));
  const faqs = FAQS.filter((f) => m(f[0], f[1])), terms = Object.values(TIPS).filter((x) => m(x[0], x[1]));
  return (<>
    <div className="card" style={{ marginBottom: 16 }}>
      <div className="helphero">
        <input type="search" placeholder={g('Search help')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={g('Search help')} />
        <button className="btn pri" onClick={startTour}><Ico k="playc" />{g('Take the tour')}</button>
        <Link className="btn" href="/app/support"><Ico k="help" />{g('Contact support')}</Link>
      </div>
    </div>
    {!q && <GetStarted force />}
    {!q && <div className="card" style={{ marginBottom: 16 }}><h3>{g('Getting started')}</h3>
      <div className="hsteps">{START_STEPS.map((s, n) => <Link key={s[0]} href={s[2]}><b className="n">{n + 1}</b><b>{g(s[0])}</b><span>{g(s[1])}</span></Link>)}</div>
    </div>}
    {faqs.length > 0 && <div className="card faq" style={{ marginBottom: 16 }}><h3>{g('Common questions')}</h3>
      {faqs.map((f) => <details key={f[0]} open={!!q}><summary>{g(f[0])}</summary><p>{g(f[1])}</p></details>)}
    </div>}
    {terms.length > 0 && <div className="card" style={{ marginBottom: 16 }}><h3>{g('What the numbers mean')}</h3>
      <div className="gloss">{terms.map((x) => <div key={x[0]}><b>{g(x[0])}</b><span>{g(x[1])}</span></div>)}</div>
    </div>}
    {q && !faqs.length && !terms.length && <div className="card" style={{ marginBottom: 16 }}><p className="empty">{g('No results. Try another word or contact support.')}</p></div>}
    <div className="card"><h3>{g('Still stuck?')}</h3><p className="mute" style={{ marginTop: 0 }}>{g('Open a support ticket and we will reply here, or email us.')}</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}><Link className="btn pri" href="/app/support">{g('Contact support')}</Link><a className="btn" href={'mailto:' + CONTACT_EMAIL}>{CONTACT_EMAIL}</a></div>
    </div>
  </>);
}
