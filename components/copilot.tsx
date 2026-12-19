'use client';
// AI Copilot workspace: live chart with Copilot's drawings, a voice assistant that updates on its own every few minutes,
// and demo-only practice. Analysis only — nothing here places real trades.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { aiFetch } from '@/lib/aiclient';
import { fmt, SYMS, type Analysis, type Bar, type CalEvent, type Idea, type Sym, type TF } from '@/lib/copilot';
import { CpChart, NO_LAYERS, type Callout, type Layers } from '@/components/cpchart';
import { useT } from '@/lib/i18n';
import { CP_LANGS, explain, explainSpoken, forSpeech, isCpLang, speechLang, spokenIn, ui, type CpLang } from '@/lib/cpi18n';

type Market = { bars: Bar[]; analysis: Analysis | null; upcoming: CalEvent[]; source: string; at: number };
type Tick = { s: string; p: number; c: number; dp: number };
type Voice = 'off' | 'idle' | 'listening' | 'thinking' | 'speaking';
type Pulse = { t: number; text: string; tone: 'info' | 'long' | 'short' | 'warn' };
type Hist = { t: number; dir: 'long' | 'short' | 'wait'; what: string; status: string };
type Demo = { id: string; sym: Sym; dir: 'long' | 'short'; entry: number; sl: number; tps: number[]; at: number; state: 'pending' | 'open' | 'closed'; hit: number; result?: string; r?: number; dp: number };

