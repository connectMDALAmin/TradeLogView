'use client';
import { BrokerSync } from '@/components/brokersync';
import { downloadCSV, downloadJSON } from '@/lib/backup';
import { Suspense, useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import { Modal, useToast } from '@/components/ui';
import { TagSettings } from '@/components/tagedit';
import { fdate } from '@/lib/format';
import { planOf, lim } from '@/lib/plans';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { Avatar } from '@/components/avatar';
import { EXP, MARKETS, STYLES, shrinkPhoto, useMe } from '@/lib/me';
import { sendReset } from '@/lib/verify';
import { auth } from '@/lib/firebase';

const CODES = 'AF AL DZ AR AM AU AT AZ BH BD BY BE BJ BO BA BW BR BN BG BF KH CM CA CL CN CO CR HR CY CZ DK DO EC EG SV EE ET FI FR GE DE GH GR GT HN HK HU IS IN ID IQ IE IL IT CI JM JP JO KZ KE KW KG LA LV LB LY LT LU MO MG MW MY MV ML MT MU MX MD MN ME MA MZ MM NA NP NL NZ NI NE NG MK NO OM PK PS PA PY PE PH PL PT QA RO RU RW SA SN RS SG SK SI SO ZA KR ES LK SD SE CH SY TW TJ TZ TH TG TT TN TR TM UG UA AE GB US UY UZ VE VN YE ZM ZW'.split(' ');
const TABS = [['profile', 'Profile'], ['accounts', 'Trading accounts'], ['tags', 'Tags & checklist'], ['data', 'Data & privacy']] as const;

export default function AccountPage() { return <Suspense><Account /></Suspense>; }

function Account() {
  const q = useSearchParams(), router = useRouter(); const tab = (TABS.find((x) => x[0] === q.get('tab'))?.[0]) || 'profile';
  return (<>
    <div className="tabs" role="tablist" style={{ marginTop: 4 }}>{TABS.map(([k, n]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => router.replace(k === 'profile' ? '/app/account' : '/app/account?tab=' + k, { scroll: false })}>{n}</button>)}</div>
    {tab === 'profile' ? <ProfileTab /> : <AccountRest tab={tab} />}
  </>);
}

function ProfileTab() {
  const { profile, saveProfile, user, demo } = useApp(); const toast = useToast(); const { me, saveMe } = useMe();
  const [f, setF] = useState({ name: '', bio: '', country: '', tz: '', exp: '', style: '', markets: [] as string[] }), [busy, setBusy] = useState(false), [zones, setZones] = useState<string[]>([]);
  useEffect(() => { if (profile) setF({ name: profile.name, bio: me.bio || '', country: me.country || '', tz: me.tz || '', exp: me.exp || '', style: me.style || '', markets: me.markets || [] }); }, [profile, me]);
  useEffect(() => { try { setZones((Intl as any).supportedValuesOf?.('timeZone') || []); } catch { /* old browsers */ } }, []);
  if (!profile) return null;
  const names = (() => { try { const d = new Intl.DisplayNames(['en'], { type: 'region' }); return CODES.map((c) => [c, d.of(c) || c]).sort((a, b) => a[1].localeCompare(b[1])); } catch { return CODES.map((c) => [c, c]); } })();
  const google = user?.providerData.some((p) => p.providerId === 'google.com');
  const set = (k: string, v: unknown) => setF({ ...f, [k]: v });
  const pick = async (file?: File) => { if (!file) return; try { const photo = await shrinkPhoto(file); await saveMe({ photo }); toast('Photo updated'); } catch (e: any) { toast(e?.message || 'Could not use that picture'); } };
  const save = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true);
    try { if (f.name.trim() && f.name.trim() !== profile.name) await saveProfile({ name: f.name.trim().slice(0, 60) });
      await saveMe({ bio: f.bio.slice(0, 200), country: f.country, tz: f.tz, exp: f.exp, style: f.style, markets: f.markets }); toast('Profile saved'); }
    catch (err: any) { toast('Could not save: ' + (err?.message || err)); } setBusy(false); };
  return (<form className="row even" onSubmit={save}>
    <div className="card prof">
      <h3>Your profile</h3>
      <div className="profpic"><Avatar name={f.name || profile.name} photo={me.photo} xl />
        <div><b>{f.name || profile.name}</b><span className="mute small">{profile.email}</span>
          <div className="profpicb"><label className="btn sm">Upload photo<input type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} /></label>{me.photo && <button type="button" className="btn sm" onClick={() => saveMe({ photo: '' })}>Remove</button>}</div></div></div>
      <label className="f">Name<input value={f.name} onChange={(e) => set('name', e.target.value)} maxLength={60} required /></label>
      <label className="f">About you <span className="mute small">(optional, {200 - f.bio.length} left)</span><textarea rows={3} value={f.bio} maxLength={200} onChange={(e) => set('bio', e.target.value)} placeholder="e.g. Part-time gold trader, London session, working on patience." /></label>
      <div className="row even" style={{ gap: 12 }}>
        <label className="f">Country<select value={f.country} onChange={(e) => set('country', e.target.value)}><option value="">Choose…</option>{names.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select></label>
        <label className="f">Time zone<select value={f.tz} onChange={(e) => set('tz', e.target.value)}><option value="">Use this device’s time zone</option>{(zones.length ? zones : [f.tz].filter(Boolean)).map((z) => <option key={z} value={z}>{z.replace(/_/g, ' ')}</option>)}</select></label>
      </div>
    </div>
    <div className="card prof">
      <h3>Trading background</h3>
      <label className="f">Experience<select value={f.exp} onChange={(e) => set('exp', e.target.value)}><option value="">Choose…</option>{EXP.map((x) => <option key={x}>{x}</option>)}</select></label>
      <label className="f">Trading style<select value={f.style} onChange={(e) => set('style', e.target.value)}><option value="">Choose…</option>{STYLES.map((x) => <option key={x}>{x}</option>)}</select></label>
      <div className="f"><span className="small" style={{ fontWeight: 600 }}>Markets you trade</span>
        <div className="chips">{MARKETS.map((m) => { const on = f.markets.includes(m); return <button type="button" key={m} className={'chip' + (on ? ' on' : '')} aria-pressed={on} onClick={() => set('markets', on ? f.markets.filter((x) => x !== m) : [...f.markets, m])}>{m}</button>; })}</div></div>
      <p className="mute small">This helps the AI coach and tips speak to how you trade. Only you can see it.</p>
      <h3 style={{ marginTop: 18 }}>Sign-in</h3>
      <div className="lrow"><span><b>{profile.email}</b><br /><span className="mute small">{demo ? 'Demo account' : google ? 'Signed in with Google' : 'Email and password'}</span></span>
        {!demo && !google && <button type="button" className="btn sm" onClick={async () => { try { await sendReset(auth, profile.email); toast('We sent you an email to set a new password'); } catch { toast('Could not send the email, try again'); } }}>Change password</button>}</div>
      <div style={{ marginTop: 16 }}><button className="btn pri" disabled={busy}>{busy ? 'Saving…' : 'Save profile'}</button></div>
    </div>
  </form>);
}

