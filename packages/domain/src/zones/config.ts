export type TimeTrialDistanceM = 3000 | 5000 | 10000;
export type ZoneNumber = 1 | 2 | 3 | 4 | 5;

export interface ZoneMultiplierBand {
  readonly z: ZoneNumber;
  /** Limite mais rápido (menor s/km) como fator do ritmo de referência. */
  readonly fastFactor: number;
  /** Limite mais lento (maior s/km) como fator do ritmo de referência. */
  readonly slowFactor: number;
}

export interface TimeTrialZoneConfig {
  readonly version: string;
  readonly validationStatus: 'A_VALIDAR_COM_TREINADOR';
  /** Fator para converter o ritmo do teste em ritmo de referência (~limiar). */
  readonly distanceToReferenceFactor: Record<TimeTrialDistanceM, number>;
  readonly bands: readonly ZoneMultiplierBand[];
}

/**
 * A VALIDAR COM TREINADOR:
 * Valores provisórios de percentuais sobre o ritmo de referência.
 * Devem ser revisados por um treinador antes do lançamento em produção.
 */
export const TIME_TRIAL_ZONE_CONFIG_V1: TimeTrialZoneConfig = {
  version: '1.0.0-provisional',
  validationStatus: 'A_VALIDAR_COM_TREINADOR',
  distanceToReferenceFactor: {
    3000: 1.08, // A VALIDAR COM TREINADOR
    5000: 1.04, // A VALIDAR COM TREINADOR
    10000: 1.0, // A VALIDAR COM TREINADOR
  },
  bands: [
    { z: 1, fastFactor: 1.24, slowFactor: 1.38 }, // A VALIDAR COM TREINADOR
    { z: 2, fastFactor: 1.12, slowFactor: 1.23 }, // A VALIDAR COM TREINADOR
    { z: 3, fastFactor: 1.03, slowFactor: 1.11 }, // A VALIDAR COM TREINADOR
    { z: 4, fastFactor: 0.96, slowFactor: 1.02 }, // A VALIDAR COM TREINADOR
    { z: 5, fastFactor: 0.85, slowFactor: 0.95 }, // A VALIDAR COM TREINADOR
  ],
};
