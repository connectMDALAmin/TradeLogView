'use client';
import { useMemo, useState } from 'react';
import { useApp } from '@/lib/store';
import { Trade, SETUPS, holdMin } from '@/lib/stats';
import { cls, sm } from '@/lib/format';
import { TradeDrawer, TradeTable } from '@/components/trades';
import { EmptyState } from '@/components/empty';
import { useNarrow, Gauge, Ring } from '@/components/ui';
import { stats } from '@/lib/stats';
import { money, pct, pfs } from '@/lib/format';
import { Tip } from '@/components/guide';

const PER = 50;
function exportCsv(ts: Trade[]) {
  const H = ['account', 'symbol', 'side', 'qty', 'entry', 'exit', 'openTime', 'closeTime', 'fees', 'pnl', 'setup', 'mistakes', 'tags', 'rating', 'notes'];
  const q = (v: unknown) => { const s = Array.isArray(v) ? v.join('; ') : String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const csv = [H.join(','), ...ts.map((t: any) => H.map((h) => q(t[h])).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' })); a.download = 'tradelogview-trades.csv'; a.click(); URL.revokeObjectURL(a.href);
}

export default function Trades() {
  const { trades, visible } = useApp();
  const [f, setF] = useState({ q: '', side: '', res: '', setup: '', rev: '', sort: 'date', dir: -1 }); const [page, setPage] = useState(0);
  const [open, setOpen] = useState<Trade | null>(null); const narrow = useNarrow();
  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    let ts = visible.filter((t) => (!q || t.symbol.toLowerCase().includes(q) || (t.notes || '').toLowerCase().includes(q) || (t.tags || []).some((x) => x.toLowerCase().includes(q)))
      && (!f.side || t.side === f.side) && (!f.res || (f.res === 'win' ? t.pnl > 0 : t.pnl < 0)) && (!f.setup || (f.setup === '-' ? !t.setup : t.setup === f.setup)) && (!f.rev || (f.rev === 'y' ? !!t.reviewed : !t.reviewed)));
    const key: Record<string, (t: Trade) => number | string> = { date: (t) => t.closeTime, pnl: (t) => t.pnl, symbol: (t) => t.symbol, hold: (t) => holdMin(t) };
    const k = key[f.sort]; ts = [...ts].sort((a, b) => (k(a) > k(b) ? 1 : k(a) < k(b) ? -1 : 0) * f.dir);
    return ts;
  }, [visible, f]);
  if (!trades.length) return <EmptyState />;
  const pages = Math.max(1, Math.ceil(list.length / PER)), p = Math.min(page, pages - 1), net = list.reduce((a, t) => a + t.pnl, 0);
  const setups = Array.from(new Set([...SETUPS, ...trades.map((t) => t.setup).filter(Boolean) as string[]]));
  const set = (k: string) => (e: any) => { setF({ ...f, [k]: e.target.value }); setPage(0); };
  return (
    <>
    <TradeKpis list={list} />
    <div className="card">
      <div className="filters">
        <input type="search" placeholder="Search symbol, tag or note" value={f.q} onChange={set('q')} aria-label="Search trades" style={{ flex: '1 1 200px' }} />
        <select value={f.side} onChange={set('side')} aria-label="Side"><option value="">All sides</option><option value="long">Long</option><option value="short">Short</option></select>
        <select value={f.res} onChange={set('res')} aria-label="Result"><option value="">Wins and losses</option><option value="win">Winners</option><option value="loss">Losers</option></select>
        <select value={f.setup} onChange={set('setup')} aria-label="Setup"><option value="">All setups</option><option value="-">No setup</option>{setups.map((s) => <option key={s}>{s}</option>)}</select>
        <select value={f.rev} onChange={set('rev')} aria-label="Reviewed"><option value="">Reviewed or not</option><option value="y">Reviewed</option><option value="n">Not reviewed</option></select>
        <select value={f.sort + ':' + f.dir} onChange={(e) => { const [s, d] = e.target.value.split(':'); setF({ ...f, sort: s, dir: +d }); }} aria-label="Sort">
          <option value="date:-1">Newest first</option><option value="date:1">Oldest first</option><option value="pnl:-1">Biggest win</option><option value="pnl:1">Biggest loss</option><option value="hold:-1">Longest hold</option><option value="symbol:1">Symbol A–Z</option>
        </select>
        <button className="btn sm" onClick={() => exportCsv(list)}>Export CSV</button>
      </div>
      <p className="mute small" style={{ margin: '0 0 10px' }}>{list.length.toLocaleString()} trades · net <b className={cls(net)}>{sm(net)}</b></p>
      <TradeTable trades={list.slice(p * PER, p * PER + PER)} compact={narrow} />
      {pages > 1 && <div className="pager"><button className="btn sm" disabled={p === 0} onClick={() => setPage(p - 1)}>‹ Previous</button><span>Page {p + 1} of {pages}</span><button className="btn sm" disabled={p >= pages - 1} onClick={() => setPage(p + 1)}>Next ›</button></div>}
    </div>
    </>
  );
}

function TradeKpis({ list }: { list: Trade[] }) {
  const ts = [...list].sort((a, b) => a.closeTime.localeCompare(b.closeTime)), s = stats(ts);
  let c = 0; const pts = ts.map((t) => (c += t.pnl)), mn = Math.min(0, ...pts), mx = Math.max(0, ...pts);
  const path = pts.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, pts.length - 1)) * 160},${44 - ((v - mn) / (mx - mn || 1)) * 40}`).join('');
  const rev = list.filter((t) => t.reviewed).length;
  return (
    <div className="kpis k4" style={{ marginBottom: 14 }}>
      <div className="kpi"><div className="kh"><span>Net cumulative P&L<Tip k="netpnl" /></span><span className="pill">{s.n} trades</span></div><b className={cls(s.net)}>{sm(s.net)}</b>
        {pts.length > 1 && <svg className="spark" viewBox="0 0 160 48" preserveAspectRatio="none" aria-hidden="true"><path d={path} fill="none" stroke={s.net >= 0 ? 'var(--up)' : 'var(--down)'} strokeWidth="2" vectorEffect="non-scaling-stroke" /></svg>}<small>{rev} of {s.n} reviewed</small></div>
      <div className="kpi"><div className="kh"><span>Profit factor<Tip k="pf" /></span></div><div className="kb"><b>{pfs(s.pf)}</b><Ring f={s.gw / (s.gw - s.gl || 1)} /></div><small>{money(s.gw, 0)} won · {money(s.gl, 0)} lost</small></div>
      <div className="kpi"><div className="kh"><span>Trade win %<Tip k="winrate" /></span></div><div className="kb"><b>{pct(s.wr)}</b><Gauge f={s.wr} /></div><small>{s.w} won · {s.l} lost</small></div>
      <div className="kpi"><div className="kh"><span>Avg win / loss<Tip k="avgwl" /></span></div><div className="kb"><b>{s.rr.toFixed(2)}</b></div><small><span className="wl"><i style={{ flex: Math.max(0.01, s.avgW) }} /><i style={{ flex: Math.max(0.01, -s.avgL) }} /></span><span className="wlv"><span className="pos">{money(s.avgW)}</span><span className="neg">{money(s.avgL)}</span></span></small></div>
    </div>
  );
}
