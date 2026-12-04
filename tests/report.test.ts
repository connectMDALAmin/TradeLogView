import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeFile, isHtml, reportToRows, rowsToCsv } from '../lib/report';
import { buildTrades, initImport } from '../lib/csv';

// Shape of an MT5 "Report → HTML" Positions table (attributes, bold headers and hidden cells as MetaTrader writes them).
const MT5 = `<html><head><title>Trade History Report</title></head><body><table>
<tr align="center"><th colspan="13"><div><b>Trade History Report</b></div></th></tr>
<tr align="left"><td colspan="3">Name:</td><td colspan="10"><b>Test</b></td></tr>
<tr><th colspan="13"><div><b>Positions</b></div></th></tr>
<tr bgcolor="#E5F0FC"><td nowrap><b>Time</b></td><td><b>Position</b></td><td><b>Symbol</b></td><td><b>Type</b></td><td><b>Volume</b></td><td><b>Price</b></td><td><b>S / L</b></td><td><b>T / P</b></td><td><b>Time</b></td><td><b>Price</b></td><td><b>Commission</b></td><td><b>Swap</b></td><td><b>Profit</b></td></tr>
<tr bgcolor="#FFFFFF"><td>2026.11.02 09:15:22</td><td>5512345</td><td>EURUSD</td><td>buy</td><td class="hidden" colspan="1">0.10</td><td>1.08120</td><td>1.07900</td><td>1.08600</td><td>2026.11.02 14:40:05</td><td>1.08480</td><td>-0.70</td><td>0.00</td><td>36.00</td></tr>
<tr bgcolor="#F7F7F7"><td>2026.11.03 10:00:00</td><td>5512399</td><td>XAUUSDm</td><td>sell</td><td>0.05</td><td>2 650.10</td><td></td><td></td><td>2026.11.03 11:30:00</td><td>2 655.60</td><td>0.00</td><td>-1.20</td><td>-27.50</td></tr>
<tr><td colspan="10"></td><td>-0.70</td><td>-1.20</td><td>8.50</td></tr>
<tr><th colspan="13"><div><b>Orders</b></div></th></tr>
<tr><td><b>Open Time</b></td><td><b>Order</b></td><td><b>Symbol</b></td><td><b>Type</b></td></tr>
</table></body></html>`;

// MT4 "Save as Detailed Report": Closed Transactions with balance and cancelled pending orders mixed in.
const MT4 = `<html><body><table>
<tr><td colspan=13><b>Closed Transactions:</b></td></tr>
<tr align=center><td>Ticket</td><td nowrap>Open Time</td><td>Type</td><td>Size</td><td>Item</td><td>Price</td><td>S / L</td><td>T / P</td><td nowrap>Close Time</td><td>Price</td><td>Commission</td><td>Taxes</td><td>Swap</td><td>Profit</td></tr>
<tr align=right><td>1001</td><td>2026.10.01 08:00:00</td><td>balance</td><td colspan=10>Deposit</td><td>1&nbsp;000.00</td></tr>
<tr align=right><td>1002</td><td>2026.10.02 09:00:00</td><td>sell</td><td>0.20</td><td>gbpusd</td><td>1.2710</td><td>1.2750</td><td>1.2650</td><td>2026.10.02 12:00:00</td><td>1.2680</td><td>-1.40</td><td>0.00</td><td>0.00</td><td>60.00</td></tr>
<tr align=right><td>1003</td><td>2026.10.03 09:00:00</td><td>buy limit</td><td>0.10</td><td>eurusd</td><td>1.0500</td><td>0.0000</td><td>0.0000</td><td>2026.10.03 18:00:00</td><td>1.0560</td><td colspan=4>cancelled</td></tr>
<tr align=right><td>1004</td><td>2026.10.04 10:00:00</td><td>buy</td><td>0.10</td><td>eurusd</td><td>1.0550</td><td>1.0500</td><td>1.0650</td><td>2026.10.04 16:00:00</td><td>1.0520</td><td>-0.70</td><td>0.00</td><td>-0.30</td><td>-30.00</td></tr>
<tr><td colspan=10>&nbsp;</td><td>-2.10</td><td>0.00</td><td>-0.30</td><td>30.00</td></tr>
<tr><td colspan=13><b>Open Trades:</b></td></tr>
</table></body></html>`;

test('MT5 HTML report: positions become importable closed trades', () => {
  assert.ok(isHtml(MT5, 'ReportHistory-123.html'));
  const rows = reportToRows(MT5)!;
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0].slice(0, 6), ['Open time', 'Ticket', 'Symbol', 'Type', 'Volume', 'Open price']);
  assert.equal(rows[0][8], 'Close time'); assert.equal(rows[0][9], 'Close price');
  const imp = initImport(rowsToCsv(rows), 'r.html', 'Main')!;
  assert.equal(imp.mode, 'trades');
  const { trades, errs } = buildTrades(imp, new Set());
  assert.equal(errs.length, 0);
  assert.equal(trades.length, 2);
  const [a, b] = trades;
  assert.equal(a.symbol, 'EURUSD'); assert.equal(a.side, 'long'); assert.equal(a.qty, 0.1); assert.equal(a.entry, 1.0812); assert.equal(a.exit, 1.0848);
  assert.equal(b.symbol, 'XAUUSD'); assert.equal(b.side, 'short'); assert.equal(b.entry, 2650.1); assert.equal(b.exit, 2655.6);
  assert.ok(Math.abs(a.pnl - (36 - 0.7)) < 0.01, String(a.pnl));
  assert.ok(Math.abs(b.pnl - (-27.5 - 1.2)) < 0.01, String(b.pnl));
});

test('MT4 detailed report: only buy and sell rows, balance and cancelled orders left out', () => {
  const rows = reportToRows(MT4)!;
  assert.equal(rows.length, 3);
  const imp = initImport(rowsToCsv(rows), 'Statement.htm', 'Main')!;
  const { trades, errs } = buildTrades(imp, new Set());
  assert.equal(errs.length, 0);
  assert.deepEqual(trades.map((t) => [t.symbol, t.side]), [['GBPUSD', 'short'], ['EURUSD', 'long']]);
});

test('reports: no trade table, UTF-16 files and CSV untouched', () => {
  assert.equal(reportToRows('<html><table><tr><td>Deposit</td></tr></table></html>'), null);
  assert.equal(isHtml('Symbol,Type,Profit\nEURUSD,buy,1', 'x.csv'), false);
  const s = '<html><table><tr><td>Hi</td></tr></table></html>';
  const u16 = new Uint8Array(2 + s.length * 2); u16[0] = 0xff; u16[1] = 0xfe;
  for (let i = 0; i < s.length; i++) u16[2 + i * 2] = s.charCodeAt(i);
  assert.equal(decodeFile(u16.buffer), s);
  assert.equal(decodeFile(new TextEncoder().encode('Symbol,Profit').buffer as ArrayBuffer), 'Symbol,Profit');
});
