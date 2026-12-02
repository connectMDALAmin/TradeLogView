import type { Metadata } from 'next';
import AppShell from '@/components/appshell';

// The signed-in app is private: keep it out of search results.
export const metadata: Metadata = { title: 'App', robots: { index: false, follow: false }, alternates: { canonical: null } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
