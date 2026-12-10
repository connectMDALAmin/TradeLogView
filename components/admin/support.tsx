'use client';
// Admin → Support: tickets with saved replies and assignment, and the saved-replies editor.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { fdt } from '@/lib/format';
import { isStaff } from '@/lib/roles';
import { StatusTag, TicketThread } from '@/components/tickets';
import { useAdmin } from './shell';

type Canned = { title: string; text: string };
const DEFAULT_CANNED: Canned[] = [
  { title: 'Thanks, looking into it', text: 'Hi {name},\n\nThanks for writing to us. We are looking into this and will get back to you soon.' },
  { title: 'How to export MT4/MT5 history', text: 'Hi {name},\n\nIn MetaTrader, open the History tab, right-click, choose Report (or Save as Report in MT4) and save the HTML file. Then drop that file into Import in TradeLogView. Our guide has pictures: https://tradelogview.com/guides/export-mt5-trade-history' },
  { title: 'Payment received, plan on', text: 'Hi {name},\n\nWe have confirmed your payment and your plan is now active. Thank you for supporting TradeLogView!' },
];
export function useCanned() {
  const [list, setList] = useState<Canned[]>(DEFAULT_CANNED), [saved, setSaved] = useState(false);
  useEffect(() => onSnapshot(doc(db, 'staff', 'canned'), (s) => { if (s.exists()) { setList((s.data().items || []) as Canned[]); setSaved(true); } }, () => {}), []);
  return { list, saved, save: (items: Canned[]) => setDoc(doc(db, 'staff', 'canned'), { items, updatedAt: Date.now() }) };
}

export function Tickets() {
  const a = useAdmin(); const sp = useSearchParams(); const { list: canned } = useCanned();
  const [open, setOpen] = useState<string | null>(sp.get('t')), [f, setF] = useState<'active' | 'mine' | 'unassigned' | 'closed' | 'all'>('active');
  const onlyUser = sp.get('u');
  const staff = a.users.filter((u) => isStaff(u) && u.role !== 'viewer');
  const cur = a.tickets.find((t) => t.id === open);
  const assign = (id: string, uid: string) => { const s = staff.find((x) => x.uid === uid); a.act(() => updateDoc(doc(db, 'tickets', id), { assignee: uid, assigneeName: s?.name || '' }), uid ? `Ticket assigned to ${s?.name}` : 'Ticket unassigned'); };
  if (cur) return <TicketThread t={cur} asAdmin readOnly={!a.can('support')} me={a.me} onBack={() => setOpen(null)} canned={canned}
    extra={a.can('support') ? <select value={cur.assignee || ''} onChange={(e) => assign(cur.id, e.target.value)} aria-label="Assign this ticket"><option value="">Not assigned</option>{staff.map((s) => <option key={s.uid} value={s.uid}>{s.uid === a.uid ? 'Me (' + s.name + ')' : s.name}</option>)}</select> : null} />;
  const base = onlyUser ? a.tickets.filter((t) => t.userId === onlyUser) : a.tickets;
  const match = (t: typeof base[number], k: typeof f) => k === 'all' ? true : k === 'closed' ? t.status === 'closed' : k === 'mine' ? t.assignee === a.uid && t.status !== 'closed' : k === 'unassigned' ? !t.assignee && t.status !== 'closed' : t.status !== 'closed';
  const shown = base.filter((t) => match(t, f));
  return (<div className="card"><h3>Support tickets<span className="mute small">{a.tickets.filter((t) => t.unreadAdmin).length} waiting for a reply</span></h3>
    {onlyUser && <p className="small">Showing one member’s tickets. <Link href="/admin/tickets">Show all</Link></p>}
    <div className="chips" style={{ marginBottom: 12 }}>{([['active', 'Open & answered'], ['mine', 'Assigned to me'], ['unassigned', 'Not assigned'], ['closed', 'Closed'], ['all', 'All']] as const).map(([k, l]) => <button key={k} className={'chip ' + (f === k ? 'on' : '')} onClick={() => setF(k)}>{l}<i>{base.filter((t) => match(t, k)).length}</i></button>)}</div>
    {shown.length ? <div className="tlist">{shown.map((t) => (
      <button key={t.id} className={'trow ' + (t.unreadAdmin ? 'unread' : '')} onClick={() => setOpen(t.id)}>
        <span className="tsub"><b>{t.subject}</b><span className="mute small">{t.userName} · {t.userEmail} · {t.category} · {t.msgs.length} msg{t.assigneeName ? ' · ' + t.assigneeName : ''}</span></span>
        <span className="mute small">{fdt(t.updatedAt)}</span>{t.unreadAdmin && <span className="tag bad">Needs reply</span>}<StatusTag s={t.status} /></button>))}</div>
      : <p className="empty">No tickets here.</p>}
  </div>);
}

export function SavedReplies() {
  const a = useAdmin(); const { list, save } = useCanned(); const [items, setItems] = useState<Canned[]>(list);
  useEffect(() => setItems(list), [list]);
  const up = (i: number, k: keyof Canned, v: string) => setItems(items.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (<form className="card" onSubmit={(e) => { e.preventDefault(); a.act(() => save(items.filter((x) => x.title.trim() && x.text.trim())), 'Saved replies updated'); }}>
    <h3>Saved replies<span className="mute small">Insert them in a ticket with one click. Write {'{name}'} for the member’s first name.</span></h3>
    {items.map((c, i) => <div key={i} className="payinfo" style={{ marginBottom: 10 }}>
      <label className="f">Title<input value={c.title} onChange={(e) => up(i, 'title', e.target.value)} maxLength={80} /></label>
      <label className="f">Reply<textarea rows={4} value={c.text} onChange={(e) => up(i, 'text', e.target.value)} maxLength={3000} /></label>
      <button type="button" className="btn sm dng" onClick={() => setItems(items.filter((_, j) => j !== i))}>Remove</button></div>)}
    <div style={{ display: 'flex', gap: 8 }}><button type="button" className="btn sm" onClick={() => setItems([...items, { title: '', text: '' }])}>+ Add reply</button><button className="btn pri">Save replies</button></div>
  </form>);
}
