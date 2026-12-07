'use client';

import * as React from 'react';
import type { RouteLineStringGeoJson } from '@/domain/activities/route';
import { calculatePaceSecPerKm, formatPaceSecPerKm } from '@/domain/shared/units';
import { Button } from '@/components/ui/button';
import {
  confirmActivityWorkoutLinkAction,
  createManualActivityAction,
  requestActivityUploadUrlAction,
} from '@/modules/activities/actions';
import { submitWorkoutFeedbackAction } from '@/modules/feedbacks/actions';
import { RouteMap } from './route-map';

const FEELING_LEVELS = [
  { value: 1, label: '1 — Muito mal' },
  { value: 2, label: '2 — Cansado' },
  { value: 3, label: '3 — Regular' },
  { value: 4, label: '4 — Bom' },
  { value: 5, label: '5 — Muito bom' },
  { value: 6, label: '6 — Excelente' },
] as const;

export function RegisterActivityPanel({
  initialWorkoutId,
}: {
  initialWorkoutId?: string;
}) {
  const [mode, setMode] = React.useState<'manual' | 'upload'>('manual');
  const [startedAt, setStartedAt] = React.useState(() =>
    new Date().toISOString().slice(0, 16),
  );
  const [distanceM, setDistanceM] = React.useState(5000);
  const [durationS, setDurationS] = React.useState(1500);
  const [avgHr, setAvgHr] = React.useState('');

  const [uploadStatus, setUploadStatus] = React.useState<
    'idle' | 'processing' | 'ready' | 'error'
  >('idle');
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [createdActivityId, setCreatedActivityId] = React.useState<string | null>(null);
  const [suggestedWorkoutId, setSuggestedWorkoutId] = React.useState<string | null>(
    initialWorkoutId ?? null,
  );
  const [routeGeoJson, setRouteGeoJson] = React.useState<RouteLineStringGeoJson | null>(null);

  const [feeling, setFeeling] = React.useState(4);
  const [rpe, setRpe] = React.useState(6);
  const [note, setNote] = React.useState('');

  const livePace = calculatePaceSecPerKm(distanceM, durationS);

  async function handleManualSubmit(event: React.FormEvent) {
    event.preventDefault();
    setUploadStatus('processing');
    setStatusMessage('Salvando atividade...');
    const res = await createManualActivityAction({
      startedAtIso: new Date(startedAt).toISOString(),
      distanceM,
      durationS,
      avgHr: avgHr ? Number(avgHr) : null,
    });
    if (!res.ok) {
      setUploadStatus('error');
      setStatusMessage(res.message);
      return;
    }
    setUploadStatus('ready');
    setCreatedActivityId(res.data?.activityId ?? null);
    if (res.data?.suggestedWorkoutId) {
      setSuggestedWorkoutId(res.data.suggestedWorkoutId);
    }
    setStatusMessage('Corrida registrada manualmente.');
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    const fileKind = lower.endsWith('.fit') ? 'fit' : lower.endsWith('.gpx') ? 'gpx' : null;
    if (!fileKind) {
      setUploadStatus('error');
      setStatusMessage('Envie um arquivo .fit ou .gpx.');
      return;
    }

    setUploadStatus('processing');
    setStatusMessage('Enviando arquivo para armazenamento privado...');

    const urlRes = await requestActivityUploadUrlAction({
      fileKind,
      sizeBytes: file.size,
    });
    if (!urlRes.ok || !urlRes.data) {
      setUploadStatus('error');
      setStatusMessage(urlRes.ok ? 'Falha ao gerar URL.' : urlRes.message);
      return;
    }

    const putRes = await fetch(urlRes.data.signedUrl, {
      method: 'PUT',
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      body: file,
    });
    if (!putRes.ok) {
      setUploadStatus('error');
      setStatusMessage('Falha ao enviar o arquivo ao Storage.');
      return;
    }

    setStatusMessage('Processando arquivo (hash, métricas e privacidade de rota)...');
    const ingestRes = await fetch('/api/activities/ingest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ storagePath: urlRes.data.storagePath, fileKind }),
    });
    const body = (await ingestRes.json()) as {
      ok: boolean;
      message?: string;
      activity?: { id: string; routeGeoJson: RouteLineStringGeoJson | null };
    };

    if (!ingestRes.ok || !body.ok) {
      setUploadStatus('error');
      setStatusMessage(body.message ?? 'Erro ao processar arquivo.');
      return;
    }

    setUploadStatus('ready');
    setCreatedActivityId(body.activity?.id ?? null);
    setRouteGeoJson(body.activity?.routeGeoJson ?? null);
    setStatusMessage('Atividade importada e pronta.');
  }

  async function handleConfirmLink(nextStatus: 'done' | 'partial') {
    if (!createdActivityId || !suggestedWorkoutId) return;
    const res = await confirmActivityWorkoutLinkAction({
      activityId: createdActivityId,
      workoutId: suggestedWorkoutId,
      nextStatus,
    });
    setStatusMessage(
      res.ok ? `Treino marcado como ${nextStatus === 'done' ? 'concluído' : 'parcial'}.` : res.message,
    );
  }

  async function handleFeedbackSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!suggestedWorkoutId) {
      setStatusMessage('Vincule um treino antes de enviar o feedback.');
      return;
    }
    const res = await submitWorkoutFeedbackAction({
      workoutId: suggestedWorkoutId,
      feeling,
      rpe,
      note,
    });
    setStatusMessage(res.ok ? 'Feedback enviado ao treinador.' : res.message);
    if (res.ok) setNote('');
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
        <button
          type="button"
          onClick={() => setMode('manual')}
          className={`rounded-[var(--radius-sm)] py-2 text-xs font-semibold ${
            mode === 'manual' ? 'bg-surface text-foreground' : 'text-muted-foreground'
          }`}
        >
          Registro manual
        </button>
        <button
          type="button"
          onClick={() => setMode('upload')}
          className={`rounded-[var(--radius-sm)] py-2 text-xs font-semibold ${
            mode === 'upload' ? 'bg-surface text-foreground' : 'text-muted-foreground'
          }`}
        >
          Upload FIT / GPX
        </button>
      </div>

      {mode === 'manual' ? (
        <form
          onSubmit={handleManualSubmit}
          className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="act-date" className="block text-xs font-medium">Data e hora</label>
              <input
                id="act-date"
                type="datetime-local"
                required
                value={startedAt}
                onChange={(e) => setStartedAt(e.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="act-dist" className="block text-xs font-medium">Distância (metros)</label>
              <input
                id="act-dist"
                type="number"
                min={100}
                required
                value={distanceM}
                onChange={(e) => setDistanceM(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="act-dur" className="block text-xs font-medium">Tempo (segundos)</label>
              <input
                id="act-dur"
                type="number"
                min={30}
                required
                value={durationS}
                onChange={(e) => setDurationS(Number(e.target.value))}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="act-hr" className="block text-xs font-medium">FC média opcional (bpm)</label>
              <input
                id="act-hr"
                type="number"
                min={40}
                max={230}
                value={avgHr}
                onChange={(e) => setAvgHr(e.target.value)}
                className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
              />
            </div>
          </div>

          <p className="tabular-nums text-sm text-muted-foreground">
            Ritmo médio calculado:{' '}
            <strong className="text-foreground">
              {livePace ? formatPaceSecPerKm(livePace) : '--:--/km'}
            </strong>
          </p>

          <Button type="submit" disabled={uploadStatus === 'processing'}>
            {uploadStatus === 'processing' ? 'Salvando...' : 'Registrar corrida'}
          </Button>
        </form>
      ) : (
        <section className="space-y-3 rounded-[var(--radius-lg)] border border-border bg-surface p-5">
          <label htmlFor="act-file" className="block text-sm font-medium">
            Selecione um arquivo FIT ou GPX (máx. 20 MB)
          </label>
          <input
            id="act-file"
            type="file"
            accept=".fit,.gpx"
            disabled={uploadStatus === 'processing'}
            onChange={handleFileChange}
            className="block w-full text-sm"
          />
          <p className="text-xs text-muted-foreground">
            O início e o fim da rota são cortados automaticamente no servidor conforme seu raio de privacidade.
          </p>
        </section>
      )}

      {statusMessage ? (
        <p
          role={uploadStatus === 'error' ? 'alert' : 'status'}
          className={`text-sm font-medium ${
            uploadStatus === 'error' ? 'text-destructive' : 'text-primary'
          }`}
        >
          {statusMessage}
        </p>
      ) : null}

      <RouteMap route={routeGeoJson} />

      {createdActivityId && suggestedWorkoutId ? (
        <section className="space-y-3 rounded-[var(--radius-lg)] border border-primary/40 bg-surface p-4">
          <p className="text-sm font-semibold">Vincular esta atividade ao treino sugerido?</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={() => handleConfirmLink('done')}>
              Confirmar como concluído
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => handleConfirmLink('partial')}>
              Confirmar como parcial
            </Button>
          </div>
        </section>
      ) : null}

      {suggestedWorkoutId ? (
        <form
          onSubmit={handleFeedbackSubmit}
          className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
        >
          <h2 className="text-base font-semibold">Feedback pós-treino</h2>
          <fieldset>
            <legend className="text-xs font-medium">Sensação (1 a 6)</legend>
            <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {FEELING_LEVELS.map((lvl) => (
                <button
                  key={lvl.value}
                  type="button"
                  aria-pressed={feeling === lvl.value}
                  onClick={() => setFeeling(lvl.value)}
                  className={`rounded-[var(--radius-md)] border px-2.5 py-2 text-left text-xs font-medium ${
                    feeling === lvl.value
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="fb-rpe" className="block text-xs font-medium">
              Esforço percebido (RPE 1 a 10): <strong className="tabular-nums">{rpe}</strong>
            </label>
            <input
              id="fb-rpe"
              type="range"
              min={1}
              max={10}
              value={rpe}
              onChange={(e) => setRpe(Number(e.target.value))}
              className="mt-1 w-full"
            />
          </div>

          <div>
            <label htmlFor="fb-note" className="block text-xs font-medium">Observações</label>
            <textarea
              id="fb-note"
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 w-full rounded-[var(--radius-md)] border border-border bg-background p-2.5 text-sm"
            />
          </div>

          <Button type="submit" size="sm">
            Enviar feedback
          </Button>
        </form>
      ) : null}
    </div>
  );
}
