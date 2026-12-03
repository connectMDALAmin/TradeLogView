'use client';
import { I18nProvider } from '@/lib/i18n';
import { AppProvider } from '@/lib/store';
import { ToastProvider } from '@/components/ui';
import { installErrorHandlers } from '@/lib/errors';
import { VisitTracker } from '@/components/visittracker';
import { CornerPopup } from '@/components/cornerpopup';
import { CookieBanner } from '@/components/cookiebanner';

if (typeof window !== 'undefined') installErrorHandlers();

export default function Providers({ children }: { children: React.ReactNode }) {
  return (<I18nProvider><ToastProvider><AppProvider><VisitTracker />{children}<CornerPopup /><CookieBanner /></AppProvider></ToastProvider></I18nProvider>);
}
