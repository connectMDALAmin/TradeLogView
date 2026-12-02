import type { Metadata } from 'next';
import { GuidesIndex } from '@/components/seopages';
import { social } from '@/lib/seo';

const title = 'Trading Journal Guides – Profit Factor, R-Multiple, MT5 Export and More';
const description = 'Free guides for traders: how to keep a trading journal, profit factor and R-multiples explained, win rate vs risk-reward, common mistakes and how to export MT5/MT4 history.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/guides' }, ...social(title, description, '/guides') };
export default function Page() { return <GuidesIndex />; }
