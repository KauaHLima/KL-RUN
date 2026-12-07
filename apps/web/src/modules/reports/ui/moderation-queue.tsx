'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import { resolveContentReportAction } from '@/modules/reports/actions';
import type { ContentReportItem } from '@/modules/reports/service';

export function ModerationQueue({ items }: { items: ContentReportItem[] }) {
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nenhuma denúncia em aberto"
        description="Qualquer relato enviado pelo canal de denúncia aparecerá aqui para ação rápida."
      />
    );
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <p role="status" className="text-sm font-medium text-primary">
          {feedback}
        </p>
      ) : null}
      <ul className="space-y-3">
        {items.map((r) => (
          <li key={r.id} className="space-y-2 rounded-[var(--radius-lg)] border border-border bg-surface p-4 text-sm">
            <p className="text-xs text-muted-foreground tabular-nums">
              {r.targetType} • {r.createdAt.slice(0, 10)}
            </p>
            <p className="font-medium">{r.reason}</p>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={busyId === r.id}
                onClick={async () => {
                  setBusyId(r.id);
                  const res = await resolveContentReportAction({
                    reportId: r.id,
                    resolution: 'resolved',
                  });
                  setBusyId(null);
                  setFeedback(res.ok ? 'Denúncia resolvida.' : res.message);
                }}
              >
                Resolver e remover
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busyId === r.id}
                onClick={async () => {
                  setBusyId(r.id);
                  const res = await resolveContentReportAction({
                    reportId: r.id,
                    resolution: 'dismissed',
                  });
                  setBusyId(null);
                  setFeedback(res.ok ? 'Denúncia arquivada.' : res.message);
                }}
              >
                Arquivar
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
