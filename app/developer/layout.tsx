import type { Metadata } from 'next';
import { social } from '@/lib/seo';
const title = 'Contribute to TradeLogView – Open Community Trading Journal';
const description = 'TradeLogView is built in the open on GitHub. Contribute features, fixes or translations and get lifetime access and public credit.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/developer' }, ...social(title, description, '/developer') };
export default function L({ children }: { children: React.ReactNode }) { return children; }
