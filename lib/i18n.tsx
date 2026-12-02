'use client';
import { createContext, useContext, useEffect, useRef, useState, ReactNode, useCallback } from 'react';
import { DICT, LANGS } from './i18n-dict';

export { LANGS };
type Ctx = { lang: string; setLang: (l: string) => void; t: (s: string) => string };
const I18nCtx = createContext<Ctx>({ lang: 'en', setLang: () => {}, t: (s) => s });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState('en');
  useEffect(() => {
    let l = 'en';
    try {
      const s = localStorage.getItem('tlv.lang');
      if (s && LANGS.some((x) => x[0] === s)) l = s;
      else { const n = (navigator.language || 'en').slice(0, 2).toLowerCase(); if (LANGS.some((x) => x[0] === n)) l = n; }
    } catch {}
    setLangState(l);
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);
  const setLang = (l: string) => { setLangState(l); try { localStorage.setItem('tlv.lang', l); } catch {} };
  const t = useCallback((s: string) => (lang === 'en' ? s : (DICT[lang] && DICT[lang][s]) || s), [lang]);
  return <I18nCtx.Provider value={{ lang, setLang, t }}>{children}</I18nCtx.Provider>;
}
export const useT = () => useContext(I18nCtx);

export function LangSelect({ className = '' }: { className?: string }) {
  const { lang, setLang } = useT();
  return (
    <select className={'langsel ' + className} aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)}>
      {LANGS.map((l) => (<option key={l[0]} value={l[0]}>{l[1]}</option>))}
    </select>
  );
}

/* Compact language picker: a small pill (globe + code) that opens a list. Used at the top-right of public pages. */
export function LangPicker() {
  const { lang, setLang } = useT(); const [open, setOpen] = useState(false); const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', off); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', off); document.removeEventListener('keydown', esc); };
  }, [open]);
  const cur = LANGS.find((l) => l[0] === lang) || LANGS[0];
  return (
    <div className="lpick" ref={box}>
      <button type="button" className="lpbtn" aria-haspopup="listbox" aria-expanded={open} aria-label={`Language: ${cur[1]}`} onClick={() => setOpen(!open)}>
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z" /></svg>
        <span>{cur[0].toUpperCase()}</span>
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      {open && <ul className="lplist" role="listbox" aria-label="Language">{LANGS.map((l) => (
        <li key={l[0]}><button type="button" role="option" aria-selected={l[0] === lang} className={l[0] === lang ? 'on' : ''} onClick={() => { setLang(l[0]); setOpen(false); }}><span>{l[1]}</span><small>{l[0].toUpperCase()}</small></button></li>
      ))}</ul>}
    </div>
  );
}
