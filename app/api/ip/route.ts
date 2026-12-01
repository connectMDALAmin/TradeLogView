// Returns the caller's IP address and approximate country (from Vercel's edge headers).
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const h = req.headers;
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || '';
  const country = h.get('x-vercel-ip-country') || '';
  const city = decodeURIComponent(h.get('x-vercel-ip-city') || '');
  return Response.json({ ip, country, city }, { headers: { 'Cache-Control': 'no-store' } });
}
