'use client';
import { BrokerSync } from '@/components/brokersync';
import { downloadCSV, downloadJSON } from '@/lib/backup';
import { useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import { Modal, useToast } from '@/components/ui';
import { TagSettings } from '@/components/tagedit';
import { fdate } from '@/lib/format';
import { planOf, lim } from '@/lib/plans';
import Link from 'next/link';

export default function Account() {
  const { profile, saveProfile, trades, user, demo, deleteAccountData, config, journal, playbooks, imports } = useApp(); const toast = useToast();
  const [del, setDel] = useState<string | null | undefined>(undefined); const [word, setWord] = useState(''); const [busy, setBusy] = useState(false);
  const [name, setName] = useState(''); const [accts, setAccts] = useState<string[]>([]); const [na, setNa] = useState('');
  useEffect(() => { if (profile) { setName(profile.name); setAccts(profile.accounts || []); } }, [profile]);
  if (!profile) return null;
  const save = async (e: React.FormEvent) => { e.preventDefault(); const a = accts.map((x) => x.trim()).filter(Boolean); if (a.length > cap) { toast(`Your plan allows ${cap} account${cap === 1 ? '' : 's'}`); return; } await saveProfile({ name: name.trim() || profile.name, accounts: a.length ? a : ['Main'] }); toast('Profile saved'); };
  const plan = planOf(config, profile), cap = profile.role === 'admin' ? Infinity : lim(plan.accounts), full = accts.length >= cap;
  const used = (a: string) => trades.filter((t) => (t.account || 'Main') === a).length;
  const allAccts = Array.from(new Set([...(profile.accounts || []), ...trades.map((t) => t.account || 'Main')]));
  return (
    <div className="row even">
      <form className="card" onSubmit={save}><h3>Profile</h3>
        <label className="f">Name<input value={name} onChange={(e) => setName(e.target.value)} required /></label>
        <label className="f">Email<input value={profile.email} disabled /></label>
        <div className="f"><span className="small" style={{ fontWeight: 600 }}>Trading accounts</span>
          {accts.map((a, i) => (<div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}><input value={a} onChange={(e) => setAccts(accts.map((x, j) => (j === i ? e.target.value : x)))} aria-label="Account name" />
            <button type="button" className="btn sm dng" disabled={used(a) > 0} title={used(a) ? 'This account has trades' : ''} onClick={() => setAccts(accts.filter((_, j) => j !== i))}>Remove</button></div>))}
          {full ? <p className="small mute" style={{ margin: '4px 0 0' }}>Your {plan.name} plan allows {cap === 1 ? '1 trading account' : `${cap} trading accounts`}. <Link href="/app/billing">Upgrade</Link> to add more.</p>
            : <div style={{ display: 'flex', gap: 8 }}><input value={na} onChange={(e) => setNa(e.target.value)} placeholder="New account name, e.g. Prop eval" /><button type="button" className="btn sm" onClick={() => { if (na.trim() && !accts.includes(na.trim())) { setAccts([...accts, na.trim()]); setNa(''); } }}>Add</button></div>}
          <p className="mute small" style={{ margin: '6px 0 0' }}>{cap === Infinity ? 'Unlimited accounts' : `${accts.length} of ${cap} used`}</p></div>
        <button className="btn pri">Save profile</button>
      </form>
      {profile.role === 'admin' && !demo && <BrokerSync />}
      <div className="card"><h3>Your data</h3>
        <div className="facts" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
          <div><span>Trades</span><b>{trades.length.toLocaleString()}</b></div><div><span>Member since</span><b>{profile.createdMs ? fdate(profile.createdMs) : '—'}</b></div>
          <div><span>Referral code</span><b className="code">{profile.code || '—'}</b></div><div><span>Sign-in</span><b>{demo ? 'Demo' : user?.providerData[0]?.providerId === 'google.com' ? 'Google' : 'Email'}</b></div></div>
        <p className="mute small">Your trades are stored in your own private space and protected by database security rules. Download a copy now and then as your own backup.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn sm" disabled={!trades.length} onClick={() => downloadCSV(trades, `tradelogview-trades-${new Date().toISOString().slice(0, 10)}.csv`)}>Download trades (CSV)</button>
          <button type="button" className="btn sm" onClick={() => downloadJSON({ exportedAt: new Date().toISOString(), profile: { name: profile.name, email: profile.email, accounts: profile.accounts, tagCats: profile.tagCats, checklist: profile.checklist }, trades, journal, playbooks: demo ? [] : playbooks, imports }, `tradelogview-backup-${new Date().toISOString().slice(0, 10)}.json`)}>Download my data (full backup)</button>
        </div>
      </div>
      <TagSettings />
      <div className="card"><h3>Delete trading data</h3>
        <p className="mute small" style={{ marginTop: 0 }}>Remove every trade of one trading account, or everything at once. Your login and plan stay; you can import again any time.</p>
        {allAccts.map((a) => { const n = used(a); return (
          <div className="lrow" key={a}><span><b>{a}</b><br /><span className="mute small">{n.toLocaleString()} trade{n === 1 ? '' : 's'}</span></span>
            <button type="button" className="btn sm dng" disabled={!n} onClick={() => { setWord(''); setDel(a); }}>Delete data</button></div>); })}
        <div style={{ marginTop: 14 }}><button type="button" className="btn dng" disabled={!trades.length && !demo} onClick={() => { setWord(''); setDel(null); }}>Delete all my data</button>
          <p className="mute small" style={{ margin: '6px 0 0' }}>All trades in every account, all journal entries and the import history.</p></div>
      </div>
      <Modal open={del !== undefined} onClose={() => !busy && setDel(undefined)} title={del === null ? 'Delete all your data?' : `Delete all trades in “${del}”?`}>
        <p style={{ marginTop: 0 }}>{del === null
          ? <>This removes <b>{trades.length.toLocaleString()} trades</b> in every account, all journal entries and the import history.</>
          : <>This removes <b>{(del ? used(del) : 0).toLocaleString()} trades</b> from the account “{del}”. Other accounts and your journal stay.</>}
          {' '}<b>This cannot be undone.</b> Export your trades first from the Trades page if you want a copy.</p>
        <form onSubmit={async (e) => { e.preventDefault(); if (word !== 'DELETE' || del === undefined) return; setBusy(true);
          try { const n = await deleteAccountData(del); toast(`${n.toLocaleString()} trades deleted`); setDel(undefined); } catch (err: any) { toast('Delete failed: ' + (err.message || err)); } finally { setBusy(false); } }}>
          <label className="f">Type DELETE to confirm<input value={word} onChange={(e) => setWord(e.target.value)} autoComplete="off" autoFocus /></label>
          <div style={{ display: 'flex', gap: 10 }}><button className="btn dng" disabled={word !== 'DELETE' || busy}>{busy ? 'Deleting…' : 'Delete permanently'}</button><button type="button" className="btn" disabled={busy} onClick={() => setDel(undefined)}>Cancel</button></div>
        </form>
      </Modal>
    </div>
  );
}
