import crypto from 'node:crypto';
import { parseGpxString } from '@/domain/activities/gpx';
import {
  extractBestEffortsFromSeries,
  simplifyDouglasPeucker,
  toRouteGeoJson,
  trimRoutePrivacyRadius,
  type RouteLineStringGeoJson,
} from '@/domain/activities/route';
import type { BestEffortEntry } from '@/domain/metrics/metrics';
import { calculatePaceSecPerKm } from '@/domain/shared/units';
import { createLogger } from '@/lib/logger';
import { parseFitBuffer } from './fit-parser';
import type {
  ActivityIngestion,
  ActivityIngestionInput,
  ActivityIngestionResult,
} from './port';

export interface IngestionGateway {
  downloadFile(storagePath: string): Promise<Uint8Array>;
  getAthletePrivacyRadiusM(athleteId: string): Promise<number>;
  findByFileHash(athleteId: string, fileHash: string): Promise<string | null>;
  insertActivity(record: {
    orgId: string;
    athleteId: string;
    fileHash: string;
    rawFilePath: string;
    startedAtIso: string;
    distanceM: number;
    durationS: number;
    avgPaceSecPerKm: number | null;
    avgHr: number | null;
    elevationGainM: number;
    bestEfforts: readonly BestEffortEntry[];
    routeGeoJson: RouteLineStringGeoJson | null;
  }): Promise<string>;
}

export function createActivityIngestion(gateway: IngestionGateway): ActivityIngestion {
  return {
    async ingest(input: ActivityIngestionInput): Promise<ActivityIngestionResult> {
      const logger = createLogger();
      const bytes = await gateway.downloadFile(input.storagePath);
      const fileHash = crypto.createHash('sha256').update(bytes).digest('hex');

      const existingId = await gateway.findByFileHash(input.athleteId, fileHash);
      if (existingId) {
        logger.info('activity.ingest.duplicate', {
          orgId: input.orgId,
          existingActivityId: existingId,
        });
        return { status: 'duplicate', existingActivityId: existingId };
      }

      const parsed =
        input.fileKind === 'fit'
          ? parseFitBuffer(bytes)
          : parseGpxString(new TextDecoder('utf-8').decode(bytes));

      const durationS =
        parsed.durationS > 0 ? parsed.durationS : (input.fallbackDurationS ?? 0);
      if (durationS <= 0) {
        throw new Error(
          'MISSING_DURATION: Arquivo sem marcação de tempo. Informe a duração manualmente.',
        );
      }

      const privacyRadiusM = await gateway.getAthletePrivacyRadiusM(input.athleteId);
      const trimmedPoints = trimRoutePrivacyRadius(parsed.points, privacyRadiusM);
      const simplified = simplifyDouglasPeucker(trimmedPoints);
      const routeGeoJson = toRouteGeoJson(simplified);
      const bestEfforts = parsed.hasTimestamps
        ? extractBestEffortsFromSeries(parsed.points)
        : [];
      const avgPaceSecPerKm = calculatePaceSecPerKm(parsed.distanceM, durationS);

      const id = await gateway.insertActivity({
        orgId: input.orgId,
        athleteId: input.athleteId,
        fileHash,
        rawFilePath: input.storagePath,
        startedAtIso: parsed.startedAt.toISOString(),
        distanceM: parsed.distanceM,
        durationS,
        avgPaceSecPerKm,
        avgHr: parsed.avgHr,
        elevationGainM: parsed.elevationGainM,
        bestEfforts,
        routeGeoJson,
      });

      // Nunca logar coordenadas ou dados pessoais
      logger.info('activity.ingest.ready', {
        orgId: input.orgId,
        activityId: id,
        distanceM: parsed.distanceM,
        durationS,
        bestEffortsCount: bestEfforts.length,
      });

      return {
        status: 'ready',
        activity: {
          id,
          fileHash,
          distanceM: parsed.distanceM,
          durationS,
          avgPaceSecPerKm,
          avgHr: parsed.avgHr,
          elevationGainM: parsed.elevationGainM,
          bestEfforts,
          routeGeoJson,
        },
      };
    },
  };
}
