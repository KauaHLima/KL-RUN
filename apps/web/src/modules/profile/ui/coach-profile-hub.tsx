'use client';

import * as React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Users } from 'lucide-react';
import { getAthleteQuickPreviewAction } from '@/modules/profile/actions';
import type {
  AthleteQuickPreview,
  ProfileGoalItem,
  ProfileHubData,
} from '@/modules/profile/service';
import { AthleteQuickDrawer } from '@/modules/profile/ui/athlete-quick-drawer';

const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
] as const;

function formatDatePtBr(iso: string): string {
  const parts = iso.slice(0, 10).split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function formatDurationHms(totalSec: number | null): string {
  if (!totalSec || totalSec <= 0) return '—';
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDistanceLabel(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1).replace('.', ',')} km`;
  }
  return `${meters} m`;
}

export function CoachProfileHub({ data }: { data: ProfileHubData }) {
  const [initYear, initMonth] = data.todayIso.split('-').map(Number);
  const [viewYear, setViewYear] = React.useState(initYear ?? 2026);
  const [viewMonth, setViewMonth] = React.useState((initMonth ?? 1) - 1); // 0..11
  const [selectedDayIso, setSelectedDayIso] = React.useState<string | null>(null);
  const [drawerAthlete, setDrawerAthlete] = React.useState<{ id: string; name: string } | null>(
    null,
  );
  const [drawerLoading, setDrawerLoading] = React.useState(false);
  const [drawerError, setDrawerError] = React.useState<string | null>(null);
  const [drawerPreview, setDrawerPreview] = React.useState<AthleteQuickPreview | null>(null);

  async function openAthleteDrawer(id: string, name: string) {
    setDrawerAthlete({ id, name });
    setDrawerLoading(true);
    setDrawerError(null);
    setDrawerPreview(null);
    const res = await getAthleteQuickPreviewAction(id);
    setDrawerLoading(false);
    if (!res.ok) {
      setDrawerError(res.message);
      return;
    }
    setDrawerPreview(res.data);
  }

  const monthKey = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`;

  const goalsByDate = React.useMemo(() => {
    const map = new Map<string, ProfileGoalItem[]>();
    for (const g of data.teamGoals) {
      const list = map.get(g.raceDate) ?? [];
      list.push(g);
      map.set(g.raceDate, list);
    }
    return map;
  }, [data.teamGoals]);

  const monthGoals = React.useMemo(
    () => data.teamGoals.filter((g) => g.raceDate.startsWith(monthKey)),
    [data.teamGoals, monthKey],
  );

  const displayedGoals = selectedDayIso
    ? (goalsByDate.get(selectedDayIso) ?? [])
    : monthGoals;

  const firstWeekday = new Date(Date.UTC(viewYear, viewMonth, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(viewYear, viewMonth + 1, 0)).getUTCDate();
  const calendarCells: Array<number | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  function shiftMonth(delta: -1 | 1) {
    const dt = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(dt.getUTCFullYear());
    setViewMonth(dt.getUTCMonth());
    setSelectedDayIso(null);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">{data.profile.fullName}</h2>
            <p className="text-xs text-muted-foreground">
              {data.profile.orgName ?? 'Assessoria'}
              {data.profile.phone ? ` · ${data.profile.phone}` : ''}
            </p>
          </div>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            {data.role === 'owner' ? 'Dono da assessoria' : 'Treinador'}
          </span>
        </div>
      </section>

      {/* Resumo dos atletas vinculados */}
      <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-primary" aria-hidden="true" />
          <h3 className="text-base font-semibold">
            Atletas vinculados ({data.linkedAthletes.length})
          </h3>
        </div>
        {data.linkedAthletes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum atleta ativo vinculado ainda.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.linkedAthletes.map((a) => (
              <li
                key={a.athleteId}
                className="flex items-center justify-between gap-2 rounded-[var(--radius-md)] border border-border bg-background px-3 py-2.5 text-sm"
              >
                <div className="min-w-0">
                  <button
                    type="button"
                    onClick={() => openAthleteDrawer(a.athleteId, a.fullName)}
                    className="block max-w-full truncate text-left font-semibold text-foreground hover:text-primary hover:underline"
                  >
                    {a.fullName}
                  </button>
                  <p className="truncate tabular-nums text-xs text-muted-foreground">
                    {a.nextRaceName
                      ? `${a.nextRaceName} (${formatDatePtBr(a.nextRaceDate ?? '')})`
                      : 'Sem prova agendada'}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Calendário de Provas da Equipe */}
      <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold">Calendário de Provas da Equipe</h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => shiftMonth(-1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border hover:bg-surface-muted"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="min-w-32 text-center text-sm font-semibold">
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => shiftMonth(1)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-border hover:bg-surface-muted"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-muted-foreground">
          {WEEKDAYS.map((d) => (
            <div key={d} className="py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarCells.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} className="h-11" />;
            const iso = `${monthKey}-${String(day).padStart(2, '0')}`;
            const count = goalsByDate.get(iso)?.length ?? 0;
            const selected = selectedDayIso === iso;
            return (
              <button
                key={iso}
                type="button"
                onClick={() => setSelectedDayIso(selected ? null : iso)}
                className={`flex h-11 flex-col items-center justify-center rounded-[var(--radius-md)] border text-xs tabular-nums transition-colors ${
                  selected
                    ? 'border-primary bg-primary text-primary-foreground font-bold'
                    : count > 0
                      ? 'border-primary/50 bg-accent/20 font-semibold text-foreground hover:bg-accent/30'
                      : 'border-border/50 bg-background text-muted-foreground hover:bg-surface-muted'
                }`}
              >
                <span>{day}</span>
                {count > 0 ? (
                  <span className="mt-0.5 h-1.5 w-1.5 rounded-full bg-primary" />
                ) : null}
              </button>
            );
          })}
        </div>

        <div className="space-y-2 border-t border-border pt-4">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-semibold">
              {selectedDayIso
                ? `Provas em ${formatDatePtBr(selectedDayIso)}`
                : `Próximas provas de ${MONTHS[viewMonth]}`}
            </h4>
            {selectedDayIso ? (
              <button
                type="button"
                onClick={() => setSelectedDayIso(null)}
                className="text-xs font-medium text-primary hover:underline"
              >
                Ver mês inteiro
              </button>
            ) : null}
          </div>

          {displayedGoals.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              Nenhuma prova agendada neste período.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-[var(--radius-md)] border border-border">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border bg-surface-muted/60 uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2">Data</th>
                    <th className="px-3 py-2">Atleta</th>
                    <th className="px-3 py-2">Nome da Prova</th>
                    <th className="px-3 py-2">Distância</th>
                    <th className="px-3 py-2">Tempo Alvo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {displayedGoals.map((g) => (
                    <tr key={g.id} className="hover:bg-surface-muted/40">
                      <td className="px-3 py-2 tabular-nums">{formatDatePtBr(g.raceDate)}</td>
                      <td className="px-3 py-2 font-medium text-foreground">
                        <button
                          type="button"
                          onClick={() => openAthleteDrawer(g.athleteId, g.athleteName)}
                          className="text-left font-medium text-primary hover:underline"
                        >
                          {g.athleteName}
                        </button>
                      </td>
                      <td className="px-3 py-2">{g.name}</td>
                      <td className="px-3 py-2 tabular-nums">{formatDistanceLabel(g.distanceM)}</td>
                      <td className="px-3 py-2 tabular-nums">{formatDurationHms(g.targetTimeS)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {drawerAthlete ? (
        <AthleteQuickDrawer
          athleteName={drawerAthlete.name}
          loading={drawerLoading}
          error={drawerError}
          preview={drawerPreview}
          onClose={() => setDrawerAthlete(null)}
        />
      ) : null}
    </div>
  );
}
