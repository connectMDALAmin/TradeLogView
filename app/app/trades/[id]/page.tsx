'use client';
import { AiTradeReview } from '@/components/aitradereview';
import { VoiceNote } from '@/components/voicenote';
import { Tip } from '@/components/guide';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { Trade, holdMin } from '@/lib/stats';
import { cls, dur, fdate, fdt, money, px, sm, ymd } from '@/lib/format';
import { catsOf, tagsOf, withTags, riskOf, chartImage, rulesOf, NOTE_TEMPLATES, PREMARKET_TEMPLATE, REVIEW_TEMPLATE } from '@/lib/tags';
import { TagField } from '@/components/tagedit';
import { baseSymbol } from '@/lib/symbols';
import { Ico, useToast } from '@/components/ui';
import { useTheme } from '@/components/theme';

/** Map a broker symbol to a TradingView symbol for the embedded chart. */
function tvSymbol(s: string) {
  const S = baseSymbol(s);
  const M: Record<string, string> = {
    US30: 'OANDA:US30USD', NAS100: 'OANDA:NAS100USD', USTEC: 'OANDA:NAS100USD', US500: 'OANDA:SPX500USD', SPX500: 'OANDA:SPX500USD', US2000: 'OANDA:US2000USD',
    GER40: 'OANDA:DE30EUR', DE40: 'OANDA:DE30EUR', UK100: 'OANDA:UK100GBP', FR40: 'OANDA:FR40EUR', EU50: 'OANDA:EU50EUR', JP225: 'OANDA:JP225USD', HK50: 'OANDA:HK33HKD', AUS200: 'OANDA:AU200AUD',
    USOIL: 'OANDA:WTICOUSD', XTIUSD: 'OANDA:WTICOUSD', UKOIL: 'OANDA:BCOUSD', XBRUSD: 'OANDA:BCOUSD', XNGUSD: 'OANDA:NATGASUSD', NGAS: 'OANDA:NATGASUSD', DXY: 'TVC:DXY', VIX: 'TVC:VIX',
  };
  if (M[S]) return M[S];
  if (/^[A-Z]{6}$/.test(S) && /USD|EUR|GBP|JPY|CHF|AUD|CAD|NZD|XAU|XAG|XPT|XPD/.test(S)) return (S.startsWith('XAU') || S.startsWith('XAG') || S.startsWith('XP') ? 'OANDA:' : 'FX:') + S;
  if (/USDT$/.test(S)) return 'BINANCE:' + S;
  if (/^(BTC|ETH|SOL|XRP|BNB|ADA|DOGE|LTC|DOT|AVAX|LINK|TON|TRX|SHIB)USD$/.test(S)) return 'COINBASE:' + S;
  return S;
}

/** Entry, exit, stop and target drawn on one price scale. */
function TradeMap({ t }: { t: Trade }) {
  const lv = [{ k: 'Entry', v: t.entry, c: 'var(--mute)' }, { k: 'Exit', v: t.exit, c: t.pnl >= 0 ? 'var(--up)' : 'var(--down)' }, ...(t.sl ? [{ k: 'Stop', v: t.sl, c: 'var(--down)' }] : []), ...(t.tp ? [{ k: 'Target', v: t.tp, c: 'var(--up)' }] : [])];
  const vs = lv.map((x) => x.v), lo = Math.min(...vs), hi = Math.max(...vs), pad = (hi - lo || Math.abs(hi) * 0.001 || 1) * 0.18, y = (v: number) => 14 + ((hi + pad - v) / (hi - lo + 2 * pad)) * 172;
  return (
    <svg viewBox="0 0 600 200" className="tmap" role="img" aria-label="Trade levels">
      {t.sl && <rect x="90" width="420" y={Math.min(y(t.entry), y(t.sl))} height={Math.abs(y(t.entry) - y(t.sl))} fill="var(--down)" opacity=".12" />}
      {t.tp && <rect x="90" width="420" y={Math.min(y(t.entry), y(t.tp))} height={Math.abs(y(t.entry) - y(t.tp))} fill="var(--up)" opacity=".12" />}
      {lv.map((x) => (<g key={x.k}><line x1="90" x2="510" y1={y(x.v)} y2={y(x.v)} stroke={x.c} strokeWidth="2" strokeDasharray={x.k === 'Entry' || x.k === 'Exit' ? '' : '5 4'} />
        <text x="82" y={y(x.v) + 4} textAnchor="end" fontSize="12" fill={x.c}>{x.k}</text><text x="518" y={y(x.v) + 4} fontSize="12" fill="var(--ink)">{px(x.v)}</text></g>))}
      <line x1="150" x2="450" y1={y(t.entry)} y2={y(t.exit)} stroke={t.pnl >= 0 ? 'var(--up)' : 'var(--down)'} strokeWidth="2.5" markerEnd="url(#arr)" />
      <defs><marker id="arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill={t.pnl >= 0 ? 'var(--up)' : 'var(--down)'} /></marker></defs>
      <circle cx="150" cy={y(t.entry)} r="5" fill="var(--panel)" stroke="var(--ink)" strokeWidth="2" />
    </svg>
  );
}

