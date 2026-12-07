'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import {
  markFeedbackAsReadAction,
  replyToFeedbackAction,
} from '@/modules/feedbacks/actions';
import type { CoachPendingFeedbackItem } from '@/modules/feedbacks/service';

export function CoachFeedbacksQueue({
  items,
}: {
  items: CoachPendingFeedbackItem[];
}) {
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Sem feedbacks pendentes"
        description="Relatos pós-treino dos atletas com consentimento ativo aparecerão aqui."
      />
    );
  }

  async function handleReply(feedbackId: string) {
    const body = drafts[feedbackId]?.trim();
    if (!body) return;
    setBusyId(feedbackId);
    setFeedback(null);
    const res = await replyToFeedbackAction({ feedbackId, body });
    setBusyId(null);
    setFeedback(res.ok ? 'Resposta enviada e feedback marcado como lido.' : res.message);
  }

  async function handleMarkRead(feedbackId: string) {
    setBusyId(feedbackId);
    const res = await markFeedbackAsReadAction({ feedbackId });
    setBusyId(null);
    setFeedback(res.ok ? 'Feedback marcado como lido.' : res.message);
  }

  return (
    <div className="space-y-4">
      {feedback ? (
        <p role="status" className="text-sm font-medium text-primary">
          {feedback}
        </p>
      ) : null}

      <ul className="space-y-4">
        {items.map((item) => (
          <li
            key={item.id}
            className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold text-foreground">{item.athleteName}</p>
                <p className="text-xs text-muted-foreground">{item.workoutTitle}</p>
              </div>
              <div className="flex gap-2 tabular-nums text-xs">
                <span className="rounded-full border border-border px-2.5 py-0.5">
                  Sensação {item.feeling}/6
                </span>
                {item.rpe !== null ? (
                  <span className="rounded-full border border-border px-2.5 py-0.5">
                    RPE {item.rpe}/10
                  </span>
                ) : null}
              </div>
            </div>

            {item.note ? <p className="text-sm text-foreground">{item.note}</p> : null}

            <div className="flex flex-col gap-2 sm:flex-row">
              <label htmlFor={`reply-${item.id}`} className="sr-only">
                Responder feedback
              </label>
              <input
                id={`reply-${item.id}`}
                type="text"
                placeholder="Escreva sua resposta ao atleta..."
                value={drafts[item.id] ?? ''}
                onChange={(e) =>
                  setDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                }
                className="h-10 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
              <Button
                type="button"
                size="sm"
                disabled={busyId === item.id}
                onClick={() => handleReply(item.id)}
              >
                Responder
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busyId === item.id}
                onClick={() => handleMarkRead(item.id)}
              >
                Marcar lido
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
