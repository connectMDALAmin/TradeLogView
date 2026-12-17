import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HoursPlacePage } from '@/components/seopages';
import { PLACES, findPlace } from '@/lib/places';
import { social } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() { return PLACES.map((p) => ({ place: p.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ place: string }> }): Promise<Metadata> {
  const pl = findPlace((await params).place); if (!pl) return {};
  const c = pl.country.replace(/^the /, '').replace(/^./, (x) => x.toUpperCase()), path = `/tools/forex-market-hours/${pl.slug}`;
  const title = `Forex Market Hours in ${c}: London & New York Session Times`;
  const desc = `Forex and gold market hours in ${c}, live in ${pl.city} time: London, New York, Tokyo and Sydney session times, the best overlap to trade and when the market opens and closes.`;
  return { title: { absolute: title }, description: desc, alternates: { canonical: path }, ...social(title, desc, path) };
}

export default async function Page({ params }: { params: Promise<{ place: string }> }) {
  const pl = findPlace((await params).place); if (!pl) notFound();
  return <HoursPlacePage pl={pl} />;
}
