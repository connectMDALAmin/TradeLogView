// MetaTrader HTML reports (MT5 "Report → HTML", MT4 "Save as Report") turned into rows the CSV importer understands,
// so traders can drop the report straight in without converting it to CSV first. Works without a DOM (also in tests).

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#160': ' ' };
const text = (h: string) => h
  .replace(/<br\s*\/?>/gi, ' ')
  .replace(/<[^>]+>/g, '')
  .replace(/&(#?\w+);/g, (m, e) => ENT[e.toLowerCase()] ?? (/^#\d+$/.test(e) ? String.fromCharCode(+e.slice(1)) : m))
  .replace(/\s+/g, ' ')
  .trim();

/** Does this file look like an HTML report rather than CSV? */
export const isHtml = (s: string, name = '') => /\.html?$/i.test(name) || /^\s*(<!doctype|<html|<\?xml[^>]*>\s*<html|<table|<meta|<head)/i.test(s.slice(0, 600));

/** MT5 saves HTML reports as UTF-16; read raw bytes in the right encoding. */
export function decodeFile(buf: ArrayBuffer): string {
  const b = new Uint8Array(buf);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  // UTF-16 without a byte-order mark: every second byte of ASCII text is zero
  let z = 0; const n = Math.min(b.length, 400);
  for (let i = 1; i < n; i += 2) if (b[i] === 0) z++;
  if (n > 20 && z > n / 4) return new TextDecoder('utf-16le').decode(b);
  return new TextDecoder('utf-8').decode(b).replace(/^﻿/, '');
}

/** All table rows as cell text; a cell with colspan fills that many columns so columns stay aligned. */
function tableRows(html: string): string[][] {
  const rows: string[][] = [];
  const body = html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '');
  for (const tr of body.match(/<tr\b[\s\S]*?(?=<tr\b|<\/table>|$)/gi) || []) {
    const cells: string[] = [];
    for (const m of tr.matchAll(/<t([dh])\b([^>]*)>([\s\S]*?)(?=<t[dh]\b|<\/tr>|$)/gi)) {
      const span = Math.min(20, Math.max(1, +((m[2].match(/colspan\s*=\s*["']?(\d+)/i) || [])[1] || 1)));
      cells.push(text(m[3].replace(/<\/t[dh]>[\s\S]*$/i, '')));
      for (let k = 1; k < span; k++) cells.push('');
    }
    if (cells.length) rows.push(cells);
  }
  return rows;
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/**
 * Closed trades from an MT4 or MT5 HTML report, as [header, ...rows].
 * MT5: the "Positions" table (Time, Position, Symbol, Type, Volume, Price, S / L, T / P, Time, Price, Commission, Swap, Profit).
 * MT4: "Closed Transactions" (Ticket, Open Time, Type, Size, Item, Price, S / L, T / P, Close Time, Price, Commission, Taxes, Swap, Profit).
 * Balance, credit and cancelled pending-order rows are left out. Returns null when no trade table is found.
 */
export function reportToRows(html: string): string[][] | null {
  const all = tableRows(html);
  const hi = all.findIndex((r) => {
    const h = r.map(norm);
    return h.some((x) => x === 'symbol' || x === 'item') && h.includes('profit') && h.includes('type') && h.filter((x) => x === 'price' || x === 'open price').length >= 1;
  });
  if (hi < 0) return null;
  const raw = all[hi].map(norm);
  // Name repeated columns: the first Time/Price belong to the open, the second to the close.
  const seen: Record<string, number> = {};
  const header = raw.map((h) => {
    const n = (seen[h] = (seen[h] || 0) + 1);
    if (h === 'time') return n === 1 ? 'Open time' : 'Close time';
    if (h === 'price') return n === 1 ? 'Open price' : 'Close price';
    if (h === 'item') return 'Symbol';
    if (h === 'size') return 'Volume';
    if (h === 'position' || h === 'ticket') return 'Ticket';
    return h.replace(/\b\w/g, (c) => c.toUpperCase());
  });
  const ti = raw.indexOf('type'), w = header.length;
  const out: string[][] = [header];
  for (let i = hi + 1; i < all.length; i++) {
    const r = all[i];
    const filled = r.filter((c) => c !== '').length;
    // A section title ("Orders", "Deals", "Open Trades:") or a totals row ends the table.
    if (filled <= 2 && r.length < w - 2) break;
    const type = norm(r[ti] || '');
    if (type !== 'buy' && type !== 'sell') { if (filled <= 3 && i > hi + 1) break; continue; }
    const row = r.slice(0, w); while (row.length < w) row.push('');
    out.push(row);
  }
  return out.length > 1 ? out : null;
}

/** Report rows as CSV text, so the normal importer reads them. */
export function rowsToCsv(rows: string[][]): string {
  return rows.map((r) => r.map((c) => (/[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c)).join(',')).join('\n');
}
