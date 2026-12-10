'use client';
// Admin → Messages: email campaigns (through Resend) and in-app notices for members.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { addDoc, collection, deleteDoc, doc, getDocs, limit, orderBy, query, updateDoc } from 'firebase/firestore';
import { auth, db } from '@/lib/firebase';
import { fdt } from '@/lib/format';
import { messageEmail } from '@/lib/mailtpl';
import { useToast } from '@/components/ui';
import { useAdmin } from './shell';

const SEG: [string, string][] = [['all', 'All members'], ['starter', 'Starter (free)'], ['paid', 'Pro & Ultra (active)'], ['ended', 'Paid plan ended'], ['new30', 'Joined in the last 30 days'], ['inactive14', 'Not seen for 14+ days']];
const call = async (payload: object) => {
  const t = await auth.currentUser?.getIdToken();
  const r = await fetch('/api/admin/mail', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify(payload) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error || 'failed'); return j;
};

export function Campaigns() {
  const a = useAdmin(); const toast = useToast();
  const [seg, setSeg] = useState('all'), [subject, setSubject] = useState(''), [body, setBody] = useState('Hi {name},\n\n\n\nHappy trading,\nThe TradeLogView team'), [count, setCount] = useState<number | null>(null), [busy, setBusy] = useState(''), [past, setPast] = useState<any[]>([]);
  const load = useCallback(() => { getDocs(query(collection(db, 'campaigns'), orderBy('at', 'desc'), limit(30))).then((s) => setPast(s.docs.map((d) => ({ id: d.id, ...d.data() })))).catch(() => setPast([])); }, []);
  useEffect(load, [load]);
  useEffect(() => { setCount(null); call({ mode: 'count', segment: seg }).then((j) => setCount(j.count)).catch(() => setCount(-1)); }, [seg]);
  const preview = useMemo(() => messageEmail(typeof location !== 'undefined' ? location.origin : 'https://tradelogview.com', subject || 'Your subject', body, a.me, '#').html, [subject, body, a.me]);
  const test = async () => { setBusy('test'); try { await call({ mode: 'test', subject, body }); toast('Test email sent to you'); } catch (e: any) { toast('Could not send: ' + e.message); } setBusy(''); };
  const sendAll = async () => {
    if (!count) return; if (!confirm(`Send “${subject}” to ${count} member${count > 1 ? 's' : ''} now? This cannot be undone.`)) return;
    setBusy('all'); try { const j = await call({ mode: 'campaign', segment: seg, subject, body }); toast(`Sent to ${j.sent}${j.failed ? `, ${j.failed} failed` : ''}`); load(); } catch (e: any) { toast('Could not send: ' + e.message); } setBusy('');
  };
  return (<>
    <div className="agrid2">
      <div className="card"><h3>New email campaign</h3>
        <label className="f">Send to<select value={seg} onChange={(e) => setSeg(e.target.value)}>{SEG.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <p className="small" style={{ margin: '-4px 0 12px' }}>{count === null ? 'Counting…' : count < 0 ? 'Could not count members.' : <><b>{count}</b> member{count === 1 ? '' : 's'} will get it (not counting suspended members or those who unsubscribed).</>}</p>
        {count !== null && count > 95 && <div className="trialbar warn" style={{ marginBottom: 12 }}><span>Resend’s free plan sends at most 100 emails a day. Pick a smaller group, or upgrade Resend first.</span></div>}
        <label className="f">Subject<input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} placeholder="e.g. New: AI trade review is live" /></label>
        <label className="f">Message <span className="mute small">({'{name}'} = first name; leave an empty line between paragraphs)</span><textarea rows={10} value={body} onChange={(e) => setBody(e.target.value)} maxLength={8000} /></label>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}><button className="btn" onClick={test} disabled={!!busy || !subject.trim()}>{busy === 'test' ? 'Sending…' : 'Send me a test'}</button>
          <button className="btn pri" onClick={sendAll} disabled={!!busy || !subject.trim() || !count || count < 0}>{busy === 'all' ? 'Sending…' : `Send to ${count && count > 0 ? count : 0}`}</button></div>
        <p className="mute small">Every campaign email has an unsubscribe link. Use campaigns for real news, not every day.</p>
      </div>
      <div className="card"><h3>Preview</h3><iframe title="Email preview" className="amailprev" srcDoc={preview} /></div>
    </div>
    <div className="card" style={{ marginTop: 14 }}><h3>Sent campaigns</h3>
      {past.length ? <div className="tlist">{past.map((c) => <div key={c.id} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{c.subject}</b><span className="mute small">{fdt(c.at)} · {SEG.find((x) => x[0] === c.segment)?.[1] || c.segment} · by {c.by}</span></span><span className="tag ok">{c.sent} sent</span>{c.failed > 0 && <span className="tag bad">{c.failed} failed</span>}</div>)}</div> : <p className="empty">No campaigns sent yet.</p>}
    </div>
  </>);
}

