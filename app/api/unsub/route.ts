// One-click unsubscribe from TradeLogView news emails (account emails such as password resets still arrive).
import { getFirestore } from 'firebase-admin/firestore';
import { adminApp } from '@/lib/fbadmin';
import { unsubSig } from '@/lib/unsub';
export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

const page = (title: string, msg: string) => new Response(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title} – TradeLogView</title></head>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#f4f6f5;font-family:Inter,Segoe UI,Arial,sans-serif"><div style="max-width:420px;background:#fff;border:1px solid #e4e8ea;border-radius:16px;padding:30px;text-align:center"><h1 style="margin:0 0 10px;font-size:22px;color:#121a20">${title}</h1><p style="color:#4a5560;line-height:1.6">${msg}</p><a href="https://tradelogview.com" style="color:#0b7a62;font-weight:700">Go to TradeLogView</a></div></body></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

async function handle(req: Request) {
  const u = new URL(req.url), uid = u.searchParams.get('u') || '', t = u.searchParams.get('t') || '';
  if (!uid || t !== unsubSig(uid)) return page('Link not valid', 'This unsubscribe link is not valid. You can turn news emails off in Profile & settings.');
  const app = adminApp(); if (!app) return page('Try again later', 'We could not process this right now.');
  try { await getFirestore(app).doc('users/' + uid).update({ mailOff: true }); } catch { return page('Try again later', 'We could not process this right now.'); }
  return page('You are unsubscribed', 'You will not get news emails from TradeLogView any more. Emails about your account, like password resets, still arrive.');
}
export const GET = handle;
export const POST = handle; // one-click unsubscribe (RFC 8058)
