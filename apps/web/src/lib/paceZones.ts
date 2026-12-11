import { formatPaceSecPerKm } from '@/domain/shared/units';

export interface VdotPaceZone {
  readonly zone: 1 | 2 | 3 | 4 | 5;
  readonly code: `Z${1 | 2 | 3 | 4 | 5}`;
  readonly label: string;
  readonly color: string;
  readonly fastSecPerKm: number;
  readonly slowSecPerKm: number;
  readonly formattedRange: string;
}

export interface VdotZonesResult {
  readonly vdot: number;
  readonly zones: readonly VdotPaceZone[];
}

const ZONE_SPECS: ReadonlyArray<{
  zone: 1 | 2 | 3 | 4 | 5;
  label: string;
  color: string;
  lowPct: number;
  highPct: number;
}> = [
  { zone: 1, label: 'Recuperação / Rodagem leve', color: '#60A5FA', lowPct: 0.59, highPct: 0.67 },
  { zone: 2, label: 'Aeróbico / Base', color: '#34D399', lowPct: 0.67, highPct: 0.76 },
  { zone: 3, label: 'Tempo / Ritmo controlado', color: '#FBBF24', lowPct: 0.76, highPct: 0.84 },
  { zone: 4, label: 'Limiar / Tiros longos', color: '#F97316', lowPct: 0.84, highPct: 0.91 },
  { zone: 5, label: 'VO2 Máx / Tiros curtos', color: '#EF4444', lowPct: 0.91, highPct: 1.0 },
];

function velocityFromVo2(targetVo2: number): number {
  // Resolve 0.000104*v^2 + 0.182258*v - (4.60 + targetVo2) = 0 (v em m/min)
  const a = 0.000104;
  const b = 0.182258;
  const c = -(4.6 + targetVo2);
  const disc = b * b - 4 * a * c;
  return (-b + Math.sqrt(Math.max(0, disc))) / (2 * a);
}

function paceFromVo2Fraction(vdot: number, fraction: number): number {
  const v = velocityFromVo2(vdot * fraction);
  if (v <= 0) return 360;
  return Math.round(60000 / v);
}

/**
 * Fórmula de VDOT (Jack Daniels & Jimmy Gilbert) para derivar Z1–Z5 a partir de um PB.
 */
export function calculatePaceZones(distanceM: number, durationS: number): VdotZonesResult | null {
  if (!Number.isFinite(distanceM) || !Number.isFinite(durationS) || distanceM < 400 || durationS < 60) {
    return null;
  }

  const tMin = durationS / 60;
  const v = distanceM / tMin; // m/min
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v;
  const pctMax =
    0.8 + 0.1894393 * Math.exp(-0.012778 * tMin) + 0.2989558 * Math.exp(-0.1932605 * tMin);

  if (pctMax <= 0 || vo2 <= 0) return null;
  const vdot = Number((vo2 / pctMax).toFixed(1));
  if (!Number.isFinite(vdot) || vdot < 15 || vdot > 95) return null;

  const zones: VdotPaceZone[] = ZONE_SPECS.map((spec) => {
    const fastSecPerKm = paceFromVo2Fraction(vdot, spec.highPct);
    const slowSecPerKm = paceFromVo2Fraction(vdot, spec.lowPct);
    const fastStr = formatPaceSecPerKm(fastSecPerKm).replace('/km', '');
    const slowStr = formatPaceSecPerKm(slowSecPerKm);
    return {
      zone: spec.zone,
      code: `Z${spec.zone}`,
      label: spec.label,
      color: spec.color,
      fastSecPerKm,
      slowSecPerKm,
      formattedRange: `${fastStr}–${slowStr}`,
    };
  });

  return { vdot, zones };
}

const PB_KEY_TO_METERS: Record<string, number> = {
  '5K': 5000,
  '10K': 10000,
  '3000M': 3000,
  '3K': 3000,
  '1500M': 1500,
  '1.5K': 1500,
  '21.1K': 21100,
  '21K': 21100,
  '42.2K': 42200,
  '42K': 42200,
};

const PB_PRIORITY = ['5K', '10K', '3000M', '3K', '1500M', '1.5K', '21.1K', '21K', '42.2K', '42K'];

export function selectBestPbForZones(
  records: ReadonlyArray<{ distanceKey: string; durationS: number }>,
): { distanceKey: string; distanceM: number; durationS: number } | null {
  for (const key of PB_PRIORITY) {
    const match = records.find((r) => r.distanceKey.toUpperCase() === key && r.durationS > 0);
    if (match) {
      const distanceM = PB_KEY_TO_METERS[key];
      if (distanceM) {
        return { distanceKey: match.distanceKey, distanceM, durationS: match.durationS };
      }
    }
  }
  return null;
}
