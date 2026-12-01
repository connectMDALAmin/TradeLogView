'use client';
import { PublicShell } from './public';
import { useApp } from '@/lib/store';
export function Legal({ title, items }: { title: string; items: [string, string][] }) {
  const { config } = useApp(); const mail = config.cms.dev.email;
  return (<PublicShell><section className="band"><div className="wrap" style={{ maxWidth: 780 }}>
    <h1 style={{ marginBottom: 6 }}>{title}</h1><p className="mute small">Last updated: December 2026</p>
    {items.map(([h, p]) => <div key={h} style={{ marginTop: 22 }}><h3>{h}</h3><p style={{ whiteSpace: 'pre-line' }}>{p}</p></div>)}
    <p className="mute small" style={{ marginTop: 28 }}>Questions? Open a support ticket from your account{mail ? ` or email ${mail}` : ''}.</p>
  </div></section></PublicShell>);
}
