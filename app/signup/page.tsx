import type { Metadata } from 'next';
import AuthForm from '@/components/auth';
import { social } from '@/lib/seo';
const title = 'Sign up – Start Your Trading Journal (7-Day Free Trial)';
const description = 'Create your TradeLogView account with Google or email. Import your broker or MT4/MT5 history and start journaling in minutes. 7-day free trial, no card needed.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/signup' }, ...social(title, description, '/signup') };
export default function Page() { return <AuthForm mode="signup" />; }
