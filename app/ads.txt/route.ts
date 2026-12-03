// ads.txt for Google AdSense. Empty until NEXT_PUBLIC_ADSENSE_CLIENT (ca-pub-…) is set in Vercel.
export const dynamic = 'force-static';
export function GET() {
  const c = (process.env.NEXT_PUBLIC_ADSENSE_CLIENT || '').replace(/^ca-/, '');
  const body = c ? `google.com, ${c}, DIRECT, f08c47fec0942fa0\n` : '# No ad networks yet.\n';
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
