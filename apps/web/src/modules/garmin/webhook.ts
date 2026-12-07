import { z } from 'zod';
import {
  suggestWorkoutMatch,
  type PlannedWorkoutCandidate,
} from '@/domain/activities/matching';
import {
  extractBestEffortsFromSeries,
  simplifyDouglasPeucker,
  toRouteGeoJson,
  trimRoutePrivacyRadius,
  type RouteLineStringGeoJson,
} from '@/domain/activities/route';
import type { BestEffortEntry } from '@/domain/metrics/metrics';
import { calculatePaceSecPerKm } from '@/domain/shared/units';
import { parseFitBuffer } from '@/integrations/ingestion/fit-parser';
import type { GarminOAuthTokens } from '@/integrations/garmin/port';
import { createLogger } from '@/lib/logger';

export const garminWebhookSchema = z.object({
  eventId: z.string().min(1),
  externalUserId: z.string().min(1),
  externalActivityId: z.string().min(1),
  startedAtIso: z.string().min(10),
  distanceM: z.number().int().nonnegative(),
  durationS: z.number().int().positive(),
  avgHr: z.number().int().positive().optional(),
  callbackUrl: z.string().url().optional(),
});

export interface GarminWebhookGateway {
  verifySignature(rawBody: string, signatureHeader: string | null): boolean;
  recordEventOnce(eventId: string): Promise<'inserted' | 'duplicate'>;
  findIntegrationByExternalUser(externalUserId: string): Promise<{
    orgId: string;
    athleteId: string;
    timezone: string;
    privacyRadiusM: number;
    tokens: GarminOAuthTokens;
  } | null>;
  hasActivityByExternalId(externalActivityId: string): Promise<boolean>;
  downloadFit(callbackUrl: string, tokens: GarminOAuthTokens): Promise<Uint8Array>;
  listPlannedWorkouts(orgId: string, athleteId: string): Promise<PlannedWorkoutCandidate[]>;
  insertGarminActivity(record: {
    orgId: string;
    athleteId: string;
    externalId: string;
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

export type GarminWebhookResult =
  | {
      status: 200;
      body: {
        ok: true;
        duplicate?: boolean;
        activityId?: string;
        suggestedWorkoutId?: string | null;
      };
    }
  | { status: 400 | 401 | 404; body: { ok: false; code: string } };

export async function processGarminWebhook(input: {
  rawBodyText: string;
  signatureHeader: string | null;
  gateway: GarminWebhookGateway;
}): Promise<GarminWebhookResult> {
  const logger = createLogger();

  if (!input.gateway.verifySignature(input.rawBodyText, input.signatureHeader)) {
    logger.warn('webhook.garmin.invalid_signature');
    return { status: 401, body: { ok: false, code: 'INVALID_SIGNATURE' } };
  }

  let json: unknown;
  try {
    json = JSON.parse(input.rawBodyText);
  } catch {
    return { status: 400, body: { ok: false, code: 'INVALID_JSON' } };
  }

  const parsed = garminWebhookSchema.safeParse(json);
  if (!parsed.success) {
    return { status: 400, body: { ok: false, code: 'INVALID_PAYLOAD' } };
  }

  const state = await input.gateway.recordEventOnce(parsed.data.eventId);
  if (state === 'duplicate') {
    logger.info('webhook.garmin.duplicate', { eventId: parsed.data.eventId });
    return { status: 200, body: { ok: true, duplicate: true } };
  }

  const integration = await input.gateway.findIntegrationByExternalUser(
    parsed.data.externalUserId,
  );
  if (!integration) {
    return { status: 404, body: { ok: false, code: 'INTEGRATION_NOT_FOUND' } };
  }

  const alreadyExists = await input.gateway.hasActivityByExternalId(
    parsed.data.externalActivityId,
  );
  if (alreadyExists) {
    return { status: 200, body: { ok: true, duplicate: true } };
  }

  let distanceM = parsed.data.distanceM;
  let durationS = parsed.data.durationS;
  let avgHr: number | null = parsed.data.avgHr ?? null;
  let elevationGainM = 0;
  let bestEfforts: BestEffortEntry[] = [];
  let routeGeoJson: RouteLineStringGeoJson | null = null;
  let startedAt = new Date(parsed.data.startedAtIso);

  if (parsed.data.callbackUrl) {
    const bytes = await input.gateway.downloadFit(
      parsed.data.callbackUrl,
      integration.tokens,
    );
    if (bytes.length > 0) {
      const fit = parseFitBuffer(bytes);
      distanceM = fit.distanceM > 0 ? fit.distanceM : distanceM;
      durationS = fit.durationS > 0 ? fit.durationS : durationS;
      avgHr = fit.avgHr ?? avgHr;
      elevationGainM = fit.elevationGainM;
      startedAt = fit.startedAt;
      bestEfforts = fit.hasTimestamps ? extractBestEffortsFromSeries(fit.points) : [];
      const trimmed = trimRoutePrivacyRadius(fit.points, integration.privacyRadiusM);
      routeGeoJson = toRouteGeoJson(simplifyDouglasPeucker(trimmed));
    }
  }

  const avgPaceSecPerKm = calculatePaceSecPerKm(distanceM, durationS);
  const activityId = await input.gateway.insertGarminActivity({
    orgId: integration.orgId,
    athleteId: integration.athleteId,
    externalId: parsed.data.externalActivityId,
    startedAtIso: startedAt.toISOString(),
    distanceM,
    durationS,
    avgPaceSecPerKm,
    avgHr,
    elevationGainM,
    bestEfforts,
    routeGeoJson,
  });

  const planned = await input.gateway.listPlannedWorkouts(
    integration.orgId,
    integration.athleteId,
  );
  const suggestion = suggestWorkoutMatch(
    { athleteId: integration.athleteId, startedAt, distanceM },
    planned,
    { athleteTimezone: integration.timezone },
  );

  logger.info('webhook.garmin.processed', {
    orgId: integration.orgId,
    activityId,
    distanceM,
  });

  return {
    status: 200,
    body: {
      ok: true,
      activityId,
      suggestedWorkoutId: suggestion?.workoutId ?? null,
    },
  };
}
