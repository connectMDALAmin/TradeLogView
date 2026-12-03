'use client';
// Sends one anonymous page view per page to /api/visit. A random id in this browser (localStorage) only tells
// "first visit today" and "first visit ever" apart; the id itself is never sent. Admins are not counted.
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useApp } from '@/lib/store';

export function VisitTracker() {
  const path = usePathname(); const { profile, ready } = useApp(); const last = useRef('');
  useEffect(() => {
    if (!ready || !path || last.current === path) return;
    if (profile?.role === 'admin') return;
    last.current = path;
    const day = new Date().toISOString().slice(0, 10);
    let v = 0, n = 0;
    try {
      const prev = localStorage.getItem('tlv.vday');
      if (prev !== day) { v = 1; localStorage.setItem('tlv.vday', day); }
      if (!prev) n = 1;
    } catch { v = 1; }
    // The referrer only matters on the first page of the visit.
    let utm = ''; try { utm = new URLSearchParams(location.search).get('utm_source') || ''; } catch {}
    const body = JSON.stringify({ p: path, r: v ? (utm ? 'utm:' + utm : document.referrer) : '', v, n });
    try { if (navigator.sendBeacon && navigator.sendBeacon('/api/visit', body)) return; } catch {}
    fetch('/api/visit', { method: 'POST', body, keepalive: true }).catch(() => {});
  }, [path, ready, profile?.role]);
  return null;
}
