'use client';
// Progress tracker: the trader's rules, checked against their trades every day, with a step-by-step path.
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { cls, money, sm, ymd, DAY } from '@/lib/format';
import { Ico, useToast } from '@/components/ui';
import {
  GOALS, GoalKind, LEVELS, LEVEL_DAYS, LEVEL_NEED, RULES, Rule, RuleKind, ProgressCfg, DayResult,
  allDays, checkDay, circuit, disciplineEdge, goalProgress, goalValue, newGoal, newRule, path, ruleName, ruleStats, streaks, suggest,
} from '@/lib/progress';

const FREE_RULES = 3, FREE_GOALS = 1;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const fmtGoal = (k: GoalKind, v: number) => (GOALS[k].unit === '%' ? Math.round(v) + '%' : GOALS[k].unit === '$' ? money(v, 0) : GOALS[k].unit === 'x' ? v.toFixed(2) : String(Math.round(v)));

export default function ProgressPage() {
  const { trades, journal, saveJournal, acct, setAcct, profile, demo, progress, progressLoaded, saveProgress } = useApp(); const toast = useToast();
  const free = !demo && access(profile).plan === 'free';
  const mine = useMemo(() => (acct !== 'all' ? trades.filter((t) => t.account === acct) : trades), [trades, acct]);
  const today = ymd(Date.now());
  const rules = progress.rules, active = rules.filter((r) => !r.off);
  const days = useMemo(() => allDays(mine, journal, rules, today), [mine, journal, rules, today]);
  const tday = days.find((d) => d.day === today) || checkDay(today, [], journal[today], rules, today);
  const st = useMemo(() => streaks(days, progress.pass), [days, progress.pass]);
  const recent = useMemo(() => days.filter((d) => d.day >= ymd(Date.now() - 90 * DAY)), [days]);
  const rs = useMemo(() => ruleStats(recent, rules), [recent, rules]);
  const edge = useMemo(() => disciplineEdge(recent, progress.pass), [recent, progress.pass]);
  const pth = useMemo(() => path(rules, days, progress.done), [rules, days, progress.done]);
  const [sel, setSel] = useState<string | null>(null);
  const save = async (p: ProgressCfg, msg?: string) => { try { await saveProgress(p); if (msg) toast(msg); } catch { toast('Could not save. Please try again.'); } };

  // Remember levels the first time they are passed, so a later bad week does not take the badge away.
  useEffect(() => {
    if (!progressLoaded) return;
    const fresh = pth.levels.filter((l) => l.passed && !progress.done?.[l.lv.id]);
    if (fresh.length) { save({ ...progress, done: { ...(progress.done || {}), ...Object.fromEntries(fresh.map((l) => [l.lv.id, today])) } }); toast(`🎉 Level passed: ${fresh[0].lv.name}`); }
  }, [pth, progressLoaded]); // eslint-disable-line

  if (!progressLoaded) return <div className="card"><p className="mute">Loading your progress…</p></div>;
  if (!rules.length) return <Setup trades={mine} free={free} onSave={(rs) => save({ ...progress, rules: rs }, 'Your rules are set. Trade well!')} />;

  const addRules = (kinds: RuleKind[]) => {
    const add = kinds.filter((k) => !active.some((r) => r.kind === k)).map((k) => newRule(k));
    if (free && active.length + add.length > FREE_RULES) { toast(`The free plan tracks ${FREE_RULES} rules. Upgrade to Pro for unlimited rules.`); return; }
    save({ ...progress, rules: [...rules.filter((r) => !(r.off && kinds.includes(r.kind))), ...add] }, 'Rules added');
  };
  const top = rs.filter((x) => x.cost > 0).sort((a, b) => b.cost - a.cost)[0];
  const cb = circuit(tday, rules), last30 = days.filter((d) => d.score !== null && d.day >= ymd(Date.now() - 30 * DAY));
  const avg30 = last30.length ? Math.round(last30.reduce((a, d) => a + d.score!, 0) / last30.length) : null;
  const totalCost = rs.reduce((a, x) => a + x.cost, 0);
  const selDay = sel ? days.find((d) => d.day === sel) || checkDay(sel, [], journal[sel], rules, today) : null;

  return (<div className="prog">
    <div className="card proghead">
      <div><h2 style={{ margin: 0 }}><Ico k="target" /> Progress tracker</h2>
        <p className="mute small" style={{ margin: '4px 0 0' }}>Most losses come from broken rules, not a bad strategy. Keep your rules, see what breaking them costs, and level up one step at a time.</p></div>
      {(profile?.accounts || []).length > 1 && <select value={acct} onChange={(e) => setAcct(e.target.value)} aria-label="Account"><option value="all">All accounts</option>{(profile?.accounts || []).map((x) => <option key={x}>{x}</option>)}</select>}
    </div>

    <div className="kpis k4">
      <Kpi label="Today" val={tday.score === null ? '—' : tday.score + '%'} cl={tday.score === null ? '' : tday.score >= progress.pass ? 'pos' : 'neg'} foot={tday.trades.length ? `${tday.pass} kept · ${tday.fail} broken` : 'No trades yet today'} />
      <Kpi label="Discipline streak" val={`${st.cur} 🔥`} foot={`Best: ${st.best} day${st.best === 1 ? '' : 's'} at ${progress.pass}%+`} />
      <Kpi label="30-day discipline" val={avg30 === null ? '—' : avg30 + '%'} cl={avg30 === null ? '' : avg30 >= progress.pass ? 'pos' : 'neg'} foot={`${last30.length} trading days scored`} />
      <Kpi label="Broken rules cost you" val={money(-totalCost, 0)} cl={totalCost > 0 ? 'neg' : ''} foot="Last 90 days, estimated" />
    </div>

    <div className="proggrid">
      <TodayCard focus={journal[today]?.focus} tday={tday} rules={active} cb={cb} pr={journal[today]?.pr || {}} onTick={(id, v) => saveJournal(today, { ...(journal[today] || {}), pr: { ...(journal[today]?.pr || {}), [id]: v } })} />

      <div className="card progleak">
        <h3><span>🧠 Your coach says</span></h3>
        {top ? <div className="leak1"><b>Fix this one thing first: {ruleName(top.rule)}</b>
          <p>{top.rule.kind === 'dailyLoss' ? `In the last 90 days you went past your limit on ${top.days - top.kept} day${top.days - top.kept === 1 ? '' : 's'}; the loss beyond the limit was ${money(top.cost, 0)}.` : RULES[top.rule.kind].level === 'trade' ? `In the last 90 days, ${top.badTrades} trade${top.badTrades === 1 ? '' : 's'} broke this rule and made ${money(top.badNet, 0)}.` : `Days you broke it averaged ${sm(top.brokeAvg)} vs ${sm(top.keptAvg)} on days you kept it.`} That is about <b className="neg">{money(top.cost, 0)}</b> you could have kept.</p>
          <p className="mute small">{RULES[top.rule.kind].why}</p></div>
          : <p className="mute">No costly rule breaks in the last 90 days. That is what consistency looks like. 👏</p>}
        {edge.goodDays + edge.badDays > 0 && <div className="edge2">
          <div><span>Days you kept your rules</span><b className={cls(edge.goodAvg)}>{edge.goodDays ? <>{sm(edge.goodAvg)}<small>/day</small></> : '—'}</b><em>{edge.goodDays} days · {Math.round(edge.goodWin * 100)}% green</em></div>
          <div><span>Days you broke them</span><b className={cls(edge.badAvg)}>{edge.badDays ? <>{sm(edge.badAvg)}<small>/day</small></> : '—'}</b><em>{edge.badDays} days · {Math.round(edge.badWin * 100)}% green</em></div>
        </div>}
        {edge.badTrades > 0 && <p className="whatif">Without the {edge.badTrades} rule-breaking trades, your last 90 days would be <b className={cls(edge.cleanNet)}>{sm(edge.cleanNet)}</b> instead of <b className={cls(edge.net)}>{sm(edge.net)}</b>.</p>}
      </div>
    </div>

    <PathCard pth={pth} rules={rules} onAdd={addRules} />

    <div className="card">
      <h3><span>Discipline calendar</span><span className="mute small">Last 26 weeks · click a day</span></h3>
      <Heatmap days={days} pass={progress.pass} sel={sel} onSel={setSel} />
      {selDay && <DayDetail d={selDay} rules={active} />}
    </div>

    <Trend days={days} pass={progress.pass} />

    <RulesCard rules={rules} rs={rs} free={free} cfg={progress} save={save} />
    <GoalsCard cfg={progress} days={days} journal={journal} free={free} save={save} />
    <p className="mute small" style={{ textAlign: 'center' }}>Rules are checked from your trades{acct !== 'all' ? ` in “${acct}”` : ''}. Costs are estimates from your own history, not a promise of future results.</p>
  </div>);
}

