import type { Metadata } from 'next';
import { LandingPage } from '@/components/seopages';
import { landing } from '@/lib/landings';
import { social } from '@/lib/seo';

const l = landing('tradezella-alternative')!;
export const metadata: Metadata = { title: { absolute: l.title }, description: l.desc, alternates: { canonical: '/tradezella-alternative' }, ...social(l.title, l.desc, '/tradezella-alternative') };
export default function Page() { return <LandingPage l={l} />; }
