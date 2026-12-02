'use client';
// Backups you can download: your own data (JSON + trades CSV) and, for admins, the site data.
import type { Trade } from './stats';

function save(blob: Blob, name: string) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export const downloadJSON = (data: unknown, name: string) => save(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), name);

const cell = (v: unknown) => { const s = v == null ? '' : Array.isArray(v) ? v.join('; ') : typeof v === 'object' ? JSON.stringify(v) : String(v); return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
export const TRADE_COLS: (keyof Trade)[] = ['account', 'symbol', 'side', 'qty', 'entry', 'exit', 'openTime', 'closeTime', 'fees', 'pnl', 'sl', 'tp', 'setup', 'mistakes', 'tags', 'tg', 'notes', 'rating', 'reviewed', 'chart'];
export function tradesCSV(ts: Trade[]) { return [TRADE_COLS.join(','), ...ts.map((t) => TRADE_COLS.map((c) => cell(t[c])).join(','))].join('\n'); }
export const downloadCSV = (ts: Trade[], name: string) => save(new Blob(['﻿' + tradesCSV(ts)], { type: 'text/csv;charset=utf-8' }), name);
