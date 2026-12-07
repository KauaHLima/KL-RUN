'use client';

import { ErrorState } from '@/components/ui/state-panel';

export default function AthleteError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState onRetry={reset} />;
}
