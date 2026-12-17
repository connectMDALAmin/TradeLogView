'use client';
import { ensureAppCheck, resetAppCheckAndReload } from '@/lib/firebase';
if (typeof window !== 'undefined') ensureAppCheck();
import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useApp, Range } from '@/lib/store';
import { LangSelect, useT } from '@/lib/i18n';
import { access, planOf, VIA } from '@/lib/plans';
import { fdate, initials } from '@/lib/format';
import { Ico, LogoMark, Wordmark, Modal } from '@/components/ui';
import { NewTradeModal } from '@/components/trades';
import { ThemeToggle } from '@/components/theme';
import { ProfileSlot } from '@/components/slot';
import { useTickets } from '@/lib/tickets';
import { LoadingTip, Tour, startTour, useG } from '@/components/guide';
import { needsVerify } from '@/lib/verify';
import { VerifyEmail } from '@/components/verify';
import { AskAI } from '@/components/askai';
import { AgentRunner } from '@/components/agents';
import { Avatar } from '@/components/avatar';
import { useMe } from '@/lib/me';
import { isStaff } from '@/lib/roles';
import { featureOfPath, featureOn } from '@/lib/features';
import { NoticeBell } from '@/components/noticebell';

// Sidebar: the work. Personal things (profile, plan, help, tickets) live in the profile menu only.
const NAV_GROUPS: [string, [string, string, string][]][] = [
  ['Journal', [['/app', 'Dashboard', 'dash'], ['/app/trades', 'Trades', 'trades'], ['/app/journal', 'Journal', 'journal'], ['/app/calendar', 'Calendar', 'cal'], ['/app/reports', 'Reports', 'reports'], ['/app/import', 'Import', 'import']]],
  ['Improve', [['/app/progress', 'Progress tracker', 'target'], ['/app/ai', 'AI coach', 'spark'], ['/app/copilot', 'AI Copilot', 'activity'], ['/app/playbooks', 'Playbooks', 'play'], ['/app/backtest', 'Backtesting', 'flask']]],
  ['Grow', [['/app/share', 'Share & mentors', 'users'], ['/app/referrals', 'Refer & earn', 'gift']]],
];
const TITLES: Record<string, string> = { '/app': 'Dashboard', '/app/trades': 'Trades', '/app/journal': 'Journal', '/app/reports': 'Reports', '/app/calendar': 'P&L calendar', '/app/progress': 'Progress tracker', '/app/playbooks': 'Playbooks', '/app/import': 'Import trades', '/app/billing': 'Plan & access', '/app/account': 'Profile & settings', '/app/support': 'Support tickets', '/app/help': 'Help center', '/app/referrals': 'Refer & earn', '/app/share': 'Share & mentors', '/app/ai': 'AI coach', '/app/copilot': 'AI Copilot', '/app/backtest': 'Backtesting', '/app/admin': 'Admin' };
const SOON: [string, string][] = [];
const NOFILTER = ['/app/backtest', '/app/copilot', '/app/progress', '/app/help', '/app/trades/', '/app/playbooks', '/app/support', '/app/referrals', '/app/share', '/app/ai', '/app/import', '/app/billing', '/app/account', '/app/admin'];
const OPEN_WHEN_LOCKED = ['/app/help', '/app/billing', '/app/account', '/app/support', '/app/referrals'];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { ready, user, demo, profile, profileErr, refsReady, config, logout, range, setRange, acct, setAcct, imports, custom, setCustom } = useApp();
  const { t } = useT(); const g = useG(); const path = usePathname() || '/app'; const router = useRouter();
  const [drawer, setDrawer] = useState(false); const [verifiedNow, setVerifiedNow] = useState(false); const [collapsed, setCollapsedS] = useState(false);
  useEffect(() => { try { setCollapsedS(localStorage.getItem('tlv.nav') === 'mini'); } catch {} }, []);
  const setCollapsed = (v: boolean) => { setCollapsedS(v); try { localStorage.setItem('tlv.nav', v ? 'mini' : 'full'); } catch {} }; const [add, setAdd] = useState(false); const [manual, setManual] = useState(false);
  const signed = !!(user || demo), isAdmin = profile?.role === 'admin', staff = isStaff(profile), a = access(profile);
  // In the app everyone sees their own tickets; staff handle everyone’s in the admin panel.
  const { list: tix } = useTickets(demo ? null : user?.uid, false);
  const unread = tix.filter((x) => x.unreadUser).length;

  useEffect(() => { if (ready && !signed) router.replace('/login'); }, [ready, signed, router]);
  useEffect(() => { setDrawer(false); }, [path]);
  useEffect(() => {
    if (!profile || (!demo && !refsReady)) return;
    if (path.startsWith('/app/admin') && !isAdmin) router.replace('/app');
    else if (!a.active && !OPEN_WHEN_LOCKED.includes(path) && !path.startsWith('/app/admin')) router.replace('/app/billing');
  }, [profile, refsReady, demo, path, isAdmin, a.active, router]);

  if (user && !profile && profileErr) return (<div className="lscreen"><div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: '28px 24px' }}><h2 style={{ marginTop: 0 }}>Couldn’t set up your account</h2><p className="mute">Check that your device’s date and time are correct and turn off any ad blocker for this site, then try again.</p><div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}><button className="btn pri" onClick={() => resetAppCheckAndReload()}>Try again</button><button className="btn" onClick={async () => { await logout(); router.push('/login'); }}>Log out</button></div></div></div>);
  if (!ready || !signed || !profile) return <LoadingTip />;
  if (!demo && !verifiedNow && needsVerify(user, profile)) return <VerifyEmail user={user!} onVerified={() => setVerifiedNow(true)} onLogout={async () => { await logout(); router.push('/signup'); }} />;

  const plan = planOf(config, profile);
  const label = isAdmin ? 'Admin' : a.active ? (a.via === 'free' ? `${plan.name} · Free forever` : `${plan.name} · ${VIA[a.via]} · ${Math.ceil(a.left)}d left`) : 'Access ended';
  const link = (n: [string, string, string]) => <Link key={n[0]} href={n[0]} className={'nitem' + (path === n[0] ? ' on' : '')} title={g(n[1])} data-tour={n[0]}><Ico k={n[2]} /><span className="lbl">{g(n[1])}</span>{n[0] === '/app/referrals' && <i className="badge newb">+{config.ref.rewardDays}d</i>}{n[0] === '/app/copilot' && <i className="badge newb">New</i>}{n[0] === '/app/support' && unread > 0 && !isAdmin && <i className="nbadge">{unread}</i>}</Link>;
  const li = imports.find((x) => !x.undone);
  const notice = (() => {
    if (isAdmin || demo) return null;
    const s = profile.sub;
    if (a.active && (a.via === 'invite' || a.via === 'referral')) return <div className="trialbar"><Ico k="gift" /><span><b>{a.via === 'invite' ? 'Invite bonus' : 'Referral reward'}: Pro free for {Math.ceil(a.left)} more day{Math.ceil(a.left) === 1 ? '' : 's'}.</b> Invite friends to earn more Pro days.</span><Link className="btn sm pri" href="/app/referrals">Refer & earn</Link></div>;
    if (a.active && a.via === 'trial') return <div className="trialbar"><Ico k="spark" /><span><b>Free trial: {Math.ceil(a.left)} day{Math.ceil(a.left) === 1 ? '' : 's'} left.</b> Get Pro by paying, through our IB partner, or free by <Link href="/app/referrals">inviting friends</Link>.</span><Link className="btn sm pri" href="/app/billing">{t('Get Pro')}</Link></div>;
    if (a.active && a.via === 'ib') { const need = plan.ibLots || 0; if (need && (s.lots || 0) < need && a.left <= 7) return <div className="trialbar warn"><Ico k="sync" /><span><b>{(need - (s.lots || 0)).toFixed(2)} more lots needed</b> before {fdate(s.endMs)} to renew {plan.name} for free.</span><Link className="btn sm" href="/app/billing">Details</Link></div>; }
    return null;
  })();
  const title = TITLES[path] || (path.startsWith('/app/admin') ? 'Admin' : path.startsWith('/app/trades/') ? 'Trade view' : '');

  // Backtesting is a full-screen workspace with its own toolbars.
  // Maintenance mode: members see a notice; staff and the demo still get in.
  if (config.maint?.on && !staff && !demo) return (<div className="lscreen"><div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: '28px 24px' }}><LogoMark size={40} /><h2>We’ll be right back</h2><p className="mute">{config.maint.msg}</p><button className="btn" onClick={async () => { await logout(); router.push('/'); }}>Log out</button></div></div>);
  const feat = featureOfPath(path), off = feat && !featureOn(config, profile, feat);
  const page = off ? <div className="card" style={{ maxWidth: 520 }}><h3 style={{ marginTop: 0 }}>Not available right now</h3><p className="mute">This part of TradeLogView is turned off for your account at the moment. Please check back later or contact support.</p><Link className="btn" href="/app">Back to the dashboard</Link></div> : children;
  // The AI Copilot is a full-screen workspace too, with its own header.
  if (path === '/app/copilot' && !off) return (<div className="app bare">{children}<AgentRunner /></div>);
  if (path === '/app/backtest' && !off) return (<div className="app bare"><ProfileSlot.Provider value={<div className="topright"><NoticeBell /><HelpMenu unread={unread} /><ProfileMenu unread={unread} profile={profile} label={demo ? 'Demo · nothing is saved' : label} onLogout={async () => { await logout(); router.push('/'); }} /></div>}>{children}</ProfileSlot.Provider><AgentRunner /></div>);

  return (
    <div className={'app v2 ' + (drawer ? 'dopen ' : '') + (collapsed ? 'navmini' : '')}>
      <aside className={'side nav2' + (collapsed ? ' mini' : '')} onClick={(e) => { if (window.matchMedia('(max-width: 900px)').matches && (e.target as Element | null)?.closest?.('a,.nadd')) setDrawer(false); }}>
        <div className="nhead">
          <Link className="nlogo" href="/" title={config.cms.siteName}><LogoMark size={28} /><span className="lbl"><Wordmark name={config.cms.siteName} /></span></Link>
          <button className="nclose" onClick={() => setDrawer(false)} aria-label="Close menu"><Ico k="close" /></button>
        </div>
        <button className="nadd" onClick={() => setAdd(true)} title={t('+ Add trade')}><Ico k="plus" /><span className="lbl">{t('+ Add trade').replace(/^\+\s*/, '')}</span></button>
        {NAV_GROUPS.map(([g, items]) => { const vis = items.filter((n) => { const f = featureOfPath(n[0]); return !f || featureOn(config, profile, f); }); return vis.length ? <Fragment key={g}><div className="sec">{t(g)}</div>{vis.map(link)}</Fragment> : null; })}
        {staff && <><div className="sec">Admin</div><Link href="/admin" className="nitem" title="Admin panel"><Ico k="admin" /><span className="lbl">Admin panel</span></Link></>}
      </aside>
      <button className="nedge" onClick={() => setCollapsed(!collapsed)} aria-label={collapsed ? 'Show menu' : 'Hide menu'} title={collapsed ? 'Show menu' : 'Hide menu'}><Ico k="chev" /></button>
      <div className="scrim" onClick={() => setDrawer(false)} />
      <header className="mtop"><button className="btn bell" onClick={() => setDrawer(true)} aria-label="Open menu"><Ico k="menu" /></button><Link className="logo" href="/"><LogoMark /><Wordmark name={config.cms.siteName} /></Link><span style={{ flex: 1 }} /><NoticeBell /><HelpMenu unread={unread} /><ThemeToggle /><ProfileMenu unread={unread} profile={profile} label={demo ? 'Demo · nothing is saved' : label} onLogout={async () => { await logout(); router.push('/'); }} /></header>
      <main className="main">
        <div className="top">
          <div className="ttl"><h1>{g(title)}</h1>{li && !NOFILTER.includes(path) && <p className="mute small" style={{ margin: '4px 0 0' }}>Last import: {fdate(li.at)} · <Link href="/app/import">Import more</Link></p>}</div>
          <div className="tctl">
          {!NOFILTER.some((p) => path.startsWith(p)) && <>
            <select value={range} onChange={(e) => setRange(e.target.value as Range)} aria-label="Date range">{[['all', 'All time'], ['1', 'Last 1 day'], ['3', 'Last 3 days'], ['7', 'Last 7 days'], ['30', 'Last 30 days'], ['90', 'Last 90 days'], ['ytd', 'Year to date'], ['custom', 'Custom range…']].map((o) => <option key={o[0]} value={o[0]}>{t(o[1])}</option>)}</select>
            {range === 'custom' && <span className="crange"><input type="date" value={custom.from} max={custom.to || undefined} onChange={(e) => setCustom({ ...custom, from: e.target.value })} aria-label="From date" /><span className="mute">–</span><input type="date" value={custom.to} min={custom.from || undefined} onChange={(e) => setCustom({ ...custom, to: e.target.value })} aria-label="To date" /></span>}
            <select value={acct} onChange={(e) => setAcct(e.target.value)} aria-label="Account"><option value="all">{t('All accounts')}</option>{(profile.accounts || []).map((x) => <option key={x}>{x}</option>)}</select>
          </>}
          </div>
          <div className="topright"><NoticeBell /><HelpMenu unread={unread} /><ThemeToggle /><ProfileMenu unread={unread} profile={profile} label={demo ? 'Demo · nothing is saved' : label} onLogout={async () => { await logout(); router.push('/'); }} /></div>
        </div>
        {demo && <div className="trialbar"><Ico k="spark" /><span><b>You are in the demo.</b> Sample data only; nothing is saved. Create a free account to import your own trades.</span><Link className="btn sm pri" href="/signup" onClick={() => logout()}>{t('Get started')}</Link></div>}
        {notice}
        <div id="page">{page}</div>
        <AskAI />
        <AgentRunner />
      </main>
      <nav className="mbot" aria-label="Main">
        {[['/app', 'Home', 'dash'], ['/app/trades', 'Trades', 'trades'], ['/app/calendar', 'Calendar', 'cal'], ['/app/journal', 'Journal', 'journal']].map((x) => <Link key={x[0]} href={x[0]} className={path === x[0] ? 'on' : ''} data-tour={x[0]}><Ico k={x[2]} /><span>{t(x[1])}</span></Link>)}
        <a href="#" onClick={(e) => { e.preventDefault(); setDrawer(true); }}><Ico k="menu" /><span>{t('More')}</span></a>
      </nav>
      <Modal open={add} onClose={() => setAdd(false)} title="Add trades">
        <div style={{ display: 'grid', gap: 10 }}>
          <button className="btn pri lg" onClick={() => { setAdd(false); router.push('/app/import'); }}><Ico k="import" /> Import a broker CSV</button>
          <button className="btn lg" onClick={() => { setAdd(false); setManual(true); }}>Add one trade by hand</button>
        </div>
        <p className="mute small">Direct broker sync is on the roadmap.</p>
      </Modal>
      <NewTradeModal open={manual} onClose={() => setManual(false)} />
      <Tour />
    </div>
  );
}

