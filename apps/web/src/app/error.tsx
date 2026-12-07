'use client';

import { ErrorState } from '@/components/ui/state-panel';

export default function AppErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center px-4">
      <div className="w-full">
        <ErrorState onRetry={reset} />
      </div>
    </main>
  );
}
