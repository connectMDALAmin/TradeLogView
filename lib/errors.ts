'use client';
// Free, built-in error monitoring: browser errors are saved to Firestore (errorLog) and shown in Admin → Errors.
import { addDoc, collection } from 'firebase/firestore';
import { auth, db, ensureAppCheck } from './firebase';

export type ErrorRec = { id?: string; msg: string; stack: string; url: string; ua: string; uid: string; at: number; where: string; v: string };
const seen = new Set<string>(); let sent = 0;
const IGNORE = [/ResizeObserver loop/i, /Script error\.?$/i, /Load failed/i, /NetworkError/i, /Failed to fetch/i, /cancelled|aborted/i, /chrome-extension:|moz-extension:/i, /reCAPTCHA Timeout/i, /auth\/network-request-failed/i];
// After a new deploy, an open tab can ask for code that no longer exists. Reload once instead of reporting it.
const STALE = (msg: string, stack: string) => /ChunkLoadError|Loading (CSS )?chunk \d+ failed/i.test(msg) || (/is not a function/.test(msg) && /\/webpack-[0-9a-f]+\.js/.test(stack));

export function reportError(e: unknown, where = 'window') {
  try {
    if (typeof window === 'undefined') return;
    const err = e instanceof Error ? e : new Error(typeof e === 'string' ? e : JSON.stringify(e) || 'Unknown error');
    const msg = String(err.message || 'Unknown error').slice(0, 300), stack = String(err.stack || '').slice(0, 1500);
    if (IGNORE.some((r) => r.test(msg) || r.test(stack))) return;
    if (STALE(msg, stack)) { try { const last = Number(sessionStorage.getItem('tlv.reloaded')) || 0; if (Date.now() - last > 60e3) { sessionStorage.setItem('tlv.reloaded', String(Date.now())); location.reload(); return; } } catch { /* storage blocked */ } }
    const key = msg + '|' + location.pathname;
    if (seen.has(key) || sent >= 5) return;            // at most 5 different errors per page visit
    seen.add(key); sent++;
    const rec: ErrorRec = { msg, stack, url: location.pathname.slice(0, 200), ua: navigator.userAgent.slice(0, 200), uid: auth.currentUser?.uid || '', at: Date.now(), where: where.slice(0, 40), v: process.env.NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || 'dev' };
    ensureAppCheck(); addDoc(collection(db, 'errorLog'), rec).catch(() => {});
  } catch {}
}

let installed = false;
export function installErrorHandlers() {
  if (installed || typeof window === 'undefined') return; installed = true;
  window.addEventListener('error', (e) => reportError(e.error || e.message, 'window'));
  window.addEventListener('unhandledrejection', (e) => reportError(e.reason, 'promise'));
}
