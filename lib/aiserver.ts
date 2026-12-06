// Server only: call AI providers one after another until one answers. A provider that hits its rate limit (429)
// is skipped for a short while on this server instance, so the next requests go straight to the next provider.
import type { AiProvider } from './ai';

export type AiAttempt = { id: string; model: string; ok: boolean; status?: number; error?: string; ms: number };
export type AiResult = { text: string; provider: string; model: string; attempts: AiAttempt[] };
type Req = { system: string; prompt: string; maxTokens?: number; json?: boolean; timeoutMs?: number };
type Fetch = typeof fetch;

const cooldown = new Map<string, number>();
const COOL_MS = 90_000;

class AiError extends Error { constructor(msg: string, public status?: number) { super(msg); } }

async function post(f: Fetch, url: string, headers: Record<string, string>, body: unknown, timeoutMs: number) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await f(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctl.signal });
    const txt = await r.text();
    if (!r.ok) throw new AiError(txt.slice(0, 300) || r.statusText, r.status);
    try { return JSON.parse(txt); } catch { throw new AiError('Not JSON from provider', r.status); }
  } catch (e: any) {
    if (e?.name === 'AbortError') throw new AiError('Timed out', 408);
    throw e;
  } finally { clearTimeout(t); }
}

async function callOne(f: Fetch, p: AiProvider & { useModel: string }, key: string, q: Req): Promise<string> {
  const max = q.maxTokens || 1200, timeout = q.timeoutMs || 40_000;
  if (p.kind === 'gemini') {
    const d = await post(f, `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(p.useModel)}:generateContent`, { 'x-goog-api-key': key }, {
      systemInstruction: { parts: [{ text: q.system }] },
      contents: [{ role: 'user', parts: [{ text: q.prompt }] }],
      generationConfig: { maxOutputTokens: max, temperature: 0.4, ...(q.json ? { responseMimeType: 'application/json' } : {}) },
    }, timeout);
    return (d?.candidates?.[0]?.content?.parts || []).map((x: any) => x?.text || '').join('').trim();
  }
  if (p.kind === 'anthropic') {
    const d = await post(f, `${p.base}/messages`, { 'x-api-key': key, 'anthropic-version': '2023-06-01' }, {
      model: p.useModel, max_tokens: max, system: q.system, messages: [{ role: 'user', content: q.prompt }],
    }, timeout);
    return (d?.content || []).filter((x: any) => x?.type === 'text').map((x: any) => x.text).join('').trim();
  }
  // OpenAI-compatible chat completions (Groq, OpenRouter, OpenAI)
  const official = /api\.openai\.com/.test(p.base || '');
  const d = await post(f, `${p.base}/chat/completions`, { Authorization: `Bearer ${key}`, ...(p.id === 'openrouter' ? { 'HTTP-Referer': 'https://tradelogview.com', 'X-Title': 'TradeLogView' } : {}) }, {
    model: p.useModel,
    messages: [{ role: 'system', content: q.system }, { role: 'user', content: q.prompt }],
    ...(official ? { max_completion_tokens: max } : { max_tokens: max, temperature: 0.4 }),
    // Reasoning models (gpt-oss) spend tokens thinking first; keep that short so the answer fits.
    ...(/gpt-oss/.test(p.useModel) ? { reasoning_effort: 'low' } : {}),
  }, timeout);
  const c = d?.choices?.[0]?.message?.content;
  return (Array.isArray(c) ? c.map((x: any) => x?.text || '').join('') : String(c || '')).trim();
}

/**
 * Try each provider in order. Returns the first non-empty answer; throws when none answered.
 * `keyOf` reads the provider's key (process.env on the server); `f` is injectable for tests.
 */
export async function callAI(chain: (AiProvider & { useModel: string })[], q: Req, keyOf: (env: string) => string | undefined = (e) => process.env[e], f: Fetch = fetch): Promise<AiResult> {
  const attempts: AiAttempt[] = [];
  const now = Date.now();
  const ready = chain.filter((p) => (cooldown.get(p.id) || 0) <= now);
  const list = ready.length ? ready : chain; // all cooling down: try anyway
  for (const p of list) {
    const key = keyOf(p.env); if (!key) continue;
    const t0 = Date.now();
    try {
      const text = await callOne(f, p, key, q);
      if (!text) throw new AiError('Empty answer');
      attempts.push({ id: p.id, model: p.useModel, ok: true, ms: Date.now() - t0 });
      return { text, provider: p.id, model: p.useModel, attempts };
    } catch (e: any) {
      const status = e?.status as number | undefined;
      if (status === 429 || status === 503) cooldown.set(p.id, Date.now() + COOL_MS);
      attempts.push({ id: p.id, model: p.useModel, ok: false, status, error: String(e?.message || e).slice(0, 200), ms: Date.now() - t0 });
    }
  }
  const err = new AiError(attempts.length ? 'All AI providers are busy or failed.' : 'No AI provider is set up.');
  (err as any).attempts = attempts;
  throw err;
}

/** Pull a JSON object out of a model answer (handles ```json fences and text around it). */
export function parseJsonAnswer<T = any>(text: string): T | null {
  const s = text.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.slice(a, b + 1)); } catch { return null; }
}

export const _resetCooldown = () => cooldown.clear();
