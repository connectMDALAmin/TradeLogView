import type { Metadata } from 'next';
import { HolidaysPage } from '@/components/marketpages';
import { social } from '@/lib/seo';

const title = 'Forex Market Holidays 2027: Christmas & New Year Trading Hours';
const description = 'Is forex open on Christmas or New Year? Forex and gold holiday hours for 2026–27 and every 2027 bank holiday in New York, London and Tokyo, in your time zone.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/forex-market-holidays' }, ...social(title, description, '/forex-market-holidays') };
export default function Page() { return <HolidaysPage />; }
