// AI coach actions (all use credits, keys stay on the server).
// POST /api/ai/coach {action:'ask', question, history, context?, tzOff}           → answer from the trader's own numbers
// POST /api/ai/coach {action:'plan', day, tzOff}                                  → today's focus rule and game plan
// POST /api/ai/coach {action:'session', day, tzOff, withNotes}                    → review of one trading day (saved)
// POST /api/ai/coach {action:'tagrule', text}                                     → plain-English tag rule → condition
// POST /api/ai/coach {action:'voice', tradeId, text}                              → messy note → clean note + tag ideas
// GET  /api/ai/coach?session=YYYY-MM-DD                                           → saved session review
import { providerChain } from '@/lib/ai';
import { callAI, parseJsonAnswer } from '@/lib/aiserver';
import { charge, ctx, hasKey, json, noCredits, tradesOf, type Ctx } from '@/lib/aictx';
import { ASK_SYSTEM, askPrompt, buildChart, cleanActions, cleanAnswer, cleanHistory, cleanQuery, features, journalFacts, runQuery } from '@/lib/aiask';
import { playbookFacts } from '@/lib/aireview';
import { AUTOTAG_SYSTEM, autotagFacts, cleanAutotag } from '@/lib/aiagents';
import { PLAN_SYSTEM, SESSION_SYSTEM, cleanPlan, cleanSession, planFacts, sessionFacts, type DayJ } from '@/lib/aiday';
import { TAGRULE_SYSTEM, cleanTagRule } from '@/lib/aitag';
import { VOICE_SYSTEM, cleanVoice, voicePrompt } from '@/lib/aivoice';
import { cleanProgress } from '@/lib/progress';
import { DEFAULT_CATS, tagsOf, type Playbook, type TagCat } from '@/lib/tags';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const catsOf = (c: Ctx): TagCat[] => (Array.isArray(c.p.tagCats) && c.p.tagCats.length ? c.p.tagCats : DEFAULT_CATS);
async function journalOf(c: Ctx): Promise<Record<string, DayJ>> {
  const q = await c.db.collection(`users/${c.uid}/journal`).get(); const j: Record<string, DayJ> = {};
  q.forEach((d) => Object.assign(j, d.get('entries') || {})); return j;
}
const extra = async (c: Ctx) => {
  const [pg, ai] = await Promise.all([c.db.doc(`users/${c.uid}/progress/cfg`).get(), c.db.doc(`users/${c.uid}/progress/ai`).get()]);
  const ag = (ai.exists && ai.get('agents')) || {}, txt = (k: string) => String(ag?.[k]?.text || '').slice(0, 1500);
  return { prog: pg.exists ? cleanProgress(pg.data()) : null, about: ai.exists ? String(ai.get('about') || '').slice(0, 800) : '', ins: { brief: txt('brief'), session: txt('session'), tagger: txt('tagger') } };
};
const busy = (c: Ctx, e: any) => json({ error: 'The AI is busy right now. No credits were used; please try again in a minute.', ...(c.admin ? { attempts: e?.attempts } : {}) }, 503);

export async function GET(req: Request) {
  const c = await ctx(req); if ('err' in c) return c.err;
  const day = new URL(req.url).searchParams.get('session') || '';
  if (!DAY.test(day)) return json({ error: 'Not found.' }, 404);
  const d = await c.db.doc(`users/${c.uid}/ai/day_${day}`).get();
  return json({ session: d.exists ? d.data() : null, credits: { used: c.used, limit: Number.isFinite(c.limit) ? c.limit : -1, cost: c.cfg.ai.cost }, available: providerChain(c.cfg.ai, hasKey, c.paidUser).length > 0 });
}

