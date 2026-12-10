'use client';
// The admin panel: a separate area (/admin) with its own sidebar, top bar and shared data.
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDocs, limit, orderBy, query, setDoc } from 'firebase/firestore';
import { db, ensureAppCheck } from '@/lib/firebase';
import { clean, useApp } from '@/lib/store';
import type { Profile, SiteConfig } from '@/lib/plans';
import { can, isStaff, Perm, Role, ROLE_NAME, roleOf } from '@/lib/roles';
import { logAdmin } from '@/lib/adminlog';
import { useTickets } from '@/lib/tickets';
import { Ico, LogoMark, useToast } from '@/components/ui';
import { ThemeToggle } from '@/components/theme';
import { Avatar } from '@/components/avatar';
import { useMe } from '@/lib/me';
import type { Req } from './core';

if (typeof window !== 'undefined') ensureAppCheck();

type Ctx = {
  users: Profile[]; reqs: Req[]; loaded: boolean; err: string; reload: () => Promise<void>;
  act: (fn: () => Promise<void>, msg: string, target?: { uid?: string; name?: string }) => Promise<void>;
  saveCfg: (c: SiteConfig, what: string) => Promise<void>;
  me: string; uid: string; role: Role; can: (p: Perm) => boolean; config: SiteConfig;
  tickets: ReturnType<typeof useTickets>['list'];
};
const AdminCtx = createContext<Ctx | null>(null);
export const useAdmin = () => useContext(AdminCtx) as Ctx;

