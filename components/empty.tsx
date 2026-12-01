'use client';
import Link from 'next/link';
import { useApp } from '@/lib/store';
export function EmptyState() {
  const { tradesLoaded } = useApp();
  if (!tradesLoaded) return <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}><p className="mute">Loading your trades…</p></div>;
  return (<div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}><h2>No trades yet</h2><p className="mute">Import your broker’s order history to see your stats.</p><Link className="btn pri" href="/app/import">Import a CSV</Link></div>);
}
