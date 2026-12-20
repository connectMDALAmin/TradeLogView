'use client';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { sendVerify } from '@/lib/verify';
import { LogoMark, Wordmark, useToast } from '@/components/ui';

/* Shown instead of the app until a new email/password user clicks the link in their inbox. */
export function VerifyEmail({ user, onVerified, onLogout }: { user: User; onVerified: () => void; onLogout: () => void }) {
  const toast = useToast(); const [wait, setWait] = useState(0); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  useEffect(() => { if (!wait) return; const id = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(id); }, [wait]);
  const check = async (quiet = false) => {
    setBusy(!quiet);
    try { await user.reload(); if (user.emailVerified) { const tk = await user.getIdToken(true); fetch('/api/auth/verified', { method: 'POST', headers: { Authorization: 'Bearer ' + tk } }).catch(() => {}); toast('Email verified'); onVerified(); return; } if (!quiet) setMsg('Not verified yet. Click the link in the email first, then try again.'); }
    catch { if (!quiet) setMsg('Could not check right now. Try again in a moment.'); }
    finally { setBusy(false); }
  };
  // Check automatically when the user comes back to this tab after clicking the link.
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') check(true); }; document.addEventListener('visibilitychange', f); const id = setInterval(() => check(true), 8000); return () => { document.removeEventListener('visibilitychange', f); clearInterval(id); }; }); // eslint-disable-line
  const resend = async () => {
    setMsg('');
    try { await sendVerify(user); toast('Verification email sent'); setWait(60); }
    catch (e: any) { setMsg(e?.code === 'auth/too-many-requests' ? 'Too many emails sent. Wait a few minutes, then try again.' : 'Could not send the email. Try again in a moment.'); }
  };
  return (
    <div className="lscreen">
      <div className="card" style={{ maxWidth: 460, textAlign: 'center', padding: '30px 26px', display: 'grid', gap: 14, justifyItems: 'center' }}>
        <div className="lbrand"><LogoMark size={34} /><Wordmark /></div>
        <div style={{ fontSize: 40 }} aria-hidden="true">✉️</div>
        <h2 style={{ margin: 0 }}>Check your email</h2>
        <p className="mute" style={{ margin: 0 }}>We sent a verification link to <b style={{ color: 'var(--ink)' }}>{user.email}</b>. Click the link to activate your account. Can’t find it? Check your spam or promotions folder.</p>
        <button className="btn pri lg" style={{ width: '100%' }} onClick={() => check()} disabled={busy}>{busy ? 'Checking…' : 'I’ve verified my email'}</button>
        <button className="btn" style={{ width: '100%' }} onClick={resend} disabled={wait > 0}>{wait ? `Resend email in ${wait}s` : 'Resend email'}</button>
        {msg && <p className="small" style={{ margin: 0, color: 'var(--down)' }} role="alert">{msg}</p>}
        <p className="mute small" style={{ margin: 0 }}>Wrong email? <button className="linkbtn" style={{ textDecoration: 'underline' }} onClick={onLogout}>Log out</button> and sign up again.</p>
      </div>
    </div>
  );
}