export async function POST(req: Request) {
  const c = await ctx(req); if ('err' in c) return c.err;
  if (c.p.blocked) return json({ error: 'This account is blocked.' }, 403);
  const b = await req.json().catch(() => ({}));
  const action = String(b?.action || ''), costs = c.cfg.ai.cost;
  const cost = action === 'ask' ? costs.chat : action === 'autotag' ? costs.tagger : action === 'plan' ? costs.plan : action === 'session' ? costs.session : action === 'tagrule' ? costs.tagRule : action === 'voice' ? costs.voice : -1;
  if (cost < 0) return json({ error: 'Unknown action.' }, 400);
  if (c.used + cost > c.limit) return json(noCredits(c, cost, 'this'), 403);
  const chain = providerChain(c.cfg.ai, hasKey, c.paidUser);
  if (!chain.length) return json({ error: 'AI is not available right now. Please try again later.' }, 503);
  const tzOff = Number.isFinite(+b.tzOff) ? Math.max(-900, Math.min(900, +b.tzOff)) : 0, cats = catsOf(c);

  if (action === 'tagrule') {
    const text = String(b.text || '').trim().slice(0, 200); if (text.length < 6) return json({ error: 'Describe the rule in a few words.' }, 400);
    let res; try { res = await callAI(chain, { system: TAGRULE_SYSTEM(cats), prompt: `Rule: ${text}`, maxTokens: 1200, json: true }); } catch (e) { return busy(c, e); }
    const o = parseJsonAnswer(res.text);
    if (o && o.error) return json({ error: `This rule can’t be checked from trade data: ${String(o.error).slice(0, 160)}` }, 422);
    const rule = cleanTagRule(o, cats, text); if (!rule) return json({ error: 'The AI could not turn that into a rule. Try saying it more simply, e.g. “Tag Revenge trade if I open a trade within 10 minutes after a loss”. No credits were used.' }, 422);
    return json({ rule, credits: await charge(c, cost) });
  }

  const trades = await tradesOf(c.db, c.uid);

  if (action === 'voice') {
    const t = trades.find((x) => x.id === String(b.tradeId || '')); if (!t) return json({ error: 'Trade not found.' }, 404);
    const text = String(b.text || '').trim(); if (text.length < 8) return json({ error: 'Say or type a little more about the trade.' }, 400);
    let res; try { res = await callAI(chain, { system: VOICE_SYSTEM(cats), prompt: voicePrompt(t, text), maxTokens: 1500, json: true }); } catch (e) { return busy(c, e); }
    const out = cleanVoice(parseJsonAnswer(res.text), cats, t); if (!out) return json({ error: 'The AI answer could not be read. No credits were used; please try again.' }, 502);
    return json({ ...out, credits: await charge(c, cost) });
  }

  if (action === 'autotag') {
    const want = new Set((Array.isArray(b.tradeIds) ? b.tradeIds : []).map(String).slice(0, 25));
    const batch = trades.filter((t) => want.has(t.id)); if (!batch.length) return json({ error: 'No trades to tag.' }, 400);
    const { ins, about } = await extra(c);
    const facts = autotagFacts(batch, trades, cats, tzOff);
    let res; try { res = await callAI(chain, { system: AUTOTAG_SYSTEM(cats), prompt: `${about ? 'About this trader: ' + about + '\n' : ''}${ins.tagger ? "The trader's tagging instructions: " + ins.tagger + '\n' : ''}Trades:\n${JSON.stringify(facts)}`, maxTokens: 4000, json: true }); } catch (e) { return busy(c, e); }
    const tags = cleanAutotag(parseJsonAnswer(res.text), batch, cats, ins.tagger);
    if (!tags) return json({ error: 'The AI answer could not be read. No credits were used.' }, 502);
    return json({ tags, credits: await charge(c, cost) });
  }

  if (action === 'ask') {
    const question = String(b.question || '').trim(); if (question.length < 3) return json({ error: 'Ask a question.' }, 400);
    if (!trades.length) return json({ error: 'Import or add some trades first, then ask me anything about them.' }, 400);
    const { about } = await extra(c), history = cleanHistory(b.history);
    let context: unknown = null;
    let ctxId: string | undefined;
    if (b.context && typeof b.context === 'object') {
      const t = trades.find((x) => x.id === String(b.context.tradeId || ''));
      if (t) {
        ctxId = t.id; const f1 = features(trades, tzOff).get(t.id)!;
        const pbId = (t as any).pb as string | undefined, pbs = pbId ? await c.db.collection(`users/${c.uid}/playbooks`).get().catch(() => null) : null;
        const pb = pbs?.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Playbook).find((x) => x.id === pbId);
        context = { page: 'one trade', trade: { id: t.id, date: t.closeTime.slice(0, 10), symbol: t.symbol, side: t.side, size: t.qty, pnl: t.pnl, entry: t.entry, exit: t.exit, stopLoss: t.sl ?? null, takeProfit: t.tp ?? null, r: f1.r, holdMin: Math.round(f1.holdMin), tradeOfDay: f1.tradeOfDay, minAfterLoss: f1.minAfterLoss, tags: Object.fromEntries(cats.map((k) => [k.id, tagsOf(t, k.id)]).filter(([, v]) => (v as string[]).length)), note: (t.notes || '').slice(0, 1200) || null, playbook: playbookFacts(t, trades, pb) } };
      } else context = { page: String(b.context.page || '').slice(0, 40) };
    }
    const facts = journalFacts(trades, cats, tzOff);
    let res; try { res = await callAI(chain, { system: ASK_SYSTEM, prompt: askPrompt(facts, question, history, about, context, undefined, cats), maxTokens: 3000, json: true }); } catch (e) { return busy(c, e); }
    let o = parseJsonAnswer(res.text), used: unknown = null;
    if (o && Array.isArray(o.queries) && !o.answer) {
      const f = features(trades, tzOff), qs = o.queries.map(cleanQuery).filter(Boolean).slice(0, 3);
      used = qs.map((q: any) => runQuery(trades, q, f, cats));
      const forModel = (used as any[]).map(({ ids, ...r }) => r);
      try { res = await callAI(chain, { system: ASK_SYSTEM, prompt: askPrompt(facts, question, history, about, context, forModel, cats), maxTokens: 3000, json: true }); } catch (e) { return busy(c, e); }
      o = parseJsonAnswer(res.text);
    }
    const out = cleanAnswer(o); if (!out) return json({ error: 'The AI answer could not be read. No credits were used; please try again.', ...(c.admin ? { sample: res.text.slice(0, 300) } : {}) }, 502);
    const chart = buildChart(o.chart, facts, used as any), actions = cleanActions(o.actions, trades, features(trades, tzOff), cats, ctxId);
    return json({ ...out, chart, actions, queries: used ? (used as any[]).map((u) => u.query) : [], credits: await charge(c, cost) });
  }

  const day = String(b.day || ''); if (!DAY.test(day)) return json({ error: 'Pick a day.' }, 400);
  const [{ prog, about, ins }, journal] = await Promise.all([extra(c), journalOf(c)]);
  const mine = (k: 'brief' | 'session') => [about ? `About this trader: ${about}` : '', ins[k] ? `The trader's instructions for this (follow them as long as they fit the data): ${ins[k]}` : ''].filter(Boolean).join('\n');

  if (action === 'plan') {
    const facts = planFacts(trades, journal, prog, day, tzOff, cats);
    let res; try { res = await callAI(chain, { system: PLAN_SYSTEM, prompt: `${mine('brief')}\nFacts:\n${JSON.stringify(facts)}`, maxTokens: 2000, json: true }); } catch (e) { return busy(c, e); }
    const plan = cleanPlan(parseJsonAnswer(res.text)); if (!plan) return json({ error: 'The AI answer could not be read. No credits were used; please try again.' }, 502);
    return json({ plan, credits: await charge(c, cost) });
  }

  // session
  const facts = sessionFacts(trades, journal, prog, day, tzOff, b.withNotes !== false);
  if (!facts.trades.length) return json({ error: 'No trades on this day to review.' }, 400);
  let res; try { res = await callAI(chain, { system: SESSION_SYSTEM, prompt: `${mine('session')}\nDay:\n${JSON.stringify(facts)}`, maxTokens: 3500, json: true }); } catch (e) { return busy(c, e); }
  const out = cleanSession(parseJsonAnswer(res.text), facts.trades.map((t) => t.id)); if (!out) return json({ error: 'The AI answer could not be read. No credits were used; please try again.' }, 502);
  const doc = { kind: 'session', day, createdMs: Date.now(), out, net: facts.net ?? 0, n: facts.trades.length, provider: res.provider, model: res.model, cost };
  const credits = await charge(c, cost, (tx) => tx.set(c.db.doc(`users/${c.uid}/ai/day_${day}`), doc));
  return json({ session: doc, credits });
}
