import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { HoursPlacePage } from '@/components/seopages';
import { PLACES, findPlace, placeShort } from '@/lib/places';
import { social } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() { return PLACES.map((p) => ({ place: p.slug })); }

export async function generateMetadata({ params }: { params: Promise<{ place: string }> }): Promise<Metadata> {
  const pl = findPlace((await params).place); if (!pl) return {};
  const c = placeShort(pl), path = `/tools/forex-market-hours/${pl.slug}`;
  const title = pl.title || `Forex Market Hours in ${c}: London & New York Session Times`;
  const desc = pl.desc || `Forex and gold market hours in ${c}, live in ${pl.city} time: London, New York, Tokyo and Sydney sessions and the best hours to trade.`;
  return { title: { absolute: title }, description: desc, alternates: { canonical: path, ...(pl.idPage ? { languages: { en: path, id: pl.idPage, 'x-default': path } } : {}) }, ...social(title, desc, path) };
}

export default async function Page({ params }: { params: Promise<{ place: string }> }) {
  const pl = findPlace((await params).place); if (!pl) notFound();
  return <HoursPlacePage pl={pl} />;
}