/** Sidebar: [path, label, icon, permission needed, badge key] */
type Item = [string, string, string, Perm, ('req' | 'tix' | '')?];
export const NAV: [string, Item[]][] = [
  ['Overview', [['/admin', 'Dashboard', 'dash', 'view'], ['/admin/insights', 'Insights', 'chart', 'view'], ['/admin/traffic', 'Traffic', 'globe', 'view']]],
  ['Users', [['/admin/users', 'Users', 'users', 'view'], ['/admin/activity', 'Logins & activity', 'activity', 'view'], ['/admin/referrals', 'Referrals', 'gift', 'view']]],
  ['Billing', [['/admin/requests', 'Requests', 'card', 'view', 'req'], ['/admin/payments', 'Payment history', 'money', 'view'], ['/admin/coupons', 'Coupons', 'tag', 'billing'], ['/admin/plans', 'Plans', 'target', 'billing'], ['/admin/payment-settings', 'Payment & IB settings', 'cfg', 'billing']]],
  ['Support', [['/admin/tickets', 'Tickets', 'ticket', 'view', 'tix'], ['/admin/feedback', 'Feedback', 'help', 'view'], ['/admin/replies', 'Saved replies', 'reply', 'support']]],
  ['Messages', [['/admin/campaigns', 'Email campaigns', 'mail', 'mail.campaign'], ['/admin/notices', 'In-app notices', 'megaphone', 'content']]],
  ['Content', [['/admin/content', 'Site content', 'cms', 'content'], ['/admin/ads', 'Ads', 'blog', 'content'], ['/admin/ai', 'AI settings', 'spark', 'content']]],
  ['System', [['/admin/team', 'Team & roles', 'admin', 'view'], ['/admin/audit', 'Audit log', 'log', 'team'], ['/admin/system', 'Features & maintenance', 'toggle', 'system'], ['/admin/security', 'Security', 'shield', 'view'], ['/admin/errors', 'Errors', 'alert', 'view'], ['/admin/backup', 'Backup', 'db', 'system']]],
];
export const titleOf = (path: string) => { for (const [, items] of NAV) for (const it of items) if (it[0] === path) return it[1]; return path.startsWith('/admin/users/') ? 'User' : 'Admin'; };
export const permOf = (path: string): Perm => { for (const [, items] of NAV) for (const it of items) if (it[0] === path) return it[3]; return 'view'; };

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { ready, user, profile, config, logout, demo } = useApp(); const router = useRouter(); const path = usePathname() || '/admin'; const toast = useToast();
  const [users, setUsers] = useState<Profile[]>([]), [reqs, setReqs] = useState<Req[]>([]), [loaded, setLoaded] = useState(false), [err, setErr] = useState('');
  const [drawer, setDrawer] = useState(false), [q, setQ] = useState(''), [bell, setBell] = useState(false);
  const staff = !demo && isStaff(profile);
  const { list: tickets } = useTickets(staff ? user?.uid : null, true);
  const { me: myMe } = useMe();

  const reload = useCallback(async () => {
    if (!staff) return;
    try {
      const [us, rs] = await Promise.all([getDocs(collection(db, 'users')), getDocs(query(collection(db, 'requests'), orderBy('at', 'desc'), limit(500)))]);
      const u: Profile[] = []; us.forEach((d) => u.push({ ...(d.data() as Profile), uid: d.id })); setUsers(u.sort((a, b) => (b.createdMs || 0) - (a.createdMs || 0)));
      const r: Req[] = []; rs.forEach((d) => r.push({ ...(d.data() as Req), id: d.id })); setReqs(r); setErr('');
    } catch (e: any) { setErr('Could not load admin data: ' + (e?.code || e?.message || e) + '. If you were just given a staff role, the latest Firestore rules must be published.'); }
    setLoaded(true);
  }, [staff]);
  useEffect(() => { reload(); }, [reload]);
  useEffect(() => { if (ready && !user && !demo) router.replace('/login'); }, [ready, user, demo, router]);
  useEffect(() => { setDrawer(false); setBell(false); }, [path]);

  const me = profile?.name || 'Admin', role = roleOf(profile);
  const ctx = useMemo<Ctx>(() => ({
    users, reqs, loaded, err, reload, me, uid: profile?.uid || '', role, can: (p) => can(profile, p), config, tickets,
    act: async (fn, msg, target) => { try { await fn(); toast(msg); logAdmin(me, msg, target); await reload(); } catch (e: any) { toast('Failed: ' + (e?.message || e)); } },
    saveCfg: async (c, what) => { await setDoc(doc(db, 'config', 'site'), clean(c)); logAdmin(me, 'Saved ' + what); },
  }), [users, reqs, loaded, err, reload, me, role, profile, config, tickets, toast]);

  if (!ready || (user && !profile)) return <div className="adm-load"><span className="spin" /></div>;
  if (!staff) return (<div className="adm-load"><div className="card" style={{ maxWidth: 420, textAlign: 'center' }}>
    <h2 style={{ marginTop: 0 }}>Staff only</h2><p className="mute">{demo ? 'The admin panel does not work in the demo.' : 'Your account does not have access to the admin panel.'}</p>
    <Link className="btn pri" href="/app">Back to the app</Link></div></div>);

  const pend = reqs.filter((r) => r.status === 'pending').length, tix = tickets.filter((t) => t.unreadAdmin).length;
  const badge = (k?: string) => (k === 'req' ? pend : k === 'tix' ? tix : 0);
  const Q = q.trim().toLowerCase(), hits = Q.length > 1 ? users.filter((u) => (u.name + ' ' + u.email).toLowerCase().includes(Q)).slice(0, 7) : [];
  const alerts = [
    pend && { t: `${pend} payment or IB request${pend > 1 ? 's' : ''} waiting`, h: '/admin/requests', i: 'card' },
    tix && { t: `${tix} ticket${tix > 1 ? 's' : ''} need a reply`, h: '/admin/tickets', i: 'ticket' },
  ].filter(Boolean) as { t: string; h: string; i: string }[];
  const allowed = can(profile, permOf(path.startsWith('/admin/users/') ? '/admin/users' : path));

  return (<AdminCtx.Provider value={ctx}>
    <div className={'adm' + (drawer ? ' open' : '')}>
      <aside className="adm-side">
        <Link href="/admin" className="adm-brand"><LogoMark size={30} /><span><b>TradeLog<i>View</i></b><small>Admin panel</small></span></Link>
        <nav aria-label="Admin">
          {NAV.map(([g, items]) => { const vis = items.filter((it) => can(profile, it[3])); return vis.length ? <div key={g} className="adm-grp"><div className="adm-sec">{g}</div>
            {vis.map(([h, l, i, , b]) => { const on = h === '/admin' ? path === h : path === h || path.startsWith(h + '/'); const n = badge(b); return <Link key={h} href={h} className={'adm-item' + (on ? ' on' : '')}><Ico k={i} /><span>{l}</span>{n > 0 && <em>{n}</em>}</Link>; })}</div> : null; })}
        </nav>
        <div className="adm-foot"><Link href="/app" className="adm-item"><Ico k="chev" /><span>Back to the app</span></Link>
          <button className="adm-item" onClick={async () => { await logout(); router.push('/'); }}><Ico k="out" /><span>Log out</span></button></div>
      </aside>
      <div className="adm-scrim" onClick={() => setDrawer(false)} />
      <div className="adm-main">
        <header className="adm-top">
          <button className="adm-burger" onClick={() => setDrawer(true)} aria-label="Open menu"><Ico k="menu" /></button>
          <h1>{titleOf(path)}</h1>
          <div className="adm-search"><Ico k="search" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search users by name or email" aria-label="Search users" onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { router.push('/admin/users/' + hits[0].uid); setQ(''); } }} />
            {hits.length > 0 && <div className="adm-hits">{hits.map((u) => <Link key={u.uid} href={'/admin/users/' + u.uid} onClick={() => setQ('')}><Avatar name={u.name} /><span><b>{u.name}</b><small>{u.email}</small></span></Link>)}</div>}</div>
          <span className="adm-date"><Ico k="cal" />{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          <div className="adm-bellw"><button className="adm-ib" onClick={() => setBell(!bell)} aria-label="Alerts"><Ico k="bell" />{alerts.length > 0 && <em>{pend + tix}</em>}</button>
            {bell && <div className="adm-pop">{alerts.length ? alerts.map((a) => <Link key={a.h} href={a.h}><Ico k={a.i} />{a.t}</Link>) : <p className="mute small" style={{ margin: 8 }}>Nothing waiting. All clear.</p>}</div>}</div>
          <ThemeToggle />
          <div className="adm-me"><Avatar name={me} photo={myMe.photo} /><span><b>{me}</b><small>{ROLE_NAME[role]}</small></span></div>
        </header>
        <main className="adm-body">
          {err && <div className="trialbar warn" style={{ marginBottom: 14 }}><span>{err}</span></div>}
          {allowed ? children : <div className="card"><h3 style={{ marginTop: 0 }}>No access</h3><p className="mute">Your role ({ROLE_NAME[role]}) cannot open this page. Ask an admin if you need it.</p></div>}
        </main>
      </div>
    </div>
  </AdminCtx.Provider>);
}