const TFS: TF[] = ['M1', 'M5', 'M15', 'H1', 'H4', 'D1'];
const TILES: { sym: Sym; key: string; dot: string }[] = [
  { sym: 'XAUUSD', key: 'XAUUSD', dot: '#F5C542' }, { sym: 'XAGUSD', key: 'XAGUSD', dot: '#C9D3DD' }, { sym: 'DXY', key: 'DXY', dot: '#7FB2FF' }, { sym: 'OIL', key: 'OIL (WTI)', dot: '#B58B5A' },
];
const AUTO_MS = 5 * 60_000;
const load = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d; } catch { return d; } };
const save = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const hhmm = (ms: number) => new Date(ms).toISOString().slice(11, 16);
const mmss = (s: number) => { s = Math.max(0, Math.floor(s)); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' : '') + String(m).padStart(2, '0') + ':' + String(x).padStart(2, '0'); };

function Orb({ state, onClick, label }: { state: Voice; onClick: () => void; label: string }) {
  return (
    <button className={'cporb ' + state} onClick={onClick} aria-label={label}>
      <span className="ring r1" /><span className="ring r2" /><span className="ring r3" />
      <span className="core"><span className="spin" /><span className="glass" />
        <span className="bars">{[0, 1, 2, 3, 4].map((i) => <span key={i} className="bar" style={{ animationDelay: i * 0.12 + 's', height: [34, 48, 40, 52, 30][i] + '%' }} />)}</span>
      </span>
    </button>
  );
}

export default function Copilot() {
  const { user, demo } = useApp();
  const { lang: siteLang } = useT();
  const [lang, setLangS] = useState<CpLang>('en');
  useEffect(() => { const v = load<string>('tlv.cp.lang', ''); setLangS(isCpLang(v) ? v : isCpLang(siteLang) ? siteLang : 'en'); }, [siteLang]);
  const L = (k: Parameters<typeof ui>[1]) => ui(lang, k);
  const [sym, setSym] = useState<Sym>('XAUUSD');
  const [tf, setTf] = useState<TF>('M15');
  const [m, setM] = useState<Market | null>(null);
  const [err, setErr] = useState('');
  const [ticks, setTicks] = useState<Tick[]>([]);
  const [showB, setShowB] = useState(false);
  const [layers, setLayers] = useState<Layers>(NO_LAYERS);
  useEffect(() => { setLayers({ ...NO_LAYERS, ...load<Partial<Layers>>('tlv.cp.layers', {}) }); }, []);
  const flip = (k: keyof Layers) => setLayers((x) => { const n = { ...x, [k]: !x[k] }; save('tlv.cp.layers', n); return n; });
  const [voice, setVoice] = useState<Voice>('off');
  const [muted, setMuted] = useState(false);
  const [caption, setCaption] = useState('');
  const [heard, setHeard] = useState('');
  const [typed, setTyped] = useState(''); const [typeBox, setTypeBox] = useState(false);
  const [pulse, setPulse] = useState<Pulse[]>([]);
  const [hist, setHist] = useState<Hist[]>([]);
  const [demos, setDemos] = useState<Demo[]>([]);
  const [tab, setTab] = useState<'ideas' | 'demo'>('ideas');
  // Start from fixed values so the server HTML and the first browser render match (React error 418); real times are set after mount.
  const [now, setNow] = useState(0);
  const [nextAuto, setNextAuto] = useState(AUTO_MS);
  const [callouts, setCallouts] = useState<Callout[]>([]);
  const lastKey = useRef<string | null | undefined>(undefined);
  const recRef = useRef<any>(null);
  const vRef = useRef<Voice>('off'), mRef = useRef(false), langRef = useRef<CpLang>('en'), userRef = useRef(user), demoRef = useRef(demo);
  vRef.current = voice; mRef.current = muted; langRef.current = lang; userRef.current = user; demoRef.current = demo;
  const audioRef = useRef<HTMLAudioElement | null>(null), sayId = useRef(0), hdOffUntil = useRef(0);
  const a = m?.analysis || null;
  const dp = SYMS[sym].dp;

  // --- data ---------------------------------------------------------------
  const fetchMarket = useCallback(async () => {
    try {
      const r = await fetch(`/api/copilot?sym=${sym}&tf=${tf}`, { cache: 'no-store' });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error || 'Market data is not available right now.');
      setM(d); setErr('');
    } catch (e: any) { setErr(e.message || 'Market data is not available right now.'); }
  }, [sym, tf]);
  useEffect(() => { setM(null); fetchMarket(); const id = setInterval(() => document.visibilityState === 'visible' && fetchMarket(), 30_000); return () => clearInterval(id); }, [fetchMarket]);
  useEffect(() => {
    const go = () => fetch('/api/ticker', { cache: 'no-store' }).then((r) => r.json()).then((j) => Array.isArray(j?.ticks) && setTicks(j.ticks)).catch(() => {});
    go(); const id = setInterval(go, 30_000); return () => clearInterval(id);
  }, []);
  useEffect(() => { const t = Date.now(); setNow(t); setNextAuto((n) => (n === AUTO_MS ? t + AUTO_MS : n)); const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  useEffect(() => { setDemos(load('tlv.cp.demo', [])); setHist(load('tlv.cp.ideas.' + new Date().toISOString().slice(0, 10), [])); }, []);

  // --- voice --------------------------------------------------------------
  // Stop whatever is speaking (HD audio or the browser voice).
  const hush = useCallback(() => {
    sayId.current++;
    try { window.speechSynthesis?.cancel(); } catch {}
    const au = audioRef.current; if (au) { au.pause(); audioRef.current = null; }
  }, []);
  // Browser voice: the most natural voice the device has for the language, sentence by sentence.
  // If the device has no voice for Bangla or Hindi, the English version is spoken (or, for an AI answer, the text is shown).
  const browserSay = (text: string, l: CpLang, id: number, en?: string) => {
    const ss = window.speechSynthesis; if (!ss) { setVoice((v) => (v === 'speaking' ? 'idle' : v)); return; }
    const score = (v: SpeechSynthesisVoice) => (/Natural|Neural|Online|Premium|Enhanced|Wavenet/i.test(v.name) ? 4 : 0) + (/Google/i.test(v.name) ? 2 : 0) + (/en-US|bn-BD|hi-IN/i.test(v.lang) ? 1 : 0);
    const pick = (ll: CpLang) => ss.getVoices().filter((v) => (ll === 'en' ? /^en/i : ll === 'bn' ? /^bn/i : /^hi/i).test(v.lang)).sort((x, y) => score(y) - score(x))[0] || null;
    let started = false;
    const go = () => {
      if (started || id !== sayId.current) return; started = true;
      let best = pick(l), t = text, ll = l;
      if (!best && l !== 'en') {
        if (en) { t = forSpeech(en, 'en'); ll = 'en'; best = pick('en'); }
        else { setVoice((v) => (v === 'speaking' ? 'idle' : v)); setCaption((c) => c + '\n\n' + ui(l, 'noVoice')); return; }
      }
      const parts = t.split(/(?<=[.!?।])\s+/).filter(Boolean);
      parts.forEach((x, k) => {
        const u = new SpeechSynthesisUtterance(x); if (best) u.voice = best; u.lang = speechLang(ll); u.rate = ll === 'en' ? 0.98 : 0.95; u.pitch = 1;
        if (k === 0) u.onstart = () => id === sayId.current && setVoice('speaking');
        if (k === parts.length - 1) { u.onend = () => setVoice((v) => (v === 'speaking' ? 'idle' : v)); u.onerror = u.onend; }
        ss.speak(u);
      });
    };
    if (ss.getVoices().length) go(); else { ss.addEventListener('voiceschanged', go, { once: true }); setTimeout(go, 1200); }
  };
  const speak = useCallback(async (text: string, en?: string) => {
    setCaption(text);
    if (typeof window === 'undefined' || mRef.current || vRef.current === 'off') return;
    hush(); const id = sayId.current, l = langRef.current, said = forSpeech(text, l);
    const u = userRef.current;
    if (u && !demoRef.current && Date.now() > hdOffUntil.current) {
      // The first sentence goes alone so speech starts in a few seconds; the rest is made at the same time and plays after it.
      const sents = said.split(/(?<=[.!?।])\s+/).filter(Boolean), chunks: string[] = [];
      for (const t of sents) { const last = chunks[chunks.length - 1]; if (chunks.length > 1 && last.length + t.length < 320) chunks[chunks.length - 1] = last + ' ' + t; else chunks.push(t); }
      const token = await u.getIdToken().catch(() => '');
      const fail = (st: number) => { hdOffUntil.current = Date.now() + (st === 429 ? 30 * 60_000 : 5 * 60_000); };
      const reqs = chunks.map((t) => fetch('/api/copilot/tts', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: JSON.stringify({ text: t, lang: l }) })
        .then((r) => { if (!r.ok) { fail(r.status); throw new Error('hd'); } return r.blob(); }));
      reqs.forEach((q) => q.catch(() => {}));
      for (let k = 0; k < chunks.length; k++) {
        let blob: Blob;
        try { blob = await reqs[k]; } catch {
          if (id !== sayId.current || mRef.current) return;
          browserSay(chunks.slice(k).join(' '), l, id, k ? undefined : en); return; // finish with the browser voice
        }
        if (id !== sayId.current) return;
        const url = URL.createObjectURL(blob), au = new Audio(url); audioRef.current = au;
        const ok = await new Promise<boolean>((res) => {
          au.onplay = () => setVoice('speaking');
          au.onended = () => res(true); au.onerror = () => res(false); au.onpause = () => { if (!au.ended) res(false); };
          au.play().catch(() => res(false));
        });
        URL.revokeObjectURL(url); if (audioRef.current === au) audioRef.current = null;
        if (id !== sayId.current) return;
        if (!ok) { if (k === 0 && !mRef.current) { browserSay(said, l, id, en); return; } break; }
      }
      setVoice((v) => (v === 'speaking' ? 'idle' : v)); return;
    }
    browserSay(said, l, id, en);
  }, [hush]); // eslint-disable-line

  const addPulse = (text: string, tone: Pulse['tone']) => setPulse((p) => [{ t: Date.now(), text, tone }, ...p].slice(0, 12));

  // Automatic updates: on a new or changed idea, and every 5 minutes.
  useEffect(() => {
    if (!a) return;
    const key = a.idea?.key ?? null, changed = lastKey.current !== undefined && lastKey.current !== key;
    if (lastKey.current === undefined || changed) {
      const text = spokenIn(a, langRef.current, lastKey.current === undefined ? undefined : lastKey.current);
      if (changed) {
        addPulse(a.idea ? `${a.idea.dir === 'long' ? 'Long' : 'Short'} idea: entry ${fmt(a.idea.entryBot, a.dp)}–${fmt(a.idea.entryTop, a.dp)}, stop ${fmt(a.idea.sl, a.dp)}.` : 'Idea cancelled. ' + a.wait, a.idea ? a.idea.dir : 'warn');
        speak(text, spokenIn(a, 'en', lastKey.current)); setNextAuto(Date.now() + AUTO_MS);
      } else { setCaption(text); addPulse(`Watching ${SYMS[a.sym].name} on ${a.tf}. ${a.idea ? `${a.idea.dir === 'long' ? 'Long' : 'Short'} idea is ${a.idea.status}.` : a.wait}`, 'info'); }
      setHist((h) => {
        const day = new Date().toISOString().slice(0, 10);
        if (h[0] && h[0].what === (a.idea ? a.idea.why.slice(0, 80) : a.wait.slice(0, 80))) return h;
        const nh: Hist[] = [{ t: Date.now(), dir: (a.idea ? a.idea.dir : 'wait') as Hist['dir'], what: a.idea ? a.idea.why.slice(0, 80) : a.wait.slice(0, 80), status: a.idea ? 'Active' : 'Waiting' }, ...h.map((x, i): Hist => (i === 0 && x.status === 'Active' ? { ...x, status: 'Replaced' } : x))].slice(0, 20);
        save('tlv.cp.ideas.' + day, nh); return nh;
      });
      lastKey.current = key;
    }
    // Callouts while speaking: the levels the idea is built on.
    const lv = a.lv, cs: Callout[] = [];
    const t1 = a.idea?.tps[0]; if (t1 && !/R$/.test(t1.why)) cs.push({ p: t1.p, label: t1.why });
    const sw = a.sweeps[0]; if (sw) cs.push({ p: sw.level, label: sw.name + ' swept' });
    else if (a.idea?.dir === 'short' && lv.asiaH) cs.push({ p: lv.asiaH, label: 'Asia high' }); else if (lv.asiaL) cs.push({ p: lv.asiaL, label: 'Asia low' });
    setCallouts(cs.slice(0, 2));
  }, [a, speak]);
  useEffect(() => { lastKey.current = undefined; }, [sym, tf]);
  useEffect(() => {
    if (!a || now < nextAuto) return;
    setNextAuto(Date.now() + AUTO_MS);
    const text = spokenIn(a, langRef.current); addPulse(`Update: ${SYMS[a.sym].name} ${fmt(a.price, a.dp)}. ${a.idea ? `${a.idea.dir} idea ${a.idea.status}.` : 'No idea yet.'}`, 'info'); speak(text, spokenIn(a, 'en'));
  }, [now, nextAuto, a, speak]);

  const ask = useCallback(async (q: string) => {
    if (!q.trim()) return;
    if (!user || demo) { setVoice((v) => (v === 'off' ? v : 'idle')); speak(ui(langRef.current, 'signIn'), ui('en', 'signIn')); return; }
    setVoice('thinking'); setHeard(q); setCaption(ui(langRef.current, 'thinking'));
    try {
      const d = await aiFetch(user, '/api/copilot', { action: 'ask', sym, tf, question: q, lang: langRef.current });
      addPulse('You asked: ' + q.slice(0, 80), 'info'); setVoice('idle'); speak(d.answer);
    } catch (e: any) { setVoice('idle'); speak(e.message || ui(langRef.current, 'error')); }
  }, [user, demo, sym, tf, speak]);

  const SR = typeof window !== 'undefined' ? ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition) : null;
  const listen = () => {
    if (vRef.current === 'off') { setVoice('idle'); vRef.current = 'idle'; }
    hush();
    if (!SR) { setTypeBox(true); setCaption(L('noSR')); return; }
    if (recRef.current) { try { recRef.current.stop(); } catch {} recRef.current = null; return; }
    const rec = new SR(); recRef.current = rec; rec.lang = speechLang(lang); rec.interimResults = true; rec.maxAlternatives = 1;
    let final = '';
    rec.onstart = () => { setVoice('listening'); setCaption(L('listenCap')); setHeard(''); };
    rec.onresult = (e: any) => { let s = ''; for (let i = 0; i < e.results.length; i++) { s += e.results[i][0].transcript; if (e.results[i].isFinal) final = s; } setHeard(s); };
    rec.onerror = (e: any) => { recRef.current = null; setVoice('idle'); setCaption(e.error === 'not-allowed' ? L('blocked') : L('missed')); if (e.error === 'not-allowed') setTypeBox(true); };
    rec.onend = () => { recRef.current = null; if (final.trim()) ask(final); else setVoice((v) => (v === 'listening' ? 'idle' : v)); };
    rec.start();
  };
  const start = () => { setVoice('idle'); vRef.current = 'idle'; if (a) speak(spokenIn(a, lang), spokenIn(a, 'en')); };
  const pickLang = (l: CpLang) => { setLangS(l); langRef.current = l; save('tlv.cp.lang', l); if (a && vRef.current !== 'off') speak(spokenIn(a, l), spokenIn(a, 'en')); else if (a) setCaption(spokenIn(a, l)); };
  const explainIdea = (i: Idea) => { if (vRef.current === 'off') { setVoice('idle'); vRef.current = 'idle'; } speak(explainSpoken(a!, i, lang), explainSpoken(a!, i, 'en')); };

  // --- demo practice (this device only) ------------------------------------
  useEffect(() => {
    if (!m?.bars.length) return;
    setDemos((ds) => {
      let ch = false;
      const out = ds.map((d) => {
        if (d.state === 'closed' || d.sym !== sym) return d;
        const after = m.bars.filter((b) => b.t * 1000 >= d.at - 60_000); let x = { ...d };
        const L = d.dir === 'long';
        for (const b of after) {
          if (x.state === 'pending') { if (L ? b.l <= d.entry : b.h >= d.entry) x.state = 'open'; else continue; }
          if (L ? b.l <= d.sl : b.h >= d.sl) { x = { ...x, state: 'closed', result: x.hit ? `Stopped after TP${x.hit}` : 'Stop loss', r: x.hit ? 0 : -1 }; break; }
          while (x.hit < 3 && (L ? b.h >= d.tps[x.hit] : b.l <= d.tps[x.hit])) x.hit++;
          if (x.hit === 3) { x = { ...x, state: 'closed', result: 'TP3 hit', r: Math.abs(d.tps[2] - d.entry) / Math.abs(d.entry - d.sl) }; break; }
        }
        if (JSON.stringify(x) !== JSON.stringify(d)) ch = true; return x;
      });
      if (ch) save('tlv.cp.demo', out); return ch ? out : ds;
    });
  }, [m, sym]);
  const practise = (i: Idea) => {
    const d: Demo = { id: Math.random().toString(36).slice(2, 9), sym, dir: i.dir, entry: Number(i.entry.toFixed(dp)), sl: Number(i.sl.toFixed(dp)), tps: i.tps.map((t) => Number(t.p.toFixed(dp))), at: Date.now(), state: 'pending', hit: 0, dp };
    const ds = [d, ...demos].slice(0, 30); setDemos(ds); save('tlv.cp.demo', ds); setTab('demo');
    addPulse(`Demo practice added: ${i.dir} ${sym} at ${fmt(d.entry, dp)}. Nothing was sent to a broker.`, 'info');
  };

  // --- derived ----------------------------------------------------------
  const tick = (k: string) => ticks.find((t) => t.s === k);
  const dxy = tick('DXY');
  const nowS = Math.floor(now / 1000), utc = new Date(now).toISOString().slice(11, 19);
  const nyOpen = (() => { const d = new Date(now); const t = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 13); return t > now ? t : t + 86400_000; })();
  const sessRange = a ? (a.lv.session === 'London' ? [a.lv.lonH, a.lv.lonL] : a.lv.session === 'New York' ? [a.lv.nyH, a.lv.nyL] : [a.lv.asiaH, a.lv.asiaL]) : [];
  const brief = useMemo(() => {
    const out: { tag: string; c: string; text: string }[] = [];
    if (a) {
      const [h, l] = sessRange as (number | undefined)[];
      if (h != null && l != null) out.push({ tag: 'SESSION', c: '#3EE6D0', text: `${a.lv.session} range ${fmt(h - l, a.dp)} so far · high ${fmt(h, a.dp)} · low ${fmt(l, a.dp)}` });
      out.push({ tag: 'LEVELS', c: '#9FE870', text: `Asia high ${fmt(a.lv.asiaH, a.dp)} · low ${fmt(a.lv.asiaL, a.dp)} · previous day high ${fmt(a.lv.pdH, a.dp)} · low ${fmt(a.lv.pdL, a.dp)}` });
    }
    for (const e of (m?.upcoming || []).filter((e) => e.t > nowS).slice(0, 4)) out.push({ tag: e.impact === 'High' ? 'NEWS · HIGH' : 'NEWS', c: '#F5C542', text: `${e.country} ${e.title} · ${new Date(e.t * 1000).toUTCString().slice(0, 11)} ${hhmm(e.t * 1000)} UTC${e.forecast ? ` · forecast ${e.forecast}` : ''}${e.previous ? ` · previous ${e.previous}` : ''}` });
    if (a?.newsMove) out.push({ tag: 'STAT', c: '#B4C2D0', text: `${SYMS[a.sym].name} moved a median ${fmt(a.newsMove.median, a.dp)} in the 15 minutes after this week's ${a.newsMove.n} high-impact US releases` });
    if (dxy) out.push({ tag: 'MACRO', c: '#7FB2FF', text: `DXY ${dxy.c >= 0 ? '+' : ''}${dxy.c.toFixed(2)}% · a ${dxy.c >= 0 ? 'stronger dollar usually weighs on' : 'weaker dollar usually supports'} gold and silver` });
    out.push({ tag: 'NOTE', c: '#8A9BAE', text: 'Levels are calculated by code · times in UTC · educational analysis only, not financial advice' });
    return out;
  }, [a, m?.upcoming, dxy?.c, nowS - (nowS % 60)]); // eslint-disable-line
  const ev = a?.nextEvent;
  const orbLabel = voice === 'off' ? 'Start Copilot voice' : voice === 'listening' ? 'Stop listening' : 'Talk to Copilot';
  const title = voice === 'off' ? L('start') : muted ? L('muted') : voice === 'listening' ? L('listening') : voice === 'thinking' ? L('thinking') : voice === 'speaking' ? L('speaking') : L('watching');
  const tone = (b: string) => (b === 'bull' ? 'up' : b === 'bear' ? 'down' : 'flat');
  const ideaCard = (i: Idea, b = false) => (
    <div className={'cpidea' + (b ? ' b' : '')}>
      <div className="cpidea-h">
        <span className={'cqtag ' + i.dir}>{i.dir === 'long' ? '▲ LONG' : '▼ SHORT'}{b ? ' · PLAN B' : ' IDEA'}</span>
        <span className="mute">{a!.tf} · {i.status}</span>
        <span className={'cpconf ' + i.confidence}>{i.confidence}</span>
      </div>
      <div className="cpgrid3">
        <div><small>Entry zone</small><b className="mono">{fmt(i.entryBot, dp)}–{fmt(i.entryTop, dp)}</b></div>
        <div className="sl"><small>Stop loss</small><b className="mono">{fmt(i.sl, dp)}</b></div>
        <div><small>Invalid</small><b className="mono sm">{i.invalidation}</b></div>
        {i.tps.map((t, k) => <div key={k} className="tp"><small>TP{k + 1} · {t.r}R</small><b className="mono">{fmt(t.p, dp)}</b></div>)}
      </div>
    </div>
  );

  return (
    <div className="cp">
      <div className="cpbrief" aria-label="Market brief">
        <span className="cpbrief-l"><i />MARKET BRIEF</span>
        <div className="cpbrief-v"><div className="cpbrief-run">{[...brief, ...brief].map((n, k) => <span key={k} aria-hidden={k >= brief.length || undefined}><b style={{ color: n.c }}>{n.tag}</b>{n.text}</span>)}</div></div>
        <span className="cpbrief-r mono">UTC {now ? utc : "--:--:--"}</span>
      </div>

      <header className="cphead">
        <Link href="/app" className="cplogo" aria-label="Back to TradeLogView"><span className="cplogo-i"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#04070B" strokeWidth="2.4" aria-hidden="true"><path d="M3 17l5-5 4 4 8-8" /><path d="M14 8h6v6" /></svg></span><b>TradeLogView <em>Copilot</em></b></Link>
        <div className="cptiles" role="tablist" aria-label="Markets">
          {TILES.map((x) => {
            const t = tick(x.key), on = x.sym === sym, p = on && a ? a.price : t?.p;
            return (
              <button key={x.sym} role="tab" aria-selected={on} className={'cptile' + (on ? ' on' : '')} onClick={() => setSym(x.sym)}>
                <span className="s"><i style={{ background: x.dot }} />{x.sym}</span>
                <span className="v"><b className="mono">{p != null ? fmt(p, SYMS[x.sym].dp) : '…'}</b>{t && <em className={'mono ' + (t.c >= 0 ? 'up' : 'down')}>{t.c >= 0 ? '▲' : '▼'} {Math.abs(t.c).toFixed(2)}%</em>}</span>
              </button>
            );
          })}
        </div>
        <div className="cqstat">
          <div><small>SESSION</small><b className="ac">{a?.lv.session ?? '…'}{a && a.lv.session !== 'Closed' ? ' · open' : ''}</b></div>
          <div><small>NEW YORK IN</small><b className="mono">{now ? mmss((nyOpen - now) / 1000) : '--:--'}</b></div>
        </div>
        <div className="cpbadge"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7z" /></svg>Analysis only · Demo trade only</div>
        <Link href="/app" className="cpclose" aria-label="Close Copilot">✕</Link>
      </header>

      <div className="cpmain">
        <section className="cpleft" aria-label="Chart">
          <div className="cqcard cpchartcard">
            <div className="cptool">
              <div className="cptfs" role="group" aria-label="Timeframe">{TFS.map((t) => <button key={t} aria-pressed={tf === t} className={tf === t ? 'on' : ''} onClick={() => setTf(t)}>{t}</button>)}</div>
              <div className="cplegend" role="group" aria-label="Chart drawings">{([['ob', 'Order block'], ['fvg', 'FVG'], ['liq', 'Sweep'], ['bos', 'BOS / CHoCH'], ['path', 'AI path']] as [keyof Layers, string][]).map(([k, n]) => <button key={k} className={k} aria-pressed={layers[k]} onClick={() => flip(k)}>{n}</button>)}</div>
              {a?.planB && <button className={'cpplanb' + (showB ? ' on' : '')} aria-pressed={showB} onClick={() => setShowB(!showB)}>{showB ? 'Hide' : 'Show'} plan B ({a.planB.dir})</button>}
            </div>
            <div className="cpchartwrap">
              <CpChart bars={m?.bars || []} a={a} showB={showB} callouts={voice === 'speaking' && layers.liq ? callouts : []} viewKey={sym + tf} layers={layers} />
              {!m && !err && <div className="cpover">Loading {SYMS[sym].name} {tf}…</div>}
              {err && !m && <div className="cpover">{err}</div>}
              {a && <div className="cpwatch"><i />Copilot is watching · {a.idea ? (a.idea.status === 'in zone' ? 'price is in the entry zone' : a.idea.status === 'invalid' ? 'idea invalid, waiting for structure' : 'waiting for price to reach the zone') : 'no idea yet'}</div>}
            </div>
          </div>

          <div className="cplow">
            <div className="cqcard cpcat">
              <div className="cph"><h2>Next catalyst</h2>{ev && ev.t > nowS && <span className="mono">in {mmss(ev.t - nowS)}</span>}</div>
              {ev ? <>
                <div className="cpcat-t">US {ev.title}</div>
                <div className="mute sm">{new Date(ev.t * 1000).toUTCString().slice(0, 11)} · {hhmm(ev.t * 1000)} UTC · high impact{ev.forecast ? ` · forecast ${ev.forecast}` : ''}{ev.previous ? ` · previous ${ev.previous}` : ''}</div>
              </> : <div className="mute sm">No high-impact US release left this week.</div>}
              {a?.newsMove && <div className="cpcat-s"><b className="mono">{fmt(a.newsMove.median, dp)}</b><span>median 15-min move after this week's {a.newsMove.n} high-impact US release{a.newsMove.n === 1 ? '' : 's'}</span></div>}
              <div className="mute xs">Copilot lowers confidence 30 min before high-impact news.</div>
            </div>
            <div className="cqcard">
              <div className="cph"><h2>Rule check</h2>{a && <span className="ac2">{a.checks.filter((c) => c.ok).length} of {a.checks.filter((c) => c.ok !== null).length} pass</span>}</div>
              <ul className="cpchecks">{(a?.checks || []).map((c, k) => <li key={k}><i className={c.ok === null ? 'na' : c.ok ? 'ok' : 'no'}>{c.ok === null ? '–' : c.ok ? '✓' : '!'}</i>{c.text}</li>)}</ul>
            </div>
            <div className="cqcard">
              <div className="cph"><div className="cptabs" role="tablist"><button role="tab" aria-selected={tab === 'ideas'} className={tab === 'ideas' ? 'on' : ''} onClick={() => setTab('ideas')}>Today's ideas</button><button role="tab" aria-selected={tab === 'demo'} className={tab === 'demo' ? 'on' : ''} onClick={() => setTab('demo')}>Demo practice</button></div></div>
              {tab === 'ideas' ? <ul className="cplist">{hist.slice(0, 6).map((h, k) => <li key={k}><span className="mono mute">{hhmm(h.t)}</span><b className={h.dir}>{h.dir === 'long' ? '▲ LONG' : h.dir === 'short' ? '▼ SHORT' : '◆ WAIT'}</b><span className="tx">{h.what}</span><em>{h.status}</em></li>)}{!hist.length && <li className="mute">Ideas appear here as Copilot finds them.</li>}</ul>
                : <ul className="cplist">{demos.slice(0, 6).map((d) => <li key={d.id}><span className="mono mute">{hhmm(d.at)}</span><b className={d.dir}>{d.dir === 'long' ? '▲' : '▼'} {d.sym}</b><span className="tx mono">{fmt(d.entry, d.dp)}</span><em className={d.r != null ? (d.r > 0 ? 'up' : d.r < 0 ? 'down' : '') : ''}>{d.state === 'closed' ? `${d.result}${d.r != null ? ` (${d.r > 0 ? '+' : ''}${d.r.toFixed(1)}R)` : ''}` : d.state === 'open' ? (d.hit ? `Open · TP${d.hit} hit` : 'Open') : 'Waiting for entry'}</em></li>)}{!demos.length && <li className="mute">Tap “Practice on demo” on an idea. Copilot tracks it on this device; no broker, no real money.</li>}</ul>}
            </div>
          </div>
        </section>

        <aside className="cpright" aria-label="AI Copilot">
          <div className={'cqcard cpai ' + voice}>
            <div className="cpai-top"><span><i />Live · watching {sym}</span><span>Auto update · next in <b className="mono">{!now ? '--:--' : mmss((nextAuto - now) / 1000)}</b></span></div>
            <Orb state={muted && voice !== 'off' ? 'idle' : voice} label={orbLabel} onClick={voice === 'off' ? start : listen} />
            <div className="cpai-t">{title}</div>
            {heard && (voice === 'listening' || voice === 'thinking') && <div className="cpai-heard">“{heard}”</div>}
            <div className="cpai-cap" aria-live="polite">{voice === 'off' ? L('intro') : caption}</div>
            {typeBox && <form className="cpai-type" onSubmit={(e) => { e.preventDefault(); ask(typed); setTyped(''); }}><label className="sr" htmlFor="cpq">Ask Copilot</label><input id="cpq" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={L('ask')} maxLength={300} /><button className="btn sm">{L('askBtn')}</button></form>}
            <div className="cpai-btns">
              <button className="cqbtn ai" onClick={voice === 'off' ? start : listen}>{voice === 'off' ? L('startBtn') : voice === 'listening' ? L('stopAns') : L('talk')}</button>
              <button className="cqbtn" aria-pressed={muted} onClick={() => { const v = !muted; setMuted(v); mRef.current = v; if (v) { hush(); setVoice((x) => (x === 'speaking' ? 'idle' : x)); } }}>{muted ? L('unmute') : L('mute')}</button>
            </div>
            <div className="cplang" role="group" aria-label={L('lang')}>{CP_LANGS.map((x) => <button key={x.id} lang={x.speech} aria-pressed={lang === x.id} className={lang === x.id ? 'on' : ''} onClick={() => pickLang(x.id)}>{x.name}</button>)}</div>
            <div className="cpai-foot">{L('foot')}</div>
          </div>

          <div className="cqcard cpmtf">{(a?.mtf || []).map((b) => <div key={b.tf} className={'cpbias ' + tone(b.bias)} title={b.why}><small className="mono">{b.tf}</small><b>{b.bias === 'bull' ? '▲ Bullish' : b.bias === 'bear' ? '▼ Bearish' : '◆ Neutral'}</b></div>)}</div>

          <div className="cqcard cpideawrap">
            {a?.idea ? <>
              {ideaCard(a.idea)}
              <div className="cpexp" lang={speechLang(lang)}>
                <h3>{L('why')}</h3>
                {explain(a, a.idea, lang).map((r, k) => <div key={k} className={'cpexp-r ' + r.k}><b>{r.label}{r.price && <span className="mono">{r.price}</span>}</b><p>{r.text}</p></div>)}
              </div>
              {showB && a.planB && <>{ideaCard(a.planB, true)}<div className="cpexp b" lang={speechLang(lang)}>{explain(a, a.planB, lang).slice(0, 2).map((r, k) => <div key={k} className={'cpexp-r ' + r.k}><b>{r.label}{r.price && <span className="mono">{r.price}</span>}</b><p>{r.text}</p></div>)}</div></>}
              <div className="cpai-btns">
                <button className="cqbtn demo" onClick={() => practise(a.idea!)}>{L('practice')}</button>
                <button className="cqbtn" onClick={() => explainIdea(a.idea!)}>{L('explain')}</button>
              </div>
            </> : <div className="cpnoidea"><b>No idea right now</b><p>{a ? a.wait : 'Reading the market…'}</p></div>}
            <div className="cpwarn"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 3l10 18H2z" /><path d="M12 10v5M12 18h.01" /></svg>Educational analysis, not financial advice. Copilot never places trades. Practise on a demo account and risk 1% or less.</div>
          </div>

          <div className="cqcard cppulse">
            <h2>Live pulse</h2>
            <ul>{pulse.slice(0, 8).map((p, k) => <li key={k}><span className="mono">{hhmm(p.t)}</span><i className={p.tone} /><span>{p.text}</span></li>)}</ul>
          </div>
        </aside>
      </div>

      <footer className="cpfoot">
        <span>Charts by <a href="https://www.tradingview.com/" target="_blank" rel="noopener noreferrer">TradingView</a></span>
        <span className="cpfoot-m">Educational analysis only · Demo trading only · Not financial advice · Copilot never places trades</span>
        <span className="cpfoot-r">Data: {m?.source || 'Yahoo Finance'}{sym === 'XAUUSD' || sym === 'XAGUSD' ? ' · spot: gold-api.com' : ''} · calendar: ForexFactory · may be delayed</span>
      </footer>
    </div>
  );
}
