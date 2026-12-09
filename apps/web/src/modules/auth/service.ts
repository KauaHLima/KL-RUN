import crypto from 'node:crypto';
import { headers } from 'next/headers';
import { evaluateAdultRegistration } from '@/domain/auth/age';
import type { OrgRole } from '@/domain/auth/roles';
import { resolveRoleHome } from '@/lib/auth/routing';
import { hashInviteToken } from '@/lib/crypto';
import { ConflictError, ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { enforceRateLimit } from '@/lib/rate-limit';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const TERMS_VERSION = '2026-12';
const HEALTH_CONSENT_VERSION = '2026-12';

function isMinorsEnabled(): boolean {
  return process.env.MINORS_ENABLED === 'true';
}

function normalizeSafeOrigin(raw: string | null | undefined): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

async function resolveAppOrigin(clientOrigin?: string): Promise<string> {
  const fromClient = normalizeSafeOrigin(clientOrigin);
  if (fromClient) return fromClient;

  try {
    const hdrs = await headers();
    const originHeader = normalizeSafeOrigin(hdrs.get('origin'));
    if (originHeader) return originHeader;

    const forwardedHost = hdrs.get('x-forwarded-host') ?? hdrs.get('host');
    if (forwardedHost) {
      const proto = hdrs.get('x-forwarded-proto') ?? (forwardedHost.includes('localhost') ? 'http' : 'https');
      const fromHeaders = normalizeSafeOrigin(`${proto}://${forwardedHost}`);
      if (fromHeaders) return fromHeaders;
    }
  } catch {
    // Fallback fora de contexto HTTP (ex.: testes unitários)
  }

  const fromEnv = normalizeSafeOrigin(process.env.NEXT_PUBLIC_APP_URL);
  if (fromEnv && !(process.env.VERCEL && fromEnv.includes('localhost'))) {
    return fromEnv;
  }

  return 'http://localhost:3000';
}

function translateSupabaseAuthError(
  error: { message?: string; code?: string; status?: number } | null | undefined,
  fallback: string,
): string {
  const msg = (error?.message ?? '').toLowerCase();
  const code = (error?.code ?? '').toLowerCase();

  if (msg.includes('email not confirmed') || code === 'email_not_confirmed') {
    return 'Seu e-mail ainda não foi confirmado. Verifique sua caixa de entrada (ou spam) e clique no link de confirmação.';
  }
  if (msg.includes('invalid login credentials') || code === 'invalid_credentials') {
    return 'E-mail ou senha inválidos. Confira seus dados ou tente entrar com Google.';
  }
  if (
    msg.includes('rate limit') ||
    msg.includes('too many requests') ||
    msg.includes('for security purposes') ||
    code === 'over_email_send_rate_limit' ||
    error?.status === 429
  ) {
    return 'Limite temporário de envio de e-mails atingido. Aguarde alguns minutos ou use "Continuar com Google".';
  }
  if (
    msg.includes('already registered') ||
    msg.includes('already exists') ||
    code === 'user_already_exists'
  ) {
    return 'Já existe uma conta cadastrada com este e-mail. Tente entrar ou recuperar sua senha.';
  }
  if (msg.includes('password') && (msg.includes('at least') || msg.includes('short') || msg.includes('weak'))) {
    return 'A senha deve ter pelo menos 8 caracteres.';
  }
  if (msg.includes('invalid email') || msg.includes('unable to validate email')) {
    return 'Informe um endereço de e-mail válido.';
  }
  if (msg.includes('signup is disabled') || code === 'signup_disabled') {
    return 'O cadastro por e-mail está desativado no momento. Tente continuar com Google.';
  }
  if (msg.includes('provider is not enabled')) {
    return 'Este método de login não está ativado no Supabase.';
  }

  return fallback;
}

function buildOrgSlug(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 42);
  return base.length >= 2 ? base : `assessoria-${crypto.randomBytes(2).toString('hex')}`;
}

async function createOrgWithAutoSlug(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  orgName: string,
  preferredSlug?: string,
) {
  const baseSlug = preferredSlug && /^[a-z0-9-]+$/.test(preferredSlug)
    ? preferredSlug
    : buildOrgSlug(orgName);

  const first = await supabase.rpc('create_organization_with_owner', {
    p_name: orgName.trim(),
    p_slug: baseSlug,
  });

  if (!first.error && first.data) {
    return first;
  }

  if (first.error?.code === '23505') {
    const suffix = crypto.randomBytes(2).toString('hex');
    const fallbackSlug = `${baseSlug.slice(0, 42)}-${suffix}`;
    return supabase.rpc('create_organization_with_owner', {
      p_name: orgName.trim(),
      p_slug: fallbackSlug,
    });
  }

  return first;
}

