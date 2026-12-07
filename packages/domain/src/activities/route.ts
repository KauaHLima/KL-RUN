import type { BestEffortEntry, RecordDistanceKey } from '../metrics/metrics';

export interface TrackPoint {
  readonly lat: number;
  readonly lon: number;
  readonly eleM?: number;
  readonly timeMs?: number;
  readonly hr?: number;
}

export interface RouteLineStringGeoJson {
  readonly type: 'LineString';
  readonly coordinates: readonly (readonly [number, number])[];
}

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(
  a: Pick<TrackPoint, 'lat' | 'lon'>,
  b: Pick<TrackPoint, 'lat' | 'lon'>,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLon = Math.sin(dLon / 2);
  const h =
    sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLon * sinDLon;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function calculateTotalDistanceM(points: readonly TrackPoint[]): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    if (prev && curr) total += haversineMeters(prev, curr);
  }
  return Math.round(total);
}

export function calculateElevationGainM(points: readonly TrackPoint[]): number {
  let gain = 0;
  let lastEle: number | undefined;
  for (const p of points) {
    if (p.eleM === undefined) continue;
    if (lastEle !== undefined) {
      const diff = p.eleM - lastEle;
      if (diff >= 1) gain += diff;
    }
    lastEle = p.eleM;
  }
  return Math.round(gain);
}

/**
 * Remove TODOS os pontos dentro do raio de privacidade do ponto inicial e do ponto final.
 * Executado no backend ANTES de gravar qualquer rota.
 */
export function trimRoutePrivacyRadius(
  points: readonly TrackPoint[],
  privacyRadiusM: number,
): TrackPoint[] {
  if (points.length < 2) return [];
  if (privacyRadiusM <= 0) return [...points];

  const start = points[0];
  const end = points[points.length - 1];
  if (!start || !end) return [];

  return points.filter(
    (p) =>
      haversineMeters(start, p) > privacyRadiusM &&
      haversineMeters(end, p) > privacyRadiusM,
  );
}

function perpendicularDistanceDeg(
  point: TrackPoint,
  lineStart: TrackPoint,
  lineEnd: TrackPoint,
): number {
  const dx = lineEnd.lon - lineStart.lon;
  const dy = lineEnd.lat - lineStart.lat;
  if (dx === 0 && dy === 0) {
    return Math.hypot(point.lon - lineStart.lon, point.lat - lineStart.lat);
  }
  const t =
    ((point.lon - lineStart.lon) * dx + (point.lat - lineStart.lat) * dy) /
    (dx * dx + dy * dy);
  const clamped = Math.max(0, Math.min(1, t));
  const projLon = lineStart.lon + clamped * dx;
  const projLat = lineStart.lat + clamped * dy;
  return Math.hypot(point.lon - projLon, point.lat - projLat);
}

export function simplifyDouglasPeucker(
  points: readonly TrackPoint[],
  toleranceDeg = 0.00008,
): TrackPoint[] {
  if (points.length <= 2) return [...points];

  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return [];

  let maxDist = 0;
  let splitIndex = 0;

  for (let i = 1; i < points.length - 1; i += 1) {
    const pt = points[i];
    if (!pt) continue;
    const dist = perpendicularDistanceDeg(pt, first, last);
    if (dist > maxDist) {
      maxDist = dist;
      splitIndex = i;
    }
  }

  if (maxDist > toleranceDeg) {
    const left = simplifyDouglasPeucker(points.slice(0, splitIndex + 1), toleranceDeg);
    const right = simplifyDouglasPeucker(points.slice(splitIndex), toleranceDeg);
    return [...left.slice(0, -1), ...right];
  }
  return [first, last];
}

export function toRouteGeoJson(points: readonly TrackPoint[]): RouteLineStringGeoJson | null {
  if (points.length < 2) return null;
  return {
    type: 'LineString',
    coordinates: points.map((p) => [
      Number(p.lon.toFixed(5)),
      Number(p.lat.toFixed(5)),
    ]),
  };
}

const STANDARD_DISTANCES: readonly { key: RecordDistanceKey; meters: number }[] = [
  { key: '5K', meters: 5000 },
  { key: '10K', meters: 10000 },
  { key: '21.1K', meters: 21097 },
  { key: '42.2K', meters: 42195 },
];

export function extractBestEffortsFromSeries(
  points: readonly TrackPoint[],
): BestEffortEntry[] {
  if (points.length < 2) return [];
  const cumDist: number[] = [0];
  const timesMs: number[] = [];

  for (let i = 0; i < points.length; i += 1) {
    const p = points[i];
    if (!p || p.timeMs === undefined) return [];
    timesMs.push(p.timeMs);
    if (i > 0) {
      const prev = points[i - 1];
      const prevDist = cumDist[i - 1] ?? 0;
      cumDist.push(prev ? prevDist + haversineMeters(prev, p) : prevDist);
    }
  }

  const totalDist = cumDist[cumDist.length - 1] ?? 0;
  const results: BestEffortEntry[] = [];

  for (const target of STANDARD_DISTANCES) {
    if (totalDist < target.meters) continue;
    let bestSec = Number.POSITIVE_INFINITY;
    let left = 0;

    for (let right = 1; right < cumDist.length; right += 1) {
      const rightDist = cumDist[right] ?? 0;
      while (left + 1 < right && rightDist - (cumDist[left + 1] ?? 0) >= target.meters) {
        left += 1;
      }
      const spanDist = rightDist - (cumDist[left] ?? 0);
      if (spanDist >= target.meters) {
        const dtMs = (timesMs[right] ?? 0) - (timesMs[left] ?? 0);
        if (dtMs > 0) {
          const normalizedSec = Math.round(((dtMs / 1000) * target.meters) / spanDist);
          if (normalizedSec > 0 && normalizedSec < bestSec) {
            bestSec = normalizedSec;
          }
        }
      }
    }

    if (Number.isFinite(bestSec)) {
      results.push({ distanceKey: target.key, durationS: bestSec });
    }
  }

  return results;
}
