import type { Metadata } from 'next';
import { HolidaysPage } from '@/components/marketpages';
import { social } from '@/lib/seo';

const title = 'Forex Market Holidays 2027: Bank Holiday Trading Hours Calendar';
const description = 'Is forex open on bank holidays? Every 2027 holiday in New York, London and Tokyo and how it affects forex and gold, plus Christmas 2027 and New Year 2028 dates.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/forex-market-holidays' }, ...social(title, description, '/forex-market-holidays') };
export default function Page() { return <HolidaysPage />; }
