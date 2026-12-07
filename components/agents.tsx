'use client';
// AI agents: switched on once, they run by themselves when the trader opens the app.
// - Start my day: the first visit of a day writes today's focus rule and plan into the journal.
// - Review my day: reviews the last trading day (up to 4 days back) if it has no AI review yet.
// - AI tagger: tags new trades from the last 14 days in batches of 25.
// Each run is remembered in this browser so it happens once; each run uses AI credits.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { aiFetch } from '@/lib/aiclient';
import { planText, sessionText } from '@/lib/aiday';
import { AgentKey, Agents, DEFAULT_AGENTS } from '@/lib/aiagents';
import { catsOf, tagsOf, withTags } from '@/lib/tags';
import { ymd } from '@/lib/format';
import { useToast } from './ui';

const ran = (k: string) => { try { return !!localStorage.getItem('tlv.ag.' + k); } catch { return true; } };
const mark = (k: string) => { try { localStorage.setItem('tlv.ag.' + k, '1'); } catch { /* ignore */ } };

export function AgentRunner() {
  const { user, demo, trades, tradesLoaded, journal, saveJournal, aiCfg, aiLoaded, updateMany, profile } = useApp(); const toast = useToast();
  const busy = useRef(false);
  useEffect(() => {
    if (demo || !user || !tradesLoaded || !aiLoaded || busy.current) return;
    const ag = aiCfg.agents || DEFAULT_AGENTS; if (!ag.brief.on && !ag.session.on && !ag.tagger.on) return;
    busy.current = true;
    (async () => {
      const today = ymd(Date.now());
      try {
        if (ag.session.on) {
          const days = [...new Set(trades.map((t) => ymd(t.closeTime)))].filter((d) => d < today && d >= ymd(Date.now() - 4 * 864e5)).sort();
          const d = days[days.length - 1];
          if (d && !(journal[d]?.review || '').startsWith('AI review') && !ran('s.' + d)) {
            mark('s.' + d);
            const r = await aiFetch(user, '/api/ai/coach', { action: 'session', day: d, withNotes: true });
            await saveJournal(d, { ...(journal[d] || {}), review: sessionText(r.session.out), next: r.session.out.tomorrow });
            toast(`📝 Your AI coach reviewed ${d}: grade ${r.session.out.grade}. See AI coach → Today.`);
          }
        }
        if (ag.brief.on && !journal[today]?.focus && !ran('b.' + today)) {
          mark('b.' + today);
          const r = await aiFetch(user, '/api/ai/coach', { action: 'plan', day: today });
          const j = journal[today] || {}, old = (j.plan || '').trim();
          await saveJournal(today, { ...j, focus: r.plan.focus, plan: old ? old + '\n\n' + planText(r.plan) : planText(r.plan) });
          toast(`🎯 Today’s focus: ${r.plan.focus}`);
        }
        if (ag.tagger.on && !ran('t.' + today + '.' + trades.length)) {
          mark('t.' + today + '.' + trades.length);
          const todo = trades.filter((t) => !t.aiT && new Date(t.closeTime).getTime() > Date.now() - 14 * 864e5).slice(-25);
          if (todo.length) {
            const r = await aiFetch(user, '/api/ai/coach', { action: 'autotag', tradeIds: todo.map((t) => t.id) });
            const cats = catsOf(profile), now = Date.now(); let n = 0;
            const ch = todo.map((t) => { const add = r.tags[t.id]; if (!add) return { ...t, aiT: now }; n++; const full = Object.fromEntries(cats.map((c) => [c.id, [...new Set([...tagsOf(t, c.id), ...(add[c.id] || [])])]])); return { ...withTags(t, full), aiT: now }; });
            await updateMany(ch);
            if (n) toast(`🏷️ AI tagged ${n} new trade${n === 1 ? '' : 's'}`);
          }
        }
      } catch { /* out of credits or AI busy: try again next visit */ }
    })();
  }, [user?.uid, demo, tradesLoaded, aiLoaded]); // eslint-disable-line
  return null;
}

