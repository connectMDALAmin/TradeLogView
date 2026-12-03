'use client';
// "Share results": draws a P&L card (PNG) the trader can post, with their referral link on it.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '@/lib/store';
import { stats, Trade } from '@/lib/stats';
import { refLink, SITE } from '@/lib/referral';
import { money, pct, pfs } from '@/lib/format';
import { Modal, useToast } from './ui';

const W = 1200, H = 630;
const short = (u: string) => u.replace(/^https?:\/\//, '');
const dstr = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

type Card = { period: string; showMoney: boolean; net: number; wr: number; pf: number; n: number; rr: number; dayWr: number; curve: number[]; link: string };

function draw(c: HTMLCanvasElement, d: Card) {
  const x = c.getContext('2d'); if (!x) return;
  c.width = W; c.height = H;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#00463c'); g.addColorStop(1, '#0b2a26');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const F = (w: number, s: number) => `${w} ${s}px Inter, "Segoe UI", system-ui, sans-serif`;
  // brand
  x.fillStyle = '#e6f5c8'; x.font = F(700, 34); x.fillText('TradeLogView', 64, 86);
  x.fillStyle = 'rgba(255,255,255,.62)'; x.font = F(500, 24); x.textAlign = 'right'; x.fillText(d.period, W - 64, 86); x.textAlign = 'left';
  // headline
  const pos = d.net >= 0;
  x.fillStyle = 'rgba(255,255,255,.7)'; x.font = F(500, 26);
  x.fillText(d.showMoney ? 'Net P&L' : 'Win rate', 64, 178);
  x.fillStyle = d.showMoney ? (pos ? '#7ee2b8' : '#ff8a8a') : '#ffffff'; x.font = F(800, 104);
  x.fillText(d.showMoney ? (pos ? '+' : '−') + money(Math.abs(d.net)) : pct(d.wr), 60, 286);
  // equity curve (shape only, no scale)
  if (d.curve.length > 1) {
    const bx = 640, by = 130, bw = 496, bh = 190, mn = Math.min(0, ...d.curve), mx = Math.max(0, ...d.curve), span = mx - mn || 1;
    const px = (i: number) => bx + (i / (d.curve.length - 1)) * bw, py = (v: number) => by + bh - ((v - mn) / span) * bh;
    x.strokeStyle = 'rgba(255,255,255,.15)'; x.lineWidth = 2; x.setLineDash([6, 8]); x.beginPath(); x.moveTo(bx, py(0)); x.lineTo(bx + bw, py(0)); x.stroke(); x.setLineDash([]);
    const fill = x.createLinearGradient(0, by, 0, by + bh); fill.addColorStop(0, pos ? 'rgba(126,226,184,.35)' : 'rgba(255,138,138,.35)'); fill.addColorStop(1, 'rgba(0,0,0,0)');
    x.beginPath(); d.curve.forEach((v, i) => (i ? x.lineTo(px(i), py(v)) : x.moveTo(px(i), py(v)))); x.lineTo(px(d.curve.length - 1), by + bh); x.lineTo(bx, by + bh); x.closePath(); x.fillStyle = fill; x.fill();
    x.beginPath(); d.curve.forEach((v, i) => (i ? x.lineTo(px(i), py(v)) : x.moveTo(px(i), py(v)))); x.strokeStyle = pos ? '#7ee2b8' : '#ff8a8a'; x.lineWidth = 5; x.lineJoin = 'round'; x.stroke();
  }
  // stat tiles
  const tiles: [string, string][] = [
    d.showMoney ? ['Win rate', pct(d.wr)] : ['Day win rate', pct(d.dayWr)],
    ['Profit factor', pfs(d.pf)], ['Avg win / loss', d.rr ? d.rr.toFixed(2) : '–'], ['Trades', String(d.n)],
  ];
  const tw = (W - 128 - 3 * 20) / 4;
  tiles.forEach(([k, v], i) => {
    const tx = 64 + i * (tw + 20), ty = 370;
    x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(tx, ty, tw, 120);
    x.fillStyle = 'rgba(255,255,255,.6)'; x.font = F(500, 22); x.fillText(k, tx + 22, ty + 42);
    x.fillStyle = '#fff'; x.font = F(700, 44); x.fillText(v, tx + 22, ty + 96);
  });
  // footer
  x.fillStyle = '#e6f5c8'; x.fillRect(0, H - 82, W, 82);
  x.fillStyle = '#00463c'; x.font = F(600, 24); x.fillText('Free trading journal — track every trade', 64, H - 32);
  x.font = F(800, 26); x.textAlign = 'right'; x.fillText(short(d.link), W - 64, H - 32); x.textAlign = 'left';
}

export function ShareResults({ trades }: { trades: Trade[] }) {
  const { profile, demo } = useApp(); const toast = useToast();
  const [open, setOpen] = useState(false), [showMoney, setShowMoney] = useState(false);
  const ref = useRef<HTMLCanvasElement>(null);
  const link = !demo && profile?.code ? refLink(profile.code) : SITE;
  const card = useMemo<Card | null>(() => {
    if (!trades.length) return null;
    const s = stats(trades), sorted = [...trades].sort((a, b) => +new Date(a.closeTime || a.openTime) - +new Date(b.closeTime || b.openTime));
    let eq = 0; const curve = [0, ...sorted.map((t) => (eq += t.pnl))];
    const t0 = +new Date(sorted[0].closeTime || sorted[0].openTime), t1 = +new Date(sorted[sorted.length - 1].closeTime || sorted[sorted.length - 1].openTime);
    return { period: dstr(t0) === dstr(t1) ? dstr(t0) : `${dstr(t0)} – ${dstr(t1)}`, showMoney, net: s.net, wr: s.wr, pf: s.pf, n: s.n, rr: s.rr, dayWr: s.dayWr, curve, link };
  }, [trades, showMoney, link]);
  useEffect(() => { if (open && card && ref.current) draw(ref.current, card); }, [open, card]);

  const blob = () => new Promise<Blob | null>((r) => ref.current ? ref.current.toBlob(r, 'image/png') : r(null));
  const text = `My trading results, tracked with TradeLogView. Free trading journal: ${link}`;
  const download = async () => { const b = await blob(); if (!b) return; const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'tradelogview-results.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const nativeShare = async () => {
    const b = await blob(); const n = navigator as any;
    const file = b ? new File([b], 'tradelogview-results.png', { type: 'image/png' }) : null;
    if (file && n.canShare?.({ files: [file] })) { try { await n.share({ files: [file], text }); } catch { /* cancelled */ } }
    else { await download(); toast('Image saved. Attach it to your post.'); }
  };
  const copy = () => navigator.clipboard.writeText(text).then(() => toast('Text and link copied'), () => toast(text));
  const intents: [string, string][] = [
    ['X', `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`],
    ['Telegram', `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent('My trading results, tracked with TradeLogView')}`],
    ['WhatsApp', `https://wa.me/?text=${encodeURIComponent(text)}`],
    ['Facebook', `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(link)}`],
  ];
  if (!card) return null;
  return (<>
    <button className="btn sm" onClick={() => setOpen(true)}>Share results</button>
    <Modal open={open} onClose={() => setOpen(false)} title="Share your results">
      <canvas ref={ref} className="sharecv" aria-label="Preview of your results card" />
      <label className="sharechk"><input type="checkbox" checked={showMoney} onChange={(e) => setShowMoney(e.target.checked)} /> Show money amounts (off: only rates and ratios)</label>
      <p className="mute small">Uses the trades in your current filter. {link === SITE ? 'Create an account to put your referral link on the card.' : 'Your referral link is on the card: friends who join get Pro free, and you get free Pro too.'}</p>
      <div className="sharebtns">
        <button className="btn pri" onClick={nativeShare}>Share image</button>
        <button className="btn" onClick={download}>Download PNG</button>
        <button className="btn" onClick={copy}>Copy text</button>
      </div>
      <div className="refshare">{intents.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noopener noreferrer">{n}</a>)}</div>
      <p className="mute small">X, Telegram, WhatsApp and Facebook links post the text and link; download the image first to attach it.</p>
    </Modal>
  </>);
}
