import type { Metadata } from 'next';
import { AdminShell } from '@/components/admin/shell';

// The admin panel is private and separate from the trading app.
export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false }, alternates: { canonical: null } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminShell>{children}</AdminShell>;
}
