import { DAY } from './format';
import { AdsConfig, DEFAULT_ADS, mergeAds } from './ads';
import { AiConfig, DEFAULT_AI, mergeAi } from './ai';

export type Plan = {
  id: string; name: string; tag: string; m: number; a: number; trialDays: number; ibLots: number;
  accounts: number; ai: number; strategies: number; sessions: number; runs: number; invites: number;
  seconds: boolean; replay: boolean; priority: boolean; popular: boolean; hidden: boolean; extra: string;
};
export type PayMethod = { name: string; acct: string; note: string; cur: 'USD' | 'BDT' };
export type SiteConfig = {
  plans: Plan[];
  pay: { rate: number; methods: PayMethod[] };
  ib: { days: number; brokers: { name: string; code: string; link: string }[] };
  /** Refer & earn: Pro days for a new user who joins with an invite link, and for the inviter per successful referral. */
  ref: { inviteDays: number; rewardDays: number };
  /** Ad placements and Google AdSense (Admin → Ads). */
  ads: AdsConfig;
  cms: {
    siteName: string;
    announcement: { on: boolean; text: string };
    hero: { title: string; sub: string; cta: string; cta2: string };
    footer: string;
    faq: { q: string; a: string }[];
    dev: { name: string; role: string; bio: string; email: string; website: string; github: string; linkedin: string };
    contributors: Contributor[];
  };
  allowSignup: boolean;
  /** AI providers, order and costs (Admin → AI). */
  ai: AiConfig;
  /** Maintenance mode: members see a notice instead of the app (staff still get in). */
  maint: { on: boolean; msg: string };
  /** Feature switches, see lib/features.ts. */
  features: Record<string, 'all' | 'paid' | 'staff' | 'off'>;
};
export type Contributor = { name: string; github: string; role: string; work: string; example?: boolean };
export type Sub = { plan: string; via: 'trial' | 'paid' | 'ib' | 'admin'; startMs: number; endMs: number; lots?: number; broker?: string; acct?: string; renewals?: number };
export type Profile = { uid: string; name: string; email: string; role: 'user' | 'admin' | 'moderator' | 'viewer'; sub: Sub; accounts: string[]; code?: string; createdMs?: number; tagCats?: import('./tags').TagCat[]; checklist?: string[]; noTips?: boolean; refBy?: string; refBonusEnd?: number; signupIp?: string; lastIp?: string; ipCountry?: string; lastSeenMs?: number; termsVersion?: string; termsAcceptedMs?: number; emailOk?: boolean; blocked?: boolean; blockReason?: string; provider?: 'google' | 'password' };

/** Official contact email used everywhere on the site. */
export const CONTACT_EMAIL = 'support@tradelogview.com';
export const ERC20_ADDR = '0xd03909B55Cb2d3eD64D1A92F861888234e3213a3';

