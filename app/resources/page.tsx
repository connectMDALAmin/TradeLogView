import type { Metadata } from 'next';
import { ResourcesPage } from '@/components/seopages';
import { social } from '@/lib/seo';

const title = 'Trader’s Toolkit – Free Trading Calculators and Templates';
const description = 'Free trader’s toolkit: 11 trading calculators, a journal template for Excel, Google Sheets and Notion, daily checklists, starter trading rules and guides.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/resources' }, ...social(title, description, '/resources') };
export default function Page() { return <ResourcesPage />; }
