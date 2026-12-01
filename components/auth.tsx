'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, GoogleAuthProvider, updateProfile, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { useApp } from '@/lib/store';
import { useT } from '@/lib/i18n';
import { PublicShell, useDemo } from './public';
import { useToast } from './ui';

const ERR: Record<string, string> = {
  'auth/invalid-credential': 'Email or password is wrong.', 'auth/wrong-password': 'Email or password is wrong.', 'auth/user-not-found': 'No account with this email.',
  'auth/email-already-in-use': 'An account with this email already exists. Log in instead.', 'auth/weak-password': 'Use at least 6 characters.',
  'auth/invalid-email': 'Enter a valid email address.', 'auth/popup-closed-by-user': 'Google sign-in was closed.', 'auth/too-many-requests': 'Too many attempts. Wait a minute and try again.',
  'auth/unauthorized-domain': 'This website address is not yet allowed for sign-in. The admin must add it in Firebase.',
};

export default function AuthForm({ mode }: { mode: 'login' | 'signup' }) {
  const lg = mode === 'login'; const { t } = useT(); const router = useRouter(); const demo = useDemo(); const toast = useToast();
  const { user, profile, config } = useApp();
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [pw, setPw] = useState('');
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  useEffect(() => { if (user && profile) router.replace(profile.role === 'admin' ? '/app/admin' : '/app'); }, [user, profile, router]);
  const fail = (e: any) => { setErr(ERR[e?.code] || e?.message || 'Something went wrong.'); setBusy(false); };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setBusy(true);
    try {
      if (lg) await signInWithEmailAndPassword(auth, email.trim(), pw);
      else { const c = await createUserWithEmailAndPassword(auth, email.trim(), pw); if (name.trim()) await updateProfile(c.user, { displayName: name.trim() }); }
    } catch (e2) { fail(e2); }
  };
  const google = async () => { setErr(''); setBusy(true); try { await signInWithPopup(auth, new GoogleAuthProvider()); } catch (e2) { fail(e2); } };
  const reset = async () => { if (!email.trim()) { setErr('Type your email first, then press “Forgot password”.'); return; } try { await sendPasswordResetEmail(auth, email.trim()); toast('Password reset email sent'); } catch (e2) { fail(e2); } };
  if (!lg && !config.allowSignup) return (<PublicShell><div className="auth"><div className="card"><h2>Sign-ups are paused</h2><p className="mute">The site admin has paused new accounts. You can still try the demo.</p><button className="btn pri" onClick={demo}>{t('Try the live demo')}</button></div></div></PublicShell>);
  return (
    <PublicShell>
      <div className="auth"><div className="card">
        <h2>{lg ? t('Log in') : t('Create your account')}</h2>
        {!lg && <p className="mute small" style={{ margin: '6px 0 0' }}>Your 7-day free trial starts now. No card needed.</p>}
        <button type="button" className="btn" style={{ width: '100%', marginTop: 14 }} onClick={google} disabled={busy}>
          <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          Continue with Google</button>
        <div className="or"><span>or</span></div>
        <form onSubmit={submit} noValidate>
          {!lg && <label className="f">{t('Full name')}<input value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" /></label>}
          <label className="f">{t('Email')}<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label className="f">{t('Password')}<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} required minLength={6} autoComplete={lg ? 'current-password' : 'new-password'} /></label>
          {err && <p className="err" role="alert">{err}</p>}
          <button className="btn pri" disabled={busy} style={{ width: '100%' }}>{busy ? 'Please wait…' : lg ? t('Log in') : t('Create account')}</button>
        </form>
        {lg && <button type="button" className="linkbtn small" style={{ marginTop: 10 }} onClick={reset}>Forgot password?</button>}
        <p className="small mute">{lg ? <>New here? <Link href="/signup">{t('Create your account')}</Link></> : <>Already have an account? <Link href="/login">{t('Log in')}</Link></>}</p>
        <div className="demo"><button className="btn" onClick={demo}>{t('Try the live demo')}</button></div>
      </div></div>
    </PublicShell>
  );
}
