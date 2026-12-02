'use client';
import { ErrorScreen } from '@/components/errorpage';
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <ErrorScreen error={error} reset={reset} where="page" />;
}
