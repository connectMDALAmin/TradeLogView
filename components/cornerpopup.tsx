'use client';
// Small card in the bottom-right corner, shown after a while (Admin → Ads → Corner popup).
// Modes: ask for feedback, a sponsor ad, your own message or a trading quote. It hides by itself after a while;
// closing it hides it until the next login. People who sent feedback are not asked again for 90 days and see the
// admin's "after feedback" choice instead.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { consentSettled } from '@/lib/consent';
import { auth } from '@/lib/firebase';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { Ad, FEEDBACK_MAX, PopClosed, PopupConfig, PopupMode, isClosed, modeFor, parseQuotes, pickAd, popupDue, safeImage, safeLink } from '@/lib/ads';
import { loadAds, track } from './adslot';

const KEY = 'tlv.pop2', FB_KEY = 'tlv.fbAt';
const readClosed = (): PopClosed | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const readFb = () => { try { return Number(localStorage.getItem(FB_KEY)) || 0; } catch { return 0; } };
/** Admin → Ads "Preview" button calls this to show the popup right away. */
export const previewPopup = () => window.dispatchEvent(new Event('tlv:popup-preview'));
const FACES = ['😞', '🙁', '😐', '🙂', '😍'];

export function CornerPopup() {
  const path = usePathname() || '/'; const { config, cfgReady, profile, user } = useApp();
  const p: PopupConfig = config.ads.popup;
  const [open, setOpen] = useState(false), [preview, setPreview] = useState(false), [ad, setAd] = useState<Ad | null>(null);
  const [step, setStep] = useState<'ask' | 'form' | 'sending' | 'thanks'>('ask'), [rating, setRating] = useState(0), [text, setText] = useState(''), [err, setErr] = useState('');
  const shown = useRef(false);
  const [hover, setHover] = useState(false), [quote, setQuote] = useState<{ q: string; a: string } | null>(null);
  // Closing lasts until the next login: the stamp is the time of the current login.
  const stamp = user?.metadata?.lastSignInTime || 'anon';
  const [fbAt, setFbAt] = useState(0);
  useEffect(() => { setFbAt(readFb()); }, []);
  const mode: PopupMode = preview ? p.mode : modeFor(p, fbAt, Date.now());

  const [settled, setSettled] = useState(false);
  useEffect(() => { setSettled(consentSettled()); const f = () => setSettled(consentSettled()); window.addEventListener('tlv:consent', f); return () => window.removeEventListener('tlv:consent', f); }, []);
  useEffect(() => { const f = () => { setPreview(true); setOpen(true); setStep('ask'); }; window.addEventListener('tlv:popup-preview', f); return () => window.removeEventListener('tlv:popup-preview', f); }, []);

  // Decide whether and when to show it on this page.
  useEffect(() => {
    if (!cfgReady || open || shown.current) return;
    if (profile?.role === 'admin') return; // admins use Preview
    if (!settled) return; // let the visitor answer the cookie banner first
    if (mode === 'off' || !popupDue(p, path, isClosed(readClosed(), p.version, stamp, Date.now()))) return;
    if (mode === 'sponsor' && config.ads.hidePaid && profile) { const a = access(profile); if (a.active && a.plan !== 'free') return; }
    let start = 0; try { start = Number(sessionStorage.getItem('tlv.s0')) || 0; if (!start) { start = Date.now(); sessionStorage.setItem('tlv.s0', String(start)); } } catch { start = Date.now(); }
    const wait = Math.max(1000, start + Math.max(5, p.delaySec) * 1000 - Date.now());
    const t = setTimeout(() => { shown.current = true; setOpen(true); }, wait);
    return () => clearTimeout(t);
  }, [cfgReady, path, p, profile, open, config.ads.hidePaid, settled, mode, stamp]);

  // Sponsor mode: pick an ad that has "Corner popup" ticked.
  useEffect(() => {
    if (!open || mode !== 'sponsor') return;
    let live = true;
    loadAds().then((list) => { if (!live) return; const a = pickAd(list, 'popup', Date.now(), Math.random()); setAd(a); if (a && !preview) track(a.id, 'popup', 'imp'); if (!a) setOpen(false); });
    return () => { live = false; };
  }, [open, mode, preview]);

  // Quote mode: a random quote each time it opens.
  useEffect(() => { if (open && mode === 'quote') { const qs = parseQuotes(p.quotes); setQuote(qs.length ? qs[Math.floor(Math.random() * qs.length)] : null); } }, [open, mode, p.quotes]);

  // Hide by itself after a while (not while the pointer is on it or someone is writing feedback). This is not a "close".
  useEffect(() => {
    if (!open || preview || hover || !(p.autoHideSec > 0)) return;
    if (mode === 'feedback' && step !== 'ask') return;
    const t = setTimeout(() => setOpen(false), p.autoHideSec * 1000);
    return () => clearTimeout(t);
  }, [open, preview, hover, p.autoHideSec, mode, step]);

  const close = (days = true) => {
    setOpen(false);
    if (!preview && days) { try { localStorage.setItem(KEY, JSON.stringify({ v: p.version, s: stamp, at: Date.now() } as PopClosed)); } catch {} }
    setPreview(false);
  };
  const send = async () => {
    if (!rating) { setErr('Choose how you feel first.'); return; }
    setStep('sending'); setErr('');
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ rating, text, page: path }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not send');
      if (!preview) { const n = Date.now(); try { localStorage.setItem(FB_KEY, String(n)); } catch {} setFbAt(n); }
      setStep('thanks'); setTimeout(() => close(), 2600);
    } catch (e: any) { setErr(e?.message || 'Could not send'); setStep('form'); }
  };

  if (!open || mode === 'off') return null;
  const cls = 'cpop' + (path.startsWith('/app') ? ' inapp' : '');
  const hov = { onMouseEnter: () => setHover(true), onMouseLeave: () => setHover(false), onFocus: () => setHover(true) };
  const X = <button type="button" className="cpx" onClick={() => close()} aria-label="Close">×</button>;

  if (mode === 'quote') {
    if (!quote) return null;
    return (<aside className={cls} role="complementary" aria-label="Trading quote" {...hov}>{X}
      <div className="cpbody"><span className="cptag" style={{ position: 'static' }}>💡 Trading quote</span><b className="cpq">“{quote.q}”</b>{quote.a && <p>— {quote.a}</p>}
        <Link className="btn sm pri" href={user ? '/app/journal' : '/signup'} onClick={() => close()}>{user ? 'Write in your journal' : 'Start your free journal'}</Link></div>
    </aside>);
  }

  if (mode === 'sponsor') {
    if (!ad) return null;
    const link = safeLink(ad.link), img = safeImage(ad.image);
    return (<aside className={cls} role="complementary" aria-label={`Sponsored${ad.sponsor ? ' by ' + ad.sponsor : ''}`} {...hov}>{X}
      <a className="cpad" href={link} target="_blank" rel="sponsored noopener noreferrer" onClick={() => { if (!preview) track(ad.id, 'popup', 'clk'); close(); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {img && <img src={img} alt={ad.alt || ad.title || ad.sponsor || 'Sponsored'} />}
        {ad.kind === 'card' && <div className="cpbody"><b>{ad.title}</b>{ad.text && <p>{ad.text}</p>}<span className="btn sm pri">{ad.cta || 'Learn more'}</span></div>}
      </a>
      <span className="cptag">Ad{ad.sponsor ? ' · ' + ad.sponsor : ''}</span>
    </aside>);
  }

  if (mode === 'message') {
    const after = p.mode === 'feedback', title = after ? p.nTitle : p.title, body = after ? p.nText : p.text;
    if (!title && !body) return null;
    const link = p.link.trim(), img = safeImage(p.image), internal = link.startsWith('/');
    const btn = link ? (internal ? <Link className="btn sm pri" href={link} onClick={() => close()}>{p.cta || 'Learn more'}</Link> : safeLink(link) ? <a className="btn sm pri" href={safeLink(link)} target="_blank" rel="noopener noreferrer" onClick={() => close()}>{p.cta || 'Learn more'}</a> : null) : null;
    return (<aside className={cls} role="complementary" aria-label={title} {...hov}>{X}
      <div className="cprow">{/* eslint-disable-next-line @next/next/no-img-element */}{img && <img className="cpthumb" src={img} alt="" />}
        <div className="cpbody">{title && <b>{title}</b>}{body && <p>{body}</p>}{btn}</div></div>
    </aside>);
  }

  // Feedback
  return (<aside className={cls} role="dialog" aria-label="Feedback" {...hov}>{X}
    {step === 'thanks' ? <div className="cpbody"><b>Thank you! 🙏</b><p>Your feedback helps us decide what to build next.</p></div>
      : step === 'ask' ? <div className="cpbody"><b>{p.title || 'How is TradeLogView working for you?'}</b>{p.text && <p>{p.text}</p>}
        <div className="cpfaces" role="group" aria-label="Rating">{FACES.map((f, i) => <button key={i} type="button" onClick={() => { setRating(i + 1); setStep('form'); }} aria-label={`${i + 1} of 5`}>{f}</button>)}</div></div>
      : <div className="cpbody"><b>Thanks! Anything we should improve?</b>
        <div className="cpfaces" role="group" aria-label="Rating">{FACES.map((f, i) => <button key={i} type="button" className={rating === i + 1 ? 'on' : ''} onClick={() => setRating(i + 1)} aria-label={`${i + 1} of 5`} aria-pressed={rating === i + 1}>{f}</button>)}</div>
        <textarea value={text} maxLength={FEEDBACK_MAX} rows={3} placeholder={user ? 'Optional: what would make it better?' : 'Optional: what would make it better? Add your email if you want a reply.'} onChange={(e) => setText(e.target.value)} aria-label="Your feedback" />
        {err && <p className="err small">{err}</p>}
        <div className="cpact"><button type="button" className="btn sm pri" disabled={step === 'sending'} onClick={send}>{step === 'sending' ? 'Sending…' : 'Send'}</button><button type="button" className="linkbtn small" onClick={() => close()}>Not now</button></div>
      </div>}
  </aside>);
}
