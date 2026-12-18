// AI Copilot.
// GET  /api/copilot?sym=XAUUSD&tf=M15        → candles for the chart + the code-made analysis + this week's calendar (public, cached)
// POST /api/copilot {action:'ask', sym, tf, question, lang}  → a spoken answer from the AI, based only on the analysis (sign-in, 1 credit)
// Analysis only: nothing here places or manages trades.
import { agg, analyse, copilotSystem, copilotPrompt, factSheet, isSym, isTF, type Sym, type TF } from '@/lib/copilot';
import { calendar, candles } from '@/lib/marketdata';
import { aiLangRule, isCpLang } from '@/lib/cpi18n';
import { providerChain } from '@/lib/ai';
import { callAI } from '@/lib/aiserver';
import { charge, ctx, hasKey, json, noCredits } from '@/lib/aictx';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

async function load(sym: Sym, tf: TF) {
  const [c, events] = await Promise.all([candles(sym, tf === 'M1'), calendar()]);
  const now = Math.floor(Date.now() / 1000);
  const a = analyse({ sym, tf, m5: c.m5, m1: c.m1, h1: c.h1, d1: c.d1, now, events });
  const bars = tf === 'M1' ? c.m1 : tf === 'M5' ? c.m5 : tf === 'M15' ? agg(c.m5, 900) : tf === 'H1' ? c.h1 : tf === 'H4' ? agg(c.h1, 14400) : c.d1;
  return { c, a, bars, events, now };
}

export async function GET(req: Request) {
  const u = new URL(req.url), sym = u.searchParams.get('sym') || 'XAUUSD', tf = u.searchParams.get('tf') || 'M15';
  if (!isSym(sym) || !isTF(tf)) return json({ error: 'Unknown market or timeframe.' }, 400);
  try {
    const { c, a, bars, events, now } = await load(sym, tf);
    const upcoming = events.filter((e) => e.t > now - 3600 && (e.country === 'USD' || e.impact === 'High')).sort((x, y) => x.t - y.t).slice(0, 8);
    return Response.json({ sym, tf, bars: bars.slice(-500), analysis: a, upcoming, source: c.source, offset: c.offset, at: Date.now() },
      { headers: { 'Cache-Control': 'public, s-maxage=20, stale-while-revalidate=60' } });
  } catch (e: any) {
    console.error('copilot', e?.message || e);
    return json({ error: 'Market data is not available right now. Trying again shortly.' }, 503);
  }
}

export async function POST(req: Request) {
  const c = await ctx(req); if ('err' in c) return c.err;
  if (c.p.blocked) return json({ error: 'This account is blocked.' }, 403);
  const b = await req.json().catch(() => ({}));
  if (b?.action !== 'ask') return json({ error: 'Unknown action.' }, 400);
  const sym = isSym(b.sym) ? b.sym : 'XAUUSD', tf = isTF(b.tf) ? b.tf : 'M15';
  const question = String(b.question || '').trim().slice(0, 600), lang = isCpLang(b.lang) ? b.lang : 'en';
  if (question.length < 2) return json({ error: 'Ask a question about the chart.' }, 400);
  const cost = c.cfg.ai.cost.chat;
  if (c.used + cost > c.limit) return json(noCredits(c, cost, 'a Copilot answer'), 403);
  const chain = providerChain(c.cfg.ai, hasKey, c.paidUser);
  if (!chain.length) return json({ error: 'AI is not available right now. Please try again later.' }, 503);
  let a;
  try { a = (await load(sym, tf)).a; } catch { return json({ error: 'Market data is not available right now. No credits were used.' }, 503); }
  if (!a) return json({ error: 'Not enough market data yet. No credits were used.' }, 503);
  let res;
  try { res = await callAI(chain, { system: copilotSystem(aiLangRule(lang)), prompt: copilotPrompt(factSheet(a), question), maxTokens: 900, timeoutMs: 30_000 }); }
  catch (e: any) { return json({ error: 'The AI is busy right now. No credits were used; please try again in a minute.', ...(c.admin ? { attempts: e?.attempts } : {}) }, 503); }
  const answer = res.text.replace(/[*#`_>]+/g, '').replace(/\s+\n/g, '\n').trim().slice(0, 1400);
  if (!answer) return json({ error: 'The AI answer was empty. No credits were used; please try again.' }, 502);
  const credits = await charge(c, cost);
  return json({ answer, credits });
}
