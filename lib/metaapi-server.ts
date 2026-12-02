// Server-only helpers for the MetaApi routes. The MetaApi token never reaches the browser.
const PROV = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai';
const FIREBASE_KEY = process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyBZx7Fz4Suovna8xxr__QSWg0KUH53FZ1M';
export const clientHost = (region?: string) => `https://mt-client-api-v1.${(region || 'new-york').replace(/[^a-z0-9-]/gi, '')}.agiliumtrade.ai`;

export const json = (data: unknown, status = 200) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });

/** Checks the caller's Firebase sign-in and that their email may use broker sync (METAAPI_ALLOWED_EMAILS). */
export async function allowed(req: Request): Promise<{ ok: true; email: string } | { ok: false; res: Response }> {
  if (!process.env.METAAPI_TOKEN) return { ok: false, res: json({ error: 'not_configured', message: 'METAAPI_TOKEN is not set in Vercel.' }, 503) };
  const idToken = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!idToken) return { ok: false, res: json({ error: 'signin', message: 'Sign in first.' }, 401) };
  const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_KEY}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ idToken }) });
  const u = r.ok ? (await r.json()).users?.[0] : null;
  const email = (u?.email || '').toLowerCase();
  const list = (process.env.METAAPI_ALLOWED_EMAILS || 'ar2x7ar@gmail.com').toLowerCase().split(',').map((s) => s.trim()).filter(Boolean);
  if (!u || !email || !list.includes(email)) return { ok: false, res: json({ error: 'forbidden', message: 'Broker sync is not turned on for this account yet.' }, 403) };
  return { ok: true, email };
}

export async function mt(url: string, init: RequestInit = {}) {
  const r = await fetch(url, { ...init, headers: { 'auth-token': process.env.METAAPI_TOKEN as string, accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}), ...(init.headers || {}) }, cache: 'no-store' });
  const text = await r.text(); let body: any = null; try { body = text ? JSON.parse(text) : null; } catch { body = text; }
  return { ok: r.ok, status: r.status, body };
}
export const provAccount = (id: string) => mt(`${PROV}/users/current/accounts/${encodeURIComponent(id)}`);
export const provAccounts = () => mt(`${PROV}/users/current/accounts`);
export const provDeploy = (id: string) => mt(`${PROV}/users/current/accounts/${encodeURIComponent(id)}/deploy`, { method: 'POST' });
export const errMsg = (b: any, fallback: string) => (b && typeof b === 'object' && (b.message || b.error)) || fallback;
