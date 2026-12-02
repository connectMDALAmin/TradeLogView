'use client';
import { useEffect } from 'react';
import { reportError } from '@/lib/errors';
import { CONTACT_EMAIL } from '@/lib/plans';

/* Friendly screen shown when a page crashes. The error is reported to Admin → Errors. */
export function ErrorScreen({ error, reset, where }: { error: Error & { digest?: string }; reset: () => void; where: string }) {
  useEffect(() => { reportError(error, where); }, [error, where]);
  return (
    <div className="card" style={{ maxWidth: 520, margin: '60px auto', textAlign: 'center', padding: '36px 24px' }}>
      <h2 style={{ marginBottom: 8 }}>Something went wrong</h2>
      <p className="mute" style={{ marginTop: 0 }}>This page hit an error. We were notified automatically. Your data is safe.</p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button className="btn pri" onClick={() => reset()}>Try again</button>
        <a className="btn" href="/app">Go to dashboard</a>
      </div>
      <p className="mute small" style={{ marginBottom: 0 }}>Still broken? Email {CONTACT_EMAIL}{error.digest ? ` with code ${error.digest}` : ''}.</p>
    </div>
  );
}
