import {
  TIME_TRIAL_ZONE_CONFIG_V1,
  type TimeTrialDistanceM,
  type TimeTrialZoneConfig,
  type ZoneNumber,
} from './config';

export interface PaceZone {
  readonly z: ZoneNumber;
  /** Ritmo mais rápido da faixa (menor valor em s/km inteiro). */
  readonly min_s_km: number;
  /** Ritmo mais lento da faixa (maior valor em s/km inteiro). */
  readonly max_s_km: number;
}

export type ZoneMethod = 'time_trial' | 'manual' | 'vdot';

export interface TimeTrialInput {
  readonly distanceM: TimeTrialDistanceM;
  readonly durationS: number;
  readonly config?: TimeTrialZoneConfig;
}

export interface ManualZonesInput {
  readonly zones: readonly PaceZone[];
}

export interface VdotInput {
  readonly distanceM: number;
  readonly durationS: number;
}

export interface ZoneCalculator<TInput> {
  readonly method: ZoneMethod;
  calculate(input: TInput): readonly PaceZone[];
}

export function validatePaceZones(zones: readonly PaceZone[]): readonly PaceZone[] {
  if (zones.length !== 5) {
    throw new Error('ZONES_INVALID_COUNT: É obrigatório informar exatamente 5 zonas (Z1 a Z5).');
  }

  const ordered = [...zones].sort((a, b) => a.z - b.z);

  for (let i = 0; i < 5; i += 1) {
    const zone = ordered[i];
    if (!zone || zone.z !== i + 1) {
      throw new Error('ZONES_INVALID_SEQUENCE: As zonas devem cobrir exatamente Z1 a Z5.');
    }
    if (
      !Number.isInteger(zone.min_s_km) ||
      !Number.isInteger(zone.max_s_km) ||
      zone.min_s_km <= 0 ||
      zone.max_s_km <= 0
    ) {
      throw new Error('ZONES_INVALID_PACE: Ritmos devem ser inteiros positivos em s/km.');
    }
    if (zone.min_s_km > zone.max_s_km) {
      throw new Error('ZONES_INVERTED_BOUNDS: min_s_km deve ser menor ou igual a max_s_km.');
    }
    if (i > 0) {
      const prev = ordered[i - 1];
      // Em corrida, intensidade maior = menor s/km. Sem sobreposição: prev.min_s_km > zone.max_s_km
      if (prev && prev.min_s_km <= zone.max_s_km) {
        throw new Error(
          `ZONES_OVERLAP_OR_ORDER: Z${prev.z} (${prev.min_s_km}s/km) sobrepõe ou inverte Z${zone.z} (${zone.max_s_km}s/km).`,
        );
      }
    }
  }

  return ordered;
}

export const timeTrialZoneCalculator: ZoneCalculator<TimeTrialInput> = {
  method: 'time_trial',
  calculate(input) {
    const config = input.config ?? TIME_TRIAL_ZONE_CONFIG_V1;
    if (!Number.isInteger(input.durationS) || input.durationS <= 0) {
      throw new Error('INVALID_TEST_DURATION: Duração do teste deve ser inteiro positivo em segundos.');
    }
    const factor = config.distanceToReferenceFactor[input.distanceM];
    if (factor === undefined) {
      throw new Error('INVALID_TEST_DISTANCE: Distância suportada: 3000, 5000 ou 10000 m.');
    }

    const testPaceSecPerKm = (input.durationS * 1000) / input.distanceM;
    const referencePaceSecPerKm = testPaceSecPerKm * factor;

    const rawZones: PaceZone[] = [];
    for (const band of config.bands) {
      const minPace = Math.max(1, Math.round(referencePaceSecPerKm * band.fastFactor));
      const maxPace = Math.max(minPace, Math.round(referencePaceSecPerKm * band.slowFactor));
      const prev = rawZones[rawZones.length - 1];
      const adjustedMax = prev ? Math.min(maxPace, prev.min_s_km - 1) : maxPace;
      const adjustedMin = Math.min(minPace, adjustedMax);

      rawZones.push({
        z: band.z,
        min_s_km: adjustedMin,
        max_s_km: adjustedMax,
      });
    }

    return validatePaceZones(rawZones);
  },
};

export const manualZoneCalculator: ZoneCalculator<ManualZonesInput> = {
  method: 'manual',
  calculate(input) {
    return validatePaceZones(input.zones);
  },
};

/**
 * Stub documentado para cálculo VDOT.
 * Nenhuma fórmula deve ser inventada; aguarda validação técnica com treinador.
 */
export const vdotZoneCalculator: ZoneCalculator<VdotInput> = {
  method: 'vdot',
  calculate() {
    throw new Error(
      'VDOT_NOT_IMPLEMENTED: Método VDOT ainda não implementado — aguarda validação de fórmula com treinador.',
    );
  },
};
