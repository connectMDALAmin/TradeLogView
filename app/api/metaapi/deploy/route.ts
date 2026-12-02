// Turns on (deploys) a MetaApi account so its history can be read.
import { denied, errMsg, json, provDeploy } from '@/lib/metaapi-server';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const deny = await denied(req); if (deny) return deny;
  const { accountId } = await req.json().catch(() => ({}));
  if (!accountId || typeof accountId !== 'string') return json({ error: 'bad_request', message: 'accountId is missing.' }, 400);
  const r = await provDeploy(accountId);
  if (!r.ok) return json({ error: 'metaapi', message: errMsg(r.body, `MetaApi error ${r.status}`) }, 502);
  return json({ ok: true });
}
