import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { GuidePage } from '@/components/seopages';
import { GUIDES, guide } from '@/lib/guides';

export const dynamicParams = false;
export function generateStaticParams() { return GUIDES.map((g) => ({ slug: g.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const g = guide((await params).slug); if (!g) return {};
  return { title: { absolute: g.title }, description: g.desc, alternates: { canonical: '/guides/' + g.slug }, openGraph: { title: g.title, description: g.desc, url: '/guides/' + g.slug, type: 'article', publishedTime: g.date }, twitter: { title: g.title, description: g.desc } };
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const g = guide((await params).slug); if (!g) notFound();
  return <GuidePage g={g} />;
}
