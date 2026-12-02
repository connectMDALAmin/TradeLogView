import type { Metadata } from 'next';
import Link from 'next/link';
import { PublicShell } from '@/components/public';

export const metadata: Metadata = { title: 'Page not found', robots: { index: false }, alternates: { canonical: null } };
export default function NotFound() {
  return (<PublicShell><section className="band"><div className="wrap seo" style={{ textAlign: 'center' }}>
    <h1>Page not found</h1>
    <p className="seolead">The page you’re looking for doesn’t exist or has moved.</p>
    <div className="seoctab" style={{ justifyContent: 'center' }}><Link className="btn pri lg" href="/">Go to home</Link><Link className="btn lg" href="/guides">Read the guides</Link></div>
  </div></section></PublicShell>);
}
