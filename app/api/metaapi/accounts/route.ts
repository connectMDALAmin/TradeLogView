// Lists the MetaTrader accounts connected in MetaApi (admin only for now).
import { denied, errMsg, json, provAccounts } from '@/lib/metaapi-server';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const deny = await denied(req); if (deny) return deny;
  const r = await provAccounts();
  if (!r.ok) return json({ error: 'metaapi', message: errMsg(r.body, `MetaApi error ${r.status}`) }, 502);
  const list = (Array.isArray(r.body) ? r.body : r.body?.items || []).map((x: any) => ({ id: x._id || x.id, name: x.name, login: String(x.login || ''), server: x.server, platform: x.platform, state: x.state, connectionStatus: x.connectionStatus, region: x.region }));
  return json({ accounts: list });
}
