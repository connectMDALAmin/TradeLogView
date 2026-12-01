'use client';
import { useMemo, useState } from 'react';
import { useApp } from '@/lib/store';
import { Trade, SETUPS, holdMin } from '@/lib/stats';
import { cls, sm } from '@/lib/format';
import { TradeDrawer, TradeTable } from '@/components/trades';
import { EmptyState } from '@/components/empty';
import { useNarrow } from '@/components/ui';

const PER = 50;
function exportCsv(ts: Trade[]) {
  const H = ['account', 'symbol', 'side', 'qty', 'entry', 'exit', 'openTime', 'closeTime', 'fees', 'pnl', 'setup', 'mistakes', 'tags', 'rating', 'notes'];
  const q = (v: unknown) => { const s = Array.isArray(v) ? v.join('; ') : String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [H.join(','), ...ts.map((t: any) => H.map((h) => q(t[h])).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'tradelogview-trades.csv'; a.click(); URL.revokeObjectURL(a.href);
}

export default function Trades() {
  const { trades, visible } = useApp();
  const [f, setF] = useState({ q: '', side: '', res: '', setup: '', sort: 'date', dir: -1 }); const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Trade | null>(null); const narrow = useNarrow();
  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    let ts = visible.filter((t) => (!q || t.symbol.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q) || (t.tags || []).some((x) => x.toLowerCase().includes(q)))
      && (!f.side || t.side === f.side) && (!f.res || (f.res === 'win' ? t.pnl > 0 : t.pnl < 0)) && (!f.setup || (f.setup === '-' ? !t.setup : t.setup === f.setup)));
    const key: Record<string, (t: Trade) => number | string> = { date: (t) => t.closeTime, pnl: (t) => t.pnl, symbol: (t) => t.symbol, hold: (t) => holdMin(t) };
    const k = key[f.sort]; ts = [...ts].sort((a, b) => (k(a) > k(b) ? 1 : k(a) < k(b) ? -1 : 0) * f.dir);
    return ts;
  }, [visible, f]);
  if (!trades.length) return <EmptyState />;
  const pages = Math.max(1, Math.ceil(list.length / PER)), p = Math.min(page, pages - 1), net = list.reduce((a, t) => a + t.pnl, 0);
  const setups = Array.from(new Set([...SETUPS, ...trades.map((t) => t.setup).filter(Boolean) as string[]]));
  const set = (k: string) => (e: any) => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  return (
    <div className="card">
      <div className="filters">
        <input type="search" placeholder="Search symbol, tag or note" value={f.q} onChange={set('q')} aria-label="Search trades" style={{ flex: '1 1 200px' }} />
        <select value={f.side} onChange={set('side')} aria-label="Side"><option value="">All sides</option><option value="long">Long</option><option value="short">Short</option></select>
        <select value={f.res} onChange={set('res')} aria-label="Result"><option value="">Wins and losses</option><option value="win">Winners</option><option value="loss">Losers</option></select>
        <select value={f.setup} onChange={set('setup')} aria-label="Setup"><option value="">All setups</option><option value="-">No setup</option>{setups.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.sort + ':' + f.dir} onChange={(e) => { const [s, d] = e.target.value.split(':'); setF({ ...f, sort: s, dir: +d }); }} aria-label="Sort">
          <option value="date:-1">Newest first</option><option value="date:1">Oldest first</option><option value="pnl:-1">Biggest win</option><option value="pnl:1">Biggest loss</option><option value="hold:-1">Longest hold</option><option value="symbol:1">Symbol A–Z</option>
        </select>
        <button className="btn sm" onClick={() => exportCsv(list)}>Export CSV</button>
      </div>
      <p className="mute small" style={{ margin: '0 0 10px' }}>{list.length.toLocaleString()} trades · net <b className={cls(net)}>{sm(net)}</b></p>
      <TradeTable trades={list.slice(p * PER, p * PER + PER)} compact={narrow} onOpen={setOpen} />
      {pages > 1 && <div className="pager"><button className="btn sm" disabled={p === 0} onClick={() => setPage(p - 1)}>‹ Previous</button><span>Page {p + 1} of {pages}</span><button className="btn sm" disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>Next ›</button></div>}
      <TradeDrawer trade={open} onClose={() => setOpen(null)} />
    </div>
  );
}