export default function TradePage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter();
  const { trades, tradesLoaded, updateTrade, deleteTrade, profile, playbooks, journal, saveJournal, demo } = useApp(); const toast = useToast(); const { theme } = useTheme();
  const sorted = useMemo(() => [...trades].sort((a, b) => b.closeTime.localeCompare(a.closeTime)), [trades]);
  const idx = sorted.findIndex((x) => x.id === id), t = sorted[idx];
  const [fs, setF] = useState<Trade | null>(null); const [tab, setTab] = useState<'stats' | 'playbook' | 'exec' | 'files'>('stats');
  const [ntab, setNtab] = useState<'note' | 'day'>('note'); const [dirty, setDirty] = useState(false); const [tf, setTf] = useState('5'); const [showChart, setShowChart] = useState(true);
  const [pbOpen, setPbOpen] = useState(false); const [newLink, setNewLink] = useState('');
  const init = (x: Trade): Trade => ({ ...x, tg: Object.fromEntries(catsOf(profile).map((c) => [c.id, tagsOf(x, c.id)])) });
  const f = fs && t && fs.id === t.id ? fs : t ? init(t) : null;
  const day = t ? ymd(t.closeTime) : ''; const [je, setJe] = useState<{ plan?: string; review?: string }>({});
  useEffect(() => { if (t) { setF(init(t)); setDirty(false); } }, [t?.id]); // eslint-disable-line
  useEffect(() => { setJe(journal[day] || {}); }, [day, journal]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (!t || !f) return; const el = e.target as HTMLElement; if (/INPUT|TEXTAREA|SELECT/.test(el.tagName)) return; if (e.key === 'ArrowLeft' && sorted[idx + 1]) go(sorted[idx + 1].id); if (e.key === 'ArrowRight' && sorted[idx - 1]) go(sorted[idx - 1].id); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  });
  if (!tradesLoaded) return <div className="card"><p className="mute">Loading trade…</p></div>;
  if (!t || !f) return <div className="card"><h3>Trade not found</h3><p className="mute">It may have been deleted.</p><Link className="btn" href="/app/trades">Back to trades</Link></div>;

  const set = (p: Partial<Trade>) => { setF({ ...f, ...p }); setDirty(true); };
  const go = (to: string) => { if (dirty && !confirm('You have unsaved changes. Leave without saving?')) return; router.push('/app/trades/' + to); };
  const save = async (over?: Partial<Trade>) => { const x = withTags({ ...f, ...over }, (over?.tg || f.tg) as Record<string, string[]>); await updateTrade(x); setF(x); setDirty(false); toast(demo ? 'Saved for this session (demo)' : 'Trade saved'); };
  const rk = riskOf(f), cats = catsOf(profile), pb = playbooks.find((p) => p.id === f.pb), rules = pb ? rulesOf(pb) : [], done = rules.filter((r) => f.rules?.[r.key]).length;
  const used = (cid: string) => { const s = new Set<string>(); trades.forEach((x) => tagsOf(x, cid).forEach((v) => s.add(v))); return Array.from(s); };
  const gross = t.pnl + (t.fees || 0), win = t.pnl > 0;
  const charts = [...(f.charts || []), ...(f.chart && !(f.charts || []).includes(f.chart) ? [f.chart] : [])];
  const tv = `https://s.tradingview.com/widgetembed/?symbol=${encodeURIComponent(tvSymbol(t.symbol))}&interval=${tf}&theme=${theme}&style=1&timezone=Etc%2FUTC&withdateranges=1&hide_side_toolbar=0&allow_symbol_change=1&saveimage=1&locale=en`;
  const Row = ({ k, tip, children }: { k: string; tip?: string; children: React.ReactNode }) => <div className="srow"><span>{k}{tip && <Tip k={tip} />}</span><div>{children}</div></div>;

  return (
    <div className="tview">
      <div className="thead card">
        <div className="tnav"><button className="btn sm" onClick={() => router.push('/app/trades')} aria-label="Back to trades"><Ico k="menu" /></button>
          <button className="btn sm" disabled={!sorted[idx + 1]} onClick={() => go(sorted[idx + 1].id)} aria-label="Previous trade" title="Previous trade (←)">‹</button>
          <button className="btn sm" disabled={!sorted[idx - 1]} onClick={() => go(sorted[idx - 1].id)} aria-label="Next trade" title="Next trade (→)">›</button></div>
        <div className="tttl"><h2>{t.symbol} <span className={'tag ' + t.side}>{t.side === 'long' ? 'LONG' : 'SHORT'}</span></h2><span className="mute small">{new Date(t.closeTime).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · {t.account}</span></div>
        <div className="tact">
          <label className={'revbtn ' + (f.reviewed ? 'on' : '')}><input type="checkbox" checked={!!f.reviewed} onChange={(e) => save({ reviewed: e.target.checked })} /><Ico k="target" />{f.reviewed ? 'Trade reviewed' : 'Mark as reviewed'}</label>
          <button className="btn sm" disabled title="Coming soon">▶ Replay · Soon</button>
          <button className="btn sm" onClick={() => { const txt = `${t.symbol} ${t.side.toUpperCase()} · ${sm(t.pnl)}${rk.r !== null ? ` (${rk.r.toFixed(2)}R)` : ''} · ${fdate(t.closeTime)}${pb ? ' · ' + pb.name : ''}`; navigator.clipboard.writeText(txt).then(() => toast('Trade summary copied'), () => toast(txt)); }}>Share</button>
          <button className={'btn sm ' + (dirty ? 'pri' : '')} disabled={!dirty} onClick={() => save()}>{dirty ? 'Save changes' : 'Saved'}</button>
        </div>
      </div>

      <div className="tgrid">
        <aside className="card tleft">
          <div className="ttabs">{([['stats', 'Stats'], ['playbook', 'Playbook'], ['exec', 'Executions'], ['files', 'Attachments']] as const).map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{l}</button>)}</div>

          {tab === 'stats' && <>
            <div className={'bigpnl ' + (win ? 'up' : 'down')}><span>Net P&L</span><b className={cls(t.pnl)}>{sm(t.pnl)}</b></div>
            <Row k="Side"><b className={t.side === 'long' ? 'pos' : 'neg'}>{t.side.toUpperCase()}</b></Row>
            <Row k={t.unit === 'lots' ? 'Lots traded' : 'Quantity'}>{t.qty}</Row>
            <Row k="Gross P&L"><span className={cls(gross)}>{money(gross)}</span></Row>
            <Row k="Fees">{money(t.fees || 0)}</Row>
            <Row k="Playbook" tip="playbook">{pb ? <button className="linkbtn" onClick={() => setTab('playbook')}>{pb.emoji} {pb.name}</button> : <button className="linkbtn" style={{ textDecoration: 'underline' }} onClick={() => setTab('playbook')}>Select playbook</button>}</Row>
            {pb && <Row k="Rules followed"><div className="scale2"><i style={{ width: (rules.length ? (done / rules.length) * 100 : 0) + '%' }} /></div><span className="small mute">{done}/{rules.length}</span></Row>}
            <Row k="Trade rating"><div className="stars">{[1, 2, 3, 4, 5].map((i) => <button type="button" key={i} className={i <= (f.rating || 0) ? 'on' : ''} aria-label={i + ' stars'} onClick={() => set({ rating: f.rating === i ? 0 : i })}>★</button>)}</div></Row>
            <Row k="Profit target"><input className="tiny" type="number" step="any" value={f.tp ?? ''} onChange={(e) => set({ tp: e.target.value === '' ? undefined : +e.target.value })} placeholder="Price" /></Row>
            <Row k="Stop loss"><input className="tiny" type="number" step="any" value={f.sl ?? ''} onChange={(e) => set({ sl: e.target.value === '' ? undefined : +e.target.value })} placeholder="Price" /></Row>
            <Row k="Initial target">{rk.targetUsd ? <span className="pos">{money(rk.targetUsd)}</span> : '—'}</Row>
            <Row k="Trade risk">{rk.riskUsd ? <span className="neg">−{money(rk.riskUsd)}</span> : '—'}</Row>
            <Row k="Planned R-multiple" tip="planned">{rk.planned ? rk.planned.toFixed(2) + 'R' : '—'}</Row>
            <Row k="Realized R-multiple" tip="r">{rk.r !== null ? <b className={cls(rk.r)}>{rk.r.toFixed(2)}R</b> : '—'}</Row>
            <div className="ttags">{cats.map((c) => <TagField key={c.id} cat={c} value={(f.tg || {})[c.id] || []} extra={used(c.id)} onChange={(v) => set({ tg: { ...(f.tg || {}), [c.id]: v } })} />)}</div>
            <p className="small" style={{ margin: '12px 0 0', display: 'flex', justifyContent: 'space-between' }}><Link href="/app/account?tab=tags">Manage tags</Link><button className="linkbtn small dngtext" onClick={async () => { if (confirm('Delete this trade? This cannot be undone.')) { await deleteTrade(t.id); toast('Trade deleted'); router.push('/app/trades'); } }}>Delete trade</button></p>
          </>}

          {tab === 'playbook' && <>
            <p className="mute small" style={{ textAlign: 'center' }}>Add a playbook to your trade and track what works</p>
            <div className="pbpick"><button className="btn pri" onClick={() => setPbOpen(!pbOpen)}>{pb ? 'Change playbook' : 'Add playbook'} ▾</button>
              {pbOpen && <div className="pbmenu">{playbooks.length ? playbooks.map((p) => <button key={p.id} className={p.id === f.pb ? 'on' : ''} onClick={() => { set({ pb: p.id === f.pb ? undefined : p.id, rules: p.id === f.pb ? {} : f.rules || {} }); setPbOpen(false); }}><input type="checkbox" readOnly checked={p.id === f.pb} /> {p.emoji} {p.name}</button>) : <p className="small mute" style={{ padding: 8, margin: 0 }}>No playbooks yet.</p>}
                <Link href="/app/playbooks" className="pbnew">+ Create playbook</Link></div>}</div>
            {pb && <div className="pbcard">
              <div className="pbtitle"><span>{pb.emoji}</span><b>{pb.name}</b></div>
              <div className="pbprog"><span className="small"><b>Rules followed</b></span><button className="linkbtn small" onClick={() => set({ rules: Object.fromEntries(rules.map((r) => [r.key, done !== rules.length])) })}>{done === rules.length ? 'UNCHECK ALL' : 'CHECK ALL'}</button></div>
              <div className="scale2 lg"><i style={{ width: (rules.length ? (done / rules.length) * 100 : 0) + '%' }} /></div><p className="small mute" style={{ textAlign: 'right', margin: '4px 0 8px' }}>{done} / {rules.length}</p>
              {pb.groups.map((g, gi) => <div key={gi} className="pbgroup"><h4>{g.name}</h4>{g.rules.map((r, ri) => { const k = `${gi}.${ri}`; return <label key={k} className={f.rules?.[k] ? 'done' : ''}><input type="checkbox" checked={!!f.rules?.[k]} onChange={(e) => set({ rules: { ...(f.rules || {}), [k]: e.target.checked } })} />{r}</label>; })}</div>)}
            </div>}
          </>}

          {tab === 'exec' && <>
            <div className="exec"><div className="exrow hd"><span>Time</span><span>Action</span><span className="n">Price</span><span className="n">Qty</span></div>
              <div className="exrow"><span>{fdt(t.openTime)}</span><span className={t.side === 'long' ? 'pos' : 'neg'}>{t.side === 'long' ? 'BUY' : 'SELL'} · open</span><span className="n">{px(t.entry)}</span><span className="n">{t.qty}</span></div>
              <div className="exrow"><span>{fdt(t.closeTime)}</span><span className={t.side === 'long' ? 'neg' : 'pos'}>{t.side === 'long' ? 'SELL' : 'BUY'} · close</span><span className="n">{px(t.exit)}</span><span className="n">{t.qty}</span></div></div>
            <Row k="Held">{dur(holdMin(t))}</Row><Row k="Fees">{money(t.fees || 0)}</Row><Row k="Source">{t.importId === 'manual' ? 'Added by hand' : 'CSV import'}</Row>{t.ext && <Row k="Ticket / position">{t.ext}</Row>}
          </>}

          {tab === 'files' && <>
            <p className="small mute" style={{ marginTop: 0 }}>Add TradingView snapshot links (tradingview.com/x/…) or any image link.</p>
            <div style={{ display: 'flex', gap: 8 }}><input value={newLink} onChange={(e) => setNewLink(e.target.value)} placeholder="https://…" /><button className="btn sm" onClick={() => { const u = newLink.trim(); if (!/^https?:\/\//.test(u)) { toast('Paste a link starting with https://'); return; } set({ charts: [...(f.charts || []), u] }); setNewLink(''); }}>Add</button></div>
            <div className="atts">{charts.map((u, i) => { const img = chartImage(u); return <div key={i} className="att">{img ? <a href={u} target="_blank" rel="noopener noreferrer"><img src={img} alt="Chart" loading="lazy" /></a> : <a href={u} target="_blank" rel="noopener noreferrer" className="small">{u}</a>}
              <button className="linkbtn small dngtext" onClick={() => set({ charts: charts.filter((_, j) => j !== i), chart: undefined })}>Remove</button></div>; })}
              {!charts.length && <p className="empty">No attachments yet.</p>}</div>
          </>}
        </aside>

        <section className="tright">
          <div className="card tchart">
            <div className="tfbar">{[['1', '1m'], ['5', '5m'], ['15', '15m'], ['60', '1h'], ['240', '4h'], ['D', '1D']].map(([v, l]) => <button key={v} className={tf === v ? 'on' : ''} onClick={() => setTf(v)}>{l}</button>)}<span className="mute small" style={{ marginLeft: 'auto' }}>Live TradingView chart · {tvSymbol(t.symbol)}</span></div>
            <iframe key={tv} src={tv} title={`${t.symbol} chart`} loading="lazy" allow="clipboard-write" />
          </div>
          <div className="card">
            <button className="collap" onClick={() => setShowChart(!showChart)}><span style={{ display: 'inline-block', transform: showChart ? 'rotate(90deg)' : 'none', transition: '.15s' }}>›</span> TRADE LEVELS & RUNNING P/L</button>
            {showChart && <><TradeMap t={f} /><p className="mute small" style={{ margin: '6px 0 0' }}>{f.sl || f.tp ? 'Shaded areas: red = risk to stop, green = room to target.' : 'Add a stop loss and profit target in Stats to see your risk and reward zones.'} Running P/L needs tick data and arrives with broker sync.</p></>}
          </div>
          <AiTradeReview trade={t} tradeId={t.id} hasNote={!!(f.notes || '').trim()} mistakes={(f.tg || {}).mistakes || []}
            addMistake={(m) => set({ tg: { ...(f.tg || {}), mistakes: [...new Set([...((f.tg || {}).mistakes || []), m])] } })} />
          <div className="card">
            <div className="ntabs"><button className={ntab === 'note' ? 'on' : ''} onClick={() => setNtab('note')}>Trade note</button><button className={ntab === 'day' ? 'on' : ''} onClick={() => setNtab('day')}>Daily journal · {fdate(day + 'T12:00').replace(/, \d{4}/, '')}</button></div>
            {ntab === 'note' ? <>
              <div className="tpls"><span className="mute small">Templates</span>{NOTE_TEMPLATES.map(([n, body]) => <button key={n} className="chip" onClick={() => set({ notes: (f.notes ? f.notes + '\n\n' : '') + body })}>{n}</button>)}</div>
              <VoiceNote tradeId={t.id} onNote={(n) => set({ notes: (f.notes ? f.notes.trimEnd() + '\n\n' : '') + n })} onTags={(c, v) => set({ tg: { ...(f.tg || {}), [c]: [...new Set([...((f.tg || {})[c] || []), ...v])] } })} />
              <textarea className="notearea" value={f.notes || ''} onChange={(e) => set({ notes: e.target.value })} placeholder="Write about this trade: why you took it, what you saw, what you learned." />
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}><button className="btn pri" disabled={!dirty} onClick={() => save()}>Save note</button></div>
            </> : <>
              <label className="f">Pre-market plan{!je.plan && <button type="button" className="linkbtn small" style={{ float: 'right', textDecoration: 'underline' }} onClick={() => setJe({ ...je, plan: PREMARKET_TEMPLATE })}>Use template</button>}<textarea value={je.plan || ''} onChange={(e) => setJe({ ...je, plan: e.target.value })} /></label>
              <label className="f">Post-session review{!je.review && <button type="button" className="linkbtn small" style={{ float: 'right', textDecoration: 'underline' }} onClick={() => setJe({ ...je, review: REVIEW_TEMPLATE })}>Use template</button>}<textarea value={je.review || ''} onChange={(e) => setJe({ ...je, review: e.target.value })} /></label>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10 }}><Link className="btn" href={'/app/journal?d=' + day}>Open full journal</Link><button className="btn pri" onClick={async () => { await saveJournal(day, { ...(journal[day] || {}), ...je }); toast('Journal saved'); }}>Save journal</button></div>
            </>}
          </div>
        </section>
      </div>
    </div>
  );
}