const INFO: Record<AgentKey, { title: string; eyebrow: string; what: string; ph: string; cost: string }> = {
  brief: { eyebrow: 'Every morning', title: 'Start my day', what: 'The first time you open TradeLogView each day, your coach writes today’s focus rule and game plan into the journal, built from your own history and yesterday’s fix.', ph: 'e.g. I trade NAS100 and gold at the New York open. Keep it to 3 bullets. Always remind me of my 2-loss limit.', cost: 'plan' },
  session: { eyebrow: 'After the close', title: 'Review my day', what: 'Reviews your last trading day by itself: grade, what went well, what each mistake cost, and one fix for tomorrow. Saved in that day’s journal.', ph: 'e.g. Focus on whether I followed my pre-market plan and my rules. Be blunt.', cost: 'session' },
  tagger: { eyebrow: 'On every new trade', title: 'AI tagger', what: 'Looks at your new trades (time, result, hold time, losses before it, size, your note) and adds mistake, emotion and setup tags. It cannot see charts, so it only tags what the data shows.', ph: 'e.g. Tag "Long drawdown" when I held a loser more than 30 minutes. Tag "Chased" if my note says I chased.', cost: 'tagger' },
};
export function AgentsTab() {
  const { aiCfg, saveAiCfg, demo } = useApp(); const toast = useToast();
  const ag: Agents = aiCfg.agents || DEFAULT_AGENTS;
  const [txt, setTxt] = useState<Record<AgentKey, string>>({ brief: ag.brief.text, session: ag.session.text, tagger: ag.tagger.text });
  useEffect(() => setTxt({ brief: ag.brief.text, session: ag.session.text, tagger: ag.tagger.text }), [aiCfg.agents]); // eslint-disable-line
  const save = async (k: AgentKey, p: Partial<{ on: boolean; text: string }>, msg?: string) => { if (demo) { toast('Create a free account to switch on agents.'); return; } await saveAiCfg({ ...aiCfg, agents: { ...ag, [k]: { ...ag[k], ...p } } }); if (msg) toast(msg); };
  return (<div className="agents">
    <p className="lead" style={{ margin: '0 0 4px' }}>Agents work for you in the background. Switch one on, tell it how you trade, and it runs by itself when you open the app. Each run uses AI credits.</p>
    {(Object.keys(INFO) as AgentKey[]).map((k) => { const i = INFO[k], on = ag[k].on;
      return <section key={k} className={'card agent' + (on ? ' on' : '')}>
        <div className="aghead"><div><span className="eyebrow">{i.eyebrow}</span><h3>{i.title}</h3></div>
          <button type="button" role="switch" aria-checked={on} className={'switch' + (on ? ' on' : '')} onClick={() => save(k, { on: !on }, on ? `${i.title} is off` : `${i.title} is on`)}><i /></button></div>
        <p className="small" style={{ margin: 0 }}>{i.what}</p>
        <label className="small mute">Your instructions (optional)</label>
        <textarea value={txt[k]} maxLength={1500} onChange={(e) => setTxt({ ...txt, [k]: e.target.value })} placeholder={i.ph} style={{ minHeight: 70 }} />
        <div className="agfoot"><span className="mute small">{k === 'tagger' ? 'Up to 25 trades per run' : 'Once a day'} · uses credits like the button version</span>
          <button className="btn sm" disabled={txt[k] === ag[k].text} onClick={() => save(k, { text: txt[k] }, 'Instructions saved')}>Save instructions</button></div>
      </section>; })}
    <p className="mute small">Prefer to run them yourself? Use <Link href="/app/ai">Today</Link> for the plan and review, and <Link href="/app/ai?tab=rules">Auto-tag</Link> for free rule-based tags.</p>
  </div>);
}
