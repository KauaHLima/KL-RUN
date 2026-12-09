import { generateInviteToken, hashInviteToken } from '@/lib/crypto';
import { ConflictError, ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { enforceRateLimit } from '@/lib/rate-limit';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const INVITE_TTL_DAYS = 7;

export interface CoachAthleteListItem {
  athleteId: string;
  fullName: string;
  startedAt: string;
}

export async function createOrganization(input: { name: string; slug: string }) {
  const logger = createLogger();
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    throw new ForbiddenError();
  }

  // Garante linha em profiles caso o usuário tenha confirmado e-mail antes do onboarding
  await supabase.from('profiles').upsert(
    {
      id: authData.user.id,
      full_name:
        typeof authData.user.user_metadata?.full_name === 'string' &&
        authData.user.user_metadata.full_name.trim()
          ? authData.user.user_metadata.full_name.trim()
          : authData.user.email?.split('@')[0] || 'Responsável',
    },
    { onConflict: 'id', ignoreDuplicates: true },
  );

  const { data: orgId, error } = await supabase.rpc('create_organization_with_owner', {
    p_name: input.name,
    p_slug: input.slug,
  });

  if (error) {
    if (error.code === '23505') {
      throw new ConflictError('Já existe uma assessoria com este identificador.');
    }
    throw new ValidationError('Não foi possível criar a assessoria.');
  }

  logger.info('org.created', { orgId, actorId: authData.user.id });
  return { orgId: String(orgId) };
}

export async function createInvitation(input: {
  orgId: string;
  email: string;
  role: 'coach' | 'athlete';
}) {
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(
    /\/+$/,
    '',
  );
  const logger = createLogger();
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    throw new ForbiddenError();
  }

  await enforceRateLimit({
    scope: 'invite_create',
    identifier: `${input.orgId}:${authData.user.id}`,
    maxHits: 30,
    windowSeconds: 3600,
  });

  const rawToken = generateInviteToken();
  const tokenHash = hashInviteToken(rawToken);
  const expiresAt = new Date(Date.now() + INVITE_TTL_DAYS * 86_400_000).toISOString();

  const { error } = await supabase.from('invitations').insert({
    org_id: input.orgId,
    email: input.email.toLowerCase(),
    role: input.role,
    token_hash: tokenHash,
    invited_by: authData.user.id,
    expires_at: expiresAt,
  });

  if (error) {
    logger.warn('org.invite.failed', { orgId: input.orgId, role: input.role });
    throw new ForbiddenError(
      'Sem permissão para convidar ou assessoria em modo somente leitura.',
    );
  }

  logger.info('org.invite.created', { orgId: input.orgId, role: input.role });
  return {
    inviteUrl: `${appUrl}/convite/${rawToken}`,
    expiresAt,
  };
}

export async function listCoachAthletes(): Promise<{
  orgId: string | null;
  athletes: CoachAthleteListItem[];
}> {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return { orgId: null, athletes: [] };
  }

  const { data: membership } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .in('role', ['owner', 'coach'])
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  const orgId = membership?.org_id ?? null;
  if (!orgId) {
    return { orgId: null, athletes: [] };
  }

  const { data: rows } = await supabase
    .from('coach_athletes')
    .select('athlete_id, started_at, profiles:athlete_id(full_name)')
    .eq('org_id', orgId)
    .is('ended_at', null)
    .order('started_at', { ascending: false });

  const athletes: CoachAthleteListItem[] = (rows ?? []).map((row) => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    return {
      athleteId: String(row.athlete_id),
      fullName:
        profile && typeof profile === 'object' && 'full_name' in profile
          ? String(profile.full_name)
          : 'Atleta',
      startedAt: String(row.started_at),
    };
  });

  return { orgId, athletes };
}
