'use client';

import * as React from 'react';
import { ImagePlus, X } from 'lucide-react';
import type { RouteLineStringGeoJson } from '@/domain/activities/route';
import { calculatePaceSecPerKm, formatPaceSecPerKm } from '@/domain/shared/units';
import { Button } from '@/components/ui/button';
import { DurationPicker } from '@/components/ui/duration-picker';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import {
  confirmActivityWorkoutLinkAction,
  createManualActivityAction,
  requestActivityUploadUrlAction,
} from '@/modules/activities/actions';
import { createFeedPostAction } from '@/modules/feed/actions';
import { submitWorkoutFeedbackAction } from '@/modules/feedbacks/actions';
import {
  ActivityStepsBuilder,
  computeLoggedStepsTotals,
  createInitialStructuredSteps,
  type LoggedActivityStep,
} from './activity-steps-builder';
import { RouteMap } from './route-map';

const FEELING_LEVELS = [
  { value: 1, label: '1 — Muito mal' },
  { value: 2, label: '2 — Cansado' },
  { value: 3, label: '3 — Regular' },
  { value: 4, label: '4 — Bom' },
  { value: 5, label: '5 — Muito bom' },
  { value: 6, label: '6 — Excelente' },
] as const;

function getPseLabel(value: number): string {
  if (value <= 3) return 'Leve';
  if (value <= 6) return 'Moderado';
  if (value <= 8) return 'Forte';
  return 'Máximo';
}

