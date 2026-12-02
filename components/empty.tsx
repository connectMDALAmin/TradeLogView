'use client';
import Link from 'next/link';
import { useApp } from '@/lib/store';
import { GetStarted } from '@/components/guide';
import { CreateFirstAccount } from '@/components/acct';
export function EmptyState() {
  const { tradesLoaded, profile, demo } = useApp();
  if (!tradesLoaded) return <div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}><p className="mute">Loading your trades…</p></div>;
  if (!demo && profile && !(profile.accounts || []).length) return (<><CreateFirstAccount /><GetStarted force /></>);
  return (<><GetStarted force /><div className="card" style={{ textAlign: 'center', padding: '48px 20px' }}><h2>No trades yet</h2><p className="mute">Import your broker’s order history to see your stats.</p><div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}><Link className="btn pri" href="/app/import">Import a CSV</Link><Link className="btn" href="/app/help">How it works</Link></div></div></>);
}
