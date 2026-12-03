import type { Metadata } from 'next';
import { CompareIndex } from '@/components/seopages';
import { social } from '@/lib/seo';

const title = 'Trading Journal Comparisons – TradeZella, Tradervue, Edgewonk, TraderSync';
const description = 'Side-by-side comparisons of popular trading journals by price, free plan, broker sync, trade replay and AI, using each company’s own pricing page.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/compare' }, ...social(title, description, '/compare') };
export default function Page() { return <CompareIndex />; }
