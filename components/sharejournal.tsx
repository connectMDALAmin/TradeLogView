'use client';
// Read-only journal shown on share links and to mentors. Renders only what the server sent (see lib/share.ts).
import { Fragment, useMemo, useState } from 'react';
import type { ShareComment, ShareGroup, ShareView } from '@/lib/share';
import { COMMENT_MAX } from '@/lib/share';
import { cls, dur, fdate, fdt, money, pct, pfs, px, sm, ymd } from '@/lib/format';
import { scoreLabel } from '@/lib/stats';

function Curve({ pts, money: m }: { pts: number[]; money: boolean }) {
  if (pts.length < 2) return <p className="mute small">Not enough trades for a curve yet.</p>;
  const W = 600, H = 180, lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), span = hi - lo || 1;
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * W, H - ((v - lo) / span) * (H - 16) - 8]);
  const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const zero = H - ((0 - lo) / span) * (H - 16) - 8, up = pts[pts.length - 1] >= 0;
  return (<svg viewBox={`0 0 ${W} ${H}`} className="shcurve" role="img" aria-label="Equity curve">
    <line x1="0" x2={W} y1={zero} y2={zero} className="shzero" />
    <path d={`${d} L${W} ${zero} L0 ${zero} Z`} className={'shfill ' + (up ? 'up' : 'dn')} />
    <path d={d} className={'shline ' + (up ? 'up' : 'dn')} />
    {m && <text x={W - 4} y="14" textAnchor="end" className="shlab">{sm(pts[pts.length - 1])}</text>}
  </svg>);
}

function Months({ days, money: m }: { days: Record<string, number>; money: boolean }) {
  const keys = Object.keys(days).sort();
  const last = keys.length ? new Date(keys[keys.length - 1] + 'T12:00:00') : new Date();
  const [off, setOff] = useState(0);
  const base = new Date(last.getFullYear(), last.getMonth() - off, 1);
  const first = keys.length ? new Date(keys[0] + 'T12:00:00') : last;
  const canBack = base > new Date(first.getFullYear(), first.getMonth(), 1);
  const y = base.getFullYear(), mo = base.getMonth(), start = (new Date(y, mo, 1).getDay() + 6) % 7, n = new Date(y, mo + 1, 0).getDate();
  const cells: (number | null)[] = [...Array(start).fill(null), ...Array.from({ length: n }, (_, i) => i + 1)];
  const monthNet = Array.from({ length: n }, (_, i) => days[ymd(new Date(y, mo, i + 1))] || 0).reduce((a, b) => a + b, 0);
  return (<div>
    <div className="shmhead">
      <button type="button" className="btn sm" disabled={!canBack} onClick={() => setOff(off + 1)} aria-label="Previous month">‹</button>
      <b>{base.toLocaleString('en', { month: 'long', year: 'numeric' })}</b>
      <button type="button" className="btn sm" disabled={off === 0} onClick={() => setOff(off - 1)} aria-label="Next month">›</button>
      {m && <span className={'small ' + cls(monthNet)}>{sm(monthNet)}</span>}
    </div>
    <div className="shcal">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => <span key={d} className="shdow">{d}</span>)}
      {cells.map((d, i) => {
        if (!d) return <span key={i} />;
        const v = days[ymd(new Date(y, mo, d))];
        return <span key={i} className={'shday ' + (v == null ? '' : v > 0 ? 'up' : v < 0 ? 'dn' : 'flat')} title={v == null ? '' : m ? sm(v) : v > 0 ? 'Green day' : v < 0 ? 'Red day' : 'Flat'}>
          <i>{d}</i>{v != null && m && <em>{Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : Math.round(v)}</em>}</span>;
      })}
    </div>
  </div>);
}

function Groups({ title, rows, money: m }: { title: string; rows: ShareGroup[]; money: boolean }) {
  if (!rows.length) return null;
  return (<div className="card"><h3>{title}</h3>
    <table className="stack shg"><thead><tr><th>Name</th><th className="n">Trades</th><th className="n">Win rate</th>{m && <th className="n">Net</th>}</tr></thead>
      <tbody>{rows.map((g) => <tr key={g.label}><td data-l="Name"><b>{g.label}</b></td><td data-l="Trades" className="n">{g.n}</td><td data-l="Win rate" className="n">{pct(g.wr, 0)}</td>{m && <td data-l="Net" className={'n ' + cls(g.net || 0)}>{sm(g.net || 0)}</td>}</tr>)}</tbody></table>
  </div>);
}

