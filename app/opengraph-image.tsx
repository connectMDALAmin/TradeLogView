import { ImageResponse } from 'next/og';

// Share image for links on Facebook, WhatsApp, X, LinkedIn and Google Discover.
export const alt = 'TradeLogView – trading journal for forex, gold, MT4/MT5 and crypto';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'radial-gradient(circle at 85% 15%,#1f2b12 0%,#0b0f14 45%,#06080b 100%)', color: '#fff', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <svg width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="15" fill="#0b0f14" stroke="#2a3440" strokeWidth="2" /><circle cx="28.5" cy="28.5" r="15" fill="none" stroke="#c6ff3d" strokeWidth="5.5" /><path d="M39.5 39.5l10 10" stroke="#c6ff3d" strokeWidth="6.5" strokeLinecap="round" /><path d="M21 33l5-5 4 3 6.5-7.5" fill="none" stroke="#c6ff3d" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div style={{ fontSize: 40, fontWeight: 700, display: 'flex' }}>TradeLog<span style={{ color: '#c6ff3d' }}>View</span></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Track all your trades.</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: '#c6ff3d' }}>Find your edge.</div>
        </div>
        <div style={{ display: 'flex', gap: 14, fontSize: 26, color: '#c9d2dc' }}>
          <span>Trading journal</span><span>·</span><span>Forex & gold</span><span>·</span><span>MT4 / MT5</span><span>·</span><span>Free forever</span>
        </div>
      </div>
    ),
    size,
  );
}
