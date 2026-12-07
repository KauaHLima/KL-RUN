'use client';

import * as React from 'react';
import { formatPaceSecPerKm } from '@/domain/shared/units';
import { timeTrialZoneCalculator, type PaceZone } from '@/domain/zones/calculator';
import type { TimeTrialDistanceM } from '@/domain/zones/config';
import { Button } from '@/components/ui/button';
import {
  confirmPaceZoneSetAction,
  recordFitnessTestAction,
} from '@/modules/coach/actions';
import type { AthleteProfileDetail } from '@/modules/coach/service';

export function TestsAndZonesPanel({
  athleteId,
  tests,
  zoneSets,
}: {
  athleteId: string;
  tests: AthleteProfileDetail['fitnessTests'];
  zoneSets: AthleteProfileDetail['zoneSets'];
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const [distanceM, setDistanceM] = React.useState<TimeTrialDistanceM>(3000);
  const [durationS, setDurationS] = React.useState(900);
  const [testedOn, setTestedOn] = React.useState(todayIso);
  const [validFrom, setValidFrom] = React.useState(todayIso);
  const [draftZones, setDraftZones] = React.useState<PaceZone[]>(() => [
    ...timeTrialZoneCalculator.calculate({ distanceM: 3000, durationS: 900 }),
  ]);
  const [saving, setSaving] = React.useState(false);
  const [feedback, setFeedback] = React.useState<{ type: 'ok' | 'error'; text: string } | null>(
    null,
  );

  function handleSuggest() {
    try {
      const suggested = timeTrialZoneCalculator.calculate({ distanceM, durationS });
      setDraftZones([...suggested]);
      setFeedback({ type: 'ok', text: 'Zonas sugeridas (valores provisórios — revise antes de confirmar).' });
    } catch {
      setFeedback({ type: 'error', text: 'Informe uma duração positiva em segundos.' });
    }
  }

  function updateZoneBound(index: number, field: 'min_s_km' | 'max_s_km', value: number) {
    setDraftZones((prev) =>
      prev.map((z, idx) => (idx === index ? { ...z, [field]: value } : z)),
    );
  }

  async function handleSaveTestAndZones(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setFeedback(null);

    const kind = distanceM === 3000 ? '3k' : distanceM === 5000 ? '5k' : '10k';
    const testRes = await recordFitnessTestAction({
      athleteId,
      kind,
      testedOn,
      distanceM,
      durationS,
    });
    if (!testRes.ok) {
      setSaving(false);
      setFeedback({ type: 'error', text: testRes.message });
      return;
    }

    const zoneRes = await confirmPaceZoneSetAction({
      athleteId,
      validFrom,
      method: 'time_trial',
      testId: testRes.data?.id,
      zones: draftZones,
    });
    setSaving(false);

    if (!zoneRes.ok) {
      setFeedback({ type: 'error', text: zoneRes.message });
      return;
    }
    setFeedback({ type: 'ok', text: 'Teste e nova versão append-only de zonas salvos.' });
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSaveTestAndZones}
        className="space-y-4 rounded-[var(--radius-lg)] border border-border bg-surface p-5"
      >
        <h2 className="text-base font-semibold">Novo teste e zonas de ritmo (append-only)</h2>
        <div className="grid gap-3 sm:grid-cols-4">
          <div>
            <label htmlFor="test-dist" className="block text-xs font-medium">Distância</label>
            <select
              id="test-dist"
              value={distanceM}
              onChange={(e) => setDistanceM(Number(e.target.value) as TimeTrialDistanceM)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
            >
              <option value={3000}>3 km</option>
              <option value={5000}>5 km</option>
              <option value={10000}>10 km</option>
            </select>
          </div>
          <div>
            <label htmlFor="test-dur" className="block text-xs font-medium">Tempo (segundos)</label>
            <input
              id="test-dur"
              type="number"
              min={60}
              value={durationS}
              onChange={(e) => setDurationS(Number(e.target.value))}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="test-date" className="block text-xs font-medium">Data do teste</label>
            <input
              id="test-date"
              type="date"
              value={testedOn}
              onChange={(e) => setTestedOn(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="zone-valid" className="block text-xs font-medium">Válido a partir de</label>
            <input
              id="zone-valid"
              type="date"
              value={validFrom}
              onChange={(e) => setValidFrom(e.target.value)}
              className="mt-1 h-10 w-full rounded-[var(--radius-md)] border border-border bg-background px-2 text-sm"
            />
          </div>
        </div>

        <Button type="button" variant="outline" size="sm" onClick={handleSuggest}>
          Sugerir zonas a partir do teste
        </Button>

        <div className="space-y-2">
          {draftZones.map((zone, idx) => (
            <div
              key={zone.z}
              className="grid grid-cols-1 gap-2 rounded-[var(--radius-md)] border border-border p-3 sm:grid-cols-4 sm:items-center"
            >
              <span className="font-display text-sm font-bold">Z{zone.z}</span>
              <label className="text-xs">
                Mín (s/km)
                <input
                  type="number"
                  value={zone.min_s_km}
                  onChange={(e) => updateZoneBound(idx, 'min_s_km', Number(e.target.value))}
                  className="mt-0.5 h-9 w-full rounded border border-border bg-background px-2 text-sm tabular-nums"
                />
              </label>
              <label className="text-xs">
                Máx (s/km)
                <input
                  type="number"
                  value={zone.max_s_km}
                  onChange={(e) => updateZoneBound(idx, 'max_s_km', Number(e.target.value))}
                  className="mt-0.5 h-9 w-full rounded border border-border bg-background px-2 text-sm tabular-nums"
                />
              </label>
              <span className="tabular-nums text-xs font-medium text-muted-foreground">
                {formatPaceSecPerKm(zone.min_s_km)} – {formatPaceSecPerKm(zone.max_s_km)}
              </span>
            </div>
          ))}
        </div>

        {feedback ? (
          <p
            role={feedback.type === 'error' ? 'alert' : 'status'}
            className={`text-sm ${feedback.type === 'error' ? 'text-destructive' : 'text-primary'}`}
          >
            {feedback.text}
          </p>
        ) : null}

        <Button type="submit" disabled={saving}>
          {saving ? 'Salvando...' : 'Confirmar nova versão de zonas'}
        </Button>
      </form>

      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold">Histórico de versões de zonas ({zoneSets.length})</h3>
        {zoneSets.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhuma versão registrada.</p>
        ) : (
          <ul className="mt-3 space-y-2 text-xs">
            {zoneSets.map((set) => (
              <li key={set.id} className="rounded border border-border p-3">
                <p className="font-semibold">
                  Vigente desde <span className="tabular-nums">{set.validFrom}</span> ({set.method})
                </p>
                <div className="mt-1.5 flex flex-wrap gap-2 tabular-nums text-muted-foreground">
                  {set.zones.map((z) => (
                    <span key={z.z}>
                      Z{z.z}: {formatPaceSecPerKm(z.min_s_km)}–{formatPaceSecPerKm(z.max_s_km)}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-[var(--radius-lg)] border border-border bg-surface p-5">
        <h3 className="text-sm font-semibold">Histórico de testes ({tests.length})</h3>
        {tests.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">Nenhum teste registrado.</p>
        ) : (
          <ul className="mt-2 divide-y divide-border text-sm">
            {tests.map((t) => (
              <li key={t.id} className="flex justify-between py-2 tabular-nums">
                <span>{t.kind} — {t.testedOn}</span>
                <span>{t.distanceM} m em {t.durationS} s</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
