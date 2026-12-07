'use client';

import { ErrorState } from '@/components/ui/state-panel';

export default function CoachError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState onRetry={reset} />;
}
