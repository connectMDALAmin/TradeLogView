'use client';
import { reportError } from './errors';
import { VERIFY_FROM } from './verify';
import { createContext, useContext, useEffect, useMemo, useState, ReactNode, useCallback, useRef } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc, setDoc, onSnapshot, collection, getDocs, deleteDoc, updateDoc, addDoc, query, where } from 'firebase/firestore';
import { appCheckOn, auth, db, ensureAppCheck, resetAppCheckAndReload } from './firebase';
import { DEFAULT_CONFIG, SiteConfig, Profile, mergeConfig, trialSub, newCode, MAX_REF_DAYS } from './plans';
import { trackSignup } from './adtrack';
import { Trade, byClose, sampleTrades } from './stats';
import { uid as mkId, DAY } from './format';
import { Playbook, SAMPLE_PLAYBOOKS } from './tags';
import { TagRule, applyRules, cleanTagRule } from './aitag';
import { Agents, DEFAULT_AGENTS, cleanAgents } from './aiagents';
import { catsOf } from './tags';
import { EMPTY_PROGRESS, ProgressCfg, cleanProgress, demoProgress } from './progress';
import { TERMS_VERSION } from './legal';
import { deviceOf, ipBlocked } from './security';
import { Referral, storedRef, resolveRef, claimCode, clearRef, qualifyReferral, bonusEnd } from './referral';

export type JournalEntry = { plan?: string; review?: string; mood?: string; followed?: boolean; checks?: Record<string, boolean>; pr?: Record<string, boolean>; focus?: string; next?: string };
export type AiCfg = { about: string; tagRules: TagRule[]; agents: Agents };
export type ImportRec = { id: string; file: string; mode: string; added: number; dupes: number; at: number; undone?: boolean };
export type Range = 'all' | '1' | '3' | '7' | '30' | '90' | 'ytd' | 'custom';

type Ctx = {
  /** True once the live site settings have loaded (or failed and fell back to defaults). */
  cfgReady: boolean;
  ready: boolean; user: User | null; demo: boolean; profile: Profile | null; config: SiteConfig;
  trades: Trade[]; tradesLoaded: boolean; journal: Record<string, JournalEntry>; imports: ImportRec[];
  range: Range; setRange: (r: Range) => void; custom: { from: string; to: string }; setCustom: (c: { from: string; to: string }) => void; updateMany: (ts: Trade[]) => Promise<void>; acct: string; setAcct: (a: string) => void; visible: Trade[];
  enterDemo: () => void; logout: () => Promise<void>;
  addTrades: (ts: Trade[], rec?: Omit<ImportRec, 'id' | 'at'>) => Promise<number>;
  updateTrade: (t: Trade) => Promise<void>; deleteTrade: (id: string) => Promise<void>;
  undoImport: (id: string) => Promise<void>; saveJournal: (date: string, e: JournalEntry) => Promise<void>;
  saveProfile: (p: Partial<Profile>) => Promise<void>; createRequest: (r: Record<string, unknown>) => Promise<void>;
  myRequests: () => Promise<any[]>;
  deleteAccountData: (account: string | null) => Promise<number>;
  refs: Referral[]; refsReady: boolean; profileErr: string;
  playbooks: Playbook[]; savePlaybook: (p: Playbook) => Promise<void>; deletePlaybook: (id: string) => Promise<void>;
  progress: ProgressCfg; progressLoaded: boolean; saveProgress: (p: ProgressCfg) => Promise<void>;
  aiCfg: AiCfg; aiLoaded: boolean; saveAiCfg: (a: AiCfg) => Promise<void>;
};
const AppCtx = createContext<Ctx>(null as any);
export const useApp = () => useContext(AppCtx);

const monthOf = (t: Trade) => t.closeTime.slice(0, 7);
const PART = 2000;

