export const pad = (n: number) => String(n).padStart(2, '0');
export const money = (n: number, d = 2) =>
  (n < 0 ? '−' : '') + '$' + Math.abs(n || 0).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
export const sm = (n: number) => (n > 0 ? '+' : '') + money(n);
export const kf = (n: number) => {
  const a = Math.abs(n || 0);
  return (n < 0 ? '−' : '') + '$' + (a >= 1000 ? (a / 1000).toFixed(a >= 10000 ? 0 : 1) + 'k' : a < 10 ? a.toFixed(2) : a.toFixed(0));
};
export const pct = (n: number, d = 1) => (isFinite(n) ? (n * 100).toFixed(d) : '0') + '%';
export const ymd = (d: string | number | Date) => {
  const x = new Date(d);
  return x.getFullYear() + '-' + pad(x.getMonth() + 1) + '-' + pad(x.getDate());
};
export const fdate = (d: string | number | Date) =>
  new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
export const fdt = (d: string | number | Date) =>
  new Date(d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });
export const dur = (m: number) => (m < 60 ? Math.round(m) + 'm' : m < 1440 ? (m / 60).toFixed(1) + 'h' : (m / 1440).toFixed(1) + 'd');
export const px = (n: number) => (Math.abs(n) < 20 ? (+n).toFixed(Math.abs(n) < 5 ? 5 : 3) : (+n).toFixed(2));
export const cls = (n: number) => (n > 0 ? 'pos' : n < 0 ? 'neg' : '');
export const pfs = (p: number) => (isFinite(p) ? p.toFixed(2) : '∞');
export const clamp = (v: number) => Math.max(0, Math.min(1, v || 0));
export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
export const initials = (n: string) =>
  String(n || '?').split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toUpperCase();
export const DAY = 864e5;
