import {
  calculateElevationGainM,
  calculateTotalDistanceM,
  type TrackPoint,
} from './route';

export interface ParsedActivityData {
  readonly points: readonly TrackPoint[];
  readonly startedAt: Date;
  readonly distanceM: number;
  readonly durationS: number;
  readonly hasTimestamps: boolean;
  readonly avgHr: number | null;
  readonly elevationGainM: number;
}

const TRKPT_RE = /<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/gi;
const LAT_RE = /\blat=["'](-?\d+(?:\.\d+)?)["']/i;
const LON_RE = /\blon=["'](-?\d+(?:\.\d+)?)["']/i;
const ELE_RE = /<ele>\s*(-?\d+(?:\.\d+)?)\s*<\/ele>/i;
const TIME_RE = /<time>\s*([^<]+?)\s*<\/time>/i;
const HR_RE = /<(?:[a-z0-9_]+:)?hr>\s*(\d+)\s*<\/(?:[a-z0-9_]+:)?hr>/i;

export function parseGpxString(xml: string, fallbackStartedAt = new Date()): ParsedActivityData {
  if (!xml.includes('<gpx') || !xml.includes('</gpx>')) {
    throw new Error('CORRUPTED_FILE: Arquivo GPX inválido ou corrompido.');
  }

  const points: TrackPoint[] = [];
  let hrSum = 0;
  let hrCount = 0;
  let match: RegExpExecArray | null;

  TRKPT_RE.lastIndex = 0;
  while ((match = TRKPT_RE.exec(xml)) !== null) {
    const attrs = match[1] ?? '';
    const body = match[2] ?? '';
    const latMatch = LAT_RE.exec(attrs);
    const lonMatch = LON_RE.exec(attrs);
    if (!latMatch || !lonMatch) continue;

    const lat = Number(latMatch[1]);
    const lon = Number(lonMatch[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
      continue;
    }

    const eleMatch = ELE_RE.exec(body);
    const timeMatch = TIME_RE.exec(body);
    const hrMatch = HR_RE.exec(body);

    const parsedTime = timeMatch?.[1] ? Date.parse(timeMatch[1]) : Number.NaN;
    const hr = hrMatch?.[1] ? Number(hrMatch[1]) : undefined;
    if (hr !== undefined && Number.isInteger(hr) && hr > 0) {
      hrSum += hr;
      hrCount += 1;
    }

    points.push({
      lat,
      lon,
      ...(eleMatch?.[1] !== undefined ? { eleM: Number(eleMatch[1]) } : {}),
      ...(Number.isFinite(parsedTime) ? { timeMs: parsedTime } : {}),
      ...(hr !== undefined ? { hr } : {}),
    });
  }

  if (points.length === 0) {
    throw new Error('CORRUPTED_FILE: Arquivo GPX não contém pontos de trilha válidos.');
  }

  const timedPoints = points.filter((p) => p.timeMs !== undefined);
  const hasTimestamps = timedPoints.length >= 2;
  const firstTime = timedPoints[0]?.timeMs;
  const lastTime = timedPoints[timedPoints.length - 1]?.timeMs;

  const durationS =
    hasTimestamps && firstTime !== undefined && lastTime !== undefined && lastTime > firstTime
      ? Math.round((lastTime - firstTime) / 1000)
      : 0;

  return {
    points,
    startedAt: firstTime !== undefined ? new Date(firstTime) : fallbackStartedAt,
    distanceM: calculateTotalDistanceM(points),
    durationS,
    hasTimestamps,
    avgHr: hrCount > 0 ? Math.round(hrSum / hrCount) : null,
    elevationGainM: calculateElevationGainM(points),
  };
}
