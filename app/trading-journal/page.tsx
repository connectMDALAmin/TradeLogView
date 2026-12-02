import type { Metadata } from 'next';
import { LandingPage } from '@/components/seopages';
import { landing } from '@/lib/landings';

const l = landing('trading-journal')!;
export const metadata: Metadata = { title: { absolute: l.title }, description: l.desc, alternates: { canonical: '/trading-journal' }, openGraph: { title: l.title, description: l.desc, url: '/trading-journal', type: 'website' }, twitter: { title: l.title, description: l.desc } };
export default function Page() { return <LandingPage l={l} />; }
