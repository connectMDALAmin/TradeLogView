import type { Metadata } from 'next';
import SharePage from '@/components/sharepage';
export const metadata: Metadata = { title: 'Shared trading journal', robots: { index: false, follow: false }, alternates: { canonical: null } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <SharePage token={token} />;
}
