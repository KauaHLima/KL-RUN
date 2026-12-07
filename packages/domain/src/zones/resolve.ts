import type { PaceZone } from './calculator';

export interface VersionedPaceZoneSet {
  readonly id: string;
  readonly validFrom: string;
  readonly method: 'vdot' | 'time_trial' | 'manual';
  readonly zones: readonly PaceZone[];
}

/**
 * Seleciona a versão vigente de pace_zone_sets na data do treino (maior validFrom <= scheduledOn).
 */
export function resolveEffectiveZoneSet(
  sets: readonly VersionedPaceZoneSet[],
  scheduledOn: string,
): VersionedPaceZoneSet | null {
  let best: VersionedPaceZoneSet | null = null;
  for (const item of sets) {
    if (item.validFrom > scheduledOn) continue;
    if (!best || item.validFrom > best.validFrom) {
      best = item;
    }
  }
  return best;
}
