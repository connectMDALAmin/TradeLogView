'use client';
import { useRouter } from 'next/navigation';
import { useApp } from '@/lib/store';
import { Calendar } from '@/components/ui';
import { EmptyState } from '@/components/empty';
export default function CalendarPage() {
  const { trades, visible, journal } = useApp(); const router = useRouter();
  if (!trades.length) return <EmptyState />;
  return (<div className="card"><Calendar trades={visible} journal={journal} onDay={(d) => router.push('/app/journal?d=' + d)} />
    <p className="mute small" style={{ margin: '12px 0 0' }}>Click a day to open its journal entry.</p></div>);
}