const Kpi = ({ label, val, foot, cl = '' }: { label: string; val: string; foot: string; cl?: string }) => <div className="kpi"><span>{label}</span><b className={'big ' + cl}>{val}</b><small className="mute">{foot}</small></div>;

function TodayCard({ tday, rules, cb, pr, onTick, focus }: { focus?: string; tday: DayResult; rules: Rule[]; cb: { stop: boolean; reasons: string[] }; pr: Record<string, boolean>; onTick: (id: string, v: boolean) => void }) {
  return (<div className="card progtoday">
    <h3><span>Today’s rules</span><span className="mute small">{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span></h3>
    <div className={'breaker ' + (cb.stop ? 'stop' : 'go')}>{cb.stop ? <><b>⛔ Stop trading for today</b><span>{cb.reasons.join(' ')} Close the platform. Tomorrow is a new day.</span></> : <><b>✅ You are clear to trade</b><span>{tday.trades.length ? `${tday.trades.length} trade${tday.trades.length === 1 ? '' : 's'} today · ${sm(tday.net)}` : 'Stick to your plan and your rules.'}</span></>}</div>
    {focus ? <div className="focusrow"><label><input type="checkbox" checked={!!pr.focus} onChange={(e) => onTick('focus', e.target.checked)} /><span><small>Today’s AI focus</small><b>🎯 {focus}</b></span></label></div>
      : <Link className="focuscta" href="/app/ai">🎯 Get today’s focus rule from your AI coach →</Link>}
    <ul className="rlist">{rules.map((r) => { const c = tday.checks.find((x) => x.id === r.id); const ok = c?.ok;
      return <li key={r.id} className={ok === true ? 'ok' : ok === false ? 'bad' : ''}>
        {r.kind === 'manual' ? <label><input type="checkbox" checked={!!pr[r.id]} onChange={(e) => onTick(r.id, e.target.checked)} /><span>{ruleName(r)}</span></label>
          : <><i>{ok === true ? '✓' : ok === false ? '✗' : '○'}</i><span>{RULES[r.kind].icon} {ruleName(r)}{c && c.bad.length > 0 && <small className="neg"> · {c.bad.length} trade{c.bad.length === 1 ? '' : 's'} ({sm(c.bad.reduce((a, t) => a + t.pnl, 0))})</small>}</span>
            {r.kind === 'plan' && ok !== true && <Link className="linkbtn small" href={'/app/journal?d=' + tday.day}>Write plan</Link>}
            {r.kind === 'review' && ok !== true && <Link className="linkbtn small" href={'/app/journal?d=' + tday.day}>Write review</Link>}</>}
      </li>; })}</ul>
  </div>);
}

function PathCard({ pth, rules, onAdd }: { pth: ReturnType<typeof path>; rules: Rule[]; onAdd: (k: RuleKind[]) => void }) {
  const cur = pth.levels[pth.current];
  return (<div className="card progpath">
    <h3><span>Your progress path</span><span className="mute small">{Math.min(pth.current, LEVELS.length)} of {LEVELS.length} levels passed</span></h3>
    <div className="lvsteps">{pth.levels.map((l, i) => { const state = l.passed || l.ever ? 'done' : i === pth.current ? 'now' : 'next';
      return <div key={l.lv.id} className={'lvstep ' + state}><i>{state === 'done' ? '✓' : i + 1}</i><b>{l.lv.name}</b><span>{l.lv.kinds.map((k) => RULES[k].icon).join(' ')}</span></div>; })}</div>
    {cur ? <div className="stepnow">
      <div><b>Level {pth.current + 1}: {cur.lv.name}</b><p className="mute small" style={{ margin: '2px 0 0' }}>{cur.lv.goal} Pass it by keeping {cur.lv.kinds.map((k) => ruleName(rules.find((r) => r.kind === k && !r.off) || newRule(k))).join(' + ')} on {LEVEL_NEED} of your next {LEVEL_DAYS} trading days.</p></div>
      {cur.missing.length ? <button className="btn pri" onClick={() => onAdd(cur.missing)}>Add {cur.missing.length === 1 ? 'this rule' : 'these rules'}</button>
        : <div className="lvprog"><div className="dots">{Array.from({ length: LEVEL_DAYS }, (_, i) => <span key={i} className={i < cur.clean ? 'on' : i < cur.recent ? 'off' : ''} />)}</div><small className="mute">{cur.clean} clean of {cur.recent} recent days · need {LEVEL_NEED} of {LEVEL_DAYS}</small></div>}
    </div> : <div className="stepnow"><b>🏆 You passed every level.</b><span className="mute small">Keep your streak alive and raise your goals.</span></div>}
  </div>);
}

function Heatmap({ days, pass, sel, onSel }: { days: DayResult[]; pass: number; sel: string | null; onSel: (d: string) => void }) {
  const map = new Map(days.map((d) => [d.day, d])), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (box.current) box.current.scrollLeft = box.current.scrollWidth; }, []);
  const end = new Date(); end.setHours(12, 0, 0, 0);
  const start = new Date(end.getTime() - (25 * 7 + end.getDay()) * DAY);
  const cols: { k: string; d?: DayResult; future: boolean }[][] = [];
  for (let w = 0; w < 26; w++) { const col = []; for (let i = 0; i < 7; i++) { const x = new Date(start.getTime() + (w * 7 + i) * DAY), k = ymd(x); col.push({ k, d: map.get(k), future: x > end }); } cols.push(col); }
  const lvl = (d?: DayResult) => (!d || d.score === null ? '' : d.score >= pass ? (d.score === 100 ? 'g2' : 'g1') : d.score >= 50 ? 'r1' : 'r2');
  return (<><div className="heat" ref={box}>
    <div className="hrows">{WD.map((w, i) => <span key={w}>{i % 2 ? w : ''}</span>)}</div>
    <div className="hcols">{cols.map((c, i) => <div key={i}>{c.map((x) => <button key={x.k} type="button" disabled={x.future} className={'hc ' + lvl(x.d) + (sel === x.k ? ' sel' : '')} title={`${x.k}${x.d?.score != null ? ` · ${x.d.score}% · ${sm(x.d.net)}` : ''}`} onClick={() => onSel(x.k)} />)}</div>)}</div>
    </div><div className="hleg"><span className="hc r2" /> broke most <span className="hc r1" /> some <span className="hc g1" /> {pass}%+ <span className="hc g2" /> perfect</div>
  </>);
}

