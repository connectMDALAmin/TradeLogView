'use client';
// Extra profile details (photo, country, time zone, trading background). Kept in users/{uid}/settings/profile,
// so the main profile document (plan, role) stays locked down.
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { db } from './firebase';
import { useApp } from './store';

export type Me = { photo?: string; bio?: string; country?: string; tz?: string; exp?: string; markets?: string[]; style?: string };
export const EXP = ['Less than 1 year', '1–3 years', '3–5 years', '5+ years'];
export const MARKETS = ['Forex', 'Gold', 'Indices', 'Crypto', 'Stocks', 'Futures', 'Commodities', 'Options'];
export const STYLES = ['Scalper', 'Day trader', 'Swing trader', 'Position trader'];

let demoMe: Me = {}; const demoSubs = new Set<(m: Me) => void>();
export function useMe() {
  const { user, demo } = useApp(), uid = demo ? null : user?.uid;
  const [me, setMe] = useState<Me>(demo ? demoMe : {});
  useEffect(() => {
    if (!uid) { demoSubs.add(setMe); setMe(demoMe); return () => { demoSubs.delete(setMe); }; }
    return onSnapshot(doc(db, 'users', uid, 'settings', 'profile'), (s) => setMe((s.data() as Me) || {}), () => setMe({}));
  }, [uid]);
  const saveMe = async (p: Partial<Me>) => {
    if (!uid) { demoMe = { ...demoMe, ...p }; demoSubs.forEach((f) => f(demoMe)); return; }
    await setDoc(doc(db, 'users', uid, 'settings', 'profile'), { ...p, updatedMs: Date.now() }, { merge: true });
  };
  return { me, saveMe };
}

/** Square-crops and shrinks a picture to a small JPEG data URL (about 10–25 KB). */
export function shrinkPhoto(file: File, px = 192): Promise<string> {
  return new Promise((res, rej) => {
    if (!file.type.startsWith('image/')) { rej(new Error('Choose an image file')); return; }
    const img = new Image(), url = URL.createObjectURL(file);
    img.onload = () => { const s = Math.min(img.width, img.height), c = document.createElement('canvas'); c.width = c.height = px;
      c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, px, px); URL.revokeObjectURL(url); res(c.toDataURL('image/jpeg', 0.82)); };
    img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Could not read that image')); };
    img.src = url;
  });
}
