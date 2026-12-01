'use client';
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import { useToast } from '@/components/ui';
import { fdate } from '@/lib/format';

export default function Account() {
  const { profile, saveProfile, trades, user, demo } = useApp(); const toast = useToast();
  const [name, setName] = useState(''); const [accts, setAccts] = useState<string[]>([]); const [na, setNa] = useState('');
  useEffect(() => { if (profile) { setName(profile.name); setAccts(profile.accounts || ['Main']); } }, [profile]);
  if (!profile) return null;
  const save = async (e: React.FormEvent) => { e.preventDefault(); const a = accts.map((x) => x.trim()).filter(Boolean); await saveProfile({ name: name.trim() || profile.name, accounts: a.length ? a : ['Main'] }); toast('Profile saved'); };
  const used = (a: string) => trades.filter((t) => t.account === a).length;
  return (
    <div className="row even">
      <form className="card" onSubmit={save}><h3>Profile</h3>
        <label className="f">Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label className="f">Email<input value={profile.email} disabled /></label>
        <div className="f"><span className="small" style={{ fontWeight: 600 }}>Trading accounts</span>
          {accts.map((a, i) => (<div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}><input value={a} onChange={(e) => setAccts(accts.map((x, j) => (j === i ? e.target.value : x)))} aria-label="Account name" />
            <button type="button" className="btn sm dng" disabled={accts.length < 2 || used(a) > 0} title={used(a) ? 'This account has trades' : ''} onClick={() => setAccts(accts.filter((_, j) => j !== i))}>Remove</button></div>))}
          <div style={{ display: 'flex', gap: 8 }}><input value={na} onChange={(e) => setNa(e.target.value)} placeholder="New account name, e.g. Prop eval" /><button type="button" className="btn sm" onClick={() => { if (na.trim()) { setAccts([...accts, na.trim()]); setNa(''); } }}>Add</button></div></div>
        <button className="btn pri">Save profile</button>
      </form>
      <div className="card"><h3>Your data</h3>
        <div className="facts" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
          <div><span>Trades</span><b>{trades.length.toLocaleString()}</b></div><div><span>Member since</span><b>{profile.createdMs ? fdate(profile.createdMs) : '—'}</b></div>
          <div><span>Referral code</span><b className="code">{profile.code || '—'}</b></div><div><span>Sign-in</span><b>{demo ? 'Demo' : user?.providerData[0]?.providerId === 'google.com' ? 'Google' : 'Email'}</b></div></div>
        <p className="mute small">Your trades are stored in your own private space and protected by database security rules. Export them any time from the Trades page.</p>
      </div>
    </div>
  );
}
