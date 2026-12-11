'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Calendar, Pencil, Plus, Trophy, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { PaceZonesTable } from '@/components/workouts/pace-zones-table';
import {
  upsertPersonalRecordAction,
  upsertProfileGoalAction,
} from '@/modules/profile/actions';
import type {
  PbDistanceKey,
  ProfileGoalItem,
  ProfileHubData,
} from '@/modules/profile/service';

const PB_KEYS: readonly PbDistanceKey[] = ['5K', '10K', '21.1K', '42.2K'];

function formatDatePtBr(iso: string | null): string {
  if (!iso) return '—';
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

function parseHmsToSeconds(raw: string): number | null {
  const parts = raw.trim().split(':').map(Number);
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
  if (parts.length === 2) {
    const [m, s] = parts;
    if (m === undefined || s === undefined || s >= 60) return null;
    return m * 60 + s;
  }
  if (parts.length === 3) {
    const [h, m, s] = parts;
    if (h === undefined || m === undefined || s === undefined || m >= 60 || s >= 60) return null;
    return h * 3600 + m * 60 + s;
  }
  return null;
}

function formatDistanceLabel(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1).replace('.', ',')} km`;
  }
  return `${meters} m`;
}

export function AthleteProfileHub({ data }: { data: ProfileHubData }) {
  const router = useRouter();
  const [pbOpen, setPbOpen] = React.useState(false);
  const [pbKey, setPbKey] = React.useState<PbDistanceKey>('5K');
  const [pbSeconds, setPbSeconds] = React.useState<number>(22 * 60);
  const [pbDate, setPbDate] = React.useState(data.todayIso);

  const [goalOpen, setGoalOpen] = React.useState(false);
  const [editingGoalId, setEditingGoalId] = React.useState<string | undefined>(undefined);
  const [goalName, setGoalName] = React.useState('');
  const [goalDate, setGoalDate] = React.useState(data.todayIso);
  const [goalDistKm, setGoalDistKm] = React.useState('10');
  const [goalTarget, setGoalTarget] = React.useState('');

  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const pbByKey = React.useMemo(
    () => new Map(data.personalRecords.map((r) => [r.distanceKey, r])),
    [data.personalRecords],
  );

  function openGoalModal(goal?: ProfileGoalItem) {
    setError(null);
    if (goal) {
      setEditingGoalId(goal.id);
      setGoalName(goal.name);
      setGoalDate(goal.raceDate);
      setGoalDistKm(String(Number((goal.distanceM / 1000).toFixed(2))));
      setGoalTarget(goal.targetTimeS ? formatDurationHms(goal.targetTimeS) : '');
    } else {
      setEditingGoalId(undefined);
      setGoalName('');
      setGoalDate(data.todayIso);
      setGoalDistKm('10');
      setGoalTarget('');
    }
    setGoalOpen(true);
  }

  async function handleSavePb() {
    setError(null);
    if (pbSeconds < 300) {
      setError('Selecione um tempo válido de pelo menos 5 minutos.');
      return;
    }
    setSaving(true);
    const res = await upsertPersonalRecordAction({
      distanceKey: pbKey,
      durationS: pbSeconds,
      achievedAt: pbDate,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setPbOpen(false);
    router.refresh();
  }

  async function handleSaveGoal() {
    setError(null);
    const distKm = Number(goalDistKm.replace(',', '.'));
    const distanceM = Math.round(distKm * 1000);
    if (!Number.isFinite(distanceM) || distanceM < 400) {
      setError('Informe uma distância válida (em km).');
      return;
    }
    const targetTimeS = goalTarget.trim() ? parseHmsToSeconds(goalTarget) : null;
    if (goalTarget.trim() && !targetTimeS) {
      setError('Tempo alvo inválido. Use mm:ss ou hh:mm:ss.');
      return;
    }
    setSaving(true);
    const res = await upsertProfileGoalAction({
      id: editingGoalId,
      name: goalName,
      raceDate: goalDate,
      distanceM,
      targetTimeS,
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setGoalOpen(false);
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold">{data.profile.fullName}</h2>
            <p className="text-xs text-muted-foreground">
              {data.profile.orgName ?? 'Atleta'}
              {data.profile.phone ? ` · ${data.profile.phone}` : ''}
              {data.profile.birthDate ? ` · Nasc.: ${formatDatePtBr(data.profile.birthDate)}` : ''}
            </p>
          </div>
          <span className="rounded-full border border-border px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            Atleta
          </span>
        </div>
      </section>

      {/* Personal Bests (PBs) */}
      <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold">Personal Bests (PBs)</h3>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => {
              setError(null);
              setPbOpen(true);
            }}
            className="gap-1"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Atualizar PB</span>
          </Button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PB_KEYS.map((key) => {
            const pb = pbByKey.get(key);
            return (
              <div
                key={key}
                className="rounded-[var(--radius-md)] border border-border bg-background p-3.5"
              >
                <p className="text-xs font-semibold text-muted-foreground">{key}</p>
                <p className="mt-1 font-display text-lg font-bold tabular-nums">
                  {pb ? formatDurationHms(pb.durationS) : '—'}
                </p>
                <p className="mt-0.5 tabular-nums text-[11px] text-muted-foreground">
                  {pb ? formatDatePtBr(pb.achievedAt) : 'Sem marca'}
                </p>
              </div>
            );
          })}
        </div>

        <PaceZonesTable records={data.personalRecords} />
      </section>

      {/* Próximas Provas */}
      <section className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
            <h3 className="text-base font-semibold">Próximas Provas</h3>
          </div>
          <Button type="button" size="sm" variant="outline" onClick={() => openGoalModal()} className="gap-1">
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Nova prova</span>
          </Button>
        </div>

        {data.goals.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma prova cadastrada ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {data.goals.map((g) => {
              const isUpcoming = g.raceDate >= data.todayIso;
              return (
                <li
                  key={g.id}
                  className={`flex flex-wrap items-center justify-between gap-3 py-3 ${
                    isUpcoming ? '' : 'opacity-60'
                  }`}
                >
                  <div>
                    <p className="font-semibold text-foreground">{g.name}</p>
                    <p className="tabular-nums text-xs text-muted-foreground">
                      {formatDatePtBr(g.raceDate)} · {formatDistanceLabel(g.distanceM)}
                      {g.targetTimeS ? ` · Meta: ${formatDurationHms(g.targetTimeS)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {isUpcoming ? (
                      <span className="rounded-full bg-accent px-2.5 py-0.5 tabular-nums text-xs font-bold text-accent-foreground">
                        {g.countdownDays === 0 ? 'É hoje' : `em ${g.countdownDays} dias`}
                      </span>
                    ) : (
                      <span className="rounded-full border border-border px-2 py-0.5 text-[11px] text-muted-foreground">
                        Realizada
                      </span>
                    )}
                    <button
                      type="button"
                      aria-label={`Editar ${g.name}`}
                      onClick={() => openGoalModal(g)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-muted-foreground hover:bg-surface-muted hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Modal PB */}
      {pbOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPbOpen(false);
          }}
        >
          <div className="w-full max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Registrar / atualizar PB</h3>
              <button type="button" onClick={() => setPbOpen(false)} aria-label="Fechar">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="pb-dist" className="block text-xs font-medium">Distância</label>
                <select
                  id="pb-dist"
                  value={pbKey}
                  onChange={(e) => setPbKey(e.target.value as PbDistanceKey)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                >
                  {PB_KEYS.map((k) => (
                    <option key={k} value={k}>{k}</option>
                  ))}
                </select>
              </div>
              <div>
                <p className="mb-2 block text-xs font-medium">Tempo (HH : MM : SS)</p>
                <DurationPicker valueSeconds={pbSeconds} onChange={setPbSeconds} />
              </div>
              <div>
                <label htmlFor="pb-date" className="block text-xs font-medium">Data</label>
                <input
                  id="pb-date"
                  type="date"
                  value={pbDate}
                  onChange={(e) => setPbDate(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                />
              </div>
              {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPbOpen(false)}>Cancelar</Button>
              <Button type="button" disabled={saving} onClick={handleSavePb}>
                {saving ? 'Salvando...' : 'Salvar PB'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Modal Prova */}
      {goalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setGoalOpen(false);
          }}
        >
          <div className="w-full max-w-sm space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {editingGoalId ? 'Editar prova' : 'Nova prova'}
              </h3>
              <button type="button" onClick={() => setGoalOpen(false)} aria-label="Fechar">
                <X className="h-4 w-4 text-muted-foreground" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="goal-name-m" className="block text-xs font-medium">Nome da prova</label>
                <input
                  id="goal-name-m"
                  type="text"
                  placeholder="Ex.: Meia Maratona de SP"
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="goal-date-m" className="block text-xs font-medium">Data</label>
                  <input
                    id="goal-date-m"
                    type="date"
                    value={goalDate}
                    onChange={(e) => setGoalDate(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="goal-dist-m" className="block text-xs font-medium">Distância (km)</label>
                  <input
                    id="goal-dist-m"
                    type="text"
                    inputMode="decimal"
                    placeholder="21,1"
                    value={goalDistKm}
                    onChange={(e) => setGoalDistKm(e.target.value)}
                    className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="goal-target-m" className="block text-xs font-medium">
                  Tempo alvo (opcional — mm:ss ou hh:mm:ss)
                </label>
                <input
                  id="goal-target-m"
                  type="text"
                  inputMode="numeric"
                  placeholder="1:45:00"
                  value={goalTarget}
                  onChange={(e) => setGoalTarget(e.target.value)}
                  className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                />
              </div>
              {error ? <p role="alert" className="text-xs text-destructive">{error}</p> : null}
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setGoalOpen(false)}>Cancelar</Button>
              <Button type="button" disabled={saving} onClick={handleSaveGoal}>
                {saving ? 'Salvando...' : 'Salvar prova'}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
