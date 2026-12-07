'use client';

import * as React from 'react';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/state-panel';
import {
  createStoryAction,
  reactToStoryAction,
} from '@/modules/community/actions';
import type { StoryItem } from '@/modules/community/service';
import { submitContentReportAction } from '@/modules/reports/actions';

export function StoriesFeed({ stories }: { stories: StoryItem[] }) {
  const [caption, setCaption] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [feedback, setFeedback] = React.useState<string | null>(null);

  async function handlePublish(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setFeedback(null);
    const res = await createStoryAction({ caption });
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.message);
      return;
    }
    setCaption('');
    setFeedback('Story publicado (expira automaticamente em 24h).');
  }

  return (
    <div className="space-y-5">
      <form
        onSubmit={handlePublish}
        className="flex flex-col gap-2 rounded-[var(--radius-lg)] border border-border bg-surface p-4 sm:flex-row"
      >
        <label htmlFor="story-caption" className="sr-only">Compartilhar treino nos stories da assessoria</label>
        <input
          id="story-caption"
          required
          maxLength={280}
          placeholder="Compartilhe seu treino de hoje com a assessoria (24h)..."
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          className="h-10 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
        />
        <Button type="submit" size="md" disabled={busy}>
          Publicar story
        </Button>
      </form>

      {feedback ? (
        <p role="status" className="text-xs font-medium text-primary">
          {feedback}
        </p>
      ) : null}

      {stories.length === 0 ? (
        <EmptyState
          title="Nenhum story ativo nas últimas 24h"
          description="Os stories da sua assessoria expiram automaticamente após 24 horas."
        />
      ) : (
        <ul className="space-y-3">
          {stories.map((story) => (
            <li
              key={story.id}
              className="space-y-2 rounded-[var(--radius-lg)] border border-border bg-surface p-4 text-sm"
            >
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <strong className="text-foreground">{story.authorName}</strong>
                <span>Expira em 24h</span>
              </div>
              {story.caption ? <p>{story.caption}</p> : null}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => reactToStoryAction({ postId: story.id, reaction: 'clap' })}
                  >
                    Aplaudir ({story.reactionsCount})
                  </Button>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const res = await submitContentReportAction({
                      targetType: 'post',
                      targetId: story.id,
                      reason: 'Conteúdo impróprio reportado pela comunidade',
                    });
                    setFeedback(
                      res.ok
                        ? 'Denúncia enviada para revisão rápida da assessoria.'
                        : res.message,
                    );
                  }}
                  className="text-muted-foreground underline hover:text-destructive"
                >
                  Denunciar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
