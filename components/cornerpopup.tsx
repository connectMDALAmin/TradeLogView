'use client';
// Small card in the bottom-right corner, shown after a while (Admin → Ads → Corner popup).
// Modes: ask for feedback, show a sponsor ad, or show your own message. Closing it hides it for a few days.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { consentSettled } from '@/lib/consent';
import { auth } from '@/lib/firebase';
import { useApp } from '@/lib/store';
import { access } from '@/lib/plans';
import { Ad, FEEDBACK_MAX, PopupConfig, pickAd, popupDue, safeImage, safeLink } from '@/lib/ads';
import { loadAds, track } from './adslot';

const KEY = 'tlv.pop';
const readClosed = (): { at: number; v: number } => { try { return JSON.parse(localStorage.getItem(KEY) || '') || { at: 0, v: -1 }; } catch { return { at: 0, v: -1 }; } };
/** Admin → Ads "Preview" button calls this to show the popup right away. */
export const previewPopup = () => window.dispatchEvent(new Event('tlv:popup-preview'));
const FACES = ['😞', '🙁', '😐', '🙂', '😍'];

export function CornerPopup() {
  const path = usePathname() || '/'; const { config, cfgReady, profile, user } = useApp();
  const p: PopupConfig = config.ads.popup;
  const [open, setOpen] = useState(false), [preview, setPreview] = useState(false), [ad, setAd] = useState<Ad | null>(null);
  const [step, setStep] = useState<'ask' | 'form' | 'sending' | 'thanks'>('ask'), [rating, setRating] = useState(0), [text, setText] = useState(''), [err, setErr] = useState('');
  const shown = useRef(false);

  const [settled, setSettled] = useState(false);
  useEffect(() => { setSettled(consentSettled()); const f = () => setSettled(consentSettled()); window.addEventListener('tlv:consent', f); return () => window.removeEventListener('tlv:consent', f); }, []);
  useEffect(() => { const f = () => { setPreview(true); setOpen(true); setStep('ask'); }; window.addEventListener('tlv:popup-preview', f); return () => window.removeEventListener('tlv:popup-preview', f); }, []);

  // Decide whether and when to show it on this page.
  useEffect(() => {
    if (!cfgReady || open || shown.current) return;
    if (profile?.role === 'admin') return; // admins use Preview
    if (!settled) return; // let the visitor answer the cookie banner first
    const c = readClosed();
    if (!popupDue(p, path, c.at, c.v, Date.now())) return;
    if (p.mode === 'sponsor' && config.ads.hidePaid && profile) { const a = access(profile); if (a.active && a.plan !== 'free') return; }
    let start = 0; try { start = Number(sessionStorage.getItem('tlv.s0')) || 0; if (!start) { start = Date.now(); sessionStorage.setItem('tlv.s0', String(start)); } } catch { start = Date.now(); }
    const wait = Math.max(1000, start + Math.max(5, p.delaySec) * 1000 - Date.now());
    const t = setTimeout(() => { shown.current = true; setOpen(true); }, wait);
    return () => clearTimeout(t);
  }, [cfgReady, path, p, profile, open, config.ads.hidePaid, settled]);

  // Sponsor mode: pick an ad that has "Corner popup" ticked.
  useEffect(() => {
    if (!open || p.mode !== 'sponsor') return;
    let live = true;
    loadAds().then((list) => { if (!live) return; const a = pickAd(list, 'popup', Date.now(), Math.random()); setAd(a); if (a && !preview) track(a.id, 'popup', 'imp'); if (!a) setOpen(false); });
    return () => { live = false; };
  }, [open, p.mode, preview]);

  const close = (days = true) => {
    setOpen(false);
    if (!preview && days) { try { localStorage.setItem(KEY, JSON.stringify({ at: Date.now(), v: p.version })); } catch {} }
    setPreview(false);
  };
  const send = async () => {
    if (!rating) { setErr('Choose how you feel first.'); return; }
    setStep('sending'); setErr('');
    try {
      const token = auth.currentUser ? await auth.currentUser.getIdToken() : '';
      const r = await fetch('/api/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ rating, text, page: path }) });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'Could not send');
      setStep('thanks'); setTimeout(() => close(), 2600);
    } catch (e: any) { setErr(e?.message || 'Could not send'); setStep('form'); }
  };

  if (!open || p.mode === 'off') return null;
  const cls = 'cpop' + (path.startsWith('/app') ? ' inapp' : '');
  const X = <button type="button" className="cpx" onClick={() => close()} aria-label="Close">×</button>;

  if (p.mode === 'sponsor') {
    if (!ad) return null;
    const link = safeLink(ad.link), img = safeImage(ad.image);
    return (<aside className={cls} role="complementary" aria-label={`Sponsored${ad.sponsor ? ' by ' + ad.sponsor : ''}`}>{X}
      <a className="cpad" href={link} target="_blank" rel="sponsored noopener noreferrer" onClick={() => { if (!preview) track(ad.id, 'popup', 'clk'); close(); }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {img && <img src={img} alt={ad.alt || ad.title || ad.sponsor || 'Sponsored'} />}
        {ad.kind === 'card' && <div className="cpbody"><b>{ad.title}</b>{ad.text && <p>{ad.text}</p>}<span className="btn sm pri">{ad.cta || 'Learn more'}</span></div>}
      </a>
      <span className="cptag">Ad{ad.sponsor ? ' · ' + ad.sponsor : ''}</span>
    </aside>);
  }

  if (p.mode === 'message') {
    const link = p.link.trim(), img = safeImage(p.image), internal = link.startsWith('/');
    const btn = link ? (internal ? <Link className="btn sm pri" href={link} onClick={() => close()}>{p.cta || 'Learn more'}</Link> : safeLink(link) ? <a className="btn sm pri" href={safeLink(link)} target="_blank" rel="noopener noreferrer" onClick={() => close()}>{p.cta || 'Learn more'}</a> : null) : null;
    return (<aside className={cls} role="complementary" aria-label={p.title}>{X}
      <div className="cprow">{/* eslint-disable-next-line @next/next/no-img-element */}{img && <img className="cpthumb" src={img} alt="" />}
        <div className="cpbody"><b>{p.title}</b>{p.text && <p>{p.text}</p>}{btn}</div></div>
    </aside>);
  }

  // Feedback
  return (<aside className={cls} role="dialog" aria-label="Feedback">{X}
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
