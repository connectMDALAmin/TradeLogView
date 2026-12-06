'use client';
// AI coach tabs: Today (Start my day + Review my day), Auto-tag rules, About me. Calm cards, one number that matters per card.
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { aiFetch } from '@/lib/aiclient';
import { cls, money, sm, ymd, fdt } from '@/lib/format';
import { Trade, byClose } from '@/lib/stats';
import { catsOf, tagsOf } from '@/lib/tags';
import type { PlanOut, SessionOut } from '@/lib/aiday';
import { planText, sessionText } from '@/lib/aiday';
import { FIELDS, TagRule, applyRules, preview } from '@/lib/aitag';
import { features } from '@/lib/aiask';
import { useToast } from './ui';
import { askAI } from './askai';

/** The pattern costing the most: a mistake or emotion tag, or a behaviour code can spot. */
export function topLeak(trades: Trade[], profile: Parameters<typeof catsOf>[0]) {
  const cats = catsOf(profile).filter((c) => c.id === 'mistakes' || c.id === 'emotions');
  const out: { label: string; what: string; n: number; net: number; ask: string }[] = [];
  for (const c of cats) {
    const m: Record<string, Trade[]> = {}; trades.forEach((t) => tagsOf(t, c.id).forEach((k) => (m[k] = m[k] || []).push(t)));
    Object.entries(m).forEach(([k, ts]) => { const net = ts.reduce((a, t) => a + t.pnl, 0); if (ts.length >= 3 && net < 0) out.push({ label: k, what: `You tagged “${k}” on ${ts.length} trades.`, n: ts.length, net, ask: `Why do my “${k}” trades lose, and how do I stop them?` }); });
  }
  if (trades.length >= 10) {
    const f = features(trades, new Date().getTimezoneOffset());
    const after = trades.filter((t) => (f.get(t.id)?.lossStreak || 0) >= 2), net = after.reduce((a, t) => a + t.pnl, 0);
    if (after.length >= 3 && net < 0) out.push({ label: 'after 2 losses', what: `You took ${after.length} trades right after two losses in a row.`, n: after.length, net, ask: 'What happens to my trading after two losses in a row?' });
    const quick = trades.filter((t) => { const x = f.get(t.id)?.minAfterLoss; return x != null && x < 10; }), qn = quick.reduce((a, t) => a + t.pnl, 0);
    if (quick.length >= 3 && qn < 0) out.push({ label: 'revenge', what: `${quick.length} trades were opened less than 10 minutes after a loss.`, n: quick.length, net: qn, ask: 'Am I revenge trading? Show me the numbers.' });
  }
  return out.sort((a, b) => a.net - b.net)[0] || null;
}

type Credits = { used: number; limit: number; cost?: Record<string, number> };
const leftOf = (c: Credits | null) => (!c ? 0 : c.limit < 0 ? Infinity : Math.max(0, c.limit - c.used));