/** Who is looking and how to talk: present only on mentor links (the owner or their mentor). */
export type Talk = {
  role: 'owner' | 'mentor'; comments: ShareComment[];
  add: (text: string, tradeId?: string, label?: string) => Promise<boolean>;
  del: (id: string) => Promise<void>;
};

function Thread({ talk, items, tradeId, label, compact }: { talk: Talk; items: ShareComment[]; tradeId?: string; label?: string; compact?: boolean }) {
  const [text, setText] = useState(''), [busy, setBusy] = useState(false);
  const send = async () => { if (!text.trim() || busy) return; setBusy(true); if (await talk.add(text, tradeId, label)) setText(''); setBusy(false); };
  return (<div className={'shthread' + (compact ? ' compact' : '')}>
    {items.length > 0 && <ul>{items.map((c) => <li key={c.id} className={c.by}>
      <div className="shcm"><b>{c.name}</b><span className="tag">{c.by === 'mentor' ? 'Mentor' : 'Trader'}</span><span className="mute small">{fdt(c.createdMs)}</span>
        {(c.by === talk.role || talk.role === 'owner') && <button type="button" className="linkbtn small" onClick={() => confirm('Delete this comment?') && talk.del(c.id)}>Delete</button>}</div>
      <p>{c.text}</p></li>)}</ul>}
    <div className="shsend">
      <textarea rows={compact ? 2 : 3} maxLength={COMMENT_MAX} value={text} placeholder={talk.role === 'mentor' ? (tradeId ? 'Feedback on this trade…' : 'Feedback on the journal as a whole…') : (tradeId ? 'Reply about this trade…' : 'Write to your mentor…')}
        onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send(); }} />
      <button type="button" className="btn sm pri" disabled={busy || !text.trim()} onClick={send}>{busy ? 'Sending…' : 'Send'}</button>
    </div>
  </div>);
}

