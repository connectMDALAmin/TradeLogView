import type { Metadata } from 'next';
import { Suspense } from 'react';
import { AuthAction } from '@/components/authaction';
export const metadata: Metadata = { title: 'Account – TradeLogView', robots: { index: false, follow: false } };
export default function Page() { return <Suspense><AuthAction /></Suspense>; }