/* ================= Today ================= */
export function TodayTab() {
  const { user, demo, trades, journal, saveJournal, acct } = useApp(); const toast = useToast();
  const [day, setDay] = useState(ymd(Date.now()));
  const [plan, setPlan] = useState<PlanOut | null>(null), [ses, setSes] = useState<{ out: SessionOut; createdMs: number; net: number; n: number } | null | undefined>(undefined);
  const [credits, setCredits] = useState<Credits | null>(null), [busy, setBusy] = useState(''), [notes, setNotes] = useState(true);
  const j = journal[day] || {};
  const dayTrades = useMemo(() => trades.filter((t) => ymd(t.closeTime) === day && (acct === 'all' || t.account === acct)).sort(byClose), [trades, day, acct]);
  useEffect(() => {
    setPlan(null); setSes(undefined);
    if (!user || demo) { setSes(null); return; }
    aiFetch(user, '/api/ai/coach?session=' + day).then((d) => { setSes(d.session); setCredits(d.credits); }).catch(() => setSes(null));
  }, [day, user?.uid, demo]); // eslint-disable-line

  const run = async (kind: 'plan' | 'session') => {
    if (demo) { toast('Create a free account to use the AI coach on your own trades.'); return; }
    setBusy(kind);
    try {
      const d = await aiFetch(user, '/api/ai/coach', { action: kind, day, withNotes: notes });
      setCredits((c) => ({ ...(c || { used: 0, limit: 0 }), ...d.credits }));
      if (kind === 'plan') {
        const p = d.plan as PlanOut; setPlan(p);
        const old = (j.plan || '').trim();
        await saveJournal(day, { ...j, focus: p.focus, plan: old && !old.startsWith('🎯 Focus') ? old + '\n\n' + planText(p) : planText(p) });
        toast('Your plan is saved in today’s journal');
      } else {
        const s = d.session; setSes(s);
        await saveJournal(day, { ...j, review: sessionText(s.out), next: s.out.tomorrow });
        toast('Review saved in your journal');
      }
    } catch (e: any) { toast(e.message); } finally { setBusy(''); }
  };
  const cost = credits?.cost || { plan: 2, session: 2 };
  const today = day === ymd(Date.now()), prevNext = useMemo(() => { const ds = Object.keys(journal).filter((d) => d < day && journal[d]?.next).sort(); return ds.length ? journal[ds[ds.length - 1]].next : ''; }, [journal, day]);
  const byId = new Map<string, Trade>(dayTrades.map((t: Trade) => [t.id, t] as [string, Trade]));

  return (<div className="aitoday">
    <div className="daybar"><button className="btn sm" onClick={() => setDay(ymd(new Date(day + 'T12:00').getTime() - 864e5))} aria-label="Previous day">‹</button>
      <input type="date" value={day} max={ymd(Date.now())} onChange={(e) => e.target.value && setDay(e.target.value)} aria-label="Day" />
      <button className="btn sm" disabled={today} onClick={() => setDay(ymd(new Date(day + 'T12:00').getTime() + 864e5))} aria-label="Next day">›</button>
      <span className="mute small">{dayTrades.length} trade{dayTrades.length === 1 ? '' : 's'}{dayTrades.length ? ' · ' : ''}{dayTrades.length > 0 && <span className={cls(dayTrades.reduce((a, t) => a + t.pnl, 0))}>{sm(dayTrades.reduce((a, t) => a + t.pnl, 0))}</span>}</span>
      {credits && <span className="mute small" style={{ marginLeft: 'auto' }}>{credits.limit < 0 ? 'Unlimited credits' : `${leftOf(credits)} credits left`}</span>}</div>

    <div className="aipair">
      <section className="card daycard">
        <span className="eyebrow">Before you trade</span>
        <h3>Start my day</h3>
        {j.focus ? <>
          <div className="focus"><span>Today’s focus</span><b>🎯 {j.focus}</b>{plan?.why && <em>{plan.why}</em>}</div>
          {plan ? <><ul className="clean">{plan.plan.map((x) => <li key={x}>{x}</li>)}</ul>{plan.stopIf.length > 0 && <p className="small"><b>Stop if:</b> {plan.stopIf.join(' · ')}</p>}{plan.mindset && <p className="aimind">{plan.mindset}</p>}</>
            : <p className="mute small">Your full plan is in the <Link href={'/app/journal?d=' + day}>journal for this day</Link>.</p>}
          <label className="keep"><input type="checkbox" checked={!!j.pr?.focus} onChange={(e) => saveJournal(day, { ...j, pr: { ...(j.pr || {}), focus: e.target.checked } })} /> I kept my focus rule {today ? 'today' : 'this day'}</label>
          <button className="linkbtn small" disabled={!!busy} onClick={() => run('plan')}>{busy === 'plan' ? 'Planning…' : `Plan again · ${cost.plan} credits`}</button>
        </> : <>
          <p className="lead">One rule to focus on, and a short plan built from <b>your own</b> history: your best hours, what went wrong last time, and the rule that costs you most.</p>
          {prevNext && <p className="small">Yesterday’s fix: <b>{prevNext}</b></p>}
          <button className="btn pri" disabled={!!busy} onClick={() => run('plan')}>{busy === 'plan' ? 'Planning your day…' : `Plan my day · ${cost.plan} credits`}</button>
        </>}
      </section>

      <section className="card daycard">
        <span className="eyebrow">After you trade</span>
        <h3>Review my day</h3>
        {ses === undefined ? <p className="mute small">Loading…</p> : ses ? <>
          <div className="grade"><b className={'g' + ses.out.grade}>{ses.out.grade}</b><div><p className="hl">{ses.out.headline}</p><span className="mute small">{ses.n} trades · <span className={cls(ses.net)}>{sm(ses.net)}</span> · reviewed {fdt(ses.createdMs)}</span></div></div>
          {ses.out.wentWell.length > 0 && <div className="aibox good"><h4>✅ Went well</h4><ul>{ses.out.wentWell.map((x) => <li key={x}>{x}</li>)}</ul></div>}
          {ses.out.mistakes.length > 0 && <div className="aibox leak"><h4>🔧 Cost you</h4><ul>{ses.out.mistakes.map((m) => <li key={m.what}>{m.what}{m.cost ? <b className="neg"> −{money(m.cost, 0)}</b> : null}</li>)}</ul></div>}
          {ses.out.trades.length > 0 && <ol className="tline">{ses.out.trades.map((x) => { const t = byId.get(x.id); return <li key={x.id}>{t ? <Link href={'/app/trades/' + t.id}><b>{new Date(t.openTime || t.closeTime).toTimeString().slice(0, 5)} {t.symbol}</b> <span className={cls(t.pnl)}>{sm(t.pnl)}</span></Link> : null}<span>{x.note}</span></li>; })}</ol>}
          <div className="tomorrow"><span>Tomorrow’s one fix</span><b>{ses.out.tomorrow}</b></div>
          <button className="linkbtn small" disabled={!!busy || !dayTrades.length} onClick={() => run('session')}>{busy === 'session' ? 'Reviewing…' : `Review again · ${cost.session} credits`}</button>
        </> : dayTrades.length ? <>
          <p className="lead">A coach’s read of the whole day: plan kept or not, the trades that cost you and what they cost, and <b>one fix for tomorrow</b>.</p>
          <label className="keep"><input type="checkbox" checked={notes} onChange={(e) => setNotes(e.target.checked)} /> Include my trade notes</label>
          <button className="btn pri" disabled={!!busy} onClick={() => run('session')}>{busy === 'session' ? 'Reviewing your day…' : `Review my day · ${cost.session} credits`}</button>
        </> : <p className="mute">No trades on this day yet. Come back after your session.</p>}
      </section>
    </div>
  </div>);
}

