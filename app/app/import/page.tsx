'use client';
import { CreateFirstAccount, NewAccountForm } from '@/components/acct';
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { FIELDS, ImportState, initImport, buildTrades, dkey, SAMPLE_FILLS, SAMPLE_MT, autoMap } from '@/lib/csv';
import { stats } from '@/lib/stats';
import { cls, fdt, money, px, sm } from '@/lib/format';
import { Ico, useToast } from '@/components/ui';
import { baseSymbol } from '@/lib/symbols';
import { decodeFile, isHtml, reportToRows, rowsToCsv } from '@/lib/report';
import { ExportHelp, IMPORT_TIPS } from '@/components/exporthelp';

const MAX_MB = 10;

export default function ImportPage() {
  const { trades, addTrades, imports, undoImport, profile, demo, updateMany } = useApp(); const toast = useToast();
  const [imp, setImp] = useState<ImportState | null>(null); const [busy, setBusy] = useState(false); const [drag, setDrag] = useState(false);
  const accounts = profile?.accounts || [];
  const existing = useMemo(() => new Set(trades.map(dkey)), [trades]);
  const built = useMemo(() => (imp ? buildTrades(imp, existing) : null), [imp, existing]);

  const load = (text: string, name: string) => {
    if (isHtml(text, name)) {
      // MetaTrader HTML report: read its closed-trade table directly.
      const rows = reportToRows(text);
      if (!rows) { toast('No closed trades found in this report. In MetaTrader choose History → Positions (MT5) or Account History (MT4), period All History, then save the report again.'); return; }
      text = rowsToCsv(rows);
    } else if (/^PK/.test(text) || /\.xlsx?$/i.test(name)) {
      toast('Excel files can’t be read yet. Open it in Excel or Google Sheets and save it as CSV, or upload the MetaTrader HTML report.'); return;
    }
    const s = initImport(text, name, accounts[0]);
    if (!s) { toast('That file has no rows to import. Check that it is your trade history, not a deposit or balance report.'); return; }
    setImp(s);
  };
  const readFile = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_MB * 1048576) { toast(`File is larger than ${MAX_MB} MB.`); return; }
    const r = new FileReader(); r.onload = () => load(r.result instanceof ArrayBuffer ? decodeFile(r.result) : String(r.result || ''), f.name); r.readAsArrayBuffer(f);
  };
  const set = (p: Partial<ImportState>) => setImp((x) => (x ? { ...x, ...p } : x));
  const doImport = async () => {
    if (!imp || !built) return;
    const fresh = built.trades.filter((t) => !t.dupe).map(({ dupe, ...t }) => t);
    if (!fresh.length) { toast('Nothing new to import: every trade is already in your journal.'); return; }
    setBusy(true);
    try {
      const n = await addTrades(fresh, { file: imp.name, mode: imp.mode === 'trades' ? 'Closed trades' : 'Executions (fills)', added: fresh.length, dupes: built.trades.length - fresh.length });
      toast(`${n} trades imported${demo ? ' (demo: not saved)' : ''}`); setImp(null);
    } catch (e: any) { toast('Import failed: ' + (e.message || e)); } finally { setBusy(false); }
  };

  const fresh = built ? built.trades.filter((t) => !t.dupe) : [], dupes = built ? built.trades.length - fresh.length : 0, s = stats(fresh);

  const [newAcct, setNewAcct] = useState(false);
  if (profile && !accounts.length) return <CreateFirstAccount />;
  return (<>
    {!imp && <div className="row even">
      <div className="card">
        <h3>Upload your broker history</h3>
        <label className={'drop ' + (drag ? 'on' : '')} onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)} onDrop={(e) => { e.preventDefault(); setDrag(false); readFile(e.dataTransfer.files[0]); }}>
          <Ico k="import" /><b>Drop your file here or click to choose</b><span className="mute small">MetaTrader HTML report (MT5 / MT4) or any CSV: closed trades or executions / fills. Up to {MAX_MB} MB.</span>
          <input type="file" accept=".csv,.txt,.htm,.html,text/csv,text/html" hidden onChange={(e) => readFile(e.target.files?.[0])} />
        </label>
        <p className="mute small">Try a sample: <button className="linkbtn" style={{ textDecoration: 'underline' }} onClick={() => load(SAMPLE_MT, 'sample_mt5.csv')}>MetaTrader closed trades</button> · <button className="linkbtn" style={{ textDecoration: 'underline' }} onClick={() => load(SAMPLE_FILLS, 'sample_fills.csv')}>stock executions</button></p>
        <p className="mute small">Keeping trades by hand? Use our <a href="/templates/trading-journal-template.csv" download style={{ textDecoration: 'underline' }}>CSV template</a> (or the <a href="/trading-journal-template" target="_blank" rel="noopener" style={{ textDecoration: 'underline' }}>Excel version</a>): its stop loss, take profit, setup, mistakes and notes columns import too.</p>
      </div>
      <ExportHelp />
    </div>}
    {!imp && <div className="card" style={{ marginTop: 14 }}><h3>How it works</h3>
        <ol className="ibsteps">
          <li><b>Export</b> your trade history from MetaTrader (HTML report) or as CSV from your broker. Not sure how? See “Where do I get my file?”.</li>
          <li><b>Check the columns.</b> We match them automatically; change any that look wrong.</li>
          <li><b>Import.</b> Trades already in your journal are skipped, so you can import the same file again safely.</li>
        </ol>
        <ul className="imptips small mute">{IMPORT_TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
    </div>}

    {imp && built && <>
      <div className="card" style={{ marginBottom: 14 }}>
        <h3>{imp.name}<button className="btn sm" onClick={() => setImp(null)}>Choose another file</button></h3>
        <p className="mute small" style={{ marginTop: 0 }}>{imp.rows.length.toLocaleString()} rows · read as <b>{imp.mode === 'trades' ? 'closed trades (one row per trade)' : 'executions (buy and sell fills are paired into trades)'}</b>
          {' '}<button className="linkbtn" style={{ textDecoration: 'underline' }} onClick={() => { const mode = imp.mode === 'trades' ? 'fills' : 'trades'; set({ mode, map: autoMap(imp.headers, mode) }); }}>Switch</button></p>
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
          {FIELDS[imp.mode].map(([f, label, req]) => (
            <label className="f" key={f}>{label}{req ? ' *' : ''}
              <select value={imp.map[f] ?? ''} onChange={(e) => set({ map: { ...imp.map, [f]: e.target.value === '' ? null : +e.target.value } })}>
                <option value="">— not in file —</option>{imp.headers.map((h, i) => <option key={i} value={i}>{h || `Column ${i + 1}`}</option>)}
              </select></label>))}
        </div>
        <div className="grid2" style={{ gridTemplateColumns: 'repeat(auto-fill,minmax(200px,1fr))' }}>
          <label className="f">Account<select value={imp.acct} onChange={(e) => { if (e.target.value === '__new') setNewAcct(true); else set({ acct: e.target.value }); }}>{accounts.map((a) => <option key={a}>{a}</option>)}<option value="__new">+ New trading account…</option></select></label>
          <label className="f">Money unit<select value={imp.cur} onChange={(e) => set({ cur: e.target.value as any })}><option value="usd">Dollars (USD)</option><option value="usc">Cents (USC, cent account)</option></select></label>
          <label className="f">Time zone in file<select value={imp.utc ? 'utc' : 'local'} onChange={(e) => set({ utc: e.target.value === 'utc' })}><option value="local">My local time</option><option value="utc">UTC</option></select></label>
        </div>
        {newAcct && <div className="payinfo" style={{ margin: '4px 0 12px' }}><b className="small">New trading account</b><NewAccountForm compact inline onCancel={() => setNewAcct(false)} onCreated={(n) => { set({ acct: n }); setNewAcct(false); }} /></div>}
        <div className="chips">
          <label className="chip"><input type="checkbox" checked={imp.strip} onChange={(e) => set({ strip: e.target.checked })} />Remove symbol suffixes (EURUSDm → EURUSD)</label>
          <label className="chip"><input type="checkbox" checked={imp.merge} onChange={(e) => set({ merge: e.target.checked })} />Merge batches opened and closed in the same minute</label>
        </div>
        {imp.cent && imp.cur === 'usc' && <p className="small pos" style={{ margin: '10px 0 0' }}>Cent account detected (symbols end in “c”, e.g. XAUUSDc): profits are in US cents and are divided by 100 to show dollars.</p>}
        {imp.cent && imp.cur === 'usd' && <div className="warnbox"><b>This looks like a cent account.</b> Symbols end in “c” (e.g. XAUUSDc), so the profit column is in US cents. With “Dollars” selected, every result will be 100× too big. <button type="button" className="btn sm" onClick={() => set({ cur: 'usc' })}>Use cents</button></div>}
      </div>
      <div className="card">
        <h3>Preview<span className="mute small">{fresh.length.toLocaleString()} new · {dupes} already imported · {built.errs.length} skipped</span></h3>
        <div className="facts auto">
          <div><span>New trades</span><b>{fresh.length.toLocaleString()}</b></div><div><span>Net P&L</span><b className={cls(s.net)}>{sm(s.net)}</b></div>
          <div><span>Wins / losses</span><b>{s.w} / {s.l}</b></div><div><span>Fees</span><b>{money(s.fees)}</b></div></div>
        {built.trades.length === 0 && built.errs.length > 0 && <div className="warnbox" style={{ margin: '0 0 12px' }}><b>No trades could be read from this file.</b> Check that each column above is matched (symbol, side, quantity, prices, open time). If this is a deposit or balance statement, export your trade history instead: see “Where do I get my file?” after choosing another file.</div>}
        {built.errs.length > 0 && <details style={{ margin: '0 0 12px' }}><summary className="small neg">{built.errs.length} rows could not be read</summary><ul className="small mute">{built.errs.slice(0, 30).map((e, i) => <li key={i}>{e}</li>)}</ul></details>}
        <div className="scroll"><table className="stack"><thead><tr><th>Closed</th><th>Symbol</th><th>Side</th><th className="n">Qty</th><th className="n">Entry</th><th className="n">Exit</th><th className="n">Net P&L</th><th></th></tr></thead>
          <tbody>{built.trades.slice(0, 12).map((t, i) => (
            <tr key={i} style={t.dupe ? { opacity: 0.5 } : undefined}><td data-l="Closed">{fdt(t.closeTime)}</td><td data-l="Symbol"><b>{t.symbol}</b></td><td data-l="Side"><span className={'tag ' + t.side}>{t.side === 'long' ? 'Long' : 'Short'}</span></td>
              <td data-l="Qty" className="n">{t.qty}{t.unit === 'lots' ? ' lot' : ''}</td><td data-l="Entry" className="n">{px(t.entry)}</td><td data-l="Exit" className="n">{px(t.exit)}</td><td data-l="Net P&L" className={'n ' + cls(t.pnl)}><b>{sm(t.pnl)}</b></td><td>{t.dupe ? <span className="tag">Already imported</span> : null}</td></tr>))}</tbody></table></div>
        {built.trades.length > 12 && <p className="mute small">Showing the first 12 of {built.trades.length.toLocaleString()}.</p>}
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 12 }}>
          <button className="btn pri" disabled={busy || !fresh.length} onClick={doImport}>{busy ? 'Importing…' : `Import ${fresh.length.toLocaleString()} trades`}</button>
          <button className="btn" onClick={() => setImp(null)}>Cancel</button>
        </div>
      </div>
    </>}

    {(() => {
      const fix = trades.filter((t) => baseSymbol(t.symbol) !== t.symbol);
      if (!fix.length) return null;
      const names = Array.from(new Set(fix.map((t) => `${t.symbol} → ${baseSymbol(t.symbol)}`))).slice(0, 6);
      return (<div className="card warnbox" style={{ marginTop: 14, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ flex: '1 1 260px' }}><b>{fix.length} trade{fix.length > 1 ? 's have' : ' has'} a broker suffix in the symbol</b> ({names.join(', ')}). Charts and reports work best with the plain symbol.</span>
        <button className="btn sm pri" onClick={async () => { await updateMany(fix.map((t) => ({ ...t, symbol: baseSymbol(t.symbol) }))); toast(`${fix.length} symbols fixed`); }}>Fix symbol names</button>
      </div>);
    })()}
    <div className="card" style={{ marginTop: 14 }}><h3>Import history</h3>
      {imports.length ? <div className="scroll"><table className="stack"><thead><tr><th>Date</th><th>File</th><th>Type</th><th className="n">Added</th><th className="n">Skipped</th><th></th></tr></thead>
        <tbody>{imports.map((r) => (<tr key={r.id}><td data-l="Date">{fdt(r.at)}</td><td data-l="File">{r.file}</td><td data-l="Type">{r.mode}</td><td data-l="Added" className="n">{r.added}</td><td data-l="Skipped" className="n">{r.dupes}</td>
          <td className="n">{r.undone ? <span className="tag">Undone</span> : <button className="btn sm dng" onClick={async () => { if (confirm(`Remove the ${r.added} trades from ${r.file}?`)) { await undoImport(r.id); toast('Import removed'); } }}>Undo</button>}</td></tr>))}</tbody></table></div>
        : <p className="empty">No imports yet. {trades.length ? '' : <Link href="/app/trades">Or add a trade by hand.</Link>}</p>}
    </div>
  </>);
}
