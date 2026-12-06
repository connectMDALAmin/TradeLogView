'use client';
// Small helper for the AI API routes from the browser.
import type { User } from 'firebase/auth';
export async function aiFetch(user: User | null, path: string, body?: unknown) {
  if (!user) throw new Error('Sign in to use the AI coach.');
  const r = await fetch(path, { method: body ? 'POST' : 'GET', cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await user.getIdToken()) }, body: body ? JSON.stringify({ tzOff: new Date().getTimezoneOffset(), ...(body as object) }) : undefined });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { if (d.attempts || d.sample) console.warn('AI debug (admins only):', d.attempts || d.sample); const e: any = new Error(d.error || 'Something went wrong.'); e.upgrade = !!d.upgrade; throw e; }
  return d;
}
/** Very small markdown: paragraphs, "- " bullets and **bold**. Returns safe React-ready parts. */
export function mdBlocks(s: string): ({ t: 'p'; x: string } | { t: 'ul'; x: string[] })[] {
  const out: ({ t: 'p'; x: string } | { t: 'ul'; x: string[] })[] = [];
  for (const line of s.split('\n')) {
    const l = line.trim(); if (!l) continue;
    const m = l.match(/^[-*•]\s+(.*)$/) || l.match(/^\d+[.)]\s+(.*)$/);
    if (m) { const last = out[out.length - 1]; if (last && last.t === 'ul') last.x.push(m[1]); else out.push({ t: 'ul', x: [m[1]] }); }
    else out.push({ t: 'p', x: l.replace(/^#+\s*/, '') });
  }
  return out;
}
