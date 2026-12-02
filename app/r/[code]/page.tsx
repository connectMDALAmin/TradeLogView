'use client';
import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { rememberRef } from '@/lib/referral';

/** Invite link: remembers the code, then opens sign-up. */
export default function RefLink() {
  const { code } = useParams<{ code: string }>(); const router = useRouter();
  useEffect(() => { if (code && /^[A-Za-z0-9-]{4,20}$/.test(code)) rememberRef(code); router.replace('/signup?ref=' + encodeURIComponent((code || '').toUpperCase())); }, [code, router]);
  return <p style={{ padding: 40, textAlign: 'center' }}>Opening your invite…</p>;
}