async function finalizePendingOwnerOnboarding(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  user: { id: string; user_metadata?: Record<string, unknown> },
): Promise<OrgRole | null> {
  const { data: existing } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (existing?.role) {
    return existing.role as OrgRole;
  }

  const meta = user.user_metadata ?? {};
  const fullName = typeof meta.full_name === 'string' ? meta.full_name.trim() : '';
  const birthDate = typeof meta.birth_date === 'string' ? meta.birth_date : null;
  const orgName = typeof meta.org_name === 'string' ? meta.org_name.trim() : '';
  const orgSlug = typeof meta.org_slug === 'string' ? meta.org_slug.trim().toLowerCase() : '';

  if (fullName) {
    await supabase.from('profiles').upsert({
      id: user.id,
      full_name: fullName,
      ...(birthDate ? { birth_date: birthDate } : {}),
    });
  }

  if (orgName) {
    const { data: orgId } = await createOrgWithAutoSlug(supabase, orgName, orgSlug || undefined);
    if (orgId) {
      await supabase.from('consents').insert({
        user_id: user.id,
        org_id: String(orgId),
        purpose: 'terms',
        version: TERMS_VERSION,
      });
      return 'owner';
    }
  }

  return null;
}

export async function signInWithPassword(input: { email: string; password: string }) {
  await enforceRateLimit({
    scope: 'login',
    identifier: input.email,
    maxHits: 10,
    windowSeconds: 900,
  });
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error || !data.user) {
    throw new ValidationError(
      translateSupabaseAuthError(error, 'E-mail ou senha inválidos.'),
    );
  }

  const role = await finalizePendingOwnerOnboarding(supabase, data.user);
  const redirectTo = resolveRoleHome(role);
  return { ok: true as const, redirectTo };
}

export async function sendMagicLink(input: { email: string; origin?: string }) {
  await enforceRateLimit({
    scope: 'magic_link',
    identifier: input.email,
    maxHits: 5,
    windowSeconds: 900,
  });
  const appOrigin = await resolveAppOrigin(input.origin);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: input.email,
    options: { emailRedirectTo: `${appOrigin}/auth/callback` },
  });
  if (error) {
    throw new ValidationError(
      translateSupabaseAuthError(error, 'Não foi possível enviar o link de acesso.'),
    );
  }
  return { ok: true as const };
}

export async function requestPasswordReset(input: { email: string; origin?: string }) {
  await enforceRateLimit({
    scope: 'password_reset',
    identifier: input.email,
    maxHits: 5,
    windowSeconds: 900,
  });
  const appOrigin = await resolveAppOrigin(input.origin);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo: `${appOrigin}/auth/callback?next=/login`,
  });
  if (error) {
    throw new ValidationError(
      translateSupabaseAuthError(error, 'Não foi possível enviar o e-mail de recuperação.'),
    );
  }
  return { ok: true as const };
}

