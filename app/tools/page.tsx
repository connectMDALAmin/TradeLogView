import type { Metadata } from 'next';
import { ToolsIndex } from '@/components/seopages';
import { social } from '@/lib/seo';

const title = 'Free Trading Calculators – Position Size, Pip Value, Risk-Reward, Profit';
const description = 'Free trading calculators for forex, gold, indices and crypto: position size (lot size), pip value, risk-reward ratio and profit. No sign-up needed.';
export const metadata: Metadata = { title: { absolute: title }, description, alternates: { canonical: '/tools' }, ...social(title, description, '/tools') };
export default function Page() { return <ToolsIndex />; }
