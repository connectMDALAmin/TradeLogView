'use client';
import { ensureAppCheck, resetAppCheckAndReload } from '@/lib/firebase';
import { CONTACT_EMAIL } from '@/lib/plans';
import { daysText } from '@/lib/plans';
import { useEffect, useState } from 'react';
import { rememberRef, storedRef } from '@/lib/referral';
import { SlideCaptcha } from './captcha';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ipBlocked } from '@/lib/security';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { sendReset, sendVerify } from '@/lib/verify';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, updateProfile } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { PublicShell, useDemo } from './public';
import { useToast, LogoMark, Wordmark } from './ui';
import { reportError } from '@/lib/errors';

// The browser could not reach Firebase sign-in (flaky connection, an ad blocker or VPN, or stale cached Firebase data).
const isNet = (e: any) => e?.code === 'auth/network-request-failed';
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Retry a sign-in call once after a short pause when it fails with a network error. */
async function retryNet<T>(f: () => Promise<T>): Promise<T> { try { return await f(); } catch (e) { if (!isNet(e)) throw e; await wait(1500); return f(); } }

const ERR: Record<string, string> = {
  'auth/invalid-credential': 'Email or password is wrong.', 'auth/wrong-password': 'Email or password is wrong.', 'auth/user-not-found': 'No account with this email.',
  'auth/email-already-in-use': 'An account with this email already exists. Log in instead.', 'auth/weak-password': 'Use at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.', 'auth/popup-closed-by-user': 'Google sign-in was closed.', 'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
  'auth/unauthorized-domain': 'This website address is not yet allowed for sign-in. The admin must add it in Firebase.',
};

