'use client';
import { I18nProvider } from '@/lib/i18n';
import { AppProvider } from '@/lib/store';
import { ToastProvider } from '@/components/ui';
import { installErrorHandlers } from '@/lib/errors';

if (typeof window !== 'undefined') installErrorHandlers();

export default function Providers({ children }: { children: React.ReactNode }) {
  return (<I18nProvider><ToastProvider><AppProvider>{children}</AppProvider></ToastProvider></I18nProvider>);
}