async function finalizeInvitationWithAdmin(input: {
  token: string;
  userId: string;
  fullName: string;
  birthDate: string;
  healthDataAccepted: boolean;
}) {
  const logger = createLogger();
  const admin = createSupabaseAdminClient();
  const tokenHash = hashInviteToken(input.token);
  const nowIso = new Date().toISOString();

  const { data: invitation, error: invLookupErr } = await admin
    .from('invitations')
    .select('id, org_id, role, invited_by, expires_at, accepted_at')
    .eq('token_hash', tokenHash)
    .is('accepted_at', null)
    .gt('expires_at', nowIso)
    .maybeSingle();

  if (invLookupErr) {
    console.error('[auth.invite.lookup_failed]', invLookupErr);
    logger.error('auth.invite.lookup_failed', { userId: input.userId, code: invLookupErr.code });
    throw new ValidationError(`Erro ao validar convite: ${invLookupErr.message}`);
  }
  if (!invitation) {
    throw new ValidationError('Convite inválido, expirado ou já utilizado.');
  }

  const orgId = String(invitation.org_id);
  const role = invitation.role as OrgRole;

  const { error: profileError } = await admin.from('profiles').upsert(
    {
      id: input.userId,
      full_name: input.fullName.trim(),
      birth_date: input.birthDate,
      timezone: 'America/Sao_Paulo',
      privacy_radius_m: 200,
      quiet_hours_start: 22,
      quiet_hours_end: 7,
      notify_workout_published: true,
      notify_feedback_replied: true,
      notify_daily_reminder: true,
    },
    { onConflict: 'id' },
  );

  if (profileError) {
    console.error('[auth.invite.profile_failed]', profileError);
    logger.error('auth.invite.profile_failed', { userId: input.userId, code: profileError.code });
    throw new ValidationError(`Não foi possível salvar o perfil: ${profileError.message}`);
  }

  const { error: memberError } = await admin.from('memberships').upsert(
    {
      org_id: orgId,
      user_id: input.userId,
      role,
      status: 'active',
    },
    { onConflict: 'org_id,user_id' },
  );

  if (memberError) {
    console.error('[auth.invite.membership_failed]', memberError);
    logger.error('auth.invite.membership_failed', { userId: input.userId, code: memberError.code });
    throw new ValidationError(`Não foi possível vincular à assessoria: ${memberError.message}`);
  }

  if (role === 'athlete' && invitation.invited_by) {
    const { data: existingLink } = await admin
      .from('coach_athletes')
      .select('id')
      .eq('org_id', orgId)
      .eq('athlete_id', input.userId)
      .is('ended_at', null)
      .maybeSingle();

    if (!existingLink) {
      const { error: linkError } = await admin.from('coach_athletes').insert({
        org_id: orgId,
        coach_id: String(invitation.invited_by),
        athlete_id: input.userId,
      });
      if (linkError) {
        console.error('[auth.invite.coach_athlete_failed]', linkError);
        logger.error('auth.invite.coach_athlete_failed', {
          userId: input.userId,
          code: linkError.code,
        });
        throw new ValidationError(`Não foi possível vincular ao treinador: ${linkError.message}`);
      }
    }
  }

  const consentsToInsert = [
    {
      user_id: input.userId,
      org_id: orgId,
      purpose: 'terms',
      version: TERMS_VERSION,
    },
    ...(input.healthDataAccepted
      ? [
          {
            user_id: input.userId,
            org_id: orgId,
            purpose: 'health_data',
            version: HEALTH_CONSENT_VERSION,
          },
        ]
      : []),
  ];

  const { error: consentError } = await admin.from('consents').insert(consentsToInsert);
  if (consentError) {
    console.error('[auth.invite.consent_failed]', consentError);
    logger.error('auth.invite.consent_failed', { userId: input.userId, code: consentError.code });
    throw new ValidationError(`Não foi possível registrar consentimentos: ${consentError.message}`);
  }

  const { error: acceptErr } = await admin
    .from('invitations')
    .update({ accepted_at: nowIso })
    .eq('id', String(invitation.id));

  if (acceptErr) {
    console.error('[auth.invite.mark_accepted_failed]', acceptErr);
    throw new ValidationError(`Erro ao finalizar convite: ${acceptErr.message}`);
  }

  logger.info('auth.invite.completed', { userId: input.userId, orgId, role });
  return { ok: true as const, orgId, redirectTo: resolveRoleHome(role) };
}

export async function registerByInvitation(input: {
  token: string;
  fullName: string;
  email: string;
  password: string;
  birthDate: string;
  termsAccepted: boolean;
  healthDataAccepted: boolean;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const ageCheck = evaluateAdultRegistration(
    input.birthDate,
    todayIso,
    isMinorsEnabled(),
  );

  if (!ageCheck.allowed) {
    if (ageCheck.reason === 'MINORS_DISABLED') {
      throw new ForbiddenError(
        'Cadastro disponível para maiores de 18 anos.',
      );
    }
    throw new ValidationError('Informe uma data de nascimento válida.');
  }

  if (!input.termsAccepted) {
    throw new ValidationError('É obrigatório aceitar os Termos de Uso para continuar.');
  }

  // Valida convite antes de criar usuário no Auth
  const admin = createSupabaseAdminClient();
  const { data: validInvite } = await admin
    .from('invitations')
    .select('id')
    .eq('token_hash', hashInviteToken(input.token))
    .is('accepted_at', null)
    .gt('expires_at', new Date().toISOString())
    .maybeSingle();

  if (!validInvite) {
    throw new ValidationError('Convite inválido, expirado ou já utilizado.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        birth_date: input.birthDate,
      },
    },
  });

  if (signUpError || !signUpData.user) {
    throw new ConflictError(
      translateSupabaseAuthError(
        signUpError,
        'Não foi possível concluir o cadastro com este e-mail.',
      ),
    );
  }

  return finalizeInvitationWithAdmin({
    token: input.token,
    userId: signUpData.user.id,
    fullName: input.fullName,
    birthDate: input.birthDate,
    healthDataAccepted: input.healthDataAccepted,
  });
}

