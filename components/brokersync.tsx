'use client';
import { useCallback, useEffect, useState } from 'react';
import { useApp } from '@/lib/store';
import { dkey } from '@/lib/csv';
import { dealsToTrades, isCent, MtAccount, MtDeal } from '@/lib/metaapi';
import { fdt } from '@/lib/format';
import { NewAccountForm } from './acct';
import { useToast } from './ui';

const LAST = (id: string) => 'tlv.mtsync.' + id;
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/* Broker sync with MetaApi: reads closed trades from a MetaTrader account. Admin-only while in beta. */
export function BrokerSync() {
  const { user, profile, trades, addTrades } = useApp(); const toast = useToast();
  const [accs, setAccs] = useState<MtAccount[] | null>(null); const [err, setErr] = useState(''); const [notSet, setNotSet] = useState(false);
  const [sel, setSel] = useState(''); const [into, setInto] = useState(''); const [from, setFrom] = useState(day(Date.now() - 90 * 864e5));
  const [busy, setBusy] = useState(''); const [last, setLast] = useState<number | null>(null); const [result, setResult] = useState(''); const [newAcct, setNewAcct] = useState(false);
  const accounts = profile?.accounts || [];

  const call = useCallback(async (path: string, init: RequestInit = {}) => {
    const token = await user!.getIdToken();
    const r = await fetch(path, { ...init, headers: { ...(init.headers || {}), authorization: 'Bearer ' + token, ...(init.body ? { 'content-type': 'application/json' } : {}) } });
    const b = await r.json().catch(() => ({}));
    if (!r.ok) { const e: any = new Error(b.message || 'Request failed'); e.code = b.error; e.state = b.state; throw e; }
    return b;
  }, [user]);

  const load = useCallback(async () => {
    setErr(''); setNotSet(false);
    try { const b = await call('/api/metaapi/accounts'); setAccs(b.accounts || []); if (b.accounts?.length && !sel) setSel(b.accounts[0].id); }
    catch (e: any) { setAccs([]); if (e.code === 'not_configured') setNotSet(true); else setErr(e.message); }
  }, [call, sel]);
  useEffect(() => { if (user) load(); }, [user]); // eslint-disable-line
  useEffect(() => { if (!into && accounts.length) setInto(accounts[0]); }, [accounts, into]);
  useEffect(() => {
    if (!sel) return; let v: number | null = null;
    try { v = Number(localStorage.getItem(LAST(sel))) || null; } catch {}
    setLast(v); if (v) setFrom(day(v - 864e5));
  }, [sel]);

  const acc = accs?.find((a) => a.id === sel);
  const deploy = async () => { setBusy('deploy'); try { await call('/api/metaapi/deploy', { method: 'POST', body: JSON.stringify({ accountId: sel }) }); toast('Turning on… this takes about a minute'); setTimeout(load, 30000); } catch (e: any) { setErr(e.message); } finally { setBusy(''); } };
  const sync = async () => {
    if (!into) { setErr('Choose which trading account the trades go into.'); return; }
    setBusy('sync'); setErr(''); setResult('');
    try {
      const b = await call(`/api/metaapi/deals?accountId=${encodeURIComponent(sel)}&from=${new Date(from + 'T00:00:00').toISOString()}`);
      const cent = isCent(b.currency), built = dealsToTrades(b.deals as MtDeal[], into, cent ? 100 : 1);
      const have = new Set(trades.map(dkey)), fresh = built.filter((t) => !have.has(dkey(t)));
      if (fresh.length) await addTrades(fresh, { file: `MetaApi · ${b.name || acc?.name || ''} ${b.login || ''}`.trim(), mode: 'Broker sync', added: fresh.length, dupes: built.length - fresh.length });
      const now = Date.now(); try { localStorage.setItem(LAST(sel), String(now)); } catch {} setLast(now);
      const msg = fresh.length ? `Added ${fresh.length} new trade${fresh.length === 1 ? '' : 's'}${built.length - fresh.length ? `, skipped ${built.length - fresh.length} already in your journal` : ''}.` : built.length ? `No new trades. All ${built.length} closed trades are already in your journal.` : 'No closed trades in this date range.';
      setResult(msg + (cent ? ' Cent account: amounts converted to dollars.' : '')); toast(fresh.length ? 'Trades synced' : 'Up to date');
    } catch (e: any) { if (e.code === 'not_deployed') { setErr('This account is turned off in MetaApi. Turn it on first.'); load(); } else setErr(e.message); }
    finally { setBusy(''); }
  };

  return (<div className="card">
    <h3>Broker sync<span className="tag">Admin beta</span></h3>
    <p className="mute" style={{ marginTop: 0 }}>Bring closed trades straight from MetaTrader 4/5 through MetaApi, without a CSV. Trades already in your journal are skipped.</p>
    {notSet ? <div className="payinfo"><b>Not set up yet</b><ol className="small" style={{ margin: '6px 0 0', paddingLeft: 18 }}>
      <li>Sign up at metaapi.cloud and add your MetaTrader account with its <b>investor (read-only) password</b>.</li>
      <li>Copy your MetaApi API token.</li>
      <li>In Vercel → Settings → Environment Variables, add <code>METAAPI_TOKEN</code> with the token, then redeploy.</li>
    </ol></div>
    : accs === null ? <p className="mute">Loading your MetaApi accounts…</p>
    : !accs.length && !err ? <p className="mute">No MetaTrader accounts in MetaApi yet. Add one at app.metaapi.cloud with the investor password, then <button className="linkbtn" style={{ textDecoration: 'underline' }} onClick={load}>refresh</button>.</p>
    : <>
      <div className="grid2">
        <label className="f">MetaTrader account<select value={sel} onChange={(e) => setSel(e.target.value)}>{accs.map((a) => <option key={a.id} value={a.id}>{a.name} · {a.login} · {a.server}</option>)}</select></label>
        <label className="f">Add trades to<select value={into} onChange={(e) => { if (e.target.value === '__new') setNewAcct(true); else setInto(e.target.value); }}>{accounts.map((a) => <option key={a}>{a}</option>)}<option value="__new">+ New trading account…</option></select></label>
        {newAcct && <div className="payinfo" style={{ gridColumn: '1 / -1' }}><b className="small">New trading account</b><NewAccountForm compact inline onCancel={() => setNewAcct(false)} onCreated={(n) => { setInto(n); setNewAcct(false); }} /></div>}
        <label className="f">Sync closed trades from<input type="date" value={from} max={day(Date.now())} onChange={(e) => setFrom(e.target.value)} /></label>
        <div className="f"><span>Status</span><span className="small" style={{ paddingTop: 8 }}>{acc ? <><span className={'tag ' + (acc.state === 'DEPLOYED' ? 'ok' : 'bad')}>{acc.state === 'DEPLOYED' ? 'On' : acc.state === 'DEPLOYING' ? 'Turning on…' : 'Off'}</span> {acc.platform?.toUpperCase()} {acc.connectionStatus ? '· ' + acc.connectionStatus.toLowerCase() : ''}</> : '—'}</span></div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {acc && acc.state !== 'DEPLOYED' ? <button className="btn pri" onClick={deploy} disabled={!!busy || acc.state === 'DEPLOYING'}>{busy === 'deploy' ? 'Turning on…' : 'Turn on account'}</button>
          : <button className="btn pri" onClick={sync} disabled={!!busy || !sel}>{busy === 'sync' ? 'Syncing…' : 'Sync now'}</button>}
        <button className="btn" onClick={load} disabled={!!busy}>Refresh</button>
        <span className="mute small">{last ? `Last sync ${fdt(last)}` : 'Not synced yet'}</span>
      </div>
    </>}
    {result && <p className="small" style={{ margin: '10px 0 0', color: 'var(--up)' }} role="status">{result}</p>}
    {err && <p className="small" style={{ margin: '10px 0 0', color: 'var(--down)' }} role="alert">{err}</p>}
    <p className="mute small" style={{ marginBottom: 0 }}>MetaApi needs the account turned on to read history. Its free tier covers one account; turn it off in MetaApi when you don't need it.</p>
  </div>);
}
