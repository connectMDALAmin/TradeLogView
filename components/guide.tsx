'use client';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useT } from '@/lib/i18n';
import { useApp } from '@/lib/store';
import { GT } from '@/lib/guide-i18n';
import { CHECKLIST, PRO_TIPS, TIPS, TOUR } from '@/lib/guide';
import { LogoMark, Wordmark } from '@/components/ui';
import { Ico } from '@/components/ui';

/* Translate onboarding text: guide dictionary first, then the site dictionary, then English. */
export function useG() {
  const { lang, t } = useT();
  return useCallback((s: string) => (lang !== 'en' && GT[lang] && GT[lang][s]) || t(s), [lang, t]);
}

const TOUR_KEY = 'tlv.tour', GS_KEY = 'tlv.gs.hide';
export const startTour = () => { try { window.dispatchEvent(new Event('tlv:tour')); } catch {} };

/* ---------- (?) tip ---------- */
export function Tip({ k }: { k: keyof typeof TIPS | string }) {
  const g = useG(); const tip = TIPS[k]; const btn = useRef<HTMLButtonElement>(null);
  const [hover, setHover] = useState(false); const [pin, setPin] = useState(false); const [pos, setPos] = useState<{ x: number; y: number; up: boolean } | null>(null);
  const show = hover || pin;
  useLayoutEffect(() => {
    if (!show || !btn.current) return;
    const r = btn.current.getBoundingClientRect(), w = Math.min(280, window.innerWidth - 24);
    const x = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, window.innerWidth - w - 12));
    const up = r.bottom + 150 > window.innerHeight && r.top > 160;
    setPos({ x, y: up ? r.top - 8 : r.bottom + 8, up });
  }, [show]);
  useEffect(() => {
    if (!pin) return;
    const close = (e: Event) => { if (!(e.target as Element | null)?.closest?.('.qtip,.qpop')) setPin(false); };
    const off = () => setPin(false);
    document.addEventListener('pointerdown', close); window.addEventListener('scroll', off, true); window.addEventListener('resize', off);
    return () => { document.removeEventListener('pointerdown', close); window.removeEventListener('scroll', off, true); window.removeEventListener('resize', off); };
  }, [pin]);
  if (!tip) return null;
  return (<>
    <button ref={btn} type="button" className={'qtip' + (show ? ' on' : '')} aria-label={g('What does this mean?') + ' ' + g(tip[0])} aria-expanded={show}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') setHover(true); }} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setHover(false); }}
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPin(!pin); }}>?</button>
    {show && pos && typeof document !== 'undefined' && createPortal(
      <div className={'qpop' + (pos.up ? ' up' : '')} role="tooltip" style={{ left: pos.x, top: pos.y, width: Math.min(280, window.innerWidth - 24) }}><b>{g(tip[0])}</b><span>{g(tip[1])}</span></div>, document.body)}
  </>);
}
/* Heading text with a tip next to it */
export const Hd = ({ k, children }: { k: string; children: React.ReactNode }) => <span className="hd">{children}<Tip k={k} /></span>;

/* ---------- welcome tour ---------- */
type Box = { x: number; y: number; w: number; h: number } | null;
const inView = (r: DOMRect) => r.width > 0 && r.height > 0 && r.right > 0 && r.bottom > 0 && r.left < window.innerWidth && r.top < window.innerHeight;
function findTarget(sel?: string): HTMLElement | null {
  if (!sel) return null;
  const all = Array.from(document.querySelectorAll<HTMLElement>(sel));
  for (const el of all) { el.scrollIntoView?.({ block: 'nearest' }); if (inView(el.getBoundingClientRect())) return el; }
  return null;
}

