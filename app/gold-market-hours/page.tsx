import type { Metadata } from 'next';
import { GoldHoursPage } from '@/components/marketpages';
import { social } from '@/lib/seo';

const title = 'Gold Market Hours: XAUUSD Trading Hours in Your Time Zone';
const description = 'Is the gold market open now? XAUUSD trading hours live in your time zone: Sunday open, daily break, Friday close and the best hours to trade gold.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/gold-market-hours' }, ...social(title, description, '/gold-market-hours') };
export default function Page() { return <GoldHoursPage />; }
