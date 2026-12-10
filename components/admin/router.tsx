'use client';
// Which admin page to show for each address under /admin.
import { useAdmin } from './shell';
import { AdminBackup, AdminErrors, AdminRefs, PayEditor, PlansEditor, SiteEditor, UserLog } from './core';
import { AdminAi } from './adminai';
import { AdminAds } from '@/components/adminads';
import { AdminFeedback } from '@/components/adminfeedback';
import { AdminOverview } from '@/components/adminoverview';
import { Dashboard } from './dashboard';
import { Insights } from './insights';
import { UserDetail, UsersPage } from './users';
import { Coupons, Payments, Requests } from './billing';
import { SavedReplies, Tickets } from './support';
import { Campaigns, Notices } from './comms';
import { Audit, Security, SystemSettings, Team } from './system';
import { useRouter } from 'next/navigation';

export function AdminRouter({ slug }: { slug: string[] }) {
  const a = useAdmin(); const router = useRouter();
  const [s, id] = slug;
  switch (s) {
    case undefined: return <Dashboard />;
    case 'insights': return <Insights />;
    case 'traffic': return <AdminOverview users={a.users} reqs={a.reqs} me={a.me} go={(to) => router.push(to === 'req' ? '/admin/requests' : '/admin/users?f=' + (to === 'members' ? 'all' : to))} />;
    case 'users': return id ? <UserDetail uid={id} /> : <UsersPage />;
    case 'activity': return <UserLog users={a.users} onAct={a.act} me={a.me} />;
    case 'referrals': return <AdminRefs users={a.users} onAct={a.act} />;
    case 'requests': return <Requests />;
    case 'payments': return <Payments />;
    case 'coupons': return <Coupons />;
    case 'plans': return <PlansEditor config={a.config} onAct={a.act} />;
    case 'payment-settings': return <PayEditor config={a.config} onAct={a.act} />;
    case 'tickets': return <Tickets />;
    case 'feedback': return <AdminFeedback />;
    case 'replies': return <SavedReplies />;
    case 'campaigns': return <Campaigns />;
    case 'notices': return <Notices />;
    case 'content': return <SiteEditor config={a.config} onAct={a.act} />;
    case 'ads': return <AdminAds config={a.config} save={(c) => a.saveCfg(c, 'ads')} />;
    case 'ai': return <AdminAi config={a.config} save={(c) => a.saveCfg(c, 'AI settings')} />;
    case 'team': return <Team />;
    case 'audit': return <Audit />;
    case 'system': return <SystemSettings />;
    case 'security': return <Security />;
    case 'errors': return <AdminErrors />;
    case 'backup': return <AdminBackup users={a.users} config={a.config} />;
    default: return <div className="card"><h3 style={{ marginTop: 0 }}>Page not found</h3><p className="mute">This admin page does not exist.</p></div>;
  }
}