export const DEFAULT_CONFIG: SiteConfig = {
  plans: [
    { id: 'free', name: 'Starter', tag: 'Free forever', m: 0, a: 0, trialDays: 0, ibLots: 0, accounts: 2, ai: 50, strategies: 2, sessions: 3, runs: 0, invites: 0, seconds: false, replay: false, priority: false, popular: false, hidden: false, extra: 'Unlimited trades\nCSV and MT4/MT5 import\nEvery report, calendar and share cards' },
    { id: 'pro', name: 'Pro', tag: 'for serious traders', m: 19, a: 15, trialDays: 0, ibLots: 5, accounts: 50, ai: 2000, strategies: -1, sessions: -1, runs: 10, invites: 5, seconds: true, replay: true, priority: false, popular: true, hidden: false, extra: 'AI agents\nAutomated journaling and trade analysis\nNo ads' },
    { id: 'ultra', name: 'Ultra', tag: 'for power users', m: 49, a: 37, trialDays: 0, ibLots: 20, accounts: -1, ai: 5000, strategies: -1, sessions: -1, runs: 100, invites: -1, seconds: true, replay: true, priority: true, popular: false, hidden: false, extra: '' },
  ],
  pay: {
    rate: 120,
    methods: [
      { name: 'USDT (ERC20) · Binance', acct: ERC20_ADDR, note: 'Send USDT on the Ethereum (ERC20) network only. Sending on another network such as TRC20 or BEP20 can lose the payment.', cur: 'USD' },
    ],
  },
  ib: { days: 30, brokers: [{ name: 'Exness', code: 'SET-IN-ADMIN', link: '' }] },
  ref: { inviteDays: 30, rewardDays: 30 },
  ads: DEFAULT_ADS,
  cms: {
    siteName: 'TradeLogView',
    announcement: { on: true, text: '🎁 Refer & earn: invite a friend — they get {invite} of Pro free, you get +{reward} for every friend who joins.' },
    hero: { title: 'Track all your trades. Find your edge.', sub: 'Import your trades from any broker CSV, see exactly where your edge is, and fix what’s costing you money. Free forever, no card needed. Built by the trading community.', cta: 'Start free', cta2: 'Try the live demo' },
    footer: 'TradeLogView is a community-built trading journal. Not financial advice.',
    faq: [
      { q: 'What is a trading journal?', a: 'A record of every trade with the reasons, results and lessons, so you can see which habits make you money and which cost you.' },
      { q: 'Which brokers does TradeLogView support?', a: 'Any broker or platform that exports trade or execution history as a CSV file, including MetaTrader and Exness exports. Direct broker sync is on the roadmap.' },
      { q: 'Can I journal forex, gold and crypto?', a: 'Yes. Closed-trade files with a profit column use your broker’s own profit figures, and cent accounts are detected automatically.' },
      { q: 'What is the IB partner option?', a: 'If your trading account is under our partner code and you trade the monthly lot target, you get Pro or Ultra free. We never ask for your trading password.' },
      { q: 'Who can see my data?', a: 'Only you. Your trades are stored in your own account and protected by database security rules.' },
    ],
    dev: { name: '', role: '', bio: '', email: CONTACT_EMAIL, website: '', github: '', linkedin: '' },
    contributors: [
      { name: 'Your name here', github: '', role: 'Broker import', work: 'Added a CSV importer for a new broker', example: true },
      { name: 'Your name here', github: '', role: 'Translation', work: 'Improved the Bangla translation', example: true },
      { name: 'Your name here', github: '', role: 'AI coach', work: 'Built weekly AI trade reviews', example: true },
    ],
  },
  allowSignup: true,
  ai: DEFAULT_AI,
  maint: { on: false, msg: 'We are updating TradeLogView. Please check back in a few minutes.' },
  features: {},
};

/** Replace old default texts that were saved before the community model. */
const OLD: Record<string, string> = {
  'The open-source AI trading journal': DEFAULT_CONFIG.cms.hero.title,
  'TradeLogView is an open-source trading journal. Not financial advice.': DEFAULT_CONFIG.cms.footer,
  '🎁 Refer & earn: invite a friend — they get 1 month of Pro free, you get +1 month for every friend who joins.': DEFAULT_CONFIG.cms.announcement.text,
  'Early access: CSV import is live. Broker sync and AI trade review are on the roadmap.': DEFAULT_CONFIG.cms.announcement.text,
};
function migrateCms(c: SiteConfig['cms']): SiteConfig['cms'] {
  const hero = { ...c.hero, title: OLD[c.hero.title] || c.hero.title, sub: c.hero.sub.replace(/\s*Free to self-host\.?/i, ' Free to use, built by the trading community.').replace(/\s*Free to use, built by the trading community\./i, ' Start free for 1 month. Built by the trading community.').replace(/\s*Start with a 7-day free trial\./i, ' Start free for 1 month.').replace(/\s*Start free for 1 month\./i, ' Free forever, no card needed.'), cta: c.hero.cta === 'Start free trial' ? 'Start free' : c.hero.cta };
  return { ...c, announcement: { ...c.announcement, text: OLD[c.announcement.text] || c.announcement.text }, dev: { ...c.dev, email: CONTACT_EMAIL }, hero, footer: OLD[c.footer] || c.footer, faq: c.faq.map((f) => ({ ...f, a: f.a.replace(/Free to self-host\.?/i, '').trim() })) };
}

