'use client';
import { useEffect, useState } from 'react';
import { Ico } from './ui';

export type Theme = 'light' | 'dark';
// Runs before paint (see app/layout.tsx) so there is no flash of the wrong theme.
export const THEME_SCRIPT = `try{var t=localStorage.getItem('tlv.theme');if(t==='light'||t==='dark')document.documentElement.dataset.theme=t}catch(e){}`;

export function useTheme() {
  const [theme, setThemeS] = useState<Theme>('light');
  useEffect(() => {
    const d = document.documentElement.dataset.theme as Theme | undefined;
    setThemeS(d || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
  }, []);
  const setTheme = (t: Theme) => { setThemeS(t); document.documentElement.dataset.theme = t; try { localStorage.setItem('tlv.theme', t); } catch {} };
  return { theme, setTheme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') };
}

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { theme, toggle } = useTheme();
  const dark = theme === 'dark';
  return (
    <button type="button" className={'themebtn ' + className} onClick={toggle} aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'} title={dark ? 'Light mode' : 'Dark mode'}>
      <Ico k={dark ? 'sun' : 'moon'} />
    </button>
  );
}