export type Notice = { id?: string; title: string; body: string; link?: string; audience: 'all' | 'free' | 'paid'; tone: 'info' | 'new' | 'warn'; on: boolean; at: number; by?: string };
export function Notices() {
  const a = useAdmin(); const [list, setList] = useState<Notice[]>([]);
  const [f, setF] = useState<Notice>({ title: '', body: '', link: '', audience: 'all', tone: 'new', on: true, at: 0 });
  const load = useCallback(() => { getDocs(query(collection(db, 'notices'), orderBy('at', 'desc'), limit(50))).then((s) => setList(s.docs.map((d) => ({ ...(d.data() as Notice), id: d.id })))).catch(() => setList([])); }, []);
  useEffect(load, [load]);
  return (<div className="agrid2">
    <form className="card" onSubmit={(e) => { e.preventDefault(); a.act(async () => { await addDoc(collection(db, 'notices'), { ...f, title: f.title.trim(), body: f.body.trim(), link: (f.link || '').trim(), at: Date.now(), by: a.me }); setF({ ...f, title: '', body: '', link: '' }); load(); }, 'Notice published'); }}>
      <h3>New in-app notice<span className="mute small">Shows in the bell at the top of the app</span></h3>
      <label className="f">Title<input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={80} required placeholder="e.g. Backtesting is live" /></label>
      <label className="f">Message<textarea rows={4} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} maxLength={600} required /></label>
      <label className="f">Link (optional)<input value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="/app/backtest or https://…" /></label>
      <div className="grid2"><label className="f">Who sees it<select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value as Notice['audience'] })}><option value="all">Everyone</option><option value="free">Starter only</option><option value="paid">Pro & Ultra only</option></select></label>
        <label className="f">Type<select value={f.tone} onChange={(e) => setF({ ...f, tone: e.target.value as Notice['tone'] })}><option value="new">New feature</option><option value="info">Information</option><option value="warn">Important</option></select></label></div>
      <button className="btn pri">Publish notice</button>
    </form>
    <div className="card"><h3>Notices</h3>
      {list.length ? <div className="tlist">{list.map((n) => <div key={n.id} className="trow" style={{ cursor: 'default' }}><span className="tsub"><b>{n.title}</b><span className="mute small">{fdt(n.at)} · {n.audience === 'all' ? 'Everyone' : n.audience === 'free' ? 'Starter' : 'Pro & Ultra'}</span></span>
        <span className={'tag ' + (n.on ? 'ok' : '')}>{n.on ? 'Showing' : 'Hidden'}</span>
        <button className="btn sm" onClick={() => a.act(async () => { await updateDoc(doc(db, 'notices', n.id!), { on: !n.on }); load(); }, n.on ? 'Notice hidden' : 'Notice shown')}>{n.on ? 'Hide' : 'Show'}</button>
        <button className="btn sm dng" onClick={() => { if (confirm('Delete this notice?')) a.act(async () => { await deleteDoc(doc(db, 'notices', n.id!)); load(); }, 'Notice deleted'); }}>Delete</button></div>)}</div> : <p className="empty">No notices yet.</p>}
    </div>
  </div>);
}
