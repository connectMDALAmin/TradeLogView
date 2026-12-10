'use client';
// Admin → System: team and roles, audit log, feature switches and maintenance, security.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { collection, doc, getDocs, limit, orderBy, query, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { fdt } from '@/lib/format';
import { logAccess } from '@/lib/history';
import { AdminLog } from '@/lib/adminlog';
import { FEATURES, FeatureMode, MODE_NAME } from '@/lib/features';
import { isStaff, Role, ROLE_DESC, ROLE_NAME, roleOf } from '@/lib/roles';
import { ipBlocked } from '@/lib/security';
import { Avatar } from '@/components/avatar';
import { useAdmin } from './shell';

export function Team() {
  const a = useAdmin(); const [email, setEmail] = useState(''), [role, setRole] = useState<Role>('moderator');
  const team = a.users.filter((u) => isStaff(u)), admins = team.filter((u) => u.role === 'admin').length, edit = a.can('team');
  const setR = (uid: string, r: Role) => {
    const u = a.users.find((x) => x.uid === uid); if (!u) return;
    if (u.role === 'admin' && r !== 'admin' && admins <= 1) { alert('There must always be at least one admin.'); return; }
    if (!confirm(r === 'user' ? `Remove ${u.name} from the team? They become a normal member.` : `Make ${u.name} a ${ROLE_NAME[r]}?\n\n${ROLE_DESC[r]}`)) return;
    a.act(async () => { await updateDoc(doc(db, 'users', uid), { role: r }); await logAccess({ userId: uid, userEmail: u.email, action: 'role', reason: `Role changed to ${ROLE_NAME[r]}`, by: a.me, at: Date.now() }); }, `${u.name} is now ${ROLE_NAME[r]}`, { uid, name: u.name });
  };
  const add = (e: React.FormEvent) => { e.preventDefault(); const u = a.users.find((x) => x.email.toLowerCase() === email.trim().toLowerCase()); if (!u) { alert('No account with that email. They must sign up first.'); return; } setR(u.uid, role); setEmail(''); };
  return (<>
    <div className="arolegrid">{(['admin', 'moderator', 'viewer'] as Role[]).map((r) => <div key={r} className={'card arole ' + r}><b>{ROLE_NAME[r]}</b><p className="mute small">{ROLE_DESC[r]}</p><span className="tag">{team.filter((u) => roleOf(u) === r).length} people</span></div>)}</div>
    {edit && <form className="card" onSubmit={add} style={{ marginBottom: 14 }}><h3>Add a team member<span className="mute small">They must already have a TradeLogView account</span></h3>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="their@email.com" style={{ flex: '1 1 240px' }} required />
        <select value={role} onChange={(e) => setRole(e.target.value as Role)} style={{ width: 'auto' }}><option value="moderator">Moderator</option><option value="viewer">Viewer</option><option value="admin">Admin</option></select><button className="btn pri">Add</button></div></form>}
    <div className="card"><h3>Team</h3>
      <div className="alist">{team.map((u) => <div key={u.uid} className="arow"><Avatar name={u.name} /><span><b>{u.name}{u.uid === a.uid ? ' (you)' : ''}</b><small className="mute">{u.email}</small></span>
        {edit && u.uid !== a.uid ? <select value={roleOf(u)} onChange={(e) => setR(u.uid, e.target.value as Role)} style={{ width: 'auto' }}>{(['admin', 'moderator', 'viewer', 'user'] as Role[]).map((r) => <option key={r} value={r}>{r === 'user' ? 'Remove from team' : ROLE_NAME[r]}</option>)}</select> : <span className="tag ok">{ROLE_NAME[roleOf(u)]}</span>}</div>)}</div>
      <p className="mute small" style={{ marginBottom: 0 }}>Give people only the role they need. Changes are recorded in the audit log.</p>
    </div>
  </>);
}

export function Audit() {
  const [list, setList] = useState<AdminLog[] | null>(null), [q, setQ] = useState(''), [err, setErr] = useState('');
  useEffect(() => { getDocs(query(collection(db, 'adminLog'), orderBy('at', 'desc'), limit(500))).then((s) => setList(s.docs.map((d) => ({ ...(d.data() as AdminLog), id: d.id })))).catch((e) => { setErr(e?.code || e?.message); setList([]); }); }, []);
  const Q = q.trim().toLowerCase(), shown = (list || []).filter((l) => !Q || [l.byName, l.action, l.targetName, l.detail].join(' ').toLowerCase().includes(Q));
  return (<div className="card"><h3>Audit log<span className="mute small">Every change made by the team, newest first</span></h3>
    {err && <p className="small neg">Could not load: {err}. The latest Firestore rules must be published.</p>}
    <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search person, action or member" style={{ marginBottom: 12 }} />
    {!list ? <p className="mute">Loading…</p> : shown.length ? <div className="scroll"><table className="stack"><thead><tr><th>When</th><th>Who</th><th>What</th><th>Member</th></tr></thead><tbody>
      {shown.map((l) => <tr key={l.id}><td data-l="When">{fdt(l.at)}</td><td data-l="Who"><b>{l.byName}</b></td><td data-l="What">{l.action}{l.detail ? <><br /><span className="mute small">{l.detail}</span></> : null}</td><td data-l="Member">{l.target ? <Link href={'/admin/users/' + l.target}>{l.targetName || 'Open'}</Link> : '—'}</td></tr>)}
    </tbody></table></div> : <p className="empty">Nothing recorded yet. From now on, every change in the admin panel is listed here.</p>}
  </div>);
}

