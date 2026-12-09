import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ToolPage } from '@/components/seopages';
import { TOOLS, findTool } from '@/lib/tools';
import { social } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() { return TOOLS.filter((t) => t.slug !== 'forex-market-hours').map((t) => ({ slug: t.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = findTool((await params).slug); if (!t) return {};
  const path = '/tools/' + t.slug;
  return { title: { absolute: t.title }, description: t.desc, alternates: { canonical: path }, ...social(t.title, t.desc, path) };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const t = findTool((await params).slug); if (!t) notFound();
  return <ToolPage t={t} />;
}
