'use client';

import * as React from 'react';
import Link from 'next/link';
import { AlertTriangle, Heart, MessageCircle, Plus, Send, Share2, Trash2 } from 'lucide-react';
import { KloopCopilotDrawer } from '@/components/KloopCopilotDrawer';
import { StoryShareModal } from '@/components/StoryShareModal';
import { calculatePaceSecPerKm, formatPaceSecPerKm } from '@/domain/shared/units';
import type { StoryCardInput } from '@/lib/storyCardGenerator';
import {
  addFeedCommentAction,
  deleteFeedCommentAction,
  deleteFeedPostAction,
  replyToFeedPostAction,
  toggleFeedLikeAction,
} from '@/modules/feed/actions';
import type { FeedPostItem } from '@/modules/feed/service';

interface RawFeedLeaf {
  kind?: string;
  distance_m?: number;
  duration_s?: number;
  zone?: number;
}

interface RawFeedStep extends RawFeedLeaf {
  times?: number;
  steps?: RawFeedLeaf[];
}

const FEED_ZONE_COLORS: Record<number, string> = {
  1: '#60A5FA',
  2: '#34D399',
  3: '#FBBF24',
  4: '#F97316',
  5: '#EF4444',
};

const FEED_ZONE_HEIGHTS: Record<number, number> = {
  1: 36,
  2: 52,
  3: 68,
  4: 86,
  5: 100,
};

function shortMeasure(step: RawFeedLeaf): string {
  if (step.distance_m && step.distance_m > 0) {
    if (step.distance_m >= 1000) {
      const km = step.distance_m / 1000;
      return `${Number.isInteger(km) ? km : km.toFixed(1).replace('.', ',')}km`;
    }
    return `${step.distance_m}m`;
  }
  if (step.duration_s && step.duration_s > 0) {
    const m = Math.floor(step.duration_s / 60);
    const s = step.duration_s % 60;
    return s === 0 ? `${m}min` : `${m}:${String(s).padStart(2, '0')}`;
  }
  return '';
}

function shortKind(kind?: string): string {
  if (kind === 'warmup') return 'Aq';
  if (kind === 'recovery') return 'rec';
  if (kind === 'cooldown') return 'Desaq';
  return '';
}

function summarizeFeedSteps(rawSteps: unknown[]): {
  bars: Array<{ weight: number; zone: number }>;
  text: string;
} {
  const steps = rawSteps as RawFeedStep[];
  const bars: Array<{ weight: number; zone: number }> = [];
  const tokens: string[] = [];

  for (const s of steps) {
    if (s.kind === 'repeat' && Array.isArray(s.steps)) {
      const times = Math.max(1, Number(s.times ?? 1));
      const loops = Math.min(times, 10);
      for (let i = 0; i < loops; i += 1) {
        for (const inner of s.steps) {
          bars.push({
            weight: Math.max(200, inner.distance_m ?? (inner.duration_s ?? 60) * 3),
            zone: Number(inner.zone ?? 4),
          });
        }
      }
      const innerText = s.steps
        .map((inner) => `${shortMeasure(inner)} ${shortKind(inner.kind)}`.trim())
        .filter(Boolean)
        .join(' + ');
      if (innerText) tokens.push(`${times}× (${innerText})`);
    } else {
      bars.push({
        weight: Math.max(200, s.distance_m ?? (s.duration_s ?? 60) * 3),
        zone: Number(s.zone ?? 2),
      });
      const chunk = `${shortMeasure(s)} ${shortKind(s.kind)}`.trim();
      if (chunk) tokens.push(chunk);
    }
  }

  return { bars, text: tokens.join(' • ') };
}

function formatDurationHms(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatRelativePtBr(iso: string, nowMs: number): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return iso.slice(0, 10);
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60_000));
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `há ${diffDays} d`;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(ts));
}