export function ShareJournal({ v, limit, talk }: { v: ShareView; limit: number; talk?: Talk }) {
  const m = v.money, a = v.amounts;
  const [open, setOpen] = useState<string | null>(null);
  const byTrade = useMemo(() => { const m: Record<string, ShareComment[]> = {}; (talk?.comments || []).forEach((c) => { if (c.tradeId) (m[c.tradeId] = m[c.tradeId] || []).push(c); }); return m; }, [talk?.comments]);
  const general = (talk?.comments || []).filter((c) => !c.tradeId);
  const known = new Set(v.trades.map((t) => t.id));
  const orphan = (talk?.comments || []).filter((c) => c.tradeId && !known.has(c.tradeId));
  const facts = useMemo(() => {
    const f: [string, string, string?][] = [['Trades', v.n.toLocaleString()], ['Win rate', pct(v.wr)], ['Profit factor', pfs(v.pf)], ['Avg win ÷ avg loss', v.rr ? v.rr.toFixed(2) : '–'],
      ['Green days', `${pct(v.dayWr, 0)} of ${v.dayN}`], ['Best streak', `${v.mcw} wins`], ['Worst streak', `${v.mcl} losses`], ['Avg hold', dur(v.holdMin)]];
    if (a) f.unshift(['Net P&L', sm(a.net), cls(a.net)], ['Avg win', money(a.avgW), 'pos'], ['Avg loss', money(a.avgL), 'neg'], ['Max drawdown', money(a.dd), 'neg']);
    return f;
  }, [v, a]);
  return (<div className="shj">
    <div className="card shhead">
      <div>
        <h1>{v.owner}’s trading journal</h1>
        <p className="mute small" style={{ margin: 0 }}>{v.acct ? <>Account <b>{v.acct}</b> · </> : null}{v.from ? <>{fdate(v.from)} – {fdate(v.to)}</> : 'No trades yet'}{!m && <> · amounts hidden by the owner</>}</p>
      </div>
      <div className="shscore"><b>{v.score}</b><span>Edge score · {scoreLabel(v.score)}</span></div>
    </div>
    {talk && <div className="card shfb"><h3>{talk.role === 'mentor' ? 'Your feedback' : 'Mentor feedback'}<span className="mute small">{talk.comments.length} comment{talk.comments.length === 1 ? '' : 's'}{Object.keys(byTrade).length ? ` · on ${Object.keys(byTrade).length} trade${Object.keys(byTrade).length === 1 ? '' : 's'}` : ''}</span></h3>
      <p className="mute small" style={{ marginTop: 0 }}>{talk.role === 'mentor' ? 'Write general feedback here, or open a trade below (💬) to comment on it. Only you and the trader can see these comments.' : 'Comments between you and your mentor. Open a trade (💬) to see or reply to feedback on it. Only the two of you can see them.'}</p>
      <Thread talk={talk} items={general} />
      {orphan.length > 0 && <details className="small" style={{ marginTop: 8 }}><summary>{orphan.length} comment{orphan.length === 1 ? '' : 's'} on older trades</summary><Thread talk={talk} items={orphan} compact /></details>}
    </div>}
    <div className="facts auto shfacts">{facts.map(([l, val, c]) => <div key={l}><span>{l}</span><b className={c || ''}>{val}</b></div>)}</div>
    <div className="row even">
      <div className="card"><h3>{m ? 'Equity curve' : 'Equity curve (shape only)'}</h3><Curve pts={v.equity} money={m} /></div>
      <div className="card"><h3>P&L calendar</h3><Months days={v.days} money={m} /></div>
    </div>
    {v.notes && v.setups.length ? <div className="row even">
      <Groups title="Symbols" rows={v.symbols} money={m} />
      <Groups title="Setups" rows={v.setups} money={m} />
    </div> : <Groups title="Symbols" rows={v.symbols} money={m} />}
    {v.notes && v.mistakes.length > 0 && <Groups title="Mistakes" rows={v.mistakes} money={m} />}
    <div className="card">
      <h3>{v.kind === 'mentor' ? 'Trades' : 'Recent trades'}<span className="mute small">{v.trades.length < v.total ? `Latest ${v.trades.length} of ${v.total.toLocaleString()}` : `${v.total.toLocaleString()} trades`}</span></h3>
      {!v.trades.length ? <p className="empty">No trades yet.</p> : <div className="scroll"><table className="stack">
        <thead><tr><th>Closed</th><th>Symbol</th><th>Side</th>{m && <><th className="n">Qty</th><th className="n">Entry</th><th className="n">Exit</th></>}<th className="n">Hold</th><th className="n">Result</th>{v.notes && <th>Setup / mistakes</th>}{talk && <th className="n">Comments</th>}</tr></thead>
        <tbody>{v.trades.map((t) => (<Fragment key={t.id}>
          <tr id={'t-' + t.id} className={t.notes || talk ? 'shclick' : ''} onClick={() => (t.notes || talk) && setOpen(open === t.id ? null : t.id)}>
            <td data-l="Closed">{fdt(t.close)}</td><td data-l="Symbol"><b>{t.symbol}</b></td>
            <td data-l="Side"><span className={'tag ' + t.side}>{t.side === 'long' ? 'Long' : 'Short'}</span></td>
            {m && <><td data-l="Qty" className="n">{t.qty}</td><td data-l="Entry" className="n">{px(t.entry || 0)}</td><td data-l="Exit" className="n">{px(t.exit || 0)}</td></>}
            <td data-l="Hold" className="n">{dur(t.holdMin)}</td>
            <td data-l="Result" className={'n ' + (t.win > 0 ? 'pos' : t.win < 0 ? 'neg' : '')}><b>{m ? sm(t.pnl || 0) : t.win > 0 ? 'Win' : t.win < 0 ? 'Loss' : 'Flat'}</b></td>
            {v.notes && <td data-l="Setup / mistakes">{t.setup && <span className="tag">{t.setup}</span>} {(t.mistakes || []).map((x) => <span key={x} className="tag neg">{x}</span>)}{t.notes && <span className="mute small"> · note {open === t.id ? '▴' : '▾'}</span>}</td>}
            {talk && <td data-l="Comments" className="n"><span className={'shcc' + ((byTrade[t.id] || []).length ? ' has' : '')}>💬 {(byTrade[t.id] || []).length || ''}</span></td>}
          </tr>
          {open === t.id && (t.notes || talk) && <tr className="shnote"><td colSpan={10} onClick={(e) => e.stopPropagation()}>
            {t.notes && <p style={{ margin: talk ? '0 0 10px' : 0 }}><b className="small">Trader’s note</b><br />{t.notes}</p>}
            {talk && <Thread talk={talk} items={byTrade[t.id] || []} tradeId={t.id} label={`${t.symbol} · ${fdt(t.close)}`} compact />}
          </td></tr>}
        </Fragment>))}</tbody></table></div>}
      {v.trades.length < v.total && v.kind === 'public' && <p className="mute small">Share links show the latest {limit} trades.</p>}
    </div>
  </div>);
}