async function ipInfo(): Promise<{ ip: string; country: string; city: string }> {
  try { const c = new AbortController(); const tm = setTimeout(() => c.abort(), 3000); const r = await fetch('/api/ip', { cache: 'no-store', signal: c.signal }); clearTimeout(tm); return await r.json(); }
  catch { return { ip: '', country: '', city: '' }; }
}
/** Security log: last IP on the profile plus one sign-in record per browser session (kept up to 12 months, see Privacy Policy). */
async function logSignIn(uid: string, net: { ip: string; country: string; city: string }, who: { email: string; name: string; isNew: boolean }) {
  try {
    const k = 'tlv.seen.' + uid; if (sessionStorage.getItem(k)) return; sessionStorage.setItem(k, '1');
    const ua = navigator.userAgent.slice(0, 300), d = deviceOf(ua), at = Date.now();
    await updateDoc(doc(db, 'users', uid), { lastIp: net.ip, ipCountry: net.country, lastSeenMs: at });
    await addDoc(collection(db, 'users', uid, 'logins'), { ip: net.ip, country: net.country, city: net.city, ua, at });
    await addDoc(collection(db, 'loginLog'), { userId: uid, email: who.email, name: who.name, kind: who.isNew ? 'signup' : 'signin', ip: net.ip, country: net.country, city: net.city, ua, ...d, at });
  } catch (e) { console.warn('security log', e); }
}

const demoProfile = (): Profile => { const n = Date.now(); return { uid: 'demo', name: 'Demo Trader', email: 'demo@tradelogview.app', role: 'user', sub: { plan: 'pro', via: 'trial', startMs: n, endMs: n + 7 * DAY }, accounts: ['Demo'] }; };