export function TeamFeed({
  currentUserId,
  currentUserName = 'Você',
  currentRole,
  initialPosts,
}: {
  currentUserId: string;
  currentUserName?: string;
  currentRole: string;
  initialPosts: FeedPostItem[];
}) {
  const [posts, setPosts] = React.useState<FeedPostItem[]>(initialPosts);
  const [nowMs] = React.useState(() => Date.now());
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = React.useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = React.useState<string | null>(null);
  const [openComments, setOpenComments] = React.useState<Record<string, boolean>>({});
  const [commentDrafts, setCommentDrafts] = React.useState<Record<string, string>>({});
  const [commentingId, setCommentingId] = React.useState<string | null>(null);
  const [storyInput, setStoryInput] = React.useState<StoryCardInput | null>(null);
  const isCoach = currentRole === 'coach' || currentRole === 'owner';

  async function handleAddComment(postId: string) {
    const text = (commentDrafts[postId] ?? '').trim();
    if (!text) return;
    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      postId,
      userId: currentUserId,
      authorName: currentUserName,
      content: text,
      createdAt: new Date().toISOString(),
    };

    setCommentDrafts((prev) => ({ ...prev, [postId]: '' }));
    setCommentingId(postId);
    setPosts((prev) =>
      prev.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, optimistic] } : p)),
    );

    const res = await addFeedCommentAction({ postId, content: text });
    setCommentingId(null);
    if (res.ok && res.data) {
      const saved = res.data;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: p.comments.map((c) =>
                  c.id === tempId ? { ...c, id: saved.id, createdAt: saved.createdAt } : c,
                ),
              }
            : p,
        ),
      );
    } else {
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? { ...p, comments: p.comments.filter((c) => c.id !== tempId) }
            : p,
        ),
      );
      setCommentDrafts((prev) => ({ ...prev, [postId]: text }));
    }
  }

  async function handleDeleteComment(postId: string, commentId: string) {
    let removed: FeedPostItem['comments'][number] | undefined;
    setPosts((prev) =>
      prev.map((p) => {
        if (p.id !== postId) return p;
        removed = p.comments.find((c) => c.id === commentId);
        return { ...p, comments: p.comments.filter((c) => c.id !== commentId) };
      }),
    );
    const res = await deleteFeedCommentAction(commentId);
    if (!res.ok && removed) {
      const restore = removed;
      setPosts((prev) =>
        prev.map((p) => (p.id === postId ? { ...p, comments: [...p.comments, restore] } : p)),
      );
    }
  }

  function handleOpenStoryModal(post: FeedPostItem, paceLabel: string) {
    const summary =
      post.steps && post.steps.length > 0 ? summarizeFeedSteps(post.steps) : null;
    setStoryInput({
      athleteName: post.athleteName,
      performedAt: post.performedAt,
      caption: post.caption,
      photoUrl: post.photoUrl,
      distanceM: post.distanceM,
      durationS: post.durationS,
      paceLabel,
      rpe: post.rpe,
      stepsBars: summary?.bars,
      stepsSummary: summary?.text ?? null,
      routePoints: post.routePoints,
    });
  }

  async function handleCoachReply(postId: string) {
    const text = (replyDrafts[postId] ?? '').trim();
    if (!text) return;
    setReplyingId(postId);
    const res = await replyToFeedPostAction({ postId, feedback: text });
    setReplyingId(null);
    if (res.ok && res.data) {
      const { coachFeedback, coachFeedbackAt } = res.data;
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId ? { ...p, coachFeedback, coachFeedbackAt } : p,
        ),
      );
      setReplyDrafts((prev) => ({ ...prev, [postId]: '' }));
    }
  }

  async function handleToggleLike(postId: string) {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likesCount: p.likedByMe ? Math.max(0, p.likesCount - 1) : p.likesCount + 1,
            }
          : p,
      ),
    );

    const res = await toggleFeedLikeAction(postId);
    if (!res.ok) {
      // Reverte em caso de falha
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                likedByMe: !p.likedByMe,
                likesCount: p.likedByMe ? Math.max(0, p.likesCount - 1) : p.likesCount + 1,
              }
            : p,
        ),
      );
    }
  }

  async function handleDelete(postId: string) {
    setDeletingId(postId);
    const res = await deleteFeedPostAction(postId);
    setDeletingId(null);
    if (res.ok) {
      setPosts((prev) => prev.filter((p) => p.id !== postId));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Feed da Equipe</h1>
          <p className="text-xs text-muted-foreground">Treinos compartilhados pela assessoria</p>
        </div>
        {currentRole === 'athlete' ? (
          <div className="flex flex-wrap items-center gap-2">
            <KloopCopilotDrawer
              athleteId={currentUserId}
              athleteName={currentUserName}
              role="athlete"
            />
            <Link
              href="/registrar"
              prefetch={true}
              className="inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-accent px-3.5 text-xs font-bold text-accent-foreground transition-opacity hover:opacity-90"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Registrar corrida</span>
            </Link>
          </div>
        ) : null}
      </header>

      {posts.length === 0 ? (
        <div className="py-14 text-center">
          <p className="text-sm font-semibold text-foreground">Nenhum treino publicado ainda</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Assim que os atletas compartilharem seus treinos, eles aparecerão aqui.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {posts.map((post) => {
            const pace = calculatePaceSecPerKm(post.distanceM, post.durationS);
            return (
              <li key={post.id} className="space-y-4 py-6 first:pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <p className="font-display text-sm font-bold text-foreground">
                      {post.athleteName}
                    </p>
                    {post.rpe !== null ? (
                      <span className="rounded border border-border px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-muted-foreground">
                        PSE {post.rpe}/10
                      </span>
                    ) : null}
                  </div>
                  <time className="tabular-nums text-xs text-muted-foreground">
                    {formatRelativePtBr(post.createdAt, nowMs)}
                  </time>
                </div>

                {post.hasPain ? (
                  <div className="flex items-start gap-2 rounded-[var(--radius-sm)] border border-[#F97316]/35 bg-[#F97316]/10 px-2.5 py-1.5 text-xs text-[#F97316]">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <p>
                      <span className="font-semibold">Alerta de dor/desconforto</span>
                      {post.painNotes ? ` · ${post.painNotes}` : ''}
                    </p>
                  </div>
                ) : null}

                {post.caption ? (
                  <p className="text-sm leading-relaxed text-foreground/90">{post.caption}</p>
                ) : null}

                <div className="grid grid-cols-3 divide-x divide-border border-y border-border py-3">
                  <div className="pr-3">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Distância
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-foreground">
                      {(post.distanceM / 1000).toFixed(2).replace('.', ',')} km
                    </p>
                  </div>
                  <div className="px-3">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Tempo
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-foreground">
                      {formatDurationHms(post.durationS)}
                    </p>
                  </div>
                  <div className="pl-3">
                    <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Ritmo
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold tabular-nums text-foreground">
                      {pace ? formatPaceSecPerKm(pace) : '--:--/km'}
                    </p>
                  </div>
                </div>

                {post.steps && post.steps.length > 0
                  ? (() => {
                      const summary = summarizeFeedSteps(post.steps);
                      const totalW = summary.bars.reduce((a, b) => a + b.weight, 0) || 1;
                      return (
                        <div className="space-y-1.5">
                          <div className="flex h-6 w-full items-end gap-0.5 rounded-[var(--radius-sm)] bg-surface-muted/40 p-0.5">
                            {summary.bars.map((b, i) => (
                              <div
                                key={i}
                                className="rounded-t-[1px]"
                                style={{
                                  width: `${Math.max(2, (b.weight / totalW) * 100)}%`,
                                  height: `${FEED_ZONE_HEIGHTS[b.zone] ?? 45}%`,
                                  backgroundColor: FEED_ZONE_COLORS[b.zone] ?? '#60A5FA',
                                }}
                              />
                            ))}
                          </div>
                          {summary.text ? (
                            <p className="tabular-nums text-xs text-muted-foreground">
                              {summary.text}
                            </p>
                          ) : null}
                        </div>
                      );
                    })()
                  : null}

                {post.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={post.photoUrl}
                    alt={`Foto do treino de ${post.athleteName}`}
                    className="max-h-[420px] w-full rounded-xl object-cover"
                  />
                ) : null}

                {post.coachFeedback ? (
                  <div className="border-l-2 border-white/40 pl-3 text-xs">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Feedback do treinador
                    </p>
                    <p className="mt-0.5 leading-relaxed text-foreground/90">
                      {post.coachFeedback}
                    </p>
                  </div>
                ) : null}

                {isCoach ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleCoachReply(post.id);
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      maxLength={600}
                      placeholder={
                        post.coachFeedback
                          ? 'Atualizar feedback do treinador...'
                          : 'Responder feedback do treinador...'
                      }
                      value={replyDrafts[post.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                      }
                      className="h-8 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground"
                    />
                    <button
                      type="submit"
                      disabled={replyingId === post.id || !(replyDrafts[post.id] ?? '').trim()}
                      className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface px-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted disabled:opacity-40"
                    >
                      <Send className="h-3 w-3" aria-hidden="true" />
                      <span>Enviar</span>
                    </button>
                  </form>
                ) : null}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleToggleLike(post.id)}
                      aria-pressed={post.likedByMe}
                      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        post.likedByMe
                          ? 'text-primary'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <Heart
                        className={`h-4 w-4 ${post.likedByMe ? 'fill-current' : ''}`}
                        aria-hidden="true"
                      />
                      <span className="tabular-nums">{post.likesCount}</span>
                      <span>kudos</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        setOpenComments((prev) => ({ ...prev, [post.id]: !prev[post.id] }))
                      }
                      aria-expanded={Boolean(openComments[post.id])}
                      className={`inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                        openComments[post.id]
                          ? 'text-foreground'
                          : 'text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span className="tabular-nums">{post.comments.length}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        handleOpenStoryModal(
                          post,
                          pace ? formatPaceSecPerKm(pace) : '--:--/km',
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-[var(--radius-md)] px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Stories</span>
                    </button>
                  </div>

                  {post.athleteId === currentUserId ? (
                    <button
                      type="button"
                      disabled={deletingId === post.id}
                      onClick={() => handleDelete(post.id)}
                      aria-label="Excluir publicação"
                      className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-destructive disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Excluir</span>
                    </button>
                  ) : null}
                </div>

                {openComments[post.id] ? (
                  <div className="space-y-3 border-t border-white/[0.06] pt-3">
                    {post.comments.length > 0 ? (
                      <ul className="divide-y divide-white/[0.06]">
                        {post.comments.map((comment) => (
                          <li
                            key={comment.id}
                            className="flex items-start justify-between gap-2 py-2 first:pt-0 last:pb-0"
                          >
                            <div className="min-w-0 flex-1 text-xs">
                              <div className="flex items-baseline gap-2">
                                <span className="font-semibold text-foreground">
                                  {comment.authorName}
                                </span>
                                <time className="tabular-nums text-[11px] text-muted-foreground">
                                  {formatRelativePtBr(comment.createdAt, nowMs)}
                                </time>
                              </div>
                              <p className="mt-0.5 break-words text-foreground/85">
                                {comment.content}
                              </p>
                            </div>
                            {comment.userId === currentUserId &&
                            !comment.id.startsWith('temp-') ? (
                              <button
                                type="button"
                                onClick={() => void handleDeleteComment(post.id, comment.id)}
                                aria-label="Excluir comentário"
                                className="shrink-0 p-1 text-muted-foreground hover:text-destructive"
                              >
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                              </button>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Nenhum comentário ainda. Seja o primeiro!
                      </p>
                    )}

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleAddComment(post.id);
                      }}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="text"
                        maxLength={500}
                        placeholder="Escreva um comentário..."
                        value={commentDrafts[post.id] ?? ''}
                        onChange={(e) =>
                          setCommentDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))
                        }
                        className="h-8 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-2.5 text-xs text-foreground placeholder:text-muted-foreground"
                      />
                      <button
                        type="submit"
                        disabled={
                          commentingId === post.id || !(commentDrafts[post.id] ?? '').trim()
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-[var(--radius-md)] border border-border bg-surface px-2.5 text-xs font-semibold text-foreground hover:bg-surface-muted disabled:opacity-40"
                      >
                        <Send className="h-3 w-3" aria-hidden="true" />
                        <span>Enviar</span>
                      </button>
                    </form>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      <StoryShareModal input={storyInput} onClose={() => setStoryInput(null)} />
    </div>
  );
}
