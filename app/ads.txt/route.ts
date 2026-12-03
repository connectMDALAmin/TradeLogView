// ads.txt for Google AdSense. Uses the publisher id from Admin → Ads (or NEXT_PUBLIC_ADSENSE_CLIENT).
import { getFirestore } from 'firebase-admin/firestore';
import { adminApp } from '@/lib/fbadmin';
export const revalidate = 600;

export async function GET() {
  let c = process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '';
  try { const app = adminApp(); if (app) c = ((await getFirestore(app).doc('config/site').get()).get('ads.client') as string) || c; } catch {}
  const pub = c.trim().replace(/^ca-/, '');
  const body = /^pub-\d{6,}$/.test(pub) ? `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n` : '# No ad networks yet.\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
