'use client';
import { useEffect } from 'react';
import { reportError } from '@/lib/errors';
/* Last-resort screen when even the root layout fails. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { reportError(error, 'root'); }, [error]);
  return (<html lang="en"><body style={{ fontFamily: 'system-ui, sans-serif', textAlign: 'center', padding: '80px 20px' }}>
    <h2>Something went wrong</h2><p>TradeLogView hit an error. Your data is safe.</p>
    <button onClick={() => reset()} style={{ padding: '10px 18px', borderRadius: 10, border: 0, background: '#00594c', color: '#fff', fontWeight: 600 }}>Try again</button>
  </body></html>);
}