export function Tour() {
  const g = useG(); const { profile } = useApp();
  const [i, setI] = useState(-1); const [box, setBox] = useState<Box>(null); const [card, setCard] = useState<{ x: number; y: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const go = () => setI(0); window.addEventListener('tlv:tour', go);
    return () => window.removeEventListener('tlv:tour', go);
  }, []);
  useEffect(() => {
    if (!profile) return;
    let seen = true; try { seen = !!localStorage.getItem(TOUR_KEY); } catch {}
    if (seen) return;
    const id = setTimeout(() => setI((v) => (v < 0 ? 0 : v)), 900);
    return () => clearTimeout(id);
  }, [profile]);

  const place = useCallback(() => {
    if (i < 0) return;
    const el = findTarget(TOUR[i].sel), vw = window.innerWidth, vh = window.innerHeight;
    const cw = Math.min(340, vw - 24), ch = ref.current?.offsetHeight || 190;
    if (!el) { setBox(null); setCard({ x: (vw - cw) / 2, y: Math.max(12, (vh - ch) / 2) }); return; }
    const r = el.getBoundingClientRect(), pad = 6;
    setBox({ x: r.left - pad, y: r.top - pad, w: r.width + pad * 2, h: r.height + pad * 2 });
    let x: number, y: number;
    if (r.right + 16 + cw < vw) { x = r.right + 16; y = r.top + r.height / 2 - ch / 2; }
    else if (r.bottom + 16 + ch < vh) { x = r.left + r.width / 2 - cw / 2; y = r.bottom + 16; }
    else { x = r.left + r.width / 2 - cw / 2; y = r.top - 16 - ch; }
    setCard({ x: Math.max(12, Math.min(x, vw - cw - 12)), y: Math.max(12, Math.min(y, vh - ch - 12)) });
  }, [i]);

  useLayoutEffect(() => { place(); const id = setTimeout(place, 60); return () => clearTimeout(id); }, [place]);
  useEffect(() => {
    if (i < 0) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') end(); if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') back(); };
    window.addEventListener('resize', place); window.addEventListener('keydown', key);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('keydown', key); };
  });

  const end = () => { setI(-1); try { localStorage.setItem(TOUR_KEY, '1'); } catch {} };
  const skipTo = (n: number, d: number) => { while (n > 0 && n < TOUR.length - 1 && TOUR[n].optional && !findTarget(TOUR[n].sel)) n += d; return n; };
  const next = () => (i >= TOUR.length - 1 ? end() : setI(skipTo(i + 1, 1)));
  const back = () => setI(skipTo(Math.max(0, i - 1), -1));
  if (i < 0 || typeof document === 'undefined') return null;
  const s = TOUR[i], last = i === TOUR.length - 1;
  return createPortal(
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-t">
      {box ? <div className="tspot" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} /> : <div className="tdim" />}
      <div ref={ref} className="tcard" style={card ? { left: card.x, top: card.y, width: Math.min(340, window.innerWidth - 24) } : { visibility: 'hidden' }}>
        <div className="tdots" aria-hidden="true">{TOUR.map((_, n) => <i key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />)}</div>
        <p className="tstep">{g('Step')} {i + 1}/{TOUR.length}</p>
        <h3 id="tour-t">{g(s.title)}</h3>
        <p>{g(s.body)}</p>
        <div className="tbtns">
          {!last && <button className="tskip" onClick={end}>{g('Skip tour')}</button>}<span style={{ flex: 1 }} />
          {i > 0 && <button className="btn sm" onClick={back}>{g('Back')}</button>}
          <button className="btn sm pri" onClick={next} autoFocus>{last ? g('Finish') : g('Next')}{!last && <Ico k="chevr" />}</button>
        </div>
      </div>
    </div>, document.body);
}

/* ---------- getting-started checklist ---------- */
export function GetStarted({ force = false }: { force?: boolean }) {
  const g = useG(); const { trades, journal, playbooks, refs, demo, profile } = useApp();
  const [hidden, setHidden] = useState(true);
  useEffect(() => { try { setHidden(!!localStorage.getItem(GS_KEY)); } catch { setHidden(false); } }, []);
  const ctx = { accounts: profile?.accounts || [], trades, journal, playbooks: demo ? [] : playbooks, refs };
  const items = CHECKLIST.map((c) => ({ ...c, ok: c.done(ctx) })), n = items.filter((x) => x.ok).length;
  if ((hidden && !force) || n === items.length) return null;
  return (
    <div className="card gs">
      <div className="gsh">
        <div><h3 style={{ margin: 0 }}>{g('Get started')}</h3><span className="mute small">{n}/{items.length}</span></div>
        <span style={{ flex: 1 }} />
        <button className="btn sm" onClick={startTour}><Ico k="playc" />{g('Take the tour')}</button>
        {!force && <button className="btn sm gsx" onClick={() => { setHidden(true); try { localStorage.setItem(GS_KEY, '1'); } catch {} }} aria-label={g('Hide')} title={g('Hide')}><Ico k="close" /></button>}
      </div>
      <div className="gsbar" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={n}><i style={{ width: (n / items.length) * 100 + '%' }} /></div>
      <ul className="gsl">{items.map((x) => <li key={x.k} className={x.ok ? 'ok' : ''}><Link href={x.href}><span className="gsc" aria-hidden="true">{x.ok ? '✓' : ''}</span><span>{g(x.label)}</span>{!x.ok && <Ico k="chevr" />}</Link></li>)}</ul>
    </div>
  );
}

/* ---------- loading screen with a rotating one-line pro tip ---------- */
export function LoadingTip() {
  const g = useG(); const [n, setN] = useState(-1);
  useEffect(() => {
    let i = Math.floor(Math.random() * PRO_TIPS.length);
    try { const last = Number(sessionStorage.getItem('tlv.tipn')); if (i === last) i = (i + 1) % PRO_TIPS.length; sessionStorage.setItem('tlv.tipn', String(i)); } catch {}
    setN(i);
    const id = setInterval(() => setN((v) => (v + 1) % PRO_TIPS.length), 5000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="lscreen" role="status" aria-live="polite">
      <div className="lbrand"><LogoMark size={34} /><Wordmark /></div>
      <div className="lspin" aria-hidden="true" />
      <p className="mute small" style={{ margin: 0 }}>{g('Loading your journal…')}</p>
      <div className="ltip" style={{ visibility: n < 0 ? 'hidden' : 'visible' }} key={n}><b>{g('Pro tip')}</b><span>{n >= 0 ? g(PRO_TIPS[n]) : ''}</span></div>
    </div>
  );
}
