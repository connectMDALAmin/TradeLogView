import type { Metadata } from 'next';
import { LandingPage } from '@/components/seopages';
import { landing } from '@/lib/landings';
import { social } from '@/lib/seo';

const l = landing('trading-performance-tracker')!;
export const metadata: Metadata = { title: { absolute: l.title }, description: l.desc, alternates: { canonical: '/trading-performance-tracker' }, ...social(l.title, l.desc, '/trading-performance-tracker') };
export default function Page() { return <LandingPage l={l} />; }
