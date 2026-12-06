// Voice (or quick typed) note → a tidy trade note plus tag suggestions. The trader checks everything before saving.
import { Trade } from './stats';
import { TagCat, tagsOf } from './tags';

export const VOICE_SYSTEM = (cats: TagCat[]) => `A trader spoke (or typed) a quick, messy note about one trade. Turn it into a clean journal note in their own words.
Rules:
- Keep their meaning and wording; fix grammar; do not add facts, prices or opinions they did not say. Leave a section empty if they said nothing about it.
- The note may be in any language; write the note in the same language they used.
- Suggest tags only from these lists and only if clearly stated or implied by what they said: ${cats.map((c) => `${c.id}: ${c.opts.join(', ')}`).join(' | ')}
Reply with JSON only:
{"idea": "why they took the trade", "management": "how they managed it / exit", "emotion": "how they felt", "lesson": "what they learned or will change", "tags": {"categoryId": ["tag", ...]}}`;

export const voicePrompt = (t: Trade, text: string) => `Trade: ${t.symbol} ${t.side}, P&L ${Math.round(t.pnl * 100) / 100} USD.\nTheir note: ${text.slice(0, 3000)}`;

export type VoiceOut = { note: string; tags: Record<string, string[]> };
const s = (v: unknown, n: number) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
export function cleanVoice(o: any, cats: TagCat[], t: Trade): VoiceOut | null {
  if (!o) return null;
  const parts: [string, string][] = [['Idea', s(o.idea, 800)], ['Management', s(o.management, 800)], ['Emotion', s(o.emotion, 400)], ['Lesson', s(o.lesson, 600)]];
  const note = parts.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
  const tags: Record<string, string[]> = {};
  if (o.tags && typeof o.tags === 'object') for (const c of cats) {
    const want = Array.isArray(o.tags[c.id]) ? o.tags[c.id] : []; const opt = new Map(c.opts.map((x) => [x.toLowerCase(), x])), have = tagsOf(t, c.id);
    const v = [...new Set(want.map((x: any) => opt.get(String(x).toLowerCase())).filter((x: any): x is string => !!x && !have.includes(x)))].slice(0, 4) as string[];
    if (v.length) tags[c.id] = v;
  }
  return note ? { note, tags } : null;
}
