import type { Metadata } from 'next';
import { ToolPage } from '@/components/seopages';
import { findTool } from '@/lib/tools';
import { social } from '@/lib/seo';

const t = findTool('forex-market-hours')!;
export const metadata: Metadata = { title: { absolute: t.title }, description: t.desc, alternates: { canonical: '/tools/forex-market-hours' }, ...social(t.title, t.desc, '/tools/forex-market-hours') };
export default function Page() { return <ToolPage t={t} />; }