function AccountRest({ tab }: { tab: string }) {
  const { profile, saveProfile, trades, user, demo, deleteAccountData, config, journal, playbooks, imports } = useApp(); const toast = useToast();
  const [del, setDel] = useState<string | null | undefined>(undefined); const [word, setWord] = useState(''); const [busy, setBusy] = useState(false);
  const [accts, setAccts] = useState<string[]>([]); const [na, setNa] = useState('');
  useEffect(() => { if (profile) setAccts(profile.accounts || []); }, [profile]);
  if (!profile) return null;
  const save = async (e: React.FormEvent) => { e.preventDefault(); const a = accts.map((x) => x.trim()).filter(Boolean); if (a.length > cap) { toast(`Your plan allows ${cap} account${cap === 1 ? '' : 's'}`); return; } await saveProfile({ accounts: a.length ? a : ['Main'] }); toast('Trading accounts saved'); };
  const plan = planOf(config, profile), cap = profile.role === 'admin' ? Infinity : lim(plan.accounts), full = accts.length >= cap;
  const used = (a: string) => trades.filter((t) => (t.account || 'Main') === a).length;
  const allAccts = Array.from(new Set([...(profile.accounts || []), ...trades.map((t) => t.account || 'Main')]));
  return (
    <div className="row even">
      {tab === 'accounts' && <><form className="card" onSubmit={save}><h3>Trading accounts</h3>
        <p className="mute small" style={{ marginTop: 0 }}>One name per broker account or prop challenge. Every trade belongs to one of these.</p>
        <div className="f">
          {accts.map((a, i) => (<div key={i} style={{ display: 'flex', gap: 8, marginBottom: 6 }}><input value={a} onChange={(e) => setAccts(accts.map((x, j) => (j === i ? e.target.value : x)))} aria-label="Account name" />
            <button type="button" className="btn sm dng" disabled={used(a) > 0} title={used(a) ? 'This account has trades' : ''} onClick={() => setAccts(accts.filter((_, j) => j !== i))}>Remove</button></div>))}
          {full ? <p className="small mute" style={{ margin: '4px 0 0' }}>Your {plan.name} plan allows {cap === 1 ? '1 trading account' : `${cap} trading accounts`}. <Link href="/app/billing">Upgrade</Link> to add more.</p>
            : <div style={{ display: 'flex', gap: 8 }}><input value={na} onChange={(e) => setNa(e.target.value)} placeholder="New account name, e.g. Prop eval" /><button type="button" className="btn sm" onClick={() => { if (na.trim() && !accts.includes(na.trim())) { setAccts([...accts, na.trim()]); setNa(''); } }}>Add</button></div>}
          <p className="mute small" style={{ margin: '6px 0 0' }}>{cap === Infinity ? 'Unlimited accounts' : `${accts.length} of ${cap} used`}</p></div>
        <button className="btn pri">Save accounts</button>
      </form>
      {profile.role === 'admin' && !demo && <BrokerSync />}</>}
      {tab === 'tags' && <TagSettings />}
      {tab === 'data' && <><div className="card"><h3>Your data</h3>
        <div className="facts" style={{ gridTemplateColumns: 'repeat(2,minmax(0,1fr))' }}>
          <div><span>Trades</span><b>{trades.length.toLocaleString()}</b></div><div><span>Member since</span><b>{profile.createdMs ? fdate(profile.createdMs) : '—'}</b></div>
          <div><span>Referral code</span><b className="code">{profile.code || '—'}</b></div><div><span>Sign-in</span><b>{demo ? 'Demo' : user?.providerData[0]?.providerId === 'google.com' ? 'Google' : 'Email'}</b></div></div>
        <p className="mute small">Your trades are stored in your own private space and protected by database security rules. Download a copy now and then as your own backup.</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn sm" disabled={!trades.length} onClick={() => downloadCSV(trades, `tradelogview-trades-${new Date().toISOString().slice(0, 10)}.csv`)}>Download trades (CSV)</button>
          <button type="button" className="btn sm" onClick={() => downloadJSON({ exportedAt: new Date().toISOString(), profile: { name: profile.name, email: profile.email, accounts: profile.accounts, tagCats: profile.tagCats, checklist: profile.checklist }, trades, journal, playbooks: demo ? [] : playbooks, imports }, `tradelogview-backup-${new Date().toISOString().slice(0, 10)}.json`)}>Download my data (full backup)</button>
        </div>
      </div>
      <div className="card"><h3>Delete trading data</h3>
        <p className="mute small" style={{ marginTop: 0 }}>Remove every trade of one trading account, or everything at once. Your login and plan stay; you can import again any time.</p>
        {allAccts.map((a) => { const n = used(a); return (
          <div className="lrow" key={a}><span><b>{a}</b><br /><span className="mute small">{n.toLocaleString()} trade{n === 1 ? '' : 's'}</span></span>
            <button type="button" className="btn sm dng" disabled={!n} onClick={() => { setWord(''); setDel(a); }}>Delete data</button></div>); })}
        <div style={{ marginTop: 14 }}><button type="button" className="btn dng" disabled={!trades.length && !demo} onClick={() => { setWord(''); setDel(null); }}>Delete all my data</button>
          <p className="mute small" style={{ margin: '6px 0 0' }}>All trades in every account, all journal entries and the import history.</p></div>
      </div></>}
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
