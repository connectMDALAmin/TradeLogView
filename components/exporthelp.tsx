'use client';
// "Where do I get my file?" — short, platform-by-platform steps shown right on the Import page.
import Link from 'next/link';
import { useState } from 'react';

type Tab = { id: string; label: string; steps: React.ReactNode[]; tip?: React.ReactNode; guide?: [string, string] };
const TABS: Tab[] = [
  {
    id: 'mt5', label: 'MT5 (computer)',
    steps: [
      <>Open MetaTrader 5 and press <kbd>Ctrl</kbd>+<kbd>T</kbd> to show the <b>Toolbox</b>. Click the <b>History</b> tab.</>,
      <>Right-click inside the list, choose <b>Positions</b>, then the period: <b>All History</b> (or Last 3 Months).</>,
      <>Right-click again → <b>Report</b> → <b>HTML</b>, and save the file.</>,
      <>Drop that file here. No need to open it in Excel first.</>,
    ],
    guide: ['/guides/export-mt5-trade-history', 'Full MT5 / MT4 guide'],
  },
  {
    id: 'mt4', label: 'MT4 (computer)',
    steps: [
      <>Open MetaTrader 4 and press <kbd>Ctrl</kbd>+<kbd>T</kbd> to show the <b>Terminal</b>. Click <b>Account History</b>.</>,
      <>Right-click → <b>All History</b>.</>,
      <>Right-click again → <b>Save as Detailed Report</b>. It saves an <b>.htm</b> file.</>,
      <>Drop that file here.</>,
    ],
    guide: ['/guides/export-mt5-trade-history', 'Full MT5 / MT4 guide'],
  },
  {
    id: 'phone', label: 'Only on phone',
    steps: [
      <>The MetaTrader <b>phone app cannot export</b> your history. Use one of these instead:</>,
      <><b>Broker website:</b> log in to your broker’s client area (Personal Area) and download your trade history or statement. Choose <b>CSV</b> if it is offered.</>,
      <><b>A computer, once:</b> install MT5 or MT4, log in with the same trading account and follow the MT5 / MT4 steps. Your whole history is there.</>,
    ],
    tip: <>Exness: Personal Area → your account → <b>Trading history</b> → download. <Link href="/guides/export-exness-trade-history">Exness guide</Link></>,
  },
  {
    id: 'ctrader', label: 'cTrader',
    steps: [
      <>Open <b>cTrader Desktop</b> (export is not in the web or phone app) and click the <b>History</b> tab at the bottom. Choose the period, e.g. All History.</>,
      <>Right-click the list and <b>export to Excel</b>.</>,
      <>Open the file in Excel or Google Sheets, save it as <b>CSV</b>, and drop it here.</>,
    ],
    tip: <>IC Markets and Pepperstone use cTrader too: <Link href="/guides/export-ic-markets-trade-history">IC Markets</Link> · <Link href="/guides/export-pepperstone-trade-history">Pepperstone</Link></>,
  },
  {
    id: 'other', label: 'Other / CSV',
    steps: [
      <>Any broker or platform works if you can download your trades as <b>CSV</b> (often under History, Statements or Reports).</>,
      <>Closed-trade lists (one row per trade) and execution / fill lists (TradingView, IBKR) are both fine; we pair buys and sells for you.</>,
      <>After you drop the file, check that each column is matched, then import.</>,
    ],
    tip: <>Keep trades by hand? Use the <a href="/templates/trading-journal-template.csv" download>CSV template</a>.</>,
  },
];
const BROKERS: [string, string][] = [['Exness', 'export-exness-trade-history'], ['XM', 'export-xm-trade-history'], ['IC Markets', 'export-ic-markets-trade-history'], ['Pepperstone', 'export-pepperstone-trade-history']];

export function ExportHelp() {
  const [tab, setTab] = useState('mt5');
  const t = TABS.find((x) => x.id === tab)!;
  return (<div className="card exhelp">
    <h3>Where do I get my file?</h3>
    <div className="extabs" role="tablist">{TABS.map((x) => <button key={x.id} type="button" role="tab" aria-selected={x.id === tab} className={x.id === tab ? 'on' : ''} onClick={() => setTab(x.id)}>{x.label}</button>)}</div>
    <ol className="exsteps">{t.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
    {t.tip && <p className="small mute extip">{t.tip}</p>}
    <p className="small mute" style={{ marginBottom: 0 }}>
      {t.guide && <><Link href={t.guide[0]}>{t.guide[1]} →</Link> · </>}
      Broker guides: {BROKERS.map(([n, s], i) => <span key={s}>{i ? ', ' : ''}<Link href={'/guides/' + s}>{n}</Link></span>)}
    </p>
  </div>);
}

/** Tips shown under the drop zone. */
export const IMPORT_TIPS = [
  'MetaTrader: drop the HTML report straight in; no need to convert it to CSV.',
  'Import your full history once; later imports skip trades you already have.',
  'Cent account (symbols like XAUUSDc)? It is detected and converted to dollars.',
];
