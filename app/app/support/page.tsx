'use client';
import { useState } from 'react';
import { useApp } from '@/lib/store';
import { useTickets, createTicket, TICKET_CATS } from '@/lib/tickets';
import { fdt } from '@/lib/format';
import { CONTACT_EMAIL } from '@/lib/plans';
import { TicketThread, StatusTag } from '@/components/tickets';
import { useToast } from '@/components/ui';

export default function Support() {
  const { user, profile, demo, config } = useApp(); const toast = useToast();
  const { list, err } = useTickets(user?.uid);
  const [open, setOpen] = useState<string | null>(null); const [form, setForm] = useState(false);
  const [v, setV] = useState({ subject: '', category: TICKET_CATS[0], text: '' }); const [busy, setBusy] = useState(false);
  const cur = list.find((x) => x.id === open);
  if (demo) return <div className="card"><h3>Support</h3><p className="mute">Create a free account to open support tickets.</p></div>;
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); if (!user || !profile) return;
    if (v.subject.trim().length < 4 || v.text.trim().length < 10) { toast('Add a short subject and describe the problem'); return; }
    setBusy(true);
    try { const id = await createTicket({ userId: user.uid, userEmail: user.email || '', userName: profile.name, subject: v.subject.trim().slice(0, 120), category: v.category, text: v.text.trim().slice(0, 4000) }); setV({ subject: '', category: TICKET_CATS[0], text: '' }); setForm(false); setOpen(id); toast('Ticket sent. We will reply here.'); }
    catch (e2: any) { toast('Could not send: ' + (e2.message || e2)); } finally { setBusy(false); }
  };
  if (cur && profile) return <TicketThread t={cur} asAdmin={false} me={profile.name} onBack={() => setOpen(null)} />;
  return (<>
    <div className="card" style={{ marginBottom: 14, display: 'flex', gap: 14, alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <div><h3 style={{ margin: 0 }}>Need help?</h3><p className="mute small" style={{ margin: '4px 0 0' }}>Open a ticket and our team replies here. You also see the reply as a badge on Support in the menu.{' '}Email: <a href={'mailto:' + CONTACT_EMAIL}><b>{CONTACT_EMAIL}</b></a></p></div>
      <button className="btn pri" onClick={() => setForm(!form)}>{form ? 'Cancel' : '+ New ticket'}</button>
    </div>
    {form && <form className="card" onSubmit={submit} style={{ marginBottom: 14 }}>
      <h3>New ticket</h3>
      <div className="grid2"><label className="f">Subject<input value={v.subject} onChange={(e) => setV({ ...v, subject: e.target.value })} maxLength={120} placeholder="e.g. My payment is not approved yet" required /></label>
        <label className="f">Topic<select value={v.category} onChange={(e) => setV({ ...v, category: e.target.value })}>{TICKET_CATS.map((c) => <option key={c}>{c}</option>)}</select></label></div>
      <label className="f">Describe the problem<textarea value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} maxLength={4000} style={{ minHeight: 140 }} placeholder="What happened, what you expected, and any transaction ID or account number that helps. Never share your password." required /></label>
      <button className="btn pri" disabled={busy}>{busy ? 'Sending…' : 'Send ticket'}</button>
    </form>}
    <div className="card"><h3>Your tickets</h3>
      {err && <p className="small neg">{err}</p>}
      {list.length ? <div className="tlist">{list.map((t) => (
        <button key={t.id} className={'trow ' + (t.unreadUser ? 'unread' : '')} onClick={() => setOpen(t.id)}>
          <span className="tsub"><b>{t.subject}</b><span className="mute small">#{t.id.slice(0, 6).toUpperCase()} · {t.category} · {t.msgs.length} message{t.msgs.length === 1 ? '' : 's'}</span></span>
          <span className="mute small">{fdt(t.updatedAt)}</span>{t.unreadUser && <span className="tag ok">New reply</span>}<StatusTag s={t.status} /></button>))}</div>
        : <p className="empty">No tickets yet.</p>}
    </div>
  </>);
}
