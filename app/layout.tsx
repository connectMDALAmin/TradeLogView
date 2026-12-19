import type { Metadata, Viewport } from 'next';
import { Inter, Inter_Tight, Poppins } from 'next/font/google';
import './globals.css';
import Providers from './providers';
import { THEME_SCRIPT } from '@/components/theme';
import { CONSENT_SCRIPT } from '@/lib/consent';
import { BRAND, DEFAULT_DESC, DEFAULT_TITLE, SITE_URL, ld, orgLd, siteLd } from '@/lib/seo';

const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const poppins = Poppins({ subsets: ['latin'], weight: ['700'], variable: '--font-brand', display: 'swap' });
const interTight = Inter_Tight({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-tight', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: DEFAULT_TITLE, template: '%s | TradeLogView' },
  applicationName: BRAND,
  description: DEFAULT_DESC,
  keywords: ['trading journal', 'forex trading journal', 'MT5 trading journal', 'MT4 trading journal', 'trade journal app', 'TradeZella alternative', 'trading performance analytics', 'profit factor', 'R-multiple', 'Exness trading journal'],
  alternates: { canonical: '/' },
  // Google Search shows a favicon that is square and a multiple of 48px; give it PNGs as well as the ICO and SVG.
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: '48x48' },
      { url: '/icon-48.png', type: 'image/png', sizes: '48x48' },
      { url: '/icon-96.png', type: 'image/png', sizes: '96x96' },
      { url: '/icon-144.png', type: 'image/png', sizes: '144x144' },
      { url: '/icon-192.png', type: 'image/png', sizes: '192x192' },
      { url: '/icon.svg', type: 'image/svg+xml' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.webmanifest',
  openGraph: { title: DEFAULT_TITLE, siteName: BRAND, description: DEFAULT_DESC, type: 'website', url: '/', locale: 'en_US' },
  twitter: { card: 'summary_large_image', title: DEFAULT_TITLE, description: DEFAULT_DESC },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  verification: {
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: {
      // Pinterest website claim for pinterest.com/tradelogview
      'p:domain_verify': '988fb4a892bf47d4f1a2410f5c3ccef3',
      ...(process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : {}),
    },
  },
  category: 'finance',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0b7a62' };

// Registers the service worker that makes TradeLogView installable as an app (Windows, Android, Chrome).
const SW_SCRIPT = "if('serviceWorker' in navigator)addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){})})";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${interTight.variable} ${poppins.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /><script dangerouslySetInnerHTML={{ __html: CONSENT_SCRIPT }} /><script type="application/ld+json" dangerouslySetInnerHTML={ld([orgLd, siteLd])} /><script dangerouslySetInnerHTML={{ __html: SW_SCRIPT }} /></head>
      <body><Providers>{children}</Providers></body>
    </html>
  );
}
