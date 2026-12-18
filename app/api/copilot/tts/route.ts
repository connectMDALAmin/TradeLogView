// Copilot HD voice: text → natural speech with Gemini TTS (English, Bangla, Hindi).
// POST /api/copilot/tts {text, lang} → audio/wav. Signed-in users only, no AI credits, a daily cap per user.
// Any failure returns an error and the browser falls back to its built-in voice.
import { createHash } from 'node:crypto';
import { ctx, json } from '@/lib/aictx';
import { isCpLang, type CpLang } from '@/lib/cpi18n';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

// Models are tried in order; each has its own quota, so when one is used up the next one speaks.
const MODELS = (process.env.COPILOT_TTS_MODELS || 'gemini-3.8-flash-tts,gemini-3.8-flash-lite-tts').split(',').map((x) => x.trim()).filter(Boolean);
const VOICE = process.env.COPILOT_TTS_VOICE || 'Charon';
const DAY_CAP = Number(process.env.COPILOT_TTS_DAILY || 150);
const STYLE: Record<CpLang, string> = {
  en: 'a calm, friendly market analyst talking to a trader: natural pace, warm and conversational, never robotic',
  bn: 'a calm, friendly market analyst talking to a trader in natural, everyday Bangladeshi Bangla: natural pace, warm and conversational, never robotic',
  hi: 'a calm, friendly market analyst talking to a trader in natural, everyday Hindi: natural pace, warm and conversational, never robotic',
};

// Small per-instance cache (the same update is often spoken to many users) and per-user daily counts.
const cache = new Map<string, Buffer>();
const uses = new Map<string, { day: string; n: number }>();
const spent = new Map<string, number>(); // key+model → time until which it is skipped after a 429
const remember = (k: string, b: Buffer) => { cache.set(k, b); if (cache.size > 60) cache.delete(cache.keys().next().value as string); };

/** 16-bit mono PCM → WAV. */
function wav(pcm: Buffer, rate = 24000): Buffer {
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVE', 8); h.write('fmt ', 12);
  h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([h, pcm]);
}

/** Finds the base64 audio in an Interactions API response (several shapes are accepted). */
function audioOf(d: any): { data: string; mime?: string } | null {
  if (d?.output_audio?.data) return { data: d.output_audio.data, mime: d.output_audio.mime_type };
  const blocks: any[] = [];
  for (const s of d?.steps || []) for (const c of s?.content || []) blocks.push(c);
  for (const o of d?.outputs || []) blocks.push(o);
  for (const c of d?.candidates || []) for (const part of c?.content?.parts || []) if (part?.inlineData) blocks.push({ type: 'audio', data: part.inlineData.data, mime_type: part.inlineData.mimeType });
  const a = blocks.filter((b) => b?.type === 'audio' && b?.data).pop();
  return a ? { data: a.data, mime: a.mime_type || a.mimeType } : null;
}

export async function POST(req: Request) {
  const c = await ctx(req); if ('err' in c) return c.err;
  if (c.p.blocked) return json({ error: 'This account is blocked.' }, 403);
  // A paid key (billing on) first, then the free-tier key.
  const keys = [process.env.GEMINI_PAID_API_KEY, process.env.GEMINI_API_KEY].filter((k): k is string => !!k);
  if (!keys.length) return json({ error: 'HD voice is not set up.' }, 503);
  const b = await req.json().catch(() => ({}));
  const text = String(b?.text || '').replace(/\s+/g, ' ').trim().slice(0, 1500), lang: CpLang = isCpLang(b?.lang) ? b.lang : 'en';
  if (text.length < 2) return json({ error: 'Nothing to say.' }, 400);

  const id = createHash('sha1').update(`${VOICE}|${lang}|${text}`).digest('hex');
  const hit = cache.get(id);
  if (hit) return new Response(new Uint8Array(hit), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store' } });

  const day = new Date().toISOString().slice(0, 10), u = uses.get(c.uid);
  const n = u && u.day === day ? u.n : 0;
  if (!c.admin && n >= DAY_CAP) return json({ error: 'Daily HD voice limit reached.' }, 429);
  uses.set(c.uid, { day, n: n + 1 });

  let limited = false;
  for (const key of keys) for (const model of MODELS) {
    const slot = key.slice(-6) + '|' + model;
    if ((spent.get(slot) || 0) > Date.now()) { limited = true; continue; }
    const ac = new AbortController(), timer = setTimeout(() => ac.abort(), 40_000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST', signal: ac.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          model,
          input: [{ type: 'user_input', content: [{ type: 'text', text, annotations: [{ type: 'speech_metadata', style: STYLE[lang] }] }] }],
          response_format: { type: 'audio', mime_type: 'audio/wav' },
          generation_config: { speech_config: [{ voice: VOICE }] },
        }),
      });
      const raw = await r.text();
      if (!r.ok) {
        console.error('copilot tts', model, r.status, raw.slice(0, 200));
        if (r.status === 429) { limited = true; spent.set(slot, Date.now() + 60 * 60_000); }
        continue;
      }
      const got = audioOf(JSON.parse(raw));
      if (!got) { console.error('copilot tts: no audio', model, raw.slice(0, 200)); continue; }
      let buf: Buffer = Buffer.from(got.data, 'base64');
      if (buf.subarray(0, 4).toString('ascii') !== 'RIFF') buf = wav(buf, Number(/rate=(\d+)/.exec(got.mime || '')?.[1]) || 24000);
      remember(id, buf);
      return new Response(new Uint8Array(buf), { headers: { 'Content-Type': 'audio/wav', 'Cache-Control': 'no-store', 'X-TTS-Model': model } });
    } catch (e: any) {
      console.error('copilot tts', model, e?.message || e);
    } finally { clearTimeout(timer); }
  }
  return json({ error: limited ? 'HD voice limit reached for now.' : 'HD voice is not available right now.' }, limited ? 429 : 503);
}
