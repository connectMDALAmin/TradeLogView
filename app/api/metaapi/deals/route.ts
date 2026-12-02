// Reads closed deals for one MetaApi account between two dates (admin only for now).
import { allowed, clientHost, errMsg, json, mt, provAccount } from '@/lib/metaapi-server';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function GET(req: Request) {
  const a = await allowed(req); if (!a.ok) return a.res;
  const u = new URL(req.url), id = u.searchParams.get('accountId') || '';
  const from = new Date(u.searchParams.get('from') || Date.now() - 90 * 864e5), to = new Date(u.searchParams.get('to') || Date.now() + 60e3);
  if (!id || isNaN(+from) || isNaN(+to) || from >= to) return json({ error: 'bad_request', message: 'Check the account and dates.' }, 400);
  const acc = await provAccount(id);
  if (!acc.ok) return json({ error: 'metaapi', message: errMsg(acc.body, `MetaApi error ${acc.status}`) }, 502);
  if (acc.body?.state !== 'DEPLOYED') return json({ error: 'not_deployed', state: acc.body?.state, message: 'This MetaApi account is not turned on yet.' }, 409);
  const host = clientHost(acc.body?.region), base = `${host}/users/current/accounts/${encodeURIComponent(id)}`;
  const deals: unknown[] = [];
  for (let offset = 0; offset < 20000; offset += 1000) {
    const r = await mt(`${base}/history-deals/time/${from.toISOString()}/${to.toISOString()}?offset=${offset}&limit=1000`);
    if (!r.ok) return json({ error: 'metaapi', message: errMsg(r.body, `MetaApi error ${r.status}`) }, 502);
    const page = Array.isArray(r.body) ? r.body : [];
    deals.push(...page); if (page.length < 1000) break;
  }
  const info = await mt(`${base}/account-information`);
  return json({ deals, currency: info.ok ? info.body?.currency || '' : '', login: String(acc.body?.login || ''), name: acc.body?.name || '' });
}