export function SystemSettings() {
  const a = useAdmin(); const [maint, setMaint] = useState(a.config.maint), [feat, setFeat] = useState(a.config.features || {}), [signup, setSignup] = useState(a.config.allowSignup);
  useEffect(() => { setMaint(a.config.maint); setFeat(a.config.features || {}); setSignup(a.config.allowSignup); }, [a.config]);
  const save = (e: React.FormEvent) => { e.preventDefault(); a.act(() => a.saveCfg({ ...a.config, maint, features: feat, allowSignup: signup }, 'features and maintenance'), 'Settings saved'); };
  return (<form onSubmit={save}>
    <div className="agrid2">
      <div className={'card' + (maint.on ? ' amaint' : '')}><h3>Maintenance mode</h3>
        <div className="chk"><input type="checkbox" id="mt" checked={maint.on} onChange={(e) => setMaint({ ...maint, on: e.target.checked })} /><label htmlFor="mt"><b>Turn on maintenance mode</b></label></div>
        <p className="mute small">Members see the message below instead of the app. The team and the public website keep working.</p>
        <label className="f">Message for members<textarea rows={3} value={maint.msg} onChange={(e) => setMaint({ ...maint, msg: e.target.value })} maxLength={300} /></label>
        <div className="chk"><input type="checkbox" id="su" checked={signup} onChange={(e) => setSignup(e.target.checked)} /><label htmlFor="su">Allow new sign-ups</label></div>
      </div>
      <div className="card"><h3>Feature switches<span className="mute small">Who can use each part of the app</span></h3>
        {FEATURES.map(([k, name]) => <label className="f afeat" key={k}><span>{name}</span><select value={feat[k] || 'all'} onChange={(e) => setFeat({ ...feat, [k]: e.target.value as FeatureMode })}>{(Object.keys(MODE_NAME) as FeatureMode[]).map((m) => <option key={m} value={m}>{MODE_NAME[m]}</option>)}</select></label>)}
        <p className="mute small" style={{ marginBottom: 0 }}>“Staff only” lets the team test a feature before everyone sees it. A switched-off feature disappears from the menu.</p>
      </div>
    </div>
    <button className="btn pri" style={{ marginTop: 14 }}>Save settings</button>
  </form>);
}

export function Security() {
  const a = useAdmin(); const [ips, setIps] = useState<string[]>([]), [ip, setIp] = useState('');
  const load = useCallback(() => { getDocs(collection(db, 'config')).then((s) => s.forEach((d) => { if (d.id === 'security') setIps(((d.data() as any).ips || []) as string[]); })).catch(() => {}); }, []);
  useEffect(load, [load]);
  const saveIps = (next: string[], msg: string) => a.act(async () => { await setDoc(doc(db, 'config', 'security'), { ips: next, updatedAt: Date.now(), by: a.me }); setIps(next); }, msg);
  const suspended = a.users.filter((u) => u.blocked), onBlocked = a.users.filter((u) => (u.lastIp && ipBlocked(u.lastIp, ips)) || (u.signupIp && ipBlocked(u.signupIp, ips)));
  const edit = a.can('system');
  return (<>
    <div className="agrid2">
      <div className="card"><h3>IP protection<span className="mute small">Blocked IPs are signed out and cannot sign up. Use * for a range.</span></h3>
        {edit && <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><input value={ip} onChange={(e) => setIp(e.target.value)} placeholder="1.2.3.4 or 1.2.3.*" style={{ flex: '1 1 200px' }} />
          <button className="btn sm dng" onClick={() => { const v = ip.trim(); if (!/^[0-9a-fA-F:.]+\*?$/.test(v)) { alert('Enter a valid IP, e.g. 1.2.3.4 or 1.2.3.*'); return; } if (!ips.includes(v)) saveIps([...ips, v], 'IP blocked'); setIp(''); }}>Block IP</button></div>}
        <div className="chips" style={{ marginTop: 10 }}>{ips.length ? ips.map((x) => <span className="tchip" key={x}>{x}{edit && <button aria-label={'Unblock ' + x} onClick={() => { if (confirm('Unblock ' + x + '?')) saveIps(ips.filter((y) => y !== x), 'IP unblocked'); }}>×</button>}</span>) : <span className="mute small">No blocked IPs.</span>}</div>
        {onBlocked.length > 0 && <p className="small" style={{ marginBottom: 0 }}>{onBlocked.length} account{onBlocked.length > 1 ? 's use' : ' uses'} a blocked IP.</p>}
      </div>
      <div className="card"><h3>Suspended accounts</h3>
        {suspended.length ? <div className="alist">{suspended.map((u) => <Link key={u.uid} href={'/admin/users/' + u.uid}><Avatar name={u.name} /><span><b>{u.name}</b><small className="mute">{u.email}{u.blockReason ? ' · ' + u.blockReason : ''}</small></span></Link>)}</div> : <p className="mute small">No suspended accounts.</p>}
      </div>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>Keep the admin panel safe</h3>
      <ul className="seolist" style={{ margin: 0 }}>
        <li>Sign in to staff accounts with Google and turn on 2-Step Verification in that Google account. (Two-step sign-in inside Firebase itself needs its paid plan.)</li>
        <li>Give moderators and viewers only the role they need (Team & roles), and remove people who leave.</li>
        <li>Check the audit log now and then for changes you do not recognise.</li>
        <li>Download a backup every week (System → Backup).</li>
      </ul>
    </div>
  </>);
}
