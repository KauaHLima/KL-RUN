import { EmptyState } from '@/components/ui/state-panel';

export function PlaceholderPage({
  title,
  emptyTitle,
  emptyDescription,
}: {
  title: string;
  emptyTitle: string;
  emptyDescription: string;
}) {
  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">{title}</h1>
      </header>
      <EmptyState title={emptyTitle} description={emptyDescription} />
    </div>
  );
}