const RULES: [string, (p: string) => boolean][] = [
  ['8 characters minimum', (p) => p.length >= 8], ['1 special character', (p) => /[^A-Za-z0-9]/.test(p)],
  ['1 lowercase character', (p) => /[a-z]/.test(p)], ['1 number', (p) => /\d/.test(p)], ['1 uppercase character', (p) => /[A-Z]/.test(p)],
];
const GoogleG = () => (<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>);
const Eye = ({ off }: { off: boolean }) => (<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" />{off && <path d="M3 3l18 18" />}</svg>);

/** Sign-up has no site menu or footer, so nothing pulls attention away from the form. */
const BareShell = ({ children }: { children: React.ReactNode }) => <main className="authbare">{children}</main>;

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const lg = mode === 'login'; const { t } = useT(); const router = useRouter(); const demo = useDemo(); const toast = useToast();
  const { user, profile, config, profileErr, logout } = useApp();
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState(''); const [show, setShow] = useState(false);
  const [inv, setInv] = useState<string | null>(null);
  useEffect(() => { ensureAppCheck(); }, []);
  useEffect(() => { const q = new URLSearchParams(location.search).get('ref'); if (q && /^[A-Za-z0-9-]{4,20}$/.test(q)) rememberRef(q); setInv(storedRef()); }, []);
  const [human, setHuman] = useState(false); const [blocked, setBlocked] = useState('');
  useEffect(() => { try { const b = sessionStorage.getItem('tlv.blocked'); if (b) { setBlocked(b); sessionStorage.removeItem('tlv.blocked'); } } catch {} }, []);
  const ipOk = async () => { try { const [r, s] = await Promise.all([fetch('/api/ip', { cache: 'no-store' }).then((x) => x.json()), getDoc(doc(db, 'config', 'security'))]); return !(s.exists() && ipBlocked(r.ip, ((s.data() as any).ips || []))); } catch { return true; } };
  const [noTips, setNoTips] = useState(false); const [agree, setAgree] = useState(false); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!user || !profile) return;
    // Come back to a shared journal (/s/...) after logging in from a mentor invite.
    const n = new URLSearchParams(location.search).get('next') || '';
    router.replace(/^\/s\/[A-Za-z0-9_-]{16,40}$/.test(n) ? n : profile.role === 'admin' ? '/app/admin' : '/app');
  }, [user, profile, router]);
  useEffect(() => { if (profileErr) setBusy(false); }, [profileErr]);
  const [net, setNet] = useState(false);
  const fail = (e: any) => {
    if (isNet(e)) { setNet(true); setErr('We could not reach the sign-in server. Check your internet connection, turn off any ad blocker or VPN for this site, then press “Fix and try again”.'); reportError(e, 'auth-network'); setBusy(false); return; }
    setNet(false); setErr(ERR[e?.code] || e?.message || 'Something went wrong.'); setBusy(false);
  };
  const ok = RULES.every(([, f]) => f(pw));
  const remember = () => { try { sessionStorage.setItem('tlv.noTips', noTips ? '1' : '0'); sessionStorage.setItem('tlv.consent', String(Date.now())); } catch {} };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) { setErr('Enter a valid email address.'); return; }
    if (!lg && !ok) { setErr('Your password does not meet all the rules yet.'); return; }
    if (!lg && !agree) { setErr('Please accept the Terms and Conditions and Privacy Policy.'); return; }
    if (!lg && !human) { setErr('Please complete the slide puzzle.'); return; }
    if (!lg && !(await ipOk())) { setErr('Sign-ups from your network are blocked. Contact support if this is a mistake.'); return; }
    setBusy(true);
    try {
      if (lg) await retryNet(() => signInWithEmailAndPassword(auth, email.trim(), pw));
      else { remember(); const c = await createUserWithEmailAndPassword(auth, email.trim(), pw); if (name.trim()) await updateProfile(c.user, { displayName: name.trim() }); sendVerify(c.user).catch(() => {}); }
    } catch (e2) { fail(e2); }
  };
  const google = async () => { setErr(''); if (!lg && !agree) { setErr('Please tick the box to accept the Terms and Conditions and Privacy Policy first.'); return; } if (!lg && !human) { setErr('Please complete the slide puzzle first.'); return; } if (!lg && !(await ipOk())) { setErr('Sign-ups from your network are blocked. Contact support if this is a mistake.'); return; } setBusy(true); remember(); try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e2) { fail(e2); } };
  const reset = async () => { if (!email.trim()) { setErr('Type your email first, then press “Forgot password?”.'); return; } try { await sendReset(auth, email.trim()); toast('Password reset email sent'); } catch (e2) { fail(e2); } };
  if (!lg && !config.allowSignup) return (<PublicShell><div className="auth2"><div className="acard"><h2>Sign-ups are paused</h2><p className="mute">The site admin has paused new accounts. You can still try the demo.</p><button className="btn pri" onClick={demo}>{t('Try the live demo')}</button></div></div></PublicShell>);
  const Shell = lg ? PublicShell : BareShell;
  return (
    <Shell>
      <div className="auth2"><div className="acard">
        <Link href="/" className="alogo" aria-label="TradeLogView home"><LogoMark size={40} /><span><Wordmark name={config.cms.siteName} /></span></Link>
        {blocked && <div className="ablocked"><b>Access blocked.</b> {blocked === 'ip' ? 'Your network (IP address) is blocked from TradeLogView.' : 'This account has been blocked by an admin.'} If you think this is a mistake, email support@tradelogview.com.</div>}
        {inv && <div className="invite"><span>🎁</span><span><b>You’re invited!</b> Sign up now and get <b>{daysText(config.ref.inviteDays)} of Pro free</b>.</span></div>}
        {lg ? <p className="atag">Welcome back! Log in to your journal.</p> : <h1 className="atag">Create your free trading journal</h1>}
        <button type="button" className="agoogle" onClick={google} disabled={busy || (!lg && (!agree || !human))} title={!lg && (!agree || !human) ? 'Complete the puzzle and accept the Terms first (below)' : undefined}><GoogleG />{lg ? 'Log in with Google' : 'Sign up with Google'}</button>
        <div className="aor"><span>or</span></div>
        <form onSubmit={submit} noValidate>
          {!lg && <input className="ain" value={name} onChange={(e) => setName(e.target.value)} placeholder={t('Full name')} autoComplete="name" aria-label={t('Full name')} />}
          <input className="ain" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t('Email')} autoComplete="email" aria-label={t('Email')} required />
          <div className="apw"><input className="ain" type={show ? 'text' : 'password'} value={pw} onChange={(e) => setPw(e.target.value)} placeholder={t('Password')} autoComplete={lg ? 'current-password' : 'new-password'} aria-label={t('Password')} required />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}><Eye off={show} /></button></div>
          {!lg && <ul className="arules">{RULES.map(([l, f]) => { const y = f(pw); return <li key={l} className={y ? 'ok' : ''}><span aria-hidden="true">{y ? '✓' : '•'}</span>{l}</li>; })}</ul>}
          {lg && <div style={{ textAlign: 'right', margin: '-4px 0 12px' }}><button type="button" className="linkbtn small alink" onClick={reset}>Forgot password?</button></div>}
          {err && <p className="err" role="alert" style={{ margin: '0 0 10px' }}>{err}</p>}
          {err && net && <button type="button" className="btn" style={{ width: '100%', marginBottom: 10 }} onClick={() => resetAppCheckAndReload()}>Fix and try again</button>}
          {user && !profile && profileErr && <div className="err" role="alert" style={{ margin: '0 0 10px' }}>We couldn’t finish setting up your account. Check that your device’s date and time are correct and turn off any ad blocker for this site, then try again. If it still fails, email {CONTACT_EMAIL}.<div style={{ display: 'flex', gap: 8, marginTop: 8 }}><button type="button" className="btn sm" onClick={() => resetAppCheckAndReload()}>Try again</button><button type="button" className="btn sm" onClick={() => logout()}>Use another account</button></div></div>}
          {!lg && <SlideCaptcha onChange={setHuman} />}
          {!lg && <div className="aconsent">
            <label className="achk"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} required /><span>I am 18 or older and I agree to the <Link href="/terms" target="_blank">Terms and Conditions</Link> and <Link href="/privacy" target="_blank">Privacy Policy</Link>, including the recording of my IP address for security. I understand this is not financial advice.</span></label>
            <label className="achk"><input type="checkbox" checked={noTips} onChange={(e) => setNoTips(e.target.checked)} /><span>Don’t send me tips and offers</span></label>
          </div>}
          <button className="asubmit" disabled={busy || (!lg && (!ok || !agree || !human))}>{busy ? 'Please wait…' : lg ? t('Log in') : 'Sign up'}</button>
        </form>
        {lg && <p className="alegal small">By logging in you agree to our <Link href="/terms">Terms and Conditions</Link> and <Link href="/privacy">Privacy Policy</Link>.</p>}
        <p className="aswitch">{lg ? <>New here? <Link href="/signup">Create an account</Link></> : <>Already have an account? <Link href="/login">Sign in</Link></>}</p>
        <button type="button" className="ademo" onClick={demo}>or {t('Try the live demo')} →</button>
      </div></div>
    </Shell>
  );
}
