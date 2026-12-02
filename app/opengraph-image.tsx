import { ImageResponse } from 'next/og';

// Share image for links on Facebook, WhatsApp, X, LinkedIn and Google Discover.
export const alt = 'TradeLogView – trading journal for forex, gold, MT4/MT5 and crypto';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: 72, background: 'linear-gradient(135deg,#003c32 0%,#0b7a62 60%,#13a07c 100%)', color: '#fff', fontFamily: 'sans-serif' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0b7a62', fontSize: 34, fontWeight: 800 }}>T</div>
          <div style={{ fontSize: 40, fontWeight: 700, display: 'flex' }}>TradeLog<span style={{ color: '#b8f5c8' }}>View</span></div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>Track all your trades.</div>
          <div style={{ fontSize: 76, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2, color: '#b8f5c8' }}>Find your edge.</div>
        </div>
        <div style={{ display: 'flex', gap: 14, fontSize: 26, color: '#d8eee2' }}>
          <span>Trading journal</span><span>·</span><span>Forex & gold</span><span>·</span><span>MT4 / MT5</span><span>·</span><span>7-day free trial</span>
        </div>
      </div>
    ),
    size,
  );
}
