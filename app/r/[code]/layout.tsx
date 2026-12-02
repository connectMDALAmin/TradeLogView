import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'You’re invited to TradeLogView', robots: { index: false, follow: true } };
export default function L({ children }: { children: React.ReactNode }) { return children; }
