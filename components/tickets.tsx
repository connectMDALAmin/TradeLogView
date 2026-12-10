'use client';
import { useEffect, useRef, useState } from 'react';
import { Ticket, TMsg, STATUS_LABEL, replyTicket, setTicketStatus, markRead } from '@/lib/tickets';
import { fdt } from '@/lib/format';
import { useToast } from './ui';

export const StatusTag = ({ s }: { s: string }) => <span className={'tag ' + (s === 'answered' ? 'ok' : s === 'closed' ? '' : 'bad')}>{STATUS_LABEL[s] || s}</span>;

/** Conversation view shared by the user's Support page and the admin Support tab. */
export function TicketThread({ t, asAdmin, me, onBack, canned, extra, readOnly }: { t: Ticket; asAdmin: boolean; me: string; onBack: () => void; canned?: { title: string; text: string }[]; extra?: React.ReactNode; readOnly?: boolean }) {
  const toast = useToast(); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const end = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!readOnly && (asAdmin ? t.unreadAdmin : t.unreadUser)) markRead(t.id, asAdmin).catch(() => {}); end.current?.scrollIntoView({ block: 'nearest' }); }, [t.id, t.msgs.length]); // eslint-disable-line
  const send = async (e: React.FormEvent) => {
    e.preventDefault(); const x = text.trim(); if (!x) return; setBusy(true);
    try { const m: TMsg = { from: asAdmin ? 'admin' : 'user', name: me, text: x.slice(0, 4000), at: Date.now() }; await replyTicket(t.id, m, asAdmin); setText(''); }
    catch (err: any) { toast('Could not send: ' + (err.message || err)); } finally { setBusy(false); }
  };
  const status = async (s: Ticket['status']) => { try { await setTicketStatus(t.id, s); toast(s === 'closed' ? 'Ticket closed' : 'Ticket reopened'); } catch (err: any) { toast('Failed: ' + (err.message || err)); } };
  return (
    <div className="card tthread">
      <div className="tth">
        <button className="btn sm" onClick={onBack} aria-label="Back to tickets">‹</button>
        <div style={{ minWidth: 0, flex: 1 }}><h3 style={{ margin: 0 }}>{t.subject}</h3><span className="mute small">#{t.id.slice(0, 6).toUpperCase()} · {t.category} · opened {fdt(t.at)}{asAdmin ? ` · ${t.userName} (${t.userEmail})` : ''}</span></div>
        <StatusTag s={t.status} />
        {readOnly ? null : t.status === 'closed' ? <button className="btn sm" onClick={() => status('open')}>Reopen</button> : <button className="btn sm" onClick={() => status('closed')}>Close ticket</button>}
      </div>
      <div className="msgs">
        {t.msgs.map((m, i) => (<div key={i} className={'tmsg ' + (m.from === 'admin' ? 'staff' : 'cust') + ((m.from === 'admin') === asAdmin ? ' mine' : '')}>
          <div className="tmeta"><b>{m.from === 'admin' ? `${m.name || 'Support'} · TradeLogView support` : m.name}</b><span>{fdt(m.at)}</span></div>
          <p>{m.text}</p></div>))}
        <div ref={end} />
      </div>
      {readOnly ? <p className="mute small" style={{ textAlign: 'center' }}>Read-only: your role cannot reply.</p> : t.status === 'closed' ? <p className="mute small" style={{ textAlign: 'center' }}>This ticket is closed. Reopen it to reply.</p> :
        <form onSubmit={send} className="treply">{asAdmin && (canned?.length || extra) ? <div className="tcanned">{canned && canned.length > 0 && <select value="" aria-label="Insert a saved reply" onChange={(e) => { const c = canned[+e.target.value]; if (c) setText((x) => (x ? x + '\n\n' : '') + c.text.replace(/\{name\}/g, t.userName.split(' ')[0])); }}><option value="">Insert a saved reply…</option>{canned.map((c, i) => <option key={i} value={i}>{c.title}</option>)}</select>}{extra}</div> : null}<textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={asAdmin ? 'Write a reply to the user…' : 'Write a reply…'} maxLength={4000}
          onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit(); }} />
          <button className="btn pri" disabled={busy || !text.trim()}>{busy ? 'Sending…' : 'Send reply'}</button></form>}
    </div>
  );
}
