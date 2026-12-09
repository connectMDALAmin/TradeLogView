'use client';
// Our own page for links in account emails: confirm email, reset password, undo an email change.
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { applyActionCode, checkActionCode, confirmPasswordReset, verifyPasswordResetCode } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { LogoMark } from './ui';

const safe = (u: string | null, d: string) => { try { const x = new URL(u || '', location.origin); return x.origin === location.origin ? x.pathname + x.search : d; } catch { return d; } };
const why = (e: any) => /expired/.test(e?.code || '') ? 'This link has expired. Ask for a new email and use the newest link.' : /invalid-action-code/.test(e?.code || '') ? 'This link was already used or is not valid. Ask for a new email and use the newest link.' : 'Something went wrong. Please try again.';

export function AuthAction() {
  const q = useSearchParams(), mode = q.get('mode'), code = q.get('oobCode') || '';
  const [st, setSt] = useState<'busy' | 'ok' | 'err' | 'form'>('busy'), [msg, setMsg] = useState(''), [email, setEmail] = useState('');
  const [pw, setPw] = useState(''), [pw2, setPw2] = useState(''), [saving, setSaving] = useState(false);
  const next = safe(q.get('continueUrl'), mode === 'resetPassword' ? '/login' : '/app');
  useEffect(() => {
    if (!code) { setSt('err'); setMsg('This link is missing its code. Open the newest email and click the button again.'); return; }
    (async () => {
      try {
        if (mode === 'verifyEmail') { await applyActionCode(auth, code); await auth.currentUser?.reload().catch(() => {}); await auth.currentUser?.getIdToken(true).catch(() => {}); setSt('ok'); setMsg('Your email is confirmed. You’re all set.'); }
        else if (mode === 'resetPassword') { setEmail(await verifyPasswordResetCode(auth, code)); setSt('form'); }
        else if (mode === 'recoverEmail') { const i = await checkActionCode(auth, code); await applyActionCode(auth, code); setSt('ok'); setMsg(`Your sign-in email is back to ${i.data.email}. If you didn’t change it, reset your password now.`); }
        else { setSt('err'); setMsg('This link is not one we recognise.'); }
      } catch (e) { setSt('err'); setMsg(why(e)); }
    })();
  }, [mode, code]);
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); if (pw.length < 6) { setMsg('Use at least 6 characters.'); return; } if (pw !== pw2) { setMsg('The two passwords don’t match.'); return; }
    setSaving(true); try { await confirmPasswordReset(auth, code, pw); setSt('ok'); setMsg('Your password is changed. Sign in with your new password.'); } catch (e2) { setMsg(why(e2)); } setSaving(false);
  };
  const title = mode === 'resetPassword' ? (st === 'ok' ? 'Password changed' : 'Choose a new password') : mode === 'recoverEmail' ? 'Email restored' : st === 'ok' ? 'Email confirmed' : 'Confirming your email…';
  return (<div className="aact"><div className="aactc card">
    <Link href="/" className="aactb" aria-label="TradeLogView home"><LogoMark size={30} /><b>TradeLog<span>View</span></b></Link>
    <div className={'aacti ' + st}>{st === 'ok' ? '✓' : st === 'err' ? '!' : st === 'form' ? '🔒' : ''}</div>
    <h1>{st === 'err' ? 'This link didn’t work' : title}</h1>
    {st === 'form' ? <form onSubmit={save} className="aactf">
      <p className="mute">For <b>{email}</b></p>
      <input type="password" autoComplete="new-password" placeholder="New password" value={pw} onChange={(e) => setPw(e.target.value)} />
      <input type="password" autoComplete="new-password" placeholder="Type it again" value={pw2} onChange={(e) => setPw2(e.target.value)} />
      {msg && <p className="err">{msg}</p>}
      <button className="btn pri lg" disabled={saving}>{saving ? 'Saving…' : 'Save new password'}</button>
    </form> : <p className="mute">{st === 'busy' ? 'One moment…' : msg}</p>}
    {st === 'ok' && <Link className="btn pri lg" href={mode === 'resetPassword' ? '/login' : next}>{mode === 'resetPassword' ? 'Sign in' : 'Open TradeLogView'} →</Link>}
    {st === 'err' && <Link className="btn lg" href="/login">Go to sign in</Link>}
  </div></div>);
}
