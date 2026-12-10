// Staff email: write to one member (admins and moderators), or send a campaign to a group (admins only).
// Sent through Resend from hello@tradelogview.com; replies go to support. Campaigns skip members who unsubscribed
// or are suspended, and each one is saved in "campaigns" for the record.
import { staffFrom } from '@/lib/staffserver';
import { messageEmail } from '@/lib/mailtpl';
import { unsubUrl } from '@/lib/unsub';
import { SITE_URL } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
export const maxDuration = 60;

const KEY = () => process.env.RESEND_API_KEY || process.env.EmailResend || '';
const FROM = () => process.env.RESEND_FROM || 'TradeLogView <hello@tradelogview.com>';
const DAY = 86400000;
type U = { uid: string; name: string; email: string; role?: string; blocked?: boolean; mailOff?: boolean; createdMs?: number; lastSeenMs?: number; sub?: { plan: string; via: string; endMs: number } };

const paidOn = (u: U) => !!u.sub && u.sub.plan !== 'free' && u.sub.endMs > Date.now();
const SEGMENTS: Record<string, (u: U) => boolean> = {
  all: () => true,
  starter: (u) => !paidOn(u),
  paid: (u) => paidOn(u),
  ended: (u) => !!u.sub && u.sub.plan !== 'free' && u.sub.endMs <= Date.now(),
  new30: (u) => (u.createdMs || 0) > Date.now() - 30 * DAY,
  inactive14: (u) => (u.lastSeenMs || 0) < Date.now() - 14 * DAY,
};

async function send(list: { to: string; subject: string; html: string; text: string; unsub?: string }[]) {
  let sent = 0, failed = 0;
  for (let i = 0; i < list.length; i += 100) {
    const chunk = list.slice(i, i + 100);
    const r = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST', headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk.map((m) => ({ from: FROM(), to: [m.to], reply_to: 'support@tradelogview.com', subject: m.subject, html: m.html, text: m.text, ...(m.unsub ? { headers: { 'List-Unsubscribe': `<${m.unsub}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } } : {}) }))),
    });
    if (r.ok) sent += chunk.length; else { failed += chunk.length; console.error('resend batch', r.status, (await r.text()).slice(0, 300)); }
  }
  return { sent, failed };
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({} as any)), mode = body?.mode as 'one' | 'test' | 'campaign' | 'count';
  const s = await staffFrom(req, mode === 'campaign' || mode === 'count' ? ['admin'] : ['admin', 'moderator']);
  if ('error' in s) return Response.json({ error: s.error }, { status: s.status });
  if (!KEY() && mode !== 'count') return Response.json({ error: 'Email sending is not set up (Resend key missing)' }, { status: 503 });
  const subject = String(body.subject || '').trim().slice(0, 140), text = String(body.body || '').trim().slice(0, 8000);
  if (mode !== 'count' && (!subject || !text)) return Response.json({ error: 'Write a subject and a message' }, { status: 400 });
  const { db } = s;

  if (mode === 'one' || mode === 'test') {
    const uid = mode === 'test' ? s.uid : String(body.uid || '');
    const d = await db.doc('users/' + uid).get(); if (!d.exists) return Response.json({ error: 'Member not found' }, { status: 404 });
    const u = d.data() as U; if (!u.email) return Response.json({ error: 'This member has no email' }, { status: 400 });
    const m = messageEmail(SITE_URL, (mode === 'test' ? '[Test] ' : '') + subject, text, u.name || '');
    const r = await send([{ to: u.email, ...m }]);
    return r.sent ? Response.json({ ok: true }) : Response.json({ error: 'The email service refused the message' }, { status: 502 });
  }

  const seg = SEGMENTS[String(body.segment || 'all')] || SEGMENTS.all;
  const all = (await db.collection('users').get()).docs.map((d) => ({ ...(d.data() as U), uid: d.id }));
  const people = all.filter((u) => u.email && !u.blocked && !u.mailOff && (u.role || 'user') === 'user' && seg(u));
  if (mode === 'count') return Response.json({ count: people.length, total: all.length });
  const msgs = people.map((u) => { const unsub = unsubUrl(SITE_URL, u.uid); return { to: u.email, ...messageEmail(SITE_URL, subject, text, u.name || '', unsub), unsub }; });
  const r = await send(msgs);
  await db.collection('campaigns').add({ subject, body: text, segment: String(body.segment || 'all'), sent: r.sent, failed: r.failed, by: s.name, byUid: s.uid, at: Date.now() });
  return Response.json({ ok: true, ...r });
}
