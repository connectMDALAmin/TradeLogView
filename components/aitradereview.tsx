'use client';
// "AI review" card on a trade page: one review per trade (re-running replaces it), paid with AI credits.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { fdt } from '@/lib/format';
import type { ReviewOut } from '@/lib/aireview';
import type { Trade } from '@/lib/stats';
import { catsOf, tagsOf } from '@/lib/tags';
import { money } from '@/lib/format';
import { askAI } from './askai';
import { Ico, useToast } from './ui';

type Saved = { createdMs: number; out: ReviewOut; withNote: boolean };
const VERDICT = { good: ['Good trade', 'pos'], mixed: ['Mixed', ''], poor: ['Needs work', 'neg'] } as const;

export function AiTradeReview({ trade, tradeId, hasNote, mistakes, addMistake }: { trade: Trade; tradeId: string; hasNote: boolean; mistakes: string[]; addMistake: (m: string) => void }) {
  const { user, demo, trades, profile } = useApp(); const toast = useToast();
  const pattern = useMemo(() => {
    // Of this trade's mistake/emotion tags, the one with the worst total across all trades: "You tagged FOMO on 52 trades. All 52 cost you $18,911."
    const best = catsOf(profile).filter((c) => c.id === 'mistakes' || c.id === 'emotions').flatMap((c) => tagsOf(trade, c.id).map((k) => { const ts = trades.filter((x) => tagsOf(x, c.id).includes(k)); return { k, n: ts.length, net: ts.reduce((a, x) => a + x.pnl, 0) }; })).filter((x) => x.n >= 2).sort((a, b) => a.net - b.net)[0];
    return best && best.net < 0 ? best : null;
  }, [trade, trades, profile]);
  const [rv, setRv] = useState<Saved | null | undefined>(undefined), [credits, setCredits] = useState<{ used: number; limit: number; cost?: { review: number } } | null>(null);
  const [available, setAvailable] = useState(true), [busy, setBusy] = useState(false), [withNote, setWithNote] = useState(false);
  const call = async (method: 'GET' | 'POST', body?: unknown, q = '') => {
    const r = await fetch('/api/ai' + q, { method, cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user!.getIdToken()) }, body: body ? JSON.stringify(body) : undefined });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { if (d.attempts || d.sample) console.warn('AI debug (admins only):', d.attempts || d.sample); throw new Error(d.error || 'Something went wrong.'); }
    return d;
  };
  useEffect(() => {
    setRv(undefined);
    if (!user || demo) { setRv(null); return; }
    call('GET', undefined, '?trade=' + encodeURIComponent(tradeId)).then((d) => { setRv(d.review); setCredits(d.credits); setAvailable(d.available); }).catch(() => setRv(null));
  }, [tradeId, user?.uid, demo]); // eslint-disable-line

  const cost = credits?.cost?.review ?? 1, unlimited = credits?.limit === -1;
  const left = credits ? (unlimited ? Infinity : Math.max(0, credits.limit - credits.used)) : 0;
  const run = async () => {
    if (demo) { toast('Sign up to get AI reviews of your own trades.'); return; }
    setBusy(true);
    try { const d = await call('POST', { action: 'review', tradeId, withNote }); setRv(d.review); setCredits((c) => ({ ...(c || {}), ...d.credits })); }
    catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const o = rv?.out, v = o ? VERDICT[o.verdict] : null;
  const todo = (o?.suggestMistakes || []).filter((m) => !mistakes.includes(m));

  return (<div className="card airev">
    <h3><span><Ico k="spark" /> AI trade review</span>{o && <span className={'tag ' + (v![1] === 'pos' ? 'long' : v![1] === 'neg' ? 'short' : '')}>{v![0]}</span>}</h3>
    {pattern && <div className="pattern"><span>You tagged “{pattern.k}” on {pattern.n} trades.</span><b>All {pattern.n} cost you <span className="neg">{money(-pattern.net, 0)}</span>.</b><button type="button" className="linkbtn small" onClick={() => askAI(`Why do my “${pattern.k}” trades lose, and how do I stop them?`)}>Ask why →</button></div>}
    {rv === undefined ? <p className="mute small">Loading…</p> : o ? <>
      <p className="aititle" style={{ fontSize: 17 }}>{o.headline}</p>
      <div className="aigrid">
        {o.good.length > 0 && <div className="aibox good"><h4>✅ Done well</h4><ul>{o.good.map((x) => <li key={x}>{x}</li>)}</ul></div>}
        {o.improve.length > 0 && <div className="aibox leak"><h4>🔧 Do better</h4><ul>{o.improve.map((x) => <li key={x}>{x}</li>)}</ul></div>}
      </div>
      {todo.length > 0 && <p className="small" style={{ margin: 0 }}>Suggested mistake tags: {todo.map((m) => <button key={m} type="button" className="chip" onClick={() => { addMistake(m); toast(`Added “${m}”. Save to keep it.`); }}>+ {m}</button>)}</p>}
      {o.playbook && <p className="pbline"><span>Playbook</span>{o.playbook}</p>}
      {o.lesson && <p className="aimind">💡 {o.lesson}</p>}
      <p className="mute small" style={{ margin: 0 }}>Reviewed {fdt(rv!.createdMs)}{rv!.withNote ? ' · with your note' : ''} · the AI sees only this trade’s numbers{rv!.withNote ? ', your note' : ''} and your history totals. Not financial advice.</p>
    </> : <p className="mute small" style={{ margin: 0 }}>Get an honest second opinion on this trade: what you did well, what to do better and which mistake tags fit. It compares the trade with your own history for this symbol, setup and time of day.</p>}
    {rv !== undefined && <div className="aictrl">
      {hasNote && <label className="chip"><input type="checkbox" checked={withNote} onChange={(e) => setWithNote(e.target.checked)} />Include my trade note</label>}
      <button className={'btn ' + (o ? 'sm' : 'pri')} disabled={busy || !available || left < cost} onClick={run}>{busy ? 'Reviewing…' : `${o ? 'Review again' : 'Review with AI'} · ${cost} credit${cost === 1 ? '' : 's'}`}</button>
      {credits && <span className="mute small">{unlimited ? 'Unlimited credits' : `${left} credits left this month`}{!unlimited && left < cost && <> · <Link href="/app/billing" style={{ textDecoration: 'underline' }}>Get more</Link></>}</span>}
      {!available && <span className="small mute">The AI coach is being set up.</span>}
    </div>}
  </div>);
}
