// Admin → Insights: per-user activity counts the browser cannot read (other users' private data stays on the server;
// only counts leave it). Cached for 10 minutes.
import { staffFrom } from '@/lib/staffserver';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

let cache: { at: number; body: unknown } | null = null;
export async function GET(req: Request) {
  const s = await staffFrom(req); if ('error' in s) return Response.json({ error: s.error }, { status: s.status });
  if (cache && Date.now() - cache.at < 10 * 60e3 && !new URL(req.url).searchParams.get('fresh')) return Response.json(cache.body);
  const { db } = s;
  const users = await db.collection('users').get();
  const cnt = async (uid: string, c: string) => { try { return (await db.collection(`users/${uid}/${c}`).count().get()).data().count; } catch { return 0; } };
  const out: { uid: string; createdMs: number; lastSeenMs: number; trades: number; journal: number; playbooks: number; backtest: number; logins: number[] }[] = [];
  const logins: Record<string, number[]> = {};
  try { (await db.collection('loginLog').orderBy('at', 'desc').limit(5000).get()).forEach((d) => { const x = d.data(); (logins[x.userId] ||= []).push(+x.at || 0); }); } catch { /* ignore */ }
  const docs = users.docs.filter((d) => (d.get('role') || 'user') === 'user');
  for (let i = 0; i < docs.length; i += 20) {
    await Promise.all(docs.slice(i, i + 20).map(async (d) => {
      const [trades, journal, playbooks, backtest] = await Promise.all([cnt(d.id, 'trades'), cnt(d.id, 'journal'), cnt(d.id, 'playbooks'), cnt(d.id, 'backtest')]);
      out.push({ uid: d.id, createdMs: d.get('createdMs') || 0, lastSeenMs: d.get('lastSeenMs') || 0, trades, journal, playbooks, backtest, logins: logins[d.id] || [] });
    }));
  }
  const body = { users: out, at: Date.now() };
  cache = { at: Date.now(), body };
  return Response.json(body);
}
