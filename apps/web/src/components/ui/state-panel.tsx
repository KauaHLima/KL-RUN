import * as React from 'react';
import messages from '@/messages/pt-BR.json';
import { Button } from '@/components/ui/button';

export function LoadingState({ label = messages.common.loading }: { label?: string }) {
  return (
    <section
      role="status"
      aria-live="polite"
      className="rounded-[var(--radius-lg)] border border-border bg-surface p-5"
    >
      <div className="space-y-3 animate-pulse">
        <div className="h-4 w-1/3 rounded bg-surface-muted" />
        <div className="h-3 w-2/3 rounded bg-surface-muted" />
        <div className="h-3 w-1/2 rounded bg-surface-muted" />
      </div>
      <p className="mt-4 text-xs text-muted-foreground">{label}</p>
    </section>
  );
}

export function EmptyState({
  title = messages.common.emptyTitle,
  description = messages.common.emptyDescription,
  action,
}: {
  title?: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <section className="rounded-[var(--radius-lg)] border border-dashed border-border bg-surface p-6">
      <h2 className="text-base font-semibold text-foreground">{title}</h2>
      <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{description}</p>
      {action ? <div className="mt-4">{action}</div> : null}
    </section>
  );
}

export function ErrorState({
  title = messages.common.errorTitle,
  description = messages.common.errorDescription,
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <section
      role="alert"
      className="rounded-[var(--radius-lg)] border border-destructive/40 bg-surface p-6"
    >
      <h2 className="text-base font-semibold text-destructive">{title}</h2>
      <p className="mt-1.5 max-w-prose text-sm text-muted-foreground">{description}</p>
      {onRetry ? (
        <div className="mt-4">
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            {messages.common.retry}
          </Button>
        </div>
      ) : null}
    </section>
  );
}