/** The free plan was renamed (Free, 7-day trial -> Starter, 1 month). Only untouched old defaults are changed. */
// AI credits were raised in Dec 2026 (Starter 5 -> 50, Pro 1,500 -> 2,000, Ultra 3,000 -> 5,000). Saved configs still on the old defaults move up; custom values stay.
const OLD_AI: Record<string, number> = { free: 5, pro: 1500, ultra: 3000 };
function migratePlans(ps: Plan[]): Plan[] {
  const D = (id: string) => DEFAULT_CONFIG.plans.find((x) => x.id === id) as Plan;
  return ps.map((p) => (OLD_AI[p.id] === p.ai && D(p.id) ? { ...p, ai: D(p.id).ai } : p)).map((p) => {
    if (p.id === 'free') {
      const q = { ...p, name: p.name === 'Free' ? 'Starter' : p.name };
      // Starter became free forever (Dec 2026). Saved configs that still have the old trial defaults move to the new Starter.
      if (q.tag === '7-day trial' || q.tag === '1 month free') return { ...q, tag: D('free').tag, trialDays: 0, accounts: Math.max(q.accounts, D('free').accounts), ai: D('free').ai, extra: q.extra === 'CSV import and every report' ? D('free').extra : q.extra };
      return q;
    }
    if (p.id === 'pro' && p.extra === 'AI agents\nAutomated journaling and trade analysis') return { ...p, tag: p.tag === 'for all traders' ? D('pro').tag : p.tag, extra: D('pro').extra };
    return p;
  });
}

/** Free-trial length from the live config. Trials already running get the longer length when it grows. */
let TRIAL_DAYS = 30;
/** Starter is free forever when its trial length is 0 (Admin → Plans can still set a trial length). */
let FREE_FOREVER = true;
const setFree = (cfg: SiteConfig) => { const f = cfg.plans.find((p) => p.id === 'free'); FREE_FOREVER = !f || !f.trialDays; };
export const trialDaysOf = (cfg: SiteConfig) => (cfg.plans.find((p) => p.id === 'free') || ({} as Plan)).trialDays || 30;

export function mergeConfig(c: Partial<SiteConfig> | null | undefined): SiteConfig {
  const d = DEFAULT_CONFIG;
  if (!c) { TRIAL_DAYS = trialDaysOf(d); setFree(d); return d; }
  const out = mergeRaw(c, d); TRIAL_DAYS = trialDaysOf(out); setFree(out); return out;
}
function payOf(p: SiteConfig['pay'] | undefined, d: SiteConfig['pay']): SiteConfig['pay'] {
  const methods = ((p && p.methods) || []).filter((m) => m.cur !== 'BDT');
  return { rate: (p && p.rate) || d.rate, methods: methods.length ? methods : d.methods };
}
function mergeRaw(c: Partial<SiteConfig>, d: SiteConfig): SiteConfig {
  return {
    plans: c.plans && c.plans.length ? migratePlans(c.plans) : d.plans,
    // Only USD (Binance USDT) payment methods are offered; old local-currency methods are dropped.
    pay: payOf(c.pay, d.pay),
    ib: c.ib || d.ib,
    ref: { ...d.ref, ...(c.ref || {}) },
    ads: mergeAds(c.ads),
    cms: migrateCms({ ...d.cms, ...(c.cms || {}), dev: { ...d.cms.dev, ...((c.cms && c.cms.dev) || {}) }, contributors: (c.cms && c.cms.contributors) || d.cms.contributors }),
    allowSignup: c.allowSignup !== false,
    ai: mergeAi(c.ai),
    maint: { ...d.maint, ...(c.maint || {}) },
    features: { ...(c.features || {}) },
  };
}

export const lim = (v: number) => (v < 0 ? Infinity : v);
export const VIA: Record<string, string> = { trial: 'Free trial', paid: 'Paid', ib: 'IB partner', admin: 'Set by admin', referral: 'Referral reward', invite: 'Invite bonus', free: 'Free forever' };

