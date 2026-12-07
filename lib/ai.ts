// AI providers and settings (shared by the browser and the server). Keys live only in Vercel environment variables;
// the admin chooses the order, turns providers on or off, sets models, and decides who may use paid providers.

export type AiKind = 'gemini' | 'openai' | 'anthropic';
export type AiProvider = {
  id: string; name: string; kind: AiKind; env: string; free: boolean;
  model: string; base?: string; signup: string; note: string;
};

/** Every provider TradeLogView can call. A provider is used only when its environment variable holds a key. */
export const AI_PROVIDERS: AiProvider[] = [
  { id: 'gemini', name: 'Google Gemini (free tier)', kind: 'gemini', env: 'GEMINI_API_KEY', free: true, model: 'gemini-3.5-flash-lite', signup: 'https://aistudio.google.com/apikey', note: 'Free tier; Google may use free-tier requests to improve its products.' },
  { id: 'groq', name: 'Groq (free tier)', kind: 'openai', env: 'GROQ_API_KEY', free: true, model: 'openai/gpt-oss-120b', base: 'https://api.groq.com/openai/v1', signup: 'https://console.groq.com/keys', note: 'Free tier with daily request and token limits.' },
  { id: 'openrouter', name: 'OpenRouter free models', kind: 'openai', env: 'OPENROUTER_API_KEY', free: true, model: 'openrouter/free', base: 'https://openrouter.ai/api/v1', signup: 'https://openrouter.ai/settings/keys', note: 'Free models only (50 requests a day without credits). Prompts may be logged by the model provider.' },
  { id: 'gemini_paid', name: 'Google Gemini (paid)', kind: 'gemini', env: 'GEMINI_PAID_API_KEY', free: false, model: 'gemini-3.5-flash', signup: 'https://aistudio.google.com/apikey', note: 'A key from a Google project with billing turned on.' },
  { id: 'anthropic', name: 'Anthropic Claude (paid)', kind: 'anthropic', env: 'ANTHROPIC_API_KEY', free: false, model: 'claude-haiku-5-5', base: 'https://api.anthropic.com/v1', signup: 'https://console.anthropic.com/settings/keys', note: 'Paid per use.' },
  { id: 'openai', name: 'OpenAI (paid)', kind: 'openai', env: 'OPENAI_API_KEY', free: false, model: '', base: 'https://api.openai.com/v1', signup: 'https://platform.openai.com/api-keys', note: 'Paid per use. Set a model name in Admin → AI to use it.' },
];
export const providerById = (id: string) => AI_PROVIDERS.find((p) => p.id === id);

export type AiConfig = {
  /** Provider ids in the order to try them. */
  order: string[];
  /** Providers switched off by the admin. */
  off: string[];
  /** Who may use paid providers: everyone, only Pro/Ultra (and admins), or nobody. */
  paidFor: 'all' | 'pro' | 'none';
  /** Model overrides by provider id. */
  models: Record<string, string>;
  /** Credits each feature costs. */
  cost: { report: number; review: number; chat: number; plan: number; session: number; tagRule: number; voice: number; tagger: number };
};
export const DEFAULT_AI: AiConfig = {
  order: ['gemini', 'groq', 'openrouter', 'gemini_paid', 'anthropic', 'openai'],
  off: [],
  paidFor: 'pro',
  models: {},
  cost: { report: 5, review: 1, chat: 1, plan: 2, session: 2, tagRule: 1, voice: 1, tagger: 2 },
};

export function mergeAi(c?: Partial<AiConfig> | null): AiConfig {
  const known = AI_PROVIDERS.map((p) => p.id);
  const order = [...(c?.order || []).filter((id) => known.includes(id)), ...DEFAULT_AI.order.filter((id) => !(c?.order || []).includes(id))];
  const num = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 100 ? Math.round(v) : d);
  return {
    order: [...new Set(order)],
    off: (c?.off || []).filter((id) => known.includes(id)),
    paidFor: c?.paidFor === 'all' || c?.paidFor === 'none' ? c.paidFor : 'pro',
    models: Object.fromEntries(Object.entries(c?.models || {}).filter(([k, v]) => known.includes(k) && typeof v === 'string' && /^[\w./:-]{0,80}$/.test(v))),
    cost: Object.fromEntries((Object.keys(DEFAULT_AI.cost) as (keyof AiConfig['cost'])[]).map((k) => [k, num(c?.cost?.[k], DEFAULT_AI.cost[k])])) as AiConfig['cost'],
  };
}

/** Providers to try, in order, for one request. `hasKey` says which environment keys are set. */
export function providerChain(cfg: AiConfig, hasKey: (env: string) => boolean, paidUser: boolean): (AiProvider & { useModel: string })[] {
  const allowPaid = cfg.paidFor === 'all' || (cfg.paidFor === 'pro' && paidUser);
  return cfg.order
    .map((id) => providerById(id))
    .filter((p): p is AiProvider => !!p && !cfg.off.includes(p.id) && hasKey(p.env) && (p.free || allowPaid))
    .map((p) => ({ ...p, useModel: cfg.models[p.id] || p.model }))
    .filter((p) => !!p.useModel);
}

/** Month key for monthly credits, e.g. "2026-12" (UTC). */
export const monthKey = (ms: number) => new Date(ms).toISOString().slice(0, 7);
/** Credits used this month from the stored counter (a counter from an older month means 0). */
export const usedThisMonth = (ai: { month?: string; used?: number } | undefined, ms: number) => (ai && ai.month === monthKey(ms) ? ai.used || 0 : 0);
