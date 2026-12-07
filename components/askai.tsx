'use client';
// "Ask AI": a chat about the trader's own journal, available on every app page (button or Ctrl/⌘+K).
import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { aiFetch } from '@/lib/aiclient';
import { Md } from './md';
import type { Action, Chart } from '@/lib/aiask';
import { catsOf, tagsOf, withTags } from '@/lib/tags';
import { newRule, ruleName } from '@/lib/progress';
import { access } from '@/lib/plans';
import { sm } from '@/lib/format';
import { useToast } from './ui';
import { Ico } from './ui';

type Msg = { role: 'user' | 'ai'; text: string; followUps?: string[]; err?: boolean; chart?: Chart | null; actions?: (Action & { done?: boolean })[] };
const STARTERS = ['What is costing me the most money?', 'When do I trade best: day and hour?', 'Which setup should I trade more?', 'Am I improving compared to last month?', 'What happens after I lose two trades in a row?'];
const KEY = 'tlv.ask';

export function AskAI() {
  const { user, demo, trades, updateMany, journal, saveJournal, progress, saveProgress, profile } = useApp(); const path = usePathname() || ''; const toast = useToast();
  const [open, setOpen] = useState(false), [msgs, setMsgs] = useState<Msg[]>([]), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [left, setLeft] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null), inp = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { try { const s = sessionStorage.getItem(KEY); if (s) setMsgs(JSON.parse(s)); } catch { /* private mode */ } }, []);
  useEffect(() => { try { sessionStorage.setItem(KEY, JSON.stringify(msgs.slice(-20))); } catch { /* ignore */ } box.current?.scrollTo({ top: box.current.scrollHeight, behavior: 'smooth' }); }, [msgs]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); } if (e.key === 'Escape') setOpen(false); };
    const ev = (e: Event) => { setOpen(true); const t = (e as CustomEvent).detail; if (typeof t === 'string') setTimeout(() => ask(t), 50); };
    window.addEventListener('keydown', k); window.addEventListener('tlv:ask', ev); return () => { window.removeEventListener('keydown', k); window.removeEventListener('tlv:ask', ev); };
  });
  useEffect(() => { if (open) setTimeout(() => inp.current?.focus(), 60); }, [open]);

  const tradeId = path.match(/^\/app\/trades\/([^/]+)/)?.[1];
  const ask = async (text: string) => {
    const t = text.trim(); if (!t || busy) return;
    const hist = msgs.filter((m) => !m.err).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { role: 'user', text: t }]); setQ('');
    if (demo) { setMsgs((m) => [...m, { role: 'ai', text: 'In the demo I can’t read real data. **Create a free account**, import your trades and ask me anything: what costs you money, your best hours, your best setup, whether you are improving.', err: true }]); return; }
    setBusy(true);
    try { const d = await aiFetch(user, '/api/ai/coach', { action: 'ask', question: t, history: hist, context: tradeId ? { tradeId } : { page: path.replace('/app', '') || 'dashboard' } }); setMsgs((m) => [...m, { role: 'ai', text: d.answer, followUps: d.followUps, chart: d.chart, actions: d.actions }]); if (d.credits) setLeft(d.credits.limit < 0 ? -1 : d.credits.limit - d.credits.used); }
    catch (e: any) { setMsgs((m) => [...m, { role: 'ai', text: e.message + (e.upgrade ? ' [Get more credits](/app/billing)' : ''), err: true }]); }
    finally { setBusy(false); }
  };

  const doAction = async (mi: number, ai: number) => {
    const a = msgs[mi].actions![ai];
    try {
      if (a.type === 'tag') {
        const ids = new Set(a.tradeIds), cats = catsOf(profile);
        const ch = trades.filter((t) => ids.has(t.id) && !tagsOf(t, a.cat).includes(a.value)).map((t) => withTags(t, { ...Object.fromEntries(cats.map((c) => [c.id, tagsOf(t, c.id)])), [a.cat]: [...tagsOf(t, a.cat), a.value] }));
        await updateMany(ch); toast(`Tagged ${ch.length} trade${ch.length === 1 ? '' : 's'}`);
      } else if (a.type === 'note') {
        const t = trades.find((x) => x.id === a.tradeId); if (!t) throw new Error('Trade not found.');
        await updateMany([{ ...t, notes: (t.notes ? t.notes.trimEnd() + '\n\n' : '') + a.text }]); toast('Added to the trade note');
      } else if (a.type === 'journal') {
        const j = journal[a.day] || {}, old = (j[a.field] || '').trim();
        await saveJournal(a.day, { ...j, [a.field]: old ? old + '\n\n' + a.text : a.text }); toast('Written to your journal');
      } else {
        if (access(profile).plan === 'free' && progress.rules.filter((r) => !r.off).length >= 3) throw new Error('The free plan tracks 3 rules. Upgrade for more, or remove one first.');
        await saveProgress({ ...progress, rules: [...progress.rules, newRule(a.kind, a.n, a.n2, a.text)] }); toast('Rule added to your Progress tracker');
      }
      setMsgs((m) => m.map((x, i) => (i === mi ? { ...x, actions: x.actions!.map((y, j) => (j === ai ? { ...y, done: true } : y)) } : x)));
    } catch (e: any) { toast(e.message || 'Could not do that.'); }
  };
  if (path.startsWith('/app/admin')) return null;
  return (<>
    <button type="button" className={'askfab' + (open ? ' on' : '')} onClick={() => setOpen(!open)} aria-label="Ask AI about your trading" title="Ask AI (Ctrl/⌘ + K)"><Ico k="spark" /><span>Ask AI</span><kbd>⌘K</kbd></button>
    {open && <div className="askpanel" role="dialog" aria-label="Ask AI">
      <div className="askhd"><b><Ico k="spark" /> Ask your journal</b><span className="mute small">{tradeId ? 'Looking at this trade' : 'Answers come from your own trades'}</span>
        {msgs.length > 0 && <button className="linkbtn small" onClick={() => setMsgs([])}>New chat</button>}<button className="x" onClick={() => setOpen(false)} aria-label="Close">×</button></div>
      <div className="askbody" ref={box}>
        {!msgs.length && <div className="askhello">
          <h3>What do you want to know about your trading?</h3>
          <p className="mute small">I read your {trades.length ? trades.length.toLocaleString() + ' ' : ''}trades and work out the numbers exactly. Try one:</p>
          <div className="askchips">{(tradeId ? ['What went wrong in this trade?', 'How do trades like this usually go for me?', ...STARTERS.slice(0, 2)] : STARTERS).map((s) => <button key={s} type="button" onClick={() => ask(s)}>{s}</button>)}</div>
        </div>}
        {msgs.map((m, i) => <div key={i} className={'askmsg ' + m.role + (m.err ? ' err' : '')}>
          {m.role === 'ai' ? <div className="md">{m.err && m.text.includes('[Get more credits]') ? <p>{m.text.replace(' [Get more credits](/app/billing)', '')} <Link href="/app/billing">Get more credits</Link></p> : <Md text={m.text} />}</div> : <p>{m.text}</p>}
          {m.chart && <MiniBars c={m.chart} />}
          {m.actions && m.actions.length > 0 && <div className="askacts">{m.actions.map((a, j) => <div key={j} className={'askact' + (a.done ? ' done' : '')}>
            <div><b>{a.label}</b>{a.type === 'rule' ? <span>{ruleName(newRule(a.kind, a.n, a.n2, a.text))}</span> : a.type !== 'tag' ? <span className="clip">{a.text}</span> : null}</div>
            {a.done ? <span className="pos small">✓ Done</span> : <button type="button" className="btn sm pri" onClick={() => doAction(i, j)}>Confirm</button>}
          </div>)}</div>}
          {m.followUps && i === msgs.length - 1 && <div className="askchips sm">{m.followUps.map((f) => <button key={f} type="button" onClick={() => ask(f)}>{f}</button>)}</div>}
        </div>)}
        {busy && <div className="askmsg ai"><div className="typing"><i /><i /><i /></div><span className="mute small">Crunching your numbers…</span></div>}
      </div>
      <form className="askin" onSubmit={(e) => { e.preventDefault(); ask(q); }}>
        <textarea ref={inp} rows={1} value={q} maxLength={500} placeholder="Ask anything about your trades…" onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(q); } }} />
        <button className="btn pri" disabled={busy || !q.trim()} aria-label="Send">↑</button>
      </form>
      <p className="askfoot mute">1 credit per question{left !== null ? ` · ${left < 0 ? 'unlimited' : left + ' left'}` : ''} · Not financial advice</p>
    </div>}
  </>);
}
/** Open the chat with a question from anywhere. */
export const askAI = (q?: string) => window.dispatchEvent(new CustomEvent('tlv:ask', { detail: q }));

/** Small bar chart for chat answers; the numbers come from the server, not the model. */
function MiniBars({ c }: { c: Chart }) {
  const max = Math.max(1e-9, ...c.rows.map((r) => Math.abs(r.v))), neg = c.rows.some((r) => r.v < 0);
  const fmt = (v: number) => (c.metric === 'net' ? sm(v) : c.metric === 'winRatePct' ? Math.round(v) + '%' : String(v));
  return (<div className="minibars">{c.title && <b>{c.title}</b>}
    {c.rows.map((r) => <div key={r.k} className="mbrow"><span className="k">{r.k}</span><span className="bar">{neg && <i className="mid" />}<i className={r.v < 0 ? 'n' : 'p'} style={{ width: (Math.abs(r.v) / max) * (neg ? 50 : 100) + '%', [r.v < 0 ? 'right' : 'left']: neg ? '50%' : 0 } as any} /></span><span className={'v ' + (c.metric === 'net' ? (r.v >= 0 ? 'pos' : 'neg') : '')}>{fmt(r.v)}</span></div>)}
  </div>);
}
