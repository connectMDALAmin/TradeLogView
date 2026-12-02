import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight, Poppins } from 'next/font/google';
import './globals.css';
import Providers from './providers';
import { THEME_SCRIPT } from '@/components/theme';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['700'], variable: '--font-brand', display: 'swap' });
const interTight = Inter_Tight({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-tight', display: 'swap' });

export const metadata: Metadata = {
  title: 'TradeLogView - Track All Trades',
  applicationName: 'TradeLogView',
  description: 'Track all your trades. Import any broker CSV, see where your edge is, and fix what costs you money. Free, community-built trading journal.',
  icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/favicon.ico', sizes: 'any' }], apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
  openGraph: { title: 'TradeLogView - Track All Trades', siteName: 'TradeLogView', description: 'Track all your trades, find your edge. A free, community-built trading journal.', type: 'website' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b7a62' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${interTight.variable} ${poppins.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
