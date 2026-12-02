'use client';
/** Small helpers for the admin user log and IP protection. */
export function deviceOf(ua = '') {
  const u = ua.toLowerCase();
  const device = /ipad|tablet/.test(u) ? 'Tablet' : /mobi|android|iphone/.test(u) ? 'Mobile' : 'Desktop';
  const os = /windows/.test(u) ? 'Windows' : /android/.test(u) ? 'Android' : /iphone|ipad|ios/.test(u) ? 'iOS' : /mac os/.test(u) ? 'macOS' : /linux/.test(u) ? 'Linux' : 'Other';
  const browser = /edg\//.test(u) ? 'Edge' : /opr\/|opera/.test(u) ? 'Opera' : /samsungbrowser/.test(u) ? 'Samsung' : /chrome|crios/.test(u) ? 'Chrome' : /firefox|fxios/.test(u) ? 'Firefox' : /safari/.test(u) ? 'Safari' : 'Other';
  return { device, os, browser };
}
export const flag = (cc = '') => (/^[A-Z]{2}$/i.test(cc) ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65)) : '🌐');
let dn: Intl.DisplayNames | null = null;
export function countryName(cc = '') {
  if (!/^[A-Z]{2}$/i.test(cc)) return cc || 'Unknown';
  try { dn = dn || new Intl.DisplayNames(['en'], { type: 'region' }); return dn.of(cc.toUpperCase()) || cc; } catch { return cc; }
}
/** Blocked-IP rules support exact IPs and simple prefixes like "103.157.94.*". */
export function ipBlocked(ip: string, list: string[]) {
  if (!ip) return false;
  return list.some((r) => { const x = r.trim(); if (!x) return false; return x.endsWith('*') ? ip.startsWith(x.slice(0, -1)) : ip === x; });
}