export function access(p: Profile | null) {
  if (!p) return { active: false, plan: 'free', via: 'trial', left: 0, endMs: 0 };
  if (p.role === 'admin') return { active: true, plan: 'ultra', via: 'admin', left: 9999, endMs: 0 };
  const s = p.sub || ({ plan: 'free', via: 'trial', startMs: 0, endMs: 0 } as Sub), now = Date.now();
  const rank: Record<string, number> = { free: 0, pro: 1, ultra: 2 };
  const subActive = s.endMs > now, bonus = (p.refBonusEnd || 0) > now;
  // Referral months give Pro; a higher plan that is still running wins.
  if (bonus && (!subActive || (rank[s.plan] || 0) < rank.pro)) return { active: true, plan: 'pro', via: 'referral', left: ((p.refBonusEnd as number) - now) / DAY, endMs: p.refBonusEnd as number };
  // A free trial runs for the current trial length from its start, so lengthening the trial also helps people already on it.
  const end = s.via === 'trial' && s.plan === 'free' && s.startMs ? Math.max(s.endMs, s.startMs + TRIAL_DAYS * DAY) : s.endMs;
  const left = (end - now) / DAY;
  // Starter is free forever: a free trial, or any plan that has ended, falls back to Starter instead of locking the app.
  if (FREE_FOREVER && (s.plan === 'free' || left <= 0)) return { active: true, plan: 'free', via: 'free', left: Infinity, endMs: 0 };
  return { active: left > 0, plan: s.plan, via: s.via === 'trial' && s.plan === 'pro' ? 'invite' : s.via, left, endMs: end };
}
export function planOf(cfg: SiteConfig, p: Profile | null) {
  const a = access(p);
  return cfg.plans.find((x) => x.id === (a.active ? a.plan : 'free')) || cfg.plans[0];
}
/** Features that are planned but not built yet are labelled so nobody pays for them by mistake. */
const SOON = ' (coming soon)';
export function planLines(p: Plan) {
  const L: string[] = [];
  if (!p.m) L.push(p.trialDays ? `Free for ${daysText(p.trialDays)}, no card needed` : 'Free forever, no card needed');
  L.push(p.accounts < 0 ? 'Track unlimited active accounts' : p.accounts === 1 ? 'Track 1 active account' : `Track up to ${p.accounts} active accounts`);
  L.push(`${(+p.ai).toLocaleString()} AI credits / month (Ask AI, daily plans, reviews)`);
  (p.extra || '').split('\n').map((s) => s.trim()).filter(Boolean).forEach((s) => L.push(s)); // AI agents and automated journaling are live now
  L.push((p.strategies < 0 ? 'Test unlimited strategies' : `Test ${p.strategies} strategies`) + SOON);
  L.push(p.sessions < 0 ? 'Unlimited backtesting accounts with chart replay' : `${p.sessions} backtesting accounts with chart replay`);
  if (p.runs) L.push((p.runs < 0 ? 'Unlimited automated backtesting runs' : `${p.runs} automated backtesting runs / month`) + SOON);
  if (p.seconds) L.push('Seconds-speed backtesting' + SOON);
  if (p.replay) L.push('Trade replay' + SOON);
  L.push(p.invites < 0 ? 'Mentor mode: unlimited mentors' : p.invites ? `Mentor mode: invite ${p.invites} mentors` : 'Share links + be a mentor');
  if (p.priority) L.push('Priority support');
  return L;
}
export function trialSub(cfg: SiteConfig): Sub {
  const n = Date.now(), d = trialDaysOf(cfg);
  return { plan: 'free', via: 'trial', startMs: n, endMs: n + d * DAY, lots: 0 };
}
export const newCode = () => 'TLV-' + Math.random().toString(36).slice(2, 7).toUpperCase();

/** Firestore rules allow at most 31 days for an invite bonus. */
export const MAX_REF_DAYS = 31;
/** "7 days", "1 day", or "1 month" for 30 days. */
export const daysText = (n: number) => (n === 30 ? '1 month' : n === 1 ? '1 day' : `${n} days`);
/** Fill {invite} / {reward} in admin-written text with the current referral days. */
export const fillRef = (text: string, cfg: Pick<SiteConfig, 'ref'>) => text.replace(/\{invite\}/g, daysText(cfg.ref.inviteDays)).replace(/\{reward\}/g, daysText(cfg.ref.rewardDays));
/** Fill {i} (invite days) and {r} (reward days) in a sentence. */
export const refText = (s: string, cfg: Pick<SiteConfig, 'ref'>) => s.replace(/\{i\}/g, daysText(cfg.ref.inviteDays)).replace(/\{r\}/g, daysText(cfg.ref.rewardDays));