/** Help button beside the theme switch: help center, support tickets and the tour. */
function HelpMenu({ unread = 0 }: { unread?: number }) {
  const [open, setOpen] = useState(false); const g = useG();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.hmenu')) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const go = () => setOpen(false);
  return (
    <div className="pmenu hmenu">
      <button className="hbtn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Help" title="Help">?{unread > 0 && <i className="pdot" aria-label={`${unread} unread ticket replies`} />}</button>
      {open && <div className="pdrop hdrop" role="menu">
        <div className="psec">{g('Help')}</div>
        <Link href="/app/help" role="menuitem" onClick={go}><Ico k="book" />{g('Help center')}</Link>
        <Link href="/app/support" role="menuitem" onClick={go}><Ico k="ticket" />{g('Support tickets')}{unread > 0 && <i className="nbadge">{unread}</i>}</Link>
        <button role="menuitem" onClick={() => { go(); startTour(); }}><Ico k="playc" />{g('Take the tour')}</button>
      </div>}
    </div>
  );
}

function ProfileMenu({ profile, label, onLogout }: { profile: { name: string; email: string; role: string }; label: string; onLogout: () => void; unread?: number }) {
  const [open, setOpen] = useState(false); const { t } = useT(); const g = useG(); const { me } = useMe();
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!(e.target as Element | null)?.closest?.('.pmenu')) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const go = () => setOpen(false);
  return (
    <div className="pmenu">
      <button className="pbtn" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} title={profile.name}>
        <Avatar name={profile.name} photo={me.photo} /><Ico k="chevd" />
      </button>
      {open && <div className="pdrop" role="menu">
        <Link href="/app/account" className="phead" onClick={go}><Avatar name={profile.name} photo={me.photo} lg /><span className="ptxt"><b>{profile.name}</b><span>{profile.email}</span><span className="pplan">{label}</span></span><span className="pedit">{t('Edit')}</span></Link>
        <div className="psec">{t('Account')}</div>
        <Link href="/app/account" role="menuitem" onClick={go}><Ico k="user" />{t('Profile & settings')}</Link>
        <Link href="/app/billing" role="menuitem" onClick={go}><Ico k="card" />{t('Plan & billing')}</Link>
        {['admin', 'moderator', 'viewer'].includes(profile.role) && <Link href="/admin" role="menuitem" onClick={go}><Ico k="admin" />Admin panel</Link>}
        <div className="psep" />
        <div className="plang"><Ico k="globe" /><LangSelect /></div>
        <Link href="/" role="menuitem" onClick={go}><Ico k="dash" />{t('Back to website')}</Link>
        <button role="menuitem" className="pout" onClick={() => { go(); onLogout(); }}><Ico k="out" />{t('Log out')}</button>
      </div>}
    </div>
  );
}