function DayDetail({ d, rules }: { d: DayResult; rules: Rule[] }) {
  return (<div className="dayd">
    <b>{new Date(d.day + 'T12:00').toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</b>
    <span className="mute small"> · {d.trades.length} trades · <span className={cls(d.net)}>{sm(d.net)}</span>{d.score !== null && ` · ${d.score}% discipline`}</span>
    <ul className="rlist">{rules.map((r) => { const c = d.checks.find((x) => x.id === r.id); return <li key={r.id} className={c?.ok === true ? 'ok' : c?.ok === false ? 'bad' : ''}><i>{c?.ok === true ? '✓' : c?.ok === false ? '✗' : '–'}</i><span>{ruleName(r)}{c && c.bad.length > 0 && <small> · {c.bad.map((t) => <Link key={t.id} href={'/app/trades/' + t.id} className={cls(t.pnl)}>{t.symbol} {sm(t.pnl)} </Link>)}</small>}</span></li>; })}</ul>
    <Link className="linkbtn small" href={'/app/journal?d=' + d.day}>Open journal for this day</Link>
  </div>);
}

function Trend({ days, pass }: { days: DayResult[]; pass: number }) {
  const weeks: { k: string; score: number | null; net: number }[] = [];
  const now = new Date(); now.setHours(12, 0, 0, 0); const mon = new Date(now.getTime() - ((now.getDay() + 6) % 7) * DAY);
  for (let i = 11; i >= 0; i--) {
    const a = ymd(mon.getTime() - i * 7 * DAY), b = ymd(mon.getTime() - (i - 1) * 7 * DAY);
    const w = days.filter((d) => d.day >= a && d.day < b), sc = w.filter((d) => d.score !== null);
    weeks.push({ k: a.slice(5), score: sc.length ? sc.reduce((x, d) => x + d.score!, 0) / sc.length : null, net: w.reduce((x, d) => x + d.net, 0) });
  }
  if (!weeks.some((w) => w.score !== null)) return null;
  const W = 720, H = 170, bw = W / 12, maxN = Math.max(1, ...weeks.map((w) => Math.abs(w.net)));
  return (<div className="card">
    <h3><span>Discipline vs P&L by week</span><span className="mute small">Bars: discipline score · line: net P&L</span></h3>
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="trend" role="img" aria-label="Weekly discipline score and P&L">
      <line x1="0" x2={W} y1={H - (pass / 100) * (H - 20)} y2={H - (pass / 100) * (H - 20)} className="pl" />
      {weeks.map((w, i) => w.score !== null && <rect key={w.k} x={i * bw + bw * 0.22} width={bw * 0.56} y={H - (w.score / 100) * (H - 20)} height={(w.score / 100) * (H - 20)} rx="4" className={w.score >= pass ? 'bg' : 'bb'}><title>{`Week of ${w.k}: ${Math.round(w.score)}% · ${sm(w.net)}`}</title></rect>)}
      <polyline fill="none" className="nl" points={weeks.map((w, i) => `${i * bw + bw / 2},${H / 2 - (w.net / maxN) * (H / 2 - 14)}`).join(' ')} />
      {weeks.map((w, i) => <circle key={'c' + i} cx={i * bw + bw / 2} cy={H / 2 - (w.net / maxN) * (H / 2 - 14)} r="3.5" className={w.net >= 0 ? 'np' : 'nn'} />)}
      {weeks.map((w, i) => <text key={'t' + i} x={i * bw + bw / 2} y={H + 16} textAnchor="middle">{w.k}</text>)}
    </svg>
  </div>);
}

function RulesCard({ rules, rs, free, cfg, save }: { rules: Rule[]; rs: ReturnType<typeof ruleStats>; free: boolean; cfg: ProgressCfg; save: (p: ProgressCfg, m?: string) => Promise<void> }) {
  const [kind, setKind] = useState<RuleKind>('cooldown'), [text, setText] = useState('');
  const set = (id: string, p: Partial<Rule>) => save({ ...cfg, rules: rules.map((r) => (r.id === id ? { ...r, ...p } : r)) });
  const activeN = rules.filter((r) => !r.off).length, full = free && activeN >= FREE_RULES;
  const add = () => { if (full) return; if (kind === 'manual' && !text.trim()) return; save({ ...cfg, rules: [...rules, newRule(kind, undefined, undefined, text.trim())] }, 'Rule added'); setText(''); };
  return (<div className="card">
    <h3><span>Rule scoreboard</span><span className="mute small">Last 90 days</span></h3>
    <div className="rtable">
      <div className="rr hd"><span>Rule</span><span>Kept</span><span className="n">Broken trades</span><span className="n">Cost</span><span /></div>
      {rules.map((r) => { const s = rs.find((x) => x.rule.id === r.id), m = RULES[r.kind];
        return <div key={r.id} className={'rr' + (r.off ? ' off' : '')}>
          <span><b>{m.icon} {ruleName(r)}</b>
            {(m.n || m.n2) && <span className="rin">{m.n && <input type="number" step="any" min="0" defaultValue={r.n ?? m.n[1]} aria-label={m.n[0]} title={m.n[0]} onBlur={(e) => { const v = +e.target.value; if (Number.isFinite(v) && v !== r.n) set(r.id, { n: v }); }} />}{m.n2 && <>–<input type="number" min="0" max="24" defaultValue={r.n2 ?? m.n2[1]} aria-label={m.n2[0]} title={m.n2[0]} onBlur={(e) => { const v = +e.target.value; if (Number.isFinite(v) && v !== r.n2) set(r.id, { n2: v }); }} /></>}</span>}</span>
          <span>{s && s.days ? <><div className="scale2"><i style={{ width: s.rate * 100 + '%' }} /></div><small>{Math.round(s.rate * 100)}% of {s.days} days</small></> : <small className="mute">{r.off ? 'Paused' : 'No data yet'}</small>}</span>
          <span className="n">{s && m.level === 'trade' ? <>{s.badTrades} · <span className={cls(s.badNet)}>{sm(s.badNet)}</span></> : '—'}</span>
          <span className={'n ' + (s && s.cost ? 'neg' : '')}>{s && s.cost ? money(-s.cost, 0) : '—'}</span>
          <span className="ract"><button className="linkbtn small" disabled={!!r.off && full} onClick={() => set(r.id, { off: !r.off })}>{r.off ? 'Resume' : 'Pause'}</button><button className="linkbtn small dngtext" onClick={() => { if (confirm('Remove this rule? Its history stays in your trades.')) save({ ...cfg, rules: rules.filter((x) => x.id !== r.id) }); }}>Remove</button></span>
        </div>; })}
    </div>
    <div className="radd">
      <select value={kind} onChange={(e) => setKind(e.target.value as RuleKind)} aria-label="Rule type">{(Object.keys(RULES) as RuleKind[]).map((k) => <option key={k} value={k}>{RULES[k].icon} {RULES[k].name}</option>)}</select>
      {kind === 'manual' && <input value={text} maxLength={120} onChange={(e) => setText(e.target.value)} placeholder="e.g. No trading during red-folder news" />}
      <button className="btn" disabled={full} onClick={add}>+ Add rule</button>
      {full && <span className="small mute">Free plan: {FREE_RULES} active rules. <Link href="/app/billing" style={{ textDecoration: 'underline' }}>Upgrade for unlimited</Link></span>}
    </div>
    <p className="mute small" style={{ margin: '8px 0 0' }}>{RULES[kind].why} <span>Pass mark for a good day: </span><select value={cfg.pass} onChange={(e) => save({ ...cfg, pass: +e.target.value })} aria-label="Pass mark" className="passmark">{[60, 70, 80, 90, 100].map((v) => <option key={v} value={v}>{v}%</option>)}</select></p>
  </div>);
}

function GoalsCard({ cfg, days, journal, free, save }: { cfg: ProgressCfg; days: DayResult[]; journal: Record<string, any>; free: boolean; save: (p: ProgressCfg, m?: string) => Promise<void> }) {
  const mk = ymd(Date.now()).slice(0, 7), month = days.filter((d) => d.day.startsWith(mk));
  const [kind, setKind] = useState<GoalKind>('discipline');
  const full = free && cfg.goals.length >= FREE_GOALS;
  const dim = new Date(+mk.slice(0, 4), +mk.slice(5), 0).getDate(), passed = new Date().getDate() / dim;
  return (<div className="card">
    <h3><span>Goals for {new Date().toLocaleDateString('en-US', { month: 'long' })}</span><span className="mute small">{Math.round(passed * 100)}% of the month gone</span></h3>
    {cfg.goals.length ? <div className="goals">{cfg.goals.map((g) => { const v = goalValue(g.kind, month, journal, mk), p = goalProgress(g.kind, v, g.target), m = GOALS[g.kind];
      return <div key={g.id} className={'goal' + (p >= 1 ? ' met' : '')}>
        <div className="gh"><b>{p >= 1 ? '🏅 ' : ''}{m.name}</b><span><b>{fmtGoal(g.kind, v)}</b> / <input type="number" step="any" min="0" defaultValue={g.target} aria-label="Target" onBlur={(e) => { const t = +e.target.value; if (Number.isFinite(t) && t !== g.target) save({ ...cfg, goals: cfg.goals.map((x) => (x.id === g.id ? { ...x, target: t } : x)) }); }} />{m.unit === '%' ? '%' : m.unit === 'days' ? ' days' : m.unit === 'x' ? '' : ''}</span></div>
        <div className="scale2 lg"><i style={{ width: p * 100 + '%' }} /></div>
        <div className="gf"><small className="mute">{m.lower ? (p >= 1 ? 'On track: stay under it' : 'Over the limit') : p >= 1 ? 'Goal met!' : p >= passed ? 'On track' : 'Behind pace'}</small><button className="linkbtn small dngtext" onClick={() => save({ ...cfg, goals: cfg.goals.filter((x) => x.id !== g.id) })}>Remove</button></div>
      </div>; })}</div> : <p className="mute small">Set a goal or two for this month. Process goals (discipline, journal days) work better than money goals.</p>}
    <div className="radd">
      <select value={kind} onChange={(e) => setKind(e.target.value as GoalKind)} aria-label="Goal type">{(Object.keys(GOALS) as GoalKind[]).map((k) => <option key={k} value={k}>{GOALS[k].name}</option>)}</select>
      <button className="btn" disabled={full} onClick={() => save({ ...cfg, goals: [...cfg.goals, newGoal(kind)] }, 'Goal added')}>+ Add goal</button>
      {full && <span className="small mute">Free plan: {FREE_GOALS} goal. <Link href="/app/billing" style={{ textDecoration: 'underline' }}>Upgrade for more</Link></span>}
    </div>
  </div>);
}

function Setup({ trades, free, onSave }: { trades: ReturnType<typeof useApp>['trades']; free: boolean; onSave: (r: Rule[]) => void }) {
  const sug = useMemo(() => suggest(trades), [trades]);
  const base: { kind: RuleKind; n?: number; n2?: number; reason: string; cost: number }[] = sug.length ? sug : [
    { kind: 'stopLoss', reason: RULES.stopLoss.why, cost: 0 }, { kind: 'dailyLoss', n: 200, reason: RULES.dailyLoss.why, cost: 0 }, { kind: 'maxTrades', n: 3, reason: RULES.maxTrades.why, cost: 0 }, { kind: 'stopAfterLosses', n: 2, reason: RULES.stopAfterLosses.why, cost: 0 }];
  const [pick, setPick] = useState<Record<number, boolean>>(() => Object.fromEntries(base.slice(0, free ? FREE_RULES : 4).map((_, i) => [i, true])));
  const n = Object.values(pick).filter(Boolean).length;
  return (<div className="prog">
    <div className="card setup">
      <h2 style={{ marginTop: 0 }}><Ico k="target" /> Build your trading rules</h2>
      <p>Most traders do not lose because of a bad strategy. They lose on the days they break their own rules: no stop, one trade too many, revenge after a loss. The Progress tracker checks your rules on every trade, shows what breaking them costs, and takes you through 5 levels.</p>
      <p className="mute small">{sug.length ? 'We looked at your trades and picked the rules that would have saved you the most. Pick the ones you will keep.' : 'Import or add a few trades and we will suggest rules from your own data. Start with these:'}</p>
      <div className="sugs">{base.map((s, i) => <label key={i} className={'sug' + (pick[i] ? ' on' : '')}><input type="checkbox" checked={!!pick[i]} onChange={(e) => { if (e.target.checked && free && n >= FREE_RULES) return; setPick({ ...pick, [i]: e.target.checked }); }} />
        <div><b>{RULES[s.kind].icon} {ruleName({ id: '', kind: s.kind, n: s.n, n2: s.n2 })}</b><span>{s.reason}</span></div>{s.cost > 0 && <em className="neg">{money(-s.cost, 0)}</em>}</label>)}</div>
      {free && <p className="small mute">The free plan tracks {FREE_RULES} rules. Pro and Ultra track as many as you like.</p>}
      <button className="btn pri" disabled={!n} onClick={() => onSave(base.filter((_, i) => pick[i]).map((s) => newRule(s.kind, s.n, s.n2)))}>Start tracking {n} rule{n === 1 ? '' : 's'}</button>
    </div>
  </div>);
}