/* ================= Auto-tag rules ================= */
const EXAMPLES = ['Tag Revenge trade if I open a trade within 10 minutes after a loss', 'Tag Overtrading on my 5th trade of the day or later', 'Tag Oversized when size is more than 1.5× my usual size', 'Tag Ignored stop if the trade has no stop loss', 'Tag Impulsive if I held it less than 2 minutes and lost'];
const OPW: Record<string, string> = { '<': '<', '<=': '≤', '>': '>', '>=': '≥', '=': '=', '!=': '≠' };
export function TagRulesTab() {
  const { user, demo, trades, profile, aiCfg, saveAiCfg, updateMany } = useApp(); const toast = useToast();
  const cats = catsOf(profile), off = new Date().getTimezoneOffset();
  const [text, setText] = useState(''), [draft, setDraft] = useState<TagRule | null>(null), [busy, setBusy] = useState(false);
  const f = useMemo(() => features(trades, off), [trades, off]);
  const count = (r: TagRule) => preview(r, trades, off, f).length;
  const catName = (id: string) => cats.find((c) => c.id === id)?.name || id;
  const make = async () => {
    if (demo) { toast('Create a free account to make AI tag rules.'); return; }
    setBusy(true); try { const d = await aiFetch(user, '/api/ai/coach', { action: 'tagrule', text }); setDraft(d.rule); } catch (e: any) { toast(e.message); } finally { setBusy(false); }
  };
  const apply = async (rules: TagRule[]) => { const ch = applyRules(rules, trades, off); if (ch.length) await updateMany(ch); return ch.length; };
  const save = async () => { if (!draft) return; const rules = [...aiCfg.tagRules, draft]; await saveAiCfg({ ...aiCfg, tagRules: rules }); const n = await apply([draft]); setDraft(null); setText(''); toast(`Rule saved · ${n} trade${n === 1 ? '' : 's'} tagged`); };
  const Conds = ({ r }: { r: TagRule }) => <span className="conds">{r.all.map((c, i) => <code key={i}>{c.f} {OPW[c.op]} {String(c.v)}</code>)}</span>;
  return (<div className="card tagrules">
    <span className="eyebrow">Never tag by hand again</span>
    <h3>Auto-tag rules</h3>
    <p className="lead">Write a rule the way you would say it. The AI turns it into an exact check <b>once</b>; after that it tags every old and new trade for free, including future imports.</p>
    <div className="ruleform"><input value={text} maxLength={200} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && text.trim().length > 5 && make()} placeholder="e.g. Tag Revenge trade if I open a trade within 10 minutes after a loss" />
      <button className="btn pri" disabled={busy || text.trim().length < 6} onClick={make}>{busy ? 'Reading…' : 'Create rule · 1 credit'}</button></div>
    {!draft && <div className="askchips sm">{EXAMPLES.map((x) => <button key={x} type="button" onClick={() => setText(x)}>{x}</button>)}</div>}
    {draft && <div className="draft">
      <p><b>Tag “{draft.value}”</b> in {catName(draft.cat)} when: <Conds r={draft} /></p>
      <p className="mute small">{draft.explain}</p>
      <p>This matches <b>{count(draft)}</b> of your trades right now.</p>
      <div style={{ display: 'flex', gap: 8 }}><button className="btn pri" onClick={save}>Save and tag {count(draft)} trades</button><button className="btn" onClick={() => setDraft(null)}>Discard</button></div>
    </div>}
    {aiCfg.tagRules.length > 0 && <div className="rules">{aiCfg.tagRules.map((r) => { const n = r.off ? 0 : count(r); return <div key={r.id} className={'rulerow' + (r.off ? ' off' : '')}>
      <div><b>{r.value}</b> <span className="mute small">· {catName(r.cat)}</span><p className="small" style={{ margin: '2px 0' }}>{r.text}</p><Conds r={r} /></div>
      <div className="ract">{n > 0 && <button className="btn sm" onClick={async () => { const k = await apply([r]); toast(`${k} trades tagged`); }}>Tag {n} new</button>}
        <button className="linkbtn small" onClick={() => saveAiCfg({ ...aiCfg, tagRules: aiCfg.tagRules.map((x) => (x.id === r.id ? { ...x, off: !x.off } : x)) })}>{r.off ? 'Turn on' : 'Pause'}</button>
        <button className="linkbtn small dngtext" onClick={() => { if (confirm('Delete this rule? Tags it already added stay on your trades.')) saveAiCfg({ ...aiCfg, tagRules: aiCfg.tagRules.filter((x) => x.id !== r.id) }); }}>Delete</button></div>
    </div>; })}</div>}
    <details className="small mute" style={{ marginTop: 10 }}><summary>What can a rule check?</summary><ul>{Object.entries(FIELDS).map(([k, v]) => <li key={k}><code>{k}</code>: {v}</li>)}</ul></details>
  </div>);
}

