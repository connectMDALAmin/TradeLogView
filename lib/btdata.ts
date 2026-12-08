'use client';
// Where backtesting lives: candle files stay in this browser (IndexedDB); accounts and trades are saved to the user's
// Firestore (users/{uid}/backtest/{id}) so they follow the trader. Deleting is a soft delete (rules keep deletes admin-only).
import { collection, doc, getDocs, setDoc } from 'firebase/firestore';
import { db } from './firebase';
import { Bar, BtAccount, cleanAccount } from './backtest';

const DB = 'tlv-backtest', STORE = 'data';
function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
}
export type DataMeta = { key: string; name: string; bars: number; from: number; to: number; tf: number; saved: number };
const pack = (b: Bar[]) => { const f = new Float64Array(b.length * 5); b.forEach((x, i) => f.set([x.t, x.o, x.h, x.l, x.c], i * 5)); return f; };
const unpack = (f: Float64Array) => { const out: Bar[] = []; for (let i = 0; i < f.length; i += 5) out.push({ t: f[i], o: f[i + 1], h: f[i + 2], l: f[i + 3], c: f[i + 4] }); return out; };
export const dataKey = (name: string, b: Bar[]) => `${name.replace(/[^\w.-]/g, '').slice(0, 40)}-${b.length}-${b[0]?.t}-${b[b.length - 1]?.t}`;

export async function saveData(meta: DataMeta, bars: Bar[]) {
  const d = await idb();
  await new Promise<void>((res, rej) => { const tx = d.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put({ meta, bars: pack(bars) }, meta.key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
}
export async function loadData(key: string): Promise<Bar[] | null> {
  try { const d = await idb(); return await new Promise((res) => { const r = d.transaction(STORE).objectStore(STORE).get(key); r.onsuccess = () => res(r.result ? unpack(r.result.bars) : null); r.onerror = () => res(null); }); } catch { return null; }
}
export async function listData(): Promise<DataMeta[]> {
  try {
    const d = await idb();
    return await new Promise((res) => { const out: DataMeta[] = []; const c = d.transaction(STORE).objectStore(STORE).openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out.push((cur.value as { meta: DataMeta }).meta); cur.continue(); } else res(out.sort((a, b) => b.saved - a.saved)); }; c.onerror = () => res(out); });
  } catch { return []; }
}

export async function loadAccounts(uid: string): Promise<BtAccount[]> {
  const q = await getDocs(collection(db, 'users', uid, 'backtest'));
  return q.docs.map((d) => (d.get('deleted') ? null : cleanAccount(d.data()))).filter((a): a is BtAccount => !!a).sort((a, b) => b.created - a.created);
}
export const saveAccount = (uid: string, a: BtAccount) => setDoc(doc(db, 'users', uid, 'backtest', a.id), JSON.parse(JSON.stringify({ ...a, updated: Date.now() })));
export const removeAccount = (uid: string, a: BtAccount) => setDoc(doc(db, 'users', uid, 'backtest', a.id), { id: a.id, deleted: true, updated: Date.now() });

/** Sample data so anyone can try backtesting without a file: EURUSD-like 5-minute candles (generated, not real prices). */
export function sampleBars(): Bar[] {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const out: Bar[] = []; let p = 1.085, t = Date.UTC(2026, 8, 7) / 1000, drift = 0;
  while (out.length < 6000) {
    const dt = new Date(t * 1000), h = dt.getUTCHours(), d = dt.getUTCDay();
    if (d === 0 || d === 6) { t += 300; continue; }
    const vol = (h >= 7 && h < 11) || (h >= 13 && h < 17) ? 0.00045 : 0.00016;
    if (out.length % 120 === 0) drift = (rnd() - 0.5) * 0.00012;
    const o = p, c = o + drift + (rnd() - 0.5) * vol * 2;
    out.push({ t, o: +o.toFixed(5), h: +(Math.max(o, c) + rnd() * vol * 0.8).toFixed(5), l: +(Math.min(o, c) - rnd() * vol * 0.8).toFixed(5), c: +c.toFixed(5) });
    p = c; t += 300;
  }
  return out;
}
