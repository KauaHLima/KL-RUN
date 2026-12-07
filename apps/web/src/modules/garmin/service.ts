import { translateWorkoutToGarminPayload } from '@/domain/workouts/garmin-translator';
import type { WorkoutStructureV1 } from '@/domain/workouts/schema';
import type { PaceZone } from '@/domain/zones/calculator';
import type { GarminOAuthTokens } from '@/integrations/garmin/port';
import { getGarminProvider } from '@/integrations/garmin/simulated-provider';
import { getEnv } from '@/lib/env';
import { ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { decryptTokens, pgByteaHexToBuffer } from '@/lib/token-crypto';

export async function getGarminConnectionStatus(): Promise<{
  connected: boolean;
  providerMode: 'garmin' | 'simulated';
}> {
  const provider = getGarminProvider();
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { connected: false, providerMode: provider.mode };

  const { data } = await supabase
    .from('integrations')
    .select('id, status')
    .eq('athlete_id', authData.user.id)
    .eq('provider', 'garmin')
    .eq('status', 'active')
    .maybeSingle();

  return { connected: Boolean(data), providerMode: provider.mode };
}

export async function disconnectGarmin() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const env = getEnv();
  const admin = createSupabaseAdminClient();
  const { data: row } = await admin
    .from('integrations')
    .select('id, tokens_encrypted')
    .eq('athlete_id', authData.user.id)
    .eq('provider', 'garmin')
    .maybeSingle();

  if (row?.tokens_encrypted && env.INTEGRATIONS_ENCRYPTION_KEY) {
    try {
      const tokens = decryptTokens<GarminOAuthTokens & Record<string, unknown>>(
        pgByteaHexToBuffer(String(row.tokens_encrypted)),
        env.INTEGRATIONS_ENCRYPTION_KEY,
      );
      await getGarminProvider().revokeTokens(tokens);
    } catch {
      // Prossegue com exclusão local imediata mesmo se revogação remota falhar
    }
  }

  // Apaga imediatamente o registro e tokens criptografados
  await admin
    .from('integrations')
    .delete()
    .eq('athlete_id', authData.user.id)
    .eq('provider', 'garmin');

  createLogger().info('garmin.disconnected', { userId: authData.user.id });
  return { ok: true as const };
}

export async function sendWorkoutToGarmin(workoutId: string) {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) throw new ForbiddenError();

  const env = getEnv();
  if (!env.INTEGRATIONS_ENCRYPTION_KEY) {
    throw new ValidationError('Chave de criptografia de integrações não configurada.');
  }

  const { data: workout } = await supabase
    .from('workouts')
    .select('id, org_id, athlete_id, title, coach_notes, structure, pace_zone_set_id')
    .eq('id', workoutId)
    .eq('athlete_id', authData.user.id)
    .maybeSingle();

  if (!workout) throw new NotFoundError('Treino não encontrado.');

  let zones: PaceZone[] = [];
  if (workout.pace_zone_set_id) {
    const { data: zs } = await supabase
      .from('pace_zone_sets')
      .select('zones')
      .eq('id', workout.pace_zone_set_id)
      .maybeSingle();
    zones = (zs?.zones as PaceZone[]) ?? [];
  }

  const admin = createSupabaseAdminClient();
  const { data: integration } = await admin
    .from('integrations')
    .select('tokens_encrypted')
    .eq('athlete_id', authData.user.id)
    .eq('provider', 'garmin')
    .eq('status', 'active')
    .maybeSingle();

  if (!integration?.tokens_encrypted) {
    throw new ValidationError('Conecte sua conta Garmin no Perfil antes de enviar o treino.');
  }

  const tokens = decryptTokens<GarminOAuthTokens & Record<string, unknown>>(
    pgByteaHexToBuffer(String(integration.tokens_encrypted)),
    env.INTEGRATIONS_ENCRYPTION_KEY,
  );

  const payload = translateWorkoutToGarminPayload({
    title: String(workout.title),
    description: workout.coach_notes ? String(workout.coach_notes) : null,
    structure: workout.structure as WorkoutStructureV1,
    paceZones: zones,
  });

  const { garminWorkoutId } = await getGarminProvider().publishWorkout({ tokens, payload });

  await admin
    .from('workouts')
    .update({ garmin_workout_id: garminWorkoutId })
    .eq('id', workout.id)
    .eq('org_id', workout.org_id);

  createLogger().info('garmin.workout.sent', {
    orgId: workout.org_id,
    workoutId: workout.id,
  });

  return { garminWorkoutId };
}
