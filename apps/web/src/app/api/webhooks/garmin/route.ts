import { NextResponse } from 'next/server';
import { PRIVACY_RADIUS_LIMITS } from '@/domain/athlete/anamnesis';
import type { WorkoutStatus } from '@/domain/workouts/state-machine';
import type { GarminOAuthTokens } from '@/integrations/garmin/port';
import { getGarminProvider } from '@/integrations/garmin/simulated-provider';
import { getEnv } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { decryptTokens, pgByteaHexToBuffer } from '@/lib/token-crypto';
import { processGarminWebhook } from '@/modules/garmin/webhook';

export const maxDuration = 60;

export async function POST(request: Request) {
  const env = getEnv();
  const provider = getGarminProvider();
  const rawBodyText = await request.text();
  const signatureHeader = request.headers.get('x-garmin-signature');
  const admin = createSupabaseAdminClient();

  const result = await processGarminWebhook({
    rawBodyText,
    signatureHeader,
    gateway: {
      verifySignature: (raw, sig) => provider.verifyWebhookSignature(raw, sig),
      async recordEventOnce(eventId) {
        const { error } = await admin.from('webhook_events').insert({
          provider: 'garmin',
          event_id: eventId,
        });
        if (error && error.code === '23505') return 'duplicate';
        if (error) throw new Error('WEBHOOK_EVENT_INSERT_FAILED');
        return 'inserted';
      },
      async findIntegrationByExternalUser(externalUserId) {
        const { data } = await admin
          .from('integrations')
          .select('org_id, athlete_id, tokens_encrypted, profiles:athlete_id(timezone, privacy_radius_m)')
          .eq('provider', 'garmin')
          .eq('external_user_id', externalUserId)
          .eq('status', 'active')
          .maybeSingle();

        if (!data || !env.INTEGRATIONS_ENCRYPTION_KEY) return null;
        const profile = Array.isArray(data.profiles) ? data.profiles[0] : data.profiles;
        const tokens = decryptTokens<GarminOAuthTokens & Record<string, unknown>>(
          pgByteaHexToBuffer(String(data.tokens_encrypted)),
          env.INTEGRATIONS_ENCRYPTION_KEY,
        );
        return {
          orgId: String(data.org_id),
          athleteId: String(data.athlete_id),
          timezone:
            profile && typeof profile === 'object' && 'timezone' in profile && profile.timezone
              ? String(profile.timezone)
              : 'America/Sao_Paulo',
          privacyRadiusM:
            profile &&
            typeof profile === 'object' &&
            'privacy_radius_m' in profile &&
            profile.privacy_radius_m !== null
              ? Number(profile.privacy_radius_m)
              : PRIVACY_RADIUS_LIMITS.defaultM,
          tokens,
        };
      },
      async hasActivityByExternalId(externalActivityId) {
        const { data } = await admin
          .from('activities')
          .select('id')
          .eq('source', 'garmin')
          .eq('external_id', externalActivityId)
          .maybeSingle();
        return Boolean(data);
      },
      downloadFit: (callbackUrl, tokens) =>
        provider.downloadFitFile({ callbackUrl, tokens }),
      async listPlannedWorkouts(orgId, athleteId) {
        const { data } = await admin
          .from('workouts')
          .select('id, athlete_id, scheduled_on, planned_distance_m, status')
          .eq('org_id', orgId)
          .eq('athlete_id', athleteId)
          .eq('status', 'planned');
        return (data ?? []).map((w) => ({
          id: String(w.id),
          athleteId: String(w.athlete_id),
          scheduledOn: String(w.scheduled_on),
          plannedDistanceM:
            w.planned_distance_m !== null ? Number(w.planned_distance_m) : null,
          status: w.status as WorkoutStatus,
        }));
      },
      async insertGarminActivity(record) {
        const { data, error } = await admin
          .from('activities')
          .insert({
            org_id: record.orgId,
            athlete_id: record.athleteId,
            source: 'garmin',
            external_id: record.externalId,
            started_at: record.startedAtIso,
            distance_m: record.distanceM,
            duration_s: record.durationS,
            avg_pace_s_km: record.avgPaceSecPerKm,
            avg_hr: record.avgHr,
            elevation_gain_m: record.elevationGainM,
            best_efforts: record.bestEfforts,
            route_geojson: record.routeGeoJson,
          })
          .select('id')
          .single();
        if (error || !data) throw new Error('GARMIN_ACTIVITY_INSERT_FAILED');
        return String(data.id);
      },
    },
  });

  return NextResponse.json(result.body, { status: result.status });
}
