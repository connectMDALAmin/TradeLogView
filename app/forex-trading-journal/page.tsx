import type { Metadata } from 'next';
import { LandingPage } from '@/components/seopages';
import { landing } from '@/lib/landings';

const l = landing('forex-trading-journal')!;
export const metadata: Metadata = { title: { absolute: l.title }, description: l.desc, alternates: { canonical: '/forex-trading-journal' }, openGraph: { title: l.title, description: l.desc, url: '/forex-trading-journal', type: 'website' }, twitter: { title: l.title, description: l.desc } };
export default function Page() { return <LandingPage l={l} />; }
