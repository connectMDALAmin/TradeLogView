'use client';
import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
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
