'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarDays, Trophy, X } from 'lucide-react';
import type { AthleteQuickPreview } from '@/modules/profile/service';

const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const WORKOUT_TYPE_LABELS: Record<string, string> = {
  easy: 'Rodagem',
  regenerative: 'Regenerativo',
  interval: 'Intervalado',
  tempo: 'Tempo Run',
  fartlek: 'Fartlek',
  long: 'Longo',
  race: 'Prova',
  strength: 'Força',
  rest: 'Descanso',
};

const STATUS_LABELS: Record<string, string> = {
  planned: 'Planejado',
  done: 'Concluído',
  partial: 'Parcial',
  skipped: 'Pulado',
};

function formatDatePtBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDayLabel(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1));
  const wd = WEEKDAY_SHORT[dt.getUTCDay()] ?? '';
  return `${wd} ${String(d ?? 1).padStart(2, '0')}/${String(m ?? 1).padStart(2, '0')}`;
}

function formatDurationHms(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function AthleteQuickDrawer({
  athleteName,
  loading,
  error,
  preview,
  onClose,
}: {
  athleteName: string;
  loading: boolean;
  error: string | null;
  preview: AthleteQuickPreview | null;
  onClose: () => void;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="athlete-drawer-title"
      className="fixed inset-0 z-50 flex items-end justify-end bg-black/50 md:items-stretch"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[88vh] w-full flex-col overflow-y-auto rounded-t-[var(--radius-lg)] border-t border-border bg-surface p-5 shadow-xl md:h-full md:max-h-none md:max-w-md md:rounded-none md:border-t-0 md:border-l">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div>
            <h3 id="athlete-drawer-title" className="font-display text-base font-bold">
              {preview?.fullName ?? athleteName}
            </h3>
            {preview ? (
              <Link
                href={`/atletas/${preview.athleteId}`}
                prefetch={true}
                className="text-xs font-medium text-primary hover:underline"
              >
                Abrir ficha completa →
              </Link>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Fechar detalhes do atleta"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-muted hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 flex-1 space-y-6">
          {loading ? (
            <div className="space-y-3 animate-pulse">
              <div className="h-16 rounded-[var(--radius-md)] bg-surface-muted" />
              <div className="h-24 rounded-[var(--radius-md)] bg-surface-muted" />
            </div>
          ) : error ? (
            <p role="alert" className="text-sm text-destructive">{error}</p>
          ) : preview ? (
            <>
              {/* Personal Bests */}
              <section className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Personal Bests (PBs)
                  </h4>
                </div>
                {preview.personalRecords.length === 0 ? (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-border p-3 text-xs text-muted-foreground">
                    Nenhum PB registrado ainda.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {preview.personalRecords.map((pb) => (
                      <div
                        key={pb.id}
                        className="rounded-[var(--radius-md)] border border-border bg-background p-3"
                      >
                        <p className="text-xs font-semibold text-muted-foreground">{pb.distanceKey}</p>
                        <p className="mt-0.5 font-display text-base font-bold tabular-nums">
                          {formatDurationHms(pb.durationS)}
                        </p>
                        <p className="tabular-nums text-[11px] text-muted-foreground">
                          {formatDatePtBr(pb.achievedAt)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Planilha da Semana */}
              <section className="space-y-2.5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <CalendarDays className="h-4 w-4 text-primary" aria-hidden="true" />
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Planilha da Semana
                    </h4>
                  </div>
                  <span className="tabular-nums text-[11px] text-muted-foreground">
                    {formatDatePtBr(preview.weekStartIso).slice(0, 5)} –{' '}
                    {formatDatePtBr(preview.weekEndIso).slice(0, 5)}
                  </span>
                </div>

                {preview.weekWorkouts.length === 0 ? (
                  <p className="rounded-[var(--radius-md)] border border-dashed border-border p-3 text-xs text-muted-foreground">
                    Nenhum treino agendado nesta semana.
                  </p>
                ) : (
                  <ul className="space-y-2">
                    {preview.weekWorkouts.map((w) => (
                      <li
                        key={w.id}
                        className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border bg-background px-3 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="tabular-nums text-[11px] text-muted-foreground">
                            {formatDayLabel(w.scheduledOn)} · {WORKOUT_TYPE_LABELS[w.type] ?? w.type}
                          </p>
                          <p className="truncate font-semibold text-foreground">{w.title}</p>
                          <p className="tabular-nums text-[11px] text-muted-foreground">
                            {w.plannedDistanceM > 0
                              ? `${(w.plannedDistanceM / 1000).toFixed(1).replace('.', ',')} km`
                              : ''}
                            {w.plannedDistanceM > 0 && w.plannedDurationS > 0 ? ' · ' : ''}
                            {w.plannedDurationS > 0
                              ? `${Math.max(1, Math.round(w.plannedDurationS / 60))} min`
                              : ''}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-border px-2 py-0.5 text-[11px] font-medium">
                          {STATUS_LABELS[w.status] ?? w.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
