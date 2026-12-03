import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ComparePage } from '@/components/seopages';
import { COMPARES, findCompare } from '@/lib/compare';
import { social } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() { return COMPARES.map((c) => ({ slug: c.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const c = findCompare((await params).slug); if (!c) return {};
  const path = '/compare/' + c.slug;
  return { title: { absolute: c.title }, description: c.desc, alternates: { canonical: path }, ...social(c.title, c.desc, path) };
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const c = findCompare((await params).slug); if (!c) notFound();
  return <ComparePage c={c} />;
}
