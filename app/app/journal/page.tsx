'use client';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useApp, JournalEntry } from '@/lib/store';
import { stats, Trade } from '@/lib/stats';
import { cls, fdate, pct, sm, ymd } from '@/lib/format';
import { TradeDrawer, TradeTable } from '@/components/trades';
import { useToast } from '@/components/ui';
import { DEFAULT_CHECKLIST, PREMARKET_TEMPLATE, REVIEW_TEMPLATE } from '@/lib/tags';

const dlabel = (k: string) => { const d = new Date(k + 'T12:00'); return d.toLocaleDateString('en-US', d.getFullYear() === new Date().getFullYear() ? { weekday: 'short', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }); };
const MOODS = ['Calm', 'Focused', 'Confident', 'Tired', 'Anxious', 'Frustrated', 'Greedy'];

function Journal() {
  const { trades, journal, saveJournal, demo, profile } = useApp(); const checklist = profile?.checklist && profile.checklist.length ? profile.checklist : DEFAULT_CHECKLIST; const toast = useToast(); const qp = useSearchParams();
  const days = useMemo(() => { const s = new Set(trades.map((t) => ymd(t.closeTime))); Object.keys(journal).forEach((k) => s.add(k)); return Array.from(s).sort().reverse(); }, [trades, journal]);
  const [d, setD] = useState(qp.get('d') || days[0] || ymd(new Date()));
  const [e, setE] = useState<JournalEntry>({}); const [open, setOpen] = useState<Trade | null>(null); const [page, setPage] = useState(0);
  useEffect(() => { const q = qp.get('d'); if (q) setD(q); }, [qp]);
  useEffect(() => { setE(journal[d] || {}); }, [d, journal]);
  const ts = trades.filter((t) => ymd(t.closeTime) === d), s = stats(ts);
  const scrolled = useRef(false);
  useEffect(() => { scrolled.current = false; const i = days.indexOf(d); if (i >= 0) setPage(Math.floor(i / 30)); }, [d, days]);
  const PER = 30, shown = days.slice(page * PER, page * PER + PER);
  const save = async (ev: React.FormEvent) => { ev.preventDefault(); await saveJournal(d, e); toast(demo ? 'Saved for this session (demo)' : 'Journal saved'); };
  return (
    <div className="row jrow" style={{ gridTemplateColumns: 'minmax(0,260px) minmax(0,1fr)' }}>
      <div className="card"><h3>Days</h3>
        <label className="f">Pick a date<input type="date" value={d} onChange={(x) => x.target.value && setD(x.target.value)} /></label>
        <div className="daylist">{shown.map((k) => { const n = trades.filter((t) => ymd(t.closeTime) === k), v = n.reduce((a, t) => a + t.pnl, 0);
          return <button key={k} ref={k === d ? (el) => { if (el && !scrolled.current) { scrolled.current = true; el.scrollIntoView({ block: 'nearest' }); } } : undefined} className={'lrow ' + (k === d ? 'on' : '')} onClick={() => setD(k)} style={{ width: '100%', background: k === d ? 'var(--panel2)' : 'none', border: 0, borderRadius: 8, padding: '8px 10px' }}>
            <span>{dlabel(k)}{journal[k] ? ' ✎' : ''}</span><b className={cls(v)}>{n.length ? sm(v) : '—'}</b></button>; })}</div>
        {days.length > PER && <div className="pager"><button className="btn sm" disabled={!page} onClick={() => setPage(page - 1)}>‹</button><span>{page + 1}/{Math.ceil(days.length / PER)}</span><button className="btn sm" disabled={(page + 1) * PER >= days.length} onClick={() => setPage(page + 1)}>›</button></div>}
      </div>
      <div style={{ display: 'grid', gap: 14, alignContent: 'start' }}>
        <div className="card"><h3>{new Date(d + 'T12:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })}</h3>
          <div className="facts auto">
            <div><span>Net P&L</span><b className={cls(s.net)}>{sm(s.net)}</b></div><div><span>Trades</span><b>{s.n}</b></div><div><span>Win rate</span><b>{pct(s.wr, 0)}</b></div><div><span>Fees</span><b>{sm(-s.fees)}</b></div></div>
          {ts.length ? <TradeTable trades={ts} compact onOpen={setOpen} /> : <p className="empty">No trades closed on this day.</p>}
        </div>
        <form className="card" onSubmit={save}><h3>Journal entry</h3>
          <div className="f"><span className="small" style={{ fontWeight: 600 }}>Daily checklist <span className="mute" style={{ fontWeight: 400 }}>· {checklist.filter((c) => e.checks?.[c]).length}/{checklist.length} done</span></span>
            <div className="checklist">{checklist.map((c) => <label key={c} className={e.checks?.[c] ? 'done' : ''}><input type="checkbox" checked={!!e.checks?.[c]} onChange={(x) => setE({ ...e, checks: { ...(e.checks || {}), [c]: x.target.checked } })} />{c}</label>)}</div></div>
          <div className="f"><span className="small" style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Pre-market plan{!e.plan && <button type="button" className="linkbtn small" style={{ textDecoration: 'underline' }} onClick={() => setE({ ...e, plan: PREMARKET_TEMPLATE })}>Use template</button>}</span><textarea value={e.plan || ''} onChange={(x) => setE({ ...e, plan: x.target.value })} placeholder="What will you trade, and what are your rules today?" style={{ minHeight: 120 }} /></div>
          <div className="f"><span className="small" style={{ fontWeight: 600, display: 'flex', justifyContent: 'space-between', gap: 8 }}>Post-session review{!e.review && <button type="button" className="linkbtn small" style={{ textDecoration: 'underline' }} onClick={() => setE({ ...e, review: REVIEW_TEMPLATE })}>Use template</button>}</span><textarea value={e.review || ''} onChange={(x) => setE({ ...e, review: x.target.value })} placeholder="What went well? What will you change tomorrow?" style={{ minHeight: 120 }} /></div>
          <div className="grid2"><label className="f">Mood<select value={e.mood || ''} onChange={(x) => setE({ ...e, mood: x.target.value })}><option value="">—</option>{MOODS.map((m) => <option key={m}>{m}</option>)}</select></label>
            <div className="chk" style={{ alignSelf: 'end', paddingBottom: 14 }}><input type="checkbox" id="fp" checked={!!e.followed} onChange={(x) => setE({ ...e, followed: x.target.checked })} /><label htmlFor="fp">I followed my plan</label></div></div>
          <button className="btn pri">Save entry</button>
        </form>
      </div>
      <TradeDrawer trade={open} onClose={() => setOpen(null)} />
    </div>
  );
}
export default function Page() { return <Suspense fallback={null}><Journal /></Suspense>; }
