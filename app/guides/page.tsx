import type { Metadata } from 'next';
import { GuidesIndex } from '@/components/seopages';
import { social } from '@/lib/seo';

const title = 'Trading Journal Guides – Profit Factor, R-Multiple, MT5 Export';
const description = 'Free trader guides: keeping a trading journal, profit factor, R-multiples, drawdown, win rate vs risk-reward, mistakes and exporting MT4/MT5 history.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/guides' }, ...social(title, description, '/guides') };
export default function Page() { return <GuidesIndex />; }