export function AppProvider({ children, initialDemo = false }: { children: ReactNode; initialDemo?: boolean }) {
  const [ready, setReady] = useState(initialDemo);
  const [user, setUser] = useState<User | null>(null);
  const [demo, setDemo] = useState(initialDemo);
  const [profile, setProfile] = useState<Profile | null>(initialDemo ? demoProfile() : null); const [profileErr, setProfileErr] = useState('');
  const [config, setConfig] = useState<SiteConfig>(DEFAULT_CONFIG); const [cfgReady, setCfgReady] = useState(false);
  const [trades, setTrades] = useState<Trade[]>(() => (initialDemo ? sampleTrades() : []));
  const [tradesLoaded, setTradesLoaded] = useState(initialDemo);
  const [journal, setJournal] = useState<Record<string, JournalEntry>>({});
  const [imports, setImports] = useState<ImportRec[]>([]);
  const [playbooks, setPlaybooks] = useState<Playbook[]>(() => (initialDemo ? SAMPLE_PLAYBOOKS : []));
  const [progress, setProgress] = useState<ProgressCfg>(() => (initialDemo ? demoProgress() : EMPTY_PROGRESS)); const [progressLoaded, setProgressLoaded] = useState(initialDemo);
  const [aiLoaded, setAiLoaded] = useState(false);
  const [aiCfg, setAiCfg] = useState<AiCfg>({ about: '', tagRules: [], agents: DEFAULT_AGENTS });
  const [refs, setRefs] = useState<Referral[]>([]); const [refsReady, setRefsReady] = useState(false);
  const [range, setRange] = useState<Range>('all');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [acct, setAcct] = useState('all');
  const parts = useRef<Record<string, string[]>>({});
  const cfgRef = useRef(config); cfgRef.current = config;
  const demoRef = useRef(demo); demoRef.current = demo;

  // Site settings: live from the database where App Check runs, otherwise from the cached server copy.
  useEffect(() => {
    if (appCheckOn()) return onSnapshot(doc(db, 'config', 'site'), (s) => { setConfig(mergeConfig(s.exists() ? (s.data() as any) : null)); setCfgReady(true); }, () => { setConfig(DEFAULT_CONFIG); setCfgReady(true); });
    let live = true;
    fetch('/api/public').then((r) => r.json()).then((j) => { if (live) { setConfig(mergeConfig(j?.config || null)); setCfgReady(true); } }).catch(() => { if (live) { setConfig(DEFAULT_CONFIG); setCfgReady(true); } });
    return () => { live = false; };
  }, []);

  useEffect(() => {
    let unsubProfile: (() => void) | null = null; let unsubRefs: (() => void) | null = null;
    const off = onAuthStateChanged(auth, async (u) => {
      if (unsubProfile) { unsubProfile(); unsubProfile = null; }
      if (!u) { setUser(null); if (!demoRef.current) { setProfile(null); setTrades([]); } setReady(true); return; }
      ensureAppCheck(); // signed in: the database is needed from here on
      setUser(u); setTrades([]); setTradesLoaded(false); setJournal({}); setImports([]); setPlaybooks([]); setProgress(EMPTY_PROGRESS); setProgressLoaded(false); setAiCfg({ about: '', tagRules: [], agents: DEFAULT_AGENTS }); parts.current = {};
      setDemo(false);
      const ref = doc(db, 'users', u.uid);
      const net = await ipInfo();
      let isNew = false;
      // IP protection: blocked IPs and blocked accounts are signed out straight away.
      try {
        const sec = await getDoc(doc(db, 'config', 'security'));
        if (sec.exists() && ipBlocked(net.ip, ((sec.data() as any).ips || []) as string[])) { try { sessionStorage.setItem('tlv.blocked', 'ip'); } catch {} await signOut(auth); return; }
      } catch {}
      try {
        const snap = await getDoc(ref);
        if (snap.exists() && (snap.data() as any).blocked) { try { sessionStorage.setItem('tlv.blocked', 'account'); } catch {} await signOut(auth); return; }
        isNew = !snap.exists();
        if (!snap.exists()) {
          // Invite link: Pro for the configured number of days instead of the normal trial
          const rc = storedRef(); const owner = rc ? await resolveRef(rc) : null; const invited = !!(owner && owner !== u.uid);
          const p: Profile = { uid: u.uid, name: u.displayName || (u.email || 'Trader').split('@')[0], email: u.email || '', role: 'user', sub: trialSub(cfgRef.current), accounts: [], provider: u.providerData.some((x) => x.providerId === 'google.com') ? 'google' : 'password', code: newCode(), createdMs: Math.max(Date.now(), VERIFY_FROM), noTips: (() => { try { return sessionStorage.getItem('tlv.noTips') === '1'; } catch { return false; } })(), signupIp: net.ip, ipCountry: net.country, lastIp: net.ip, lastSeenMs: Date.now(), termsVersion: TERMS_VERSION, termsAcceptedMs: (() => { try { return +(sessionStorage.getItem('tlv.consent') || 0) || Date.now(); } catch { return Date.now(); } })() } as Profile;
          if (invited) { p.sub = { plan: 'pro', via: 'trial', startMs: Date.now(), endMs: Date.now() + Math.min(MAX_REF_DAYS, cfgRef.current.ref.inviteDays) * DAY, lots: 0 }; p.refBy = rc as string; }
          await setDoc(ref, p);
          await claimCode(p.code as string, u.uid);
          if (invited) { try { await setDoc(doc(db, 'referrals', u.uid), { referrerUid: owner, code: rc, at: Date.now(), ip: net.ip, country: net.country, refereeName: p.name, qualifiedAt: null, days: Math.min(MAX_REF_DAYS, cfgRef.current.ref.rewardDays) }); } catch (e) { console.warn('referral', e); } }
          clearRef();
          trackSignup(); // Google Ads conversion (no-op until configured)
        }
      } catch (e) {
        console.error('profile', e); reportError(e, 'profile-setup');
        // A blocked App Check token makes every call fail for 24h: clear it and retry once automatically.
        let retried = false; try { retried = sessionStorage.getItem('tlv.acReset') === '1'; if (!retried) sessionStorage.setItem('tlv.acReset', '1'); } catch {}
        if (!retried) { resetAppCheckAndReload(); return; }
        setProfileErr((e as any)?.code || (e as any)?.message || 'error');
      }
      try { sessionStorage.removeItem('tlv.acReset'); } catch {}
      logSignIn(u.uid, net, { email: u.email || '', name: u.displayName || (u.email || '').split('@')[0], isNew });
      let okSent = false;
      unsubProfile = onSnapshot(ref, (s) => {
        if (s.exists()) {
          const p = s.data() as Profile; setProfile({ ...p, uid: u.uid });
          // Confirmed the email (Firebase knows) but the profile flag is not set yet: let the server set it.
          if (u.emailVerified && !p.emailOk && !okSent) { okSent = true; u.getIdToken().then((tk) => fetch('/api/auth/verified', { method: 'POST', headers: { Authorization: 'Bearer ' + tk } })).catch(() => {}); }
        }
        setReady(true);
      }, () => setReady(true));
      loadData(u.uid);
      if (unsubRefs) unsubRefs(); setRefsReady(false);
      unsubRefs = onSnapshot(query(collection(db, 'referrals'), where('referrerUid', '==', u.uid)), (q) => { const o: Referral[] = []; q.forEach((d) => o.push({ ...(d.data() as Referral), id: d.id })); setRefs(o.sort((a, b) => b.at - a.at)); setRefsReady(true); }, () => { setRefs([]); setRefsReady(true); });
    });
    return () => { off(); if (unsubProfile) unsubProfile(); if (unsubRefs) unsubRefs(); };
  }, []);

  async function loadData(id: string) {
    try {
      const [ts, js, im, pbs] = await Promise.all([
        getDocs(collection(db, 'users', id, 'trades')),
        getDocs(collection(db, 'users', id, 'journal')),
        getDocs(collection(db, 'users', id, 'imports')),
        getDocs(collection(db, 'users', id, 'playbooks')).catch(() => null),
      ]);
      getDoc(doc(db, 'users', id, 'progress', 'ai')).then((d) => { if (d.exists()) { const x = d.data() as any; setAiCfg({ about: String(x.about || '').slice(0, 800), tagRules: Array.isArray(x.tagRules) ? x.tagRules : [], agents: cleanAgents(x.agents) }); } }).catch(() => {}).finally(() => setAiLoaded(true));
      getDoc(doc(db, 'users', id, 'progress', 'cfg')).then((d) => setProgress(d.exists() ? cleanProgress(d.data()) : EMPTY_PROGRESS)).catch(() => {}).finally(() => setProgressLoaded(true));
      const pl: Playbook[] = []; if (pbs) pbs.forEach((d) => pl.push({ ...(d.data() as Playbook), id: d.id })); setPlaybooks(pl.sort((a, b) => (a.at || 0) - (b.at || 0)));
      const all: Trade[] = []; const p: Record<string, string[]> = {};
      ts.forEach((d) => { const m = d.id.split('.')[0]; (p[m] = p[m] || []).push(d.id); all.push(...(((d.data() as any).items || []) as Trade[])); });
      parts.current = p; setTrades(all.sort(byClose));
      const j: Record<string, JournalEntry> = {}; js.forEach((d) => Object.assign(j, (d.data() as any).entries || {})); setJournal(j);
      const ir: ImportRec[] = []; im.forEach((d) => ir.push({ ...(d.data() as any), id: d.id })); setImports(ir.sort((a, b) => b.at - a.at));
    } catch (e) { console.error('load', e); }
    setTradesLoaded(true);
  }

  const writeMonths = useCallback(async (months: Set<string>, all: Trade[]) => {
    if (demo || !user) return;
    for (const m of months) {
      const items = all.filter((t) => monthOf(t) === m);
      const chunks: Trade[][] = []; for (let i = 0; i < items.length; i += PART) chunks.push(items.slice(i, i + PART));
      const ids = chunks.map((_, i) => (i ? `${m}.${i + 1}` : m));
      for (let i = 0; i < chunks.length; i++) await setDoc(doc(db, 'users', user.uid, 'trades', ids[i]), { items: chunks[i].map(clean) });
      for (const old of parts.current[m] || []) if (!ids.includes(old)) await deleteDoc(doc(db, 'users', user.uid, 'trades', old));
      parts.current[m] = ids;
    }
  }, [demo, user]);

  const addTrades = async (ts: Trade[], rec?: Omit<ImportRec, 'id' | 'at'>) => {
    const importId = 'imp_' + mkId();
    let add: Trade[] = ts.map((t) => ({ ...t, id: mkId(), importId: rec ? importId : t.importId || 'manual', tags: t.tags || [], mistakes: t.mistakes || [], setup: t.setup || '', notes: t.notes || '', rating: t.rating || 0 }));
    // Auto-tag rules run on new trades (they need the day's other trades for things like "after a loss").
    if (aiCfg.tagRules.some((r) => !r.off)) { const tagged = new Map(applyRules(aiCfg.tagRules, [...trades, ...add], new Date().getTimezoneOffset(), new Set(add.map((t) => t.id))).map((t) => [t.id, t])); add = add.map((t) => tagged.get(t.id) || t); }
    const all = [...trades, ...add].sort(byClose); setTrades(all);
    if (!demo && user && profile?.refBy && add.length) qualifyReferral(user.uid);
    await writeMonths(new Set(add.map(monthOf)), all);
    if (rec) {
      const r: ImportRec = { ...rec, id: importId, at: Date.now() };
      setImports((x) => [r, ...x]);
      if (!demo && user) await setDoc(doc(db, 'users', user.uid, 'imports', importId), clean(r));
    }
    return add.length;
  };
  const updateTrade = async (t: Trade) => {
    const old = trades.find((x) => x.id === t.id);
    const all = trades.map((x) => (x.id === t.id ? t : x)).sort(byClose); setTrades(all);
    await writeMonths(new Set([monthOf(t), old ? monthOf(old) : monthOf(t)]), all);
  };
  const updateMany = async (changed: Trade[]) => {
    if (!changed.length) return;
    const by = new Map(changed.map((t) => [t.id, t])), months = new Set<string>();
    const all = trades.map((t) => { const n = by.get(t.id); if (n) { months.add(monthOf(t)); months.add(monthOf(n)); return n; } return t; }).sort(byClose);
    setTrades(all); await writeMonths(months, all);
  };
  const deleteTrade = async (id: string) => {
    const old = trades.find((x) => x.id === id); if (!old) return;
    const all = trades.filter((x) => x.id !== id); setTrades(all);
    await writeMonths(new Set([monthOf(old)]), all);
  };
  /* account = null deletes every trade, journal entry and import record */
  const deleteAccountData = async (account: string | null) => {
    const gone = trades.filter((t) => account === null || (t.account || 'Main') === account);
    const all = account === null ? [] : trades.filter((t) => (t.account || 'Main') !== account);
    setTrades(all);
    await writeMonths(new Set(gone.map(monthOf)), all);
    const left = new Set(all.map((t) => t.importId));
    const emptied = imports.filter((r) => !r.undone && !left.has(r.id));
    if (account === null) {
      setJournal({}); setImports([]);
      if (!demo && user) {
        const [js, im] = await Promise.all([getDocs(collection(db, 'users', user.uid, 'journal')), getDocs(collection(db, 'users', user.uid, 'imports'))]);
        await Promise.all([...js.docs, ...im.docs].map((d) => deleteDoc(d.ref)));
      }
    } else if (emptied.length) {
      const ids = new Set(emptied.map((r) => r.id));
      setImports((x) => x.map((r) => (ids.has(r.id) ? { ...r, undone: true } : r)));
      if (!demo && user) await Promise.all(emptied.map((r) => updateDoc(doc(db, 'users', user.uid, 'imports', r.id), { undone: true })));
    }
    return gone.length;
  };
  const savePlaybook = async (p: Playbook) => {
    const x = { ...p, at: p.at || Date.now() };
    setPlaybooks((l) => (l.some((y) => y.id === x.id) ? l.map((y) => (y.id === x.id ? x : y)) : [...l, x]));
    if (!demo && user) await setDoc(doc(db, 'users', user.uid, 'playbooks', x.id), clean(x));
  };
  const deletePlaybook = async (id: string) => {
    setPlaybooks((l) => l.filter((y) => y.id !== id));
    if (!demo && user) await deleteDoc(doc(db, 'users', user.uid, 'playbooks', id));
  };
  const undoImport = async (id: string) => {
    const gone = trades.filter((t) => t.importId === id), all = trades.filter((t) => t.importId !== id); setTrades(all);
    await writeMonths(new Set(gone.map(monthOf)), all);
    setImports((x) => x.map((r) => (r.id === id ? { ...r, undone: true } : r)));
    if (!demo && user) await updateDoc(doc(db, 'users', user.uid, 'imports', id), { undone: true });
  };
  const saveJournal = async (date: string, e: JournalEntry) => {
    setJournal((j) => ({ ...j, [date]: e }));
    if (demo || !user) return;
    const m = date.slice(0, 7), ref = doc(db, 'users', user.uid, 'journal', m);
    const entries: Record<string, JournalEntry> = {};
    Object.entries({ ...journal, [date]: e }).forEach(([k, v]) => { if (k.slice(0, 7) === m) entries[k] = v; });
    await setDoc(ref, { entries: clean(entries) });
  };
  const saveAiCfg = async (a: AiCfg) => {
    const cats = catsOf(profile);
    const c: AiCfg = { agents: cleanAgents(a.agents), about: (a.about || '').slice(0, 800), tagRules: a.tagRules.map((r) => cleanTagRule(r, cats, r.text, r.id)).filter((r): r is TagRule => !!r).slice(0, 30) };
    setAiCfg(c);
    if (!demo && user) await setDoc(doc(db, 'users', user.uid, 'progress', 'ai'), JSON.parse(JSON.stringify(c)));
  };
  const saveProgress = async (p: ProgressCfg) => {
    const c = { ...cleanProgress(p), at: Date.now() }; setProgress(c);
    if (!demo && user) await setDoc(doc(db, 'users', user.uid, 'progress', 'cfg'), c);
  };
  const saveProfile = async (p: Partial<Profile>) => {
    if (demo) { setProfile((x) => (x ? { ...x, ...p } : x)); return; }
    if (!user) return;
    const allowed: Record<string, unknown> = {};
    (['name', 'accounts', 'tagCats', 'checklist'] as const).forEach((k) => { if (p[k] !== undefined) allowed[k] = p[k]; });
    await updateDoc(doc(db, 'users', user.uid), allowed);
  };
  const createRequest = async (r: Record<string, unknown>) => {
    if (demo || !user) throw new Error('Sign up to send a request.');
    await addDoc(collection(db, 'requests'), clean({ ...r, userId: user.uid, userEmail: user.email, userName: profile?.name || '', status: 'pending', at: Date.now() }));
  };
  const myRequests = async () => {
    if (demo || !user) return [];
    const s = await getDocs(query(collection(db, 'requests'), where('userId', '==', user.uid)));
    const out: any[] = []; s.forEach((d) => out.push({ ...d.data(), id: d.id })); return out.sort((a, b) => b.at - a.at);
  };
  const enterDemo = () => {
    demoRef.current = true; setDemo(true); setUser(null); setProfile(demoProfile());
    setTrades(sampleTrades()); setPlaybooks(SAMPLE_PLAYBOOKS); setProgress(demoProgress()); setProgressLoaded(true); setTradesLoaded(true); setJournal({}); setImports([]); setReady(true);
  };
  const logout = async () => { demoRef.current = false; setDemo(false); setProfile(null); setTrades([]); if (auth.currentUser) await signOut(auth); };

  const profileX = useMemo(() => {
    if (!profile) return profile;
    const ips = [profile.signupIp, profile.lastIp].filter(Boolean) as string[];
    const s = profile.sub; const startAfter = s && s.endMs > Date.now() && s.via !== 'trial' ? s.endMs : 0;
    return { ...profile, refBonusEnd: bonusEnd(refs, ips, startAfter) };
  }, [profile, refs]);
  const visible = useMemo(() => {
    let ts = trades; const now = Date.now();
    if (range === 'custom') {
      const a = custom.from ? new Date(custom.from + 'T00:00').getTime() : -Infinity, b = custom.to ? new Date(custom.to + 'T23:59:59.999').getTime() : Infinity;
      ts = ts.filter((t) => { const x = new Date(t.closeTime).getTime(); return x >= a && x <= b; });
    } else if (range !== 'all') {
      const from = range === 'ytd' ? new Date(new Date().getFullYear(), 0, 1).getTime() : now - +range * DAY;
      ts = ts.filter((t) => new Date(t.closeTime).getTime() >= from);
    }
    if (acct !== 'all') ts = ts.filter((t) => t.account === acct);
    return ts;
  }, [trades, range, acct, custom]);

  return (
    <AppCtx.Provider value={{ cfgReady, ready, user, demo, profile: profileX, profileErr, config, refs, refsReady, trades, tradesLoaded, journal, imports, range, setRange, custom, setCustom, updateMany, acct, setAcct, visible, enterDemo, logout, addTrades, updateTrade, deleteTrade, undoImport, saveJournal, saveProfile, createRequest, myRequests, deleteAccountData, playbooks, savePlaybook, deletePlaybook, progress, progressLoaded, saveProgress, aiCfg, aiLoaded, saveAiCfg }}>
      {children}
    </AppCtx.Provider>
  );
}

/* Firestore rejects undefined values */
export function clean<T>(o: T): T {
  return JSON.parse(JSON.stringify(o, (_k, v) => (v === undefined ? null : v)));
}
