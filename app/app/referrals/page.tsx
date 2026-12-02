'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { refLink, claimCode, counts, mask, refDaysOf } from '@/lib/referral';
import { daysText, refText } from '@/lib/plans';
import { useG } from '@/components/guide';
import { fdate } from '@/lib/format';
import { Ico, useToast } from '@/components/ui';

export default function Referrals() {
  const { profile, user, demo, refs, config } = useApp(); const { t } = useT(); const g = useG(); const T = (s: string) => refText(g(s), config);
  const I = daysText(config.ref.inviteDays), R = daysText(config.ref.rewardDays); const toast = useToast();
  const [copied, setCopied] = useState(false);
  const code = profile?.code || '';
  useEffect(() => { if (user && code) claimCode(code, user.uid); }, [user?.uid, code]); // eslint-disable-line
  if (!profile) return null;
  const link = demo ? refLink('DEMO-CODE') : refLink(code);
  const ips = [profile.signupIp, profile.lastIp].filter(Boolean) as string[];
  const ok = refs.filter((r) => counts(r, ips)), pending = refs.filter((r) => !r.qualifiedAt && !r.revoked);
  const bonus = profile.refBonusEnd && profile.refBonusEnd > Date.now() ? profile.refBonusEnd : 0;
  const msg = `I track all my trades with TradeLogView — a free trading journal. Join with my link and get ${I} of Pro free: ${link}`;
  const share: [string, string, string][] = [
    ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(msg)}`, '#25D366'],
    ['Telegram', `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(`Get ${I} of TradeLogView Pro free`)}`, '#2AABEE'],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`, '#1877F2'],
    ['X', `https://twitter.com/intent/tweet?text=${encodeURIComponent(msg)}`, '#111'],
    ['Email', `mailto:?subject=${encodeURIComponent(`${I} of TradeLogView Pro, free`)}&body=${encodeURIComponent(msg)}`, '#6b7a86'],
  ];
  const copy = () => navigator.clipboard.writeText(link).then(() => { setCopied(true); toast('Link copied'); setTimeout(() => setCopied(false), 2000); }, () => toast(link));
  const nativeShare = () => (navigator as any).share ? (navigator as any).share({ title: 'TradeLogView', text: msg, url: link }).catch(() => {}) : copy();
  const status = (r: typeof refs[number]) => r.revoked ? ['Not counted', 'bad'] : !r.qualifiedAt ? ['Joined · waiting for first trade', ''] : counts(r, ips) ? ['Successful · +' + daysText(refDaysOf(r)), 'ok'] : ['Not counted (same network)', 'bad'];
  return (<>
    <div className="refhero card">
      <div className="refglow" aria-hidden="true" />
      <span className="kick">🎁 {t('Refer & earn')}</span>
      <h2>{T('Give {i} of Pro. Get {r} of Pro.')}</h2>
      <p className="mute">{T('Friends who join with your link get {i} of Pro free. Every friend who starts using TradeLogView gives you another {r} of Pro — no limit.')}</p>
      <div className="reflink"><span className="code">{link}</span><button className="btn pri" onClick={copy}>{copied ? '✓ Copied' : t('Copy link')}</button></div>
      <div className="refshare">{share.map(([n, u, c]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer" style={{ '--sc': c } as any}>{n}</a>)}<button onClick={nativeShare}>More…</button></div>
      {demo && <p className="small mute" style={{ marginBottom: 0 }}>Demo: create an account to get your own link.</p>}
    </div>

    <div className="kpis k4" style={{ margin: '14px 0' }}>
      <div className="kpi"><span>Friends joined</span><b>{refs.length}</b><small>{pending.length} waiting for first trade</small></div>
      <div className="kpi"><span>Successful referrals</span><b className="pos">{ok.length}</b><small>Each one = +{R} of Pro</small></div>
      <div className="kpi"><span>Pro days earned</span><b>{ok.reduce((n, r) => n + refDaysOf(r), 0)}</b><small>from {ok.length} successful referral{ok.length === 1 ? '' : 's'}</small></div>
      <div className="kpi"><span>Referral Pro active until</span><b>{bonus ? fdate(bonus) : '—'}</b><small>{bonus ? Math.ceil((bonus - Date.now()) / 86400000) + ' days left' : 'Invite a friend to start'}</small></div>
    </div>

    <div className="row even">
      <div className="card"><h3>How it works</h3>
        <ol className="refsteps">
          <li><b>Share your link</b><span>Send it to trader friends, groups or your followers.</span></li>
          <li><b>Your friend gets {I} of Pro</b><span>They sign up with your link and get Pro free for {I}.</span></li>
          <li><b>You get +{R} of Pro</b><span>When they import or add their first trade, you get {R} of Pro. It stacks with every friend.</span></li>
        </ol>
      </div>
      <div className="card"><h3>Your referrals</h3>
        {refs.length ? <div className="tlist">{refs.map((r) => { const [s, c] = status(r); return (
          <div key={r.id} className="trow" style={{ cursor: 'default' }}><span className="av" style={{ width: 32, height: 32, fontSize: 12 }}>{(r.refereeName || 'T')[0].toUpperCase()}</span>
            <span className="tsub"><b>{mask(r.refereeName)}</b><span className="mute small">Joined {fdate(r.at)}{r.country ? ' · ' + r.country : ''}</span></span><span className={'tag ' + c}>{s}</span></div>); })}</div>
          : <p className="empty">No referrals yet. Share your link to get started.</p>}
      </div>
    </div>
    <p className="mute small" style={{ marginTop: 14 }}>Rules: a referral counts once per new account, when the friend adds their first trade. Sign-ups from your own device or network, duplicate or fake accounts are not counted, and we may remove rewards gained by abuse. Referral months give Pro and are added after any plan you already paid for. See the <a href="/terms#s5">Terms</a>.</p>
  </>);
}