export function RegisterActivityPanel({
  initialWorkoutId,
}: {
  initialWorkoutId?: string;
}) {
  const [mode, setMode] = React.useState<'manual' | 'upload'>('manual');
  const [manualKind, setManualKind] = React.useState<'continuous' | 'structured'>('continuous');
  const [structuredSteps, setStructuredSteps] = React.useState<LoggedActivityStep[]>(() =>
    createInitialStructuredSteps(),
  );
  const [startedAt, setStartedAt] = React.useState(() =>
    new Date().toISOString().slice(0, 16),
  );
  const [distUnit, setDistUnit] = React.useState<'km' | 'm'>('km');
  const [distText, setDistText] = React.useState('5,0');
  const [durationS, setDurationS] = React.useState(1500);
  const [avgHr, setAvgHr] = React.useState('');

  const [shareToFeed, setShareToFeed] = React.useState(true);
  const [feedCaption, setFeedCaption] = React.useState('');
  const [feedRpe, setFeedRpe] = React.useState<number>(6);
  const [hasPain, setHasPain] = React.useState(false);
  const [painNotes, setPainNotes] = React.useState('');
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = React.useState<string | null>(null);

  const distanceM = React.useMemo(() => {
    const num = Number(distText.trim().replace(',', '.'));
    if (!Number.isFinite(num) || num <= 0) return 0;
    return distUnit === 'km' ? Math.round(num * 1000) : Math.round(num);
  }, [distText, distUnit]);

  React.useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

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

  const structuredTotals = React.useMemo(
    () => computeLoggedStepsTotals(structuredSteps),
    [structuredSteps],
  );
  const effectiveDistanceM =
    manualKind === 'structured' ? structuredTotals.totalDistanceM : distanceM;
  const effectiveDurationS =
    manualKind === 'structured' ? structuredTotals.totalDurationS : durationS;
  const livePace = calculatePaceSecPerKm(effectiveDistanceM, effectiveDurationS);

  function handlePhotoSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    if (!file) {
      setPhotoFile(null);
      setPhotoPreviewUrl(null);
      return;
    }
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  }

  async function handleManualSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (effectiveDistanceM < 100) {
      setUploadStatus('error');
      setStatusMessage('Informe uma distância válida (mínimo 100 m).');
      return;
    }
    if (effectiveDurationS < 30) {
      setUploadStatus('error');
      setStatusMessage('Informe um tempo válido (mínimo 30 segundos).');
      return;
    }

    setUploadStatus('processing');
    setStatusMessage('Salvando atividade...');
    const performedAtIso = new Date(startedAt).toISOString();
    const parsedHr = avgHr ? Number(avgHr) : null;

    const res = await createManualActivityAction({
      startedAtIso: performedAtIso,
      distanceM: effectiveDistanceM,
      durationS: effectiveDurationS,
      avgHr: parsedHr,
    });
    if (!res.ok) {
      setUploadStatus('error');
      setStatusMessage(res.message);
      return;
    }

    let feedWarning: string | null = null;
    if (shareToFeed) {
      try {
        let photoUrl: string | null = null;
        if (photoFile) {
          setStatusMessage('Enviando foto para o Feed da Equipe...');
          const supabase = createSupabaseBrowserClient();
          const { data: userData } = await supabase.auth.getUser();
          const uid = userData.user?.id;
          if (uid) {
            const safeName = photoFile.name.replace(/[^a-zA-Z0-9._-]/g, '_');
            const path = `${uid}/${Date.now()}-${safeName}`;
            const { error: upErr } = await supabase.storage
              .from('feed-photos')
              .upload(path, photoFile, { upsert: false });
            if (!upErr) {
              const { data: pub } = supabase.storage.from('feed-photos').getPublicUrl(path);
              photoUrl = pub.publicUrl;
            }
          }
        }
        const postRes = await createFeedPostAction({
          caption: feedCaption.trim() || null,
          photoUrl,
          distanceM: effectiveDistanceM,
          durationS: effectiveDurationS,
          avgHr: parsedHr,
          performedAtIso,
          steps: manualKind === 'structured' ? structuredSteps : null,
          rpe: feedRpe,
          hasPain,
          painNotes: hasPain ? painNotes.trim() || null : null,
        });
        if (!postRes.ok) {
          feedWarning = postRes.message;
        } else {
          setFeedCaption('');
          setHasPain(false);
          setPainNotes('');
          setPhotoFile(null);
          if (photoPreviewUrl) {
            URL.revokeObjectURL(photoPreviewUrl);
            setPhotoPreviewUrl(null);
          }
        }
      } catch {
        feedWarning = 'Corrida salva, mas não foi possível publicar no Feed.';
      }
    }

    setUploadStatus('ready');
    setCreatedActivityId(res.data?.activityId ?? null);
    if (res.data?.suggestedWorkoutId) {
      setSuggestedWorkoutId(res.data.suggestedWorkoutId);
    }
    setStatusMessage(
      feedWarning ??
        (shareToFeed
          ? 'Corrida registrada e publicada no Feed da Equipe.'
          : 'Corrida registrada manualmente.'),
    );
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
          <div className="grid grid-cols-2 gap-1 rounded-[var(--radius-md)] bg-surface-muted p-1">
            <button
              type="button"
              onClick={() => setManualKind('continuous')}
              className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-semibold ${
                manualKind === 'continuous'
                  ? 'bg-surface text-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              Corrida contínua
            </button>
            <button
              type="button"
              onClick={() => setManualKind('structured')}
              className={`rounded-[var(--radius-sm)] py-1.5 text-xs font-semibold ${
                manualKind === 'structured'
                  ? 'bg-surface text-foreground'
                  : 'text-muted-foreground'
              }`}
            >
              Treino por etapas
            </button>
          </div>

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

          {manualKind === 'continuous' ? (
            <>
              <div>
                <label htmlFor="act-dist" className="block text-xs font-medium">Distância</label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="act-dist"
                    type="text"
                    inputMode={distUnit === 'km' ? 'decimal' : 'numeric'}
                    required
                    value={distText}
                    onChange={(e) =>
                      setDistText(
                        distUnit === 'km'
                          ? e.target.value.replace(/[^0-9.,]/g, '')
                          : e.target.value.replace(/\D/g, ''),
                      )
                    }
                    className="h-10 flex-1 rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm tabular-nums"
                  />
                  <div className="inline-flex rounded-[var(--radius-md)] bg-surface-muted p-1">
                    {(['km', 'm'] as const).map((u) => (
                      <button
                        key={u}
                        type="button"
                        onClick={() => {
                          if (u === distUnit) return;
                          if (distanceM > 0) {
                            setDistText(
                              u === 'km'
                                ? (distanceM / 1000).toFixed(2).replace(/\.?0+$/, '').replace('.', ',')
                                : String(distanceM),
                            );
                          }
                          setDistUnit(u);
                        }}
                        className={`rounded-[var(--radius-sm)] px-2.5 text-xs font-semibold ${
                          distUnit === u ? 'bg-surface text-foreground' : 'text-muted-foreground'
                        }`}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-4">
                <p className="mb-2 text-xs font-medium text-muted-foreground">Tempo (HH : MM : SS)</p>
                <DurationPicker valueSeconds={durationS} onChange={setDurationS} />
              </div>

              <p className="tabular-nums text-sm text-muted-foreground">
                Ritmo médio calculado:{' '}
                <strong className="text-foreground">
                  {livePace ? formatPaceSecPerKm(livePace) : '--:--/km'}
                </strong>
              </p>
            </>
          ) : (
            <ActivityStepsBuilder steps={structuredSteps} onChange={setStructuredSteps} />
          )}

          {/* PSE (1–10) e Alerta de Dor */}
          <div className="space-y-3 border-t border-border pt-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-foreground">
                PSE — Esforço percebido
              </span>
              <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                {feedRpe}/10 · {getPseLabel(feedRpe)}
              </span>
            </div>
            <div className="grid grid-cols-10 gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((level) => {
                const active = feedRpe === level;
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFeedRpe(level)}
                    className={`h-8 rounded-[var(--radius-sm)] border text-xs font-semibold tabular-nums transition-colors ${
                      active
                        ? level >= 7
                          ? 'border-[#F97316] bg-[#F97316] text-white'
                          : level <= 3
                            ? 'border-[#60A5FA] bg-[#60A5FA] text-black'
                            : 'border-foreground bg-foreground text-background'
                        : 'border-border bg-background text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex cursor-pointer items-center justify-between gap-3">
                <span className="text-xs font-medium text-muted-foreground">
                  Sentiu dor ou desconforto?
                </span>
                <input
                  type="checkbox"
                  checked={hasPain}
                  onChange={(e) => setHasPain(e.target.checked)}
                  className="h-4 w-4 accent-[#F97316]"
                />
              </label>
              {hasPain ? (
                <input
                  type="text"
                  maxLength={300}
                  placeholder="Ex.: Incômodo na panturrilha direita"
                  value={painNotes}
                  onChange={(e) => setPainNotes(e.target.value)}
                  className="h-9 w-full rounded-[var(--radius-md)] border border-[#F97316]/50 bg-background px-3 text-xs"
                />
              ) : null}
            </div>
          </div>

          {/* Bloco Compartilhar no Feed da Equipe */}
          <div className="space-y-3 border-t border-border pt-4">
            <label className="flex cursor-pointer items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Compartilhar no Feed da Equipe
                </p>
                <p className="text-xs text-muted-foreground">
                  Publica sua telemetria e foto opcional para a assessoria.
                </p>
              </div>
              <input
                type="checkbox"
                checked={shareToFeed}
                onChange={(e) => setShareToFeed(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
            </label>

            {shareToFeed ? (
              <div className="space-y-3 pt-1">
                <input
                  type="text"
                  maxLength={500}
                  placeholder="Como foi o treino hoje? (opcional)"
                  value={feedCaption}
                  onChange={(e) => setFeedCaption(e.target.value)}
                  className="h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-3 text-sm"
                />

                {photoPreviewUrl ? (
                  <div className="relative overflow-hidden rounded-xl border border-border">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={photoPreviewUrl}
                      alt="Prévia da foto do treino"
                      className="max-h-56 w-full object-cover"
                    />
                    <button
                      type="button"
                      aria-label="Remover foto"
                      onClick={() => {
                        URL.revokeObjectURL(photoPreviewUrl);
                        setPhotoPreviewUrl(null);
                        setPhotoFile(null);
                      }}
                      className="absolute top-2 right-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white hover:bg-black"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-border bg-background px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-muted">
                    <ImagePlus className="h-4 w-4 text-primary" aria-hidden="true" />
                    <span>Adicionar foto (opcional)</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoSelect}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>
            ) : null}
          </div>

          <Button type="submit" disabled={uploadStatus === 'processing'} className="w-full">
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
