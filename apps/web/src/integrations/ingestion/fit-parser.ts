import { Decoder, Stream } from '@garmin/fitsdk';
import type { ParsedActivityData } from '@/domain/activities/gpx';
import {
  calculateElevationGainM,
  calculateTotalDistanceM,
  type TrackPoint,
} from '@/domain/activities/route';

const SEMICIRCLES_TO_DEG = 180 / Math.pow(2, 31);

interface FitRecordMsg {
  positionLat?: number;
  positionLong?: number;
  enhancedAltitude?: number;
  altitude?: number;
  timestamp?: Date | string | number;
  heartRate?: number;
}

interface FitSessionMsg {
  startTime?: Date | string | number;
  totalDistance?: number;
  totalTimerTime?: number;
  totalElapsedTime?: number;
  avgHeartRate?: number;
}

export function parseFitBuffer(buffer: Uint8Array): ParsedActivityData {
  const stream = Stream.fromByteArray(Array.from(buffer));
  const decoder = new Decoder(stream);

  if (!decoder.isFIT() || !decoder.checkIntegrity()) {
    throw new Error('CORRUPTED_FILE: Arquivo FIT inválido ou corrompido.');
  }

  const { messages, errors } = decoder.read({
    convertTypesToStrings: true,
    convertDateTimesToDates: true,
  });

  if (errors.length > 0 && !messages?.recordMesgs?.length && !messages?.sessionMesgs?.length) {
    throw new Error('CORRUPTED_FILE: Não foi possível decodificar o arquivo FIT.');
  }

  const recordMesgs = (messages?.recordMesgs ?? []) as FitRecordMsg[];
  const sessionMesgs = (messages?.sessionMesgs ?? []) as FitSessionMsg[];
  const session = sessionMesgs[0];

  const points: TrackPoint[] = [];
  let hrSum = 0;
  let hrCount = 0;

  for (const rec of recordMesgs) {
    if (typeof rec.heartRate === 'number' && rec.heartRate > 0) {
      hrSum += rec.heartRate;
      hrCount += 1;
    }
    if (typeof rec.positionLat !== 'number' || typeof rec.positionLong !== 'number') continue;
    const lat = rec.positionLat * SEMICIRCLES_TO_DEG;
    const lon = rec.positionLong * SEMICIRCLES_TO_DEG;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;

    const eleM =
      typeof rec.enhancedAltitude === 'number'
        ? rec.enhancedAltitude
        : typeof rec.altitude === 'number'
          ? rec.altitude
          : undefined;
    const timeMs =
      rec.timestamp instanceof Date
        ? rec.timestamp.getTime()
        : typeof rec.timestamp === 'number'
          ? rec.timestamp
          : typeof rec.timestamp === 'string'
            ? Date.parse(rec.timestamp)
            : undefined;

    points.push({
      lat,
      lon,
      ...(eleM !== undefined ? { eleM } : {}),
      ...(timeMs !== undefined && Number.isFinite(timeMs) ? { timeMs } : {}),
      ...(typeof rec.heartRate === 'number' ? { hr: Math.round(rec.heartRate) } : {}),
    });
  }

  const sessionStart =
    session?.startTime instanceof Date
      ? session.startTime
      : points[0]?.timeMs !== undefined
        ? new Date(points[0].timeMs)
        : new Date();

  const distanceM =
    typeof session?.totalDistance === 'number' && session.totalDistance > 0
      ? Math.round(session.totalDistance)
      : calculateTotalDistanceM(points);

  const firstMs = points[0]?.timeMs;
  const lastMs = points[points.length - 1]?.timeMs;
  const durationS =
    typeof session?.totalTimerTime === 'number' && session.totalTimerTime > 0
      ? Math.round(session.totalTimerTime)
      : typeof session?.totalElapsedTime === 'number' && session.totalElapsedTime > 0
        ? Math.round(session.totalElapsedTime)
        : firstMs !== undefined && lastMs !== undefined && lastMs > firstMs
          ? Math.round((lastMs - firstMs) / 1000)
          : 0;

  if (distanceM <= 0 && points.length === 0) {
    throw new Error('CORRUPTED_FILE: Arquivo FIT sem dados de atividade.');
  }

  return {
    points,
    startedAt: sessionStart,
    distanceM,
    durationS,
    hasTimestamps: durationS > 0,
    avgHr:
      typeof session?.avgHeartRate === 'number' && session.avgHeartRate > 0
        ? Math.round(session.avgHeartRate)
        : hrCount > 0
          ? Math.round(hrSum / hrCount)
          : null,
    elevationGainM: calculateElevationGainM(points),
  };
}