export async function registerOwnerWithOrganization(input: {
  fullName: string;
  email: string;
  password: string;
  birthDate: string;
  orgName: string;
  termsAccepted: boolean;
  origin?: string;
}) {
  await enforceRateLimit({
    scope: 'login',
    identifier: input.email,
    maxHits: 5,
    windowSeconds: 900,
  });

  const logger = createLogger();
  const todayIso = new Date().toISOString().slice(0, 10);
  const ageCheck = evaluateAdultRegistration(
    input.birthDate,
    todayIso,
    isMinorsEnabled(),
  );

  if (!ageCheck.allowed) {
    if (ageCheck.reason === 'MINORS_DISABLED') {
      throw new ForbiddenError(
        'Cadastro disponível para maiores de 18 anos.',
      );
    }
    throw new ValidationError('Informe uma data de nascimento válida.');
  }

  if (!input.termsAccepted) {
    throw new ValidationError('É obrigatório aceitar os Termos de Uso para continuar.');
  }

  const appOrigin = await resolveAppOrigin(input.origin);
  const autoSlug = buildOrgSlug(input.orgName);
  const supabase = await createSupabaseServerClient();
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${appOrigin}/auth/callback`,
      data: {
        full_name: input.fullName.trim(),
        birth_date: input.birthDate,
        org_name: input.orgName.trim(),
        org_slug: autoSlug,
      },
    },
  });

  if (signUpError || !signUpData.user) {
    throw new ConflictError(
      translateSupabaseAuthError(
        signUpError,
        'Não foi possível criar a conta com este e-mail.',
      ),
    );
  }

  const userId = signUpData.user.id;
  const hasSession = Boolean(signUpData.session);

  if (!hasSession) {
    logger.info('auth.owner_signup.pending_email_confirm', { userId });
    return {
      ok: true as const,
      needsEmailConfirmation: true as const,
      orgId: null,
    };
  }

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: userId,
    full_name: input.fullName.trim(),
    birth_date: input.birthDate,
  });
  if (profileError) {
    logger.error('auth.owner_signup.profile_failed', { userId });
    throw new ValidationError('Conta criada, mas não foi possível salvar o perfil.');
  }

  const { data: orgId, error: orgError } = await createOrgWithAutoSlug(
    supabase,
    input.orgName,
    autoSlug,
  );
  if (orgError || !orgId) {
    throw new ValidationError('Não foi possível criar a assessoria.');
  }

  await supabase.from('consents').insert({
    user_id: userId,
    org_id: String(orgId),
    purpose: 'terms',
    version: TERMS_VERSION,
  });

  logger.info('auth.owner_signup.completed', { userId, orgId });
  return {
    ok: true as const,
    needsEmailConfirmation: false as const,
    orgId: String(orgId),
  };
}

export async function completeGoogleOnboarding(input: {
  fullName: string;
  birthDate: string;
  orgName: string;
  termsAccepted: boolean;
}) {
  const logger = createLogger();
  const todayIso = new Date().toISOString().slice(0, 10);
  const ageCheck = evaluateAdultRegistration(
    input.birthDate,
    todayIso,
    isMinorsEnabled(),
  );

  if (!ageCheck.allowed) {
    if (ageCheck.reason === 'MINORS_DISABLED') {
      throw new ForbiddenError('Cadastro disponível para maiores de 18 anos.');
    }
    throw new ValidationError('Informe uma data de nascimento válida.');
  }

  if (!input.termsAccepted) {
    throw new ValidationError('É obrigatório aceitar os Termos de Uso para continuar.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) {
    throw new ForbiddenError('Sessão expirada. Entre novamente para concluir o cadastro.');
  }

  const { data: existingMembership } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (existingMembership?.role) {
    return {
      ok: true as const,
      redirectTo: resolveRoleHome(existingMembership.role as OrgRole),
    };
  }

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: user.id,
    full_name: input.fullName.trim(),
    birth_date: input.birthDate,
  });
  if (profileError) {
    logger.error('auth.onboarding.profile_failed', { userId: user.id });
    throw new ValidationError('Não foi possível salvar seu perfil.');
  }

  const { data: orgId, error: orgError } = await createOrgWithAutoSlug(
    supabase,
    input.orgName,
  );
  if (orgError || !orgId) {
    throw new ValidationError('Não foi possível criar a assessoria.');
  }

  await supabase.from('consents').insert({
    user_id: user.id,
    org_id: String(orgId),
    purpose: 'terms',
    version: TERMS_VERSION,
  });

  logger.info('auth.onboarding.completed', { userId: user.id, orgId });
  return { ok: true as const, redirectTo: '/atletas' };
}

export async function acceptInvitationForCurrentUser(input: {
  token: string;
  fullName: string;
  birthDate: string;
  termsAccepted: boolean;
  healthDataAccepted: boolean;
}) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const ageCheck = evaluateAdultRegistration(
    input.birthDate,
    todayIso,
    isMinorsEnabled(),
  );

  if (!ageCheck.allowed) {
    if (ageCheck.reason === 'MINORS_DISABLED') {
      throw new ForbiddenError('Cadastro disponível para maiores de 18 anos.');
    }
    throw new ValidationError('Informe uma data de nascimento válida.');
  }

  if (!input.termsAccepted) {
    throw new ValidationError('É obrigatório aceitar os Termos de Uso para continuar.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  const user = authData.user;
  if (!user) {
    throw new ForbiddenError('Faça login para aceitar o convite.');
  }

  return finalizeInvitationWithAdmin({
    token: input.token,
    userId: user.id,
    fullName: input.fullName,
    birthDate: input.birthDate,
    healthDataAccepted: input.healthDataAccepted,
  });
}

export async function registerAthleteSelf(input: {
  fullName: string;
  email: string;
  password: string;
  birthDate: string;
  termsAccepted: boolean;
  origin?: string;
}) {
  await enforceRateLimit({
    scope: 'login',
    identifier: input.email,
    maxHits: 5,
    windowSeconds: 900,
  });

  const todayIso = new Date().toISOString().slice(0, 10);
  const ageCheck = evaluateAdultRegistration(input.birthDate, todayIso, isMinorsEnabled());
  if (!ageCheck.allowed) {
    if (ageCheck.reason === 'MINORS_DISABLED') {
      throw new ForbiddenError('Cadastro disponível para maiores de 18 anos.');
    }
    throw new ValidationError('Informe uma data de nascimento válida.');
  }
  if (!input.termsAccepted) {
    throw new ValidationError('É obrigatório aceitar os Termos de Uso para continuar.');
  }

  const appOrigin = await resolveAppOrigin(input.origin);
  const supabase = await createSupabaseServerClient();
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      emailRedirectTo: `${appOrigin}/auth/callback?next=/onboarding?mode=athlete`,
      data: {
        full_name: input.fullName.trim(),
        birth_date: input.birthDate,
      },
    },
  });

  if (signUpError || !signUpData.user) {
    throw new ConflictError(
      translateSupabaseAuthError(
        signUpError,
        'Não foi possível criar a conta com este e-mail.',
      ),
    );
  }

  const admin = createSupabaseAdminClient();
  const { error: profileError } = await admin.from('profiles').upsert(
    {
      id: signUpData.user.id,
      full_name: input.fullName.trim(),
      birth_date: input.birthDate,
      timezone: 'America/Sao_Paulo',
      privacy_radius_m: 200,
      quiet_hours_start: 22,
      quiet_hours_end: 7,
      notify_workout_published: true,
      notify_feedback_replied: true,
      notify_daily_reminder: true,
    },
    { onConflict: 'id' },
  );

  if (profileError) {
    throw new ValidationError(`Não foi possível salvar o perfil: ${profileError.message}`);
  }

  return {
    ok: true as const,
    needsEmailConfirmation: !signUpData.session,
  };
}

export async function signOutCurrentUser() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
}