/* ================= About me (coach memory) ================= */
export function AboutTab() {
  const { aiCfg, saveAiCfg, demo } = useApp(); const toast = useToast();
  const [v, setV] = useState(aiCfg.about); useEffect(() => setV(aiCfg.about), [aiCfg.about]);
  return (<div className="card">
    <span className="eyebrow">Your coach remembers</span>
    <h3>About my trading</h3>
    <p className="lead">A few lines about how you trade. Every AI answer, plan and review uses it, so you never repeat yourself.</p>
    <textarea value={v} maxLength={800} onChange={(e) => setV(e.target.value)} style={{ minHeight: 140 }} placeholder={'e.g. I day trade NAS100 and gold, London and New York open, 5-minute charts. Funded account, max 1% risk. My weakness: I overtrade after a loss. Goal this month: pass my FTMO challenge.'} />
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><span className="mute small">{v.length}/800 · stored in your account, sent only with your own AI requests</span><button className="btn pri" disabled={v === aiCfg.about} onClick={async () => { if (demo) { toast('Not saved in the demo.'); return; } await saveAiCfg({ ...aiCfg, about: v }); toast('Saved. Your coach will use this.'); }}>Save</button></div>
  </div>);
}

/* ================= Hero ================= */
export function LeakHero() {
  const { trades, profile, acct } = useApp();
  const mine = useMemo(() => (acct === 'all' ? trades : trades.filter((t) => t.account === acct)), [trades, acct]);
  const leak = useMemo(() => topLeak(mine, profile), [mine, profile]);
  return (<div className="card aihero">
    {leak ? <><p className="big1">{leak.what}</p><p className="big2">{leak.n === 1 ? 'It' : `All ${leak.n}`} cost you <b className="neg">{money(-leak.net, 0)}</b>.</p></>
      : <><p className="big1">Your trades already know what’s working.</p><p className="big2">Ask, and get the answer in <b>your</b> numbers.</p></>}
    <div className="herobtns"><button className="btn pri" onClick={() => askAI(leak ? leak.ask : 'What is costing me the most money?')}>{leak ? 'Ask the coach why' : 'Ask your journal'}</button><span className="mute small">or press <kbd>Ctrl</kbd>/<kbd>⌘</kbd> + <kbd>K</kbd> on any page</span></div>
  </div>);
}
