'use client';
// Share & mentors: read-only share links, mentor invites, and journals other traders shared with you.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import type { ShareDoc, ShareOpts } from '@/lib/share';
import { fdate } from '@/lib/format';
import { Ico, useToast } from '@/components/ui';

type Mine = ShareDoc & { token: string; unread?: number };
type Shared = { token: string; name: string; acct: string; acceptedMs: number; unread?: number };
const linkOf = (t: string) => (typeof location !== 'undefined' ? location.origin : 'https://tradelogview.com') + '/s/' + t;

export default function SharePage() {
  const { user, profile, config, demo } = useApp(); const toast = useToast();
  const [mine, setMine] = useState<Mine[] | null>(null), [shared, setShared] = useState<Shared[]>([]);
  const [opts, setOpts] = useState<ShareOpts>({ acct: '', money: false, notes: false });
  const [busy, setBusy] = useState(''), [err, setErr] = useState('');
  const accounts = profile?.accounts || [];
  const a = access(profile), plan = config.plans.find((p) => p.id === (a.active ? a.plan : 'free'));
  const limit = plan ? plan.invites : 0;

  const call = async (method: 'GET' | 'POST', body?: unknown) => {
    const r = await fetch('/api/share', { method, cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user!.getIdToken()) }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.error || 'Something went wrong.');
    return d;
  };
  const refresh = async () => { if (!user || demo) { setMine([]); return; } try { const d = await call('GET'); setMine(d.mine); setShared(d.shared); setErr(''); } catch (e: any) { setErr(e.message); setMine([]); } };
  useEffect(() => { refresh(); }, [user?.uid, demo]); // eslint-disable-line

  const copy = (t: string) => navigator.clipboard.writeText(linkOf(t)).then(() => toast('Link copied'), () => toast(linkOf(t)));
  const create = async (kind: 'public' | 'mentor') => {
    if (demo) { toast('Sign up to create share links.'); return; }
    setBusy(kind);
    try { const d = await call('POST', { action: 'create', kind, opts }); await refresh(); copy(d.token); }
    catch (e: any) { toast(e.message); } finally { setBusy(''); }
  };
  const revoke = async (t: string, what: string) => {
    if (!confirm(`Remove this ${what}? Anyone using it will lose access.`)) return;
    setBusy(t); try { await call('POST', { action: 'revoke', token: t }); await refresh(); toast('Removed'); } catch (e: any) { toast(e.message); } finally { setBusy(''); }
  };

  const pubs = (mine || []).filter((x) => x.kind === 'public'), mentors = (mine || []).filter((x) => x.kind === 'mentor');
  const room = limit < 0 ? Infinity : Math.max(0, limit - mentors.length);
  const who = (o: ShareOpts) => [o.acct || 'All accounts', o.money ? 'amounts shown' : 'no amounts', o.notes ? 'notes shown' : ''].filter(Boolean).join(' · ');

  return (<>
    {err && <div className="warnbox" style={{ marginBottom: 14 }}>{err}</div>}
    <div className="row even">
      <div className="card">
        <h3><span><Ico k="share" /> Share link</span></h3>
        <p className="mute small" style={{ marginTop: 0 }}>A read-only page of your journal for friends, a community or social media. Anyone with the link can view it; nobody can edit. You choose what it shows.</p>
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))' }}>
          <label className="f">Account<select value={opts.acct} onChange={(e) => setOpts({ ...opts, acct: e.target.value })}><option value="">All accounts</option>{accounts.map((x) => <option key={x}>{x}</option>)}</select></label>
        </div>
        <div className="chips" style={{ margin: '4px 0 12px' }}>
          <label className="chip"><input type="checkbox" checked={opts.money} onChange={(e) => setOpts({ ...opts, money: e.target.checked })} />Show $ amounts</label>
          <label className="chip"><input type="checkbox" checked={opts.notes} onChange={(e) => setOpts({ ...opts, notes: e.target.checked })} />Show notes, setups and mistakes</label>
        </div>
        <p className="mute small">{opts.money ? 'Profit, loss, prices and sizes will be visible.' : 'Only win rate, profit factor, streaks and a shape-only equity curve; no dollar figures, prices or sizes.'}</p>
        <button className="btn pri" disabled={busy === 'public'} onClick={() => create('public')}>{busy === 'public' ? 'Creating…' : 'Create link and copy'}</button>
      </div>
      <div className="card">
        <h3><span><Ico k="users" /> Mentor mode</span><span className="mute small">{limit < 0 ? 'Unlimited mentors' : limit ? `${mentors.length} of ${limit} mentors` : 'Pro feature'}</span></h3>
        <p className="mute small" style={{ marginTop: 0 }}>Invite a mentor or coach to follow your journal, including amounts and notes, read-only, and leave comments on your trades. Each invite link works for one person, who signs in to accept. Being someone else’s mentor is free on every plan.</p>
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(180px,1fr))' }}>
          <label className="f">Account<select value={opts.acct} onChange={(e) => setOpts({ ...opts, acct: e.target.value })}><option value="">All accounts</option>{accounts.map((x) => <option key={x}>{x}</option>)}</select></label>
        </div>
        {room > 0 ? <button className="btn pri" disabled={busy === 'mentor'} onClick={() => create('mentor')}>{busy === 'mentor' ? 'Creating…' : 'Create mentor invite and copy'}</button>
          : limit === 0 ? <p className="small">Inviting mentors is part of <b>Pro</b>. <Link href="/app/billing" style={{ textDecoration: 'underline' }}>Get Pro</Link>, free with our partner broker.</p>
            : <p className="small mute">You’ve used all {limit} mentor invites. Remove one to invite someone else.</p>}
      </div>
    </div>

    <div className="card" style={{ marginTop: 14 }}>
      <h3>Your links</h3>
      {mine === null ? <p className="mute small">Loading…</p> : !(pubs.length + mentors.length) ? <p className="empty">No links yet. Create a share link or a mentor invite above.</p> :
        <div className="scroll"><table className="stack"><thead><tr><th>Type</th><th>Shows</th><th>Created</th><th className="n">Views</th><th>Mentor</th><th></th></tr></thead>
          <tbody>{[...mentors, ...pubs].map((x) => (<tr key={x.token}>
            <td data-l="Type"><span className={'tag ' + (x.kind === 'mentor' ? 'long' : '')}>{x.kind === 'mentor' ? 'Mentor invite' : 'Share link'}</span></td>
            <td data-l="Shows" className="small">{who(x.opts)}</td>
            <td data-l="Created">{fdate(x.createdMs)}</td>
            <td data-l="Views" className="n">{x.kind === 'public' ? (x.views || 0) : '–'}</td>
            <td data-l="Mentor" className="small">{x.kind === 'mentor' ? (x.mentorUid ? <><b>{x.mentorName || x.mentorEmail || 'Accepted'}</b>{x.unread ? <span className="unreadb" title="New comments">{x.unread} new</span> : null}</> : <span className="mute">Waiting to accept</span>) : ''}</td>
            <td className="n" style={{ whiteSpace: 'nowrap' }}>
              <button className="btn sm" onClick={() => copy(x.token)}>Copy</button>{' '}
              <a className="btn sm" href={'/s/' + x.token} target="_blank" rel="noopener">{x.kind === 'mentor' && x.mentorUid ? 'Open & reply' : 'Open'}</a>{' '}
              <button className="btn sm dng" disabled={busy === x.token} onClick={() => revoke(x.token, x.kind === 'mentor' ? 'mentor' : 'share link')}>Remove</button></td>
          </tr>))}</tbody></table></div>}
    </div>

    <div className="card" style={{ marginTop: 14 }}>
      <h3>Journals shared with you</h3>
      {!shared.length ? <p className="empty">When a trader invites you as their mentor and you accept, their journal shows here.</p> :
        <ul className="shlist">{shared.map((x) => <li key={x.token}><div><b>{x.name}</b>{x.unread ? <span className="unreadb" title="New replies">{x.unread} new</span> : null}<span className="mute small"> · {x.acct || 'All accounts'} · since {fdate(x.acceptedMs)}</span></div>
          <span><a className="btn sm pri" href={'/s/' + x.token}>Open journal</a> <button className="btn sm" disabled={busy === x.token} onClick={() => revoke(x.token, 'shared journal')}>Leave</button></span></li>)}</ul>}
    </div>
  </>);
}
