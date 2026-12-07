import { evaluateAdultRegistration } from '@/domain/auth/age';
import { hashInviteToken } from '@/lib/crypto';
import { getEnv } from '@/lib/env';
import { ConflictError, ForbiddenError, ValidationError } from '@/lib/errors';
import { createLogger } from '@/lib/logger';
import { enforceRateLimit } from '@/lib/rate-limit';
import { createSupabaseServerClient } from '@/lib/supabase/server';

const TERMS_VERSION = '2026-12';
const HEALTH_CONSENT_VERSION = '2026-12';

export async function signInWithPassword(input: { email: string; password: string }) {
  await enforceRateLimit({
    scope: 'login',
    identifier: input.email,
    maxHits: 10,
    windowSeconds: 900,
  });
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: input.email,
    password: input.password,
  });
  if (error) {
    throw new ValidationError('E-mail ou senha inválidos.');
  }
  return { ok: true as const };
}

export async function sendMagicLink(input: { email: string }) {
  await enforceRateLimit({
    scope: 'magic_link',
    identifier: input.email,
    maxHits: 5,
    windowSeconds: 900,
  });
  const env = getEnv();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: input.email,
    options: { emailRedirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback` },
  });
  if (error) {
    throw new ValidationError('Não foi possível enviar o link de acesso.');
  }
  return { ok: true as const };
}

export async function requestPasswordReset(input: { email: string }) {
  await enforceRateLimit({
    scope: 'password_reset',
    identifier: input.email,
    maxHits: 5,
    windowSeconds: 900,
  });
  const env = getEnv();
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(input.email, {
    redirectTo: `${env.NEXT_PUBLIC_APP_URL}/auth/callback?next=/login`,
  });
  if (error) {
    throw new ValidationError('Não foi possível enviar o e-mail de recuperação.');
  }
  return { ok: true as const };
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
  const env = getEnv();
  const logger = createLogger();
  const todayIso = new Date().toISOString().slice(0, 10);
  const ageCheck = evaluateAdultRegistration(
    input.birthDate,
    todayIso,
    env.MINORS_ENABLED,
  );

  if (!ageCheck.allowed) {
    if (ageCheck.reason === 'MINORS_DISABLED') {
      throw new ForbiddenError(
        'O cadastro no Cadência está disponível apenas para maiores de 18 anos nesta fase.',
      );
    }
    throw new ValidationError('Informe uma data de nascimento válida.');
  }

  if (!input.termsAccepted) {
    throw new ValidationError('É obrigatório aceitar os Termos de Uso para continuar.');
  }

  const supabase = await createSupabaseServerClient();
  const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
  });

  if (signUpError || !signUpData.user) {
    throw new ConflictError('Não foi possível concluir o cadastro com este e-mail.');
  }

  const userId = signUpData.user.id;
  const { error: profileError } = await supabase.from('profiles').upsert({
    id: userId,
    full_name: input.fullName.trim(),
    birth_date: input.birthDate,
  });

  if (profileError) {
    logger.error('auth.register.profile_failed', { userId });
    throw new ValidationError('Não foi possível salvar o perfil do usuário.');
  }

  const tokenHash = hashInviteToken(input.token);
  const { data: orgId, error: inviteError } = await supabase.rpc('accept_invitation', {
    p_token_hash: tokenHash,
    p_terms_version: TERMS_VERSION,
    p_health_consent_version: input.healthDataAccepted ? HEALTH_CONSENT_VERSION : null,
  });

  if (inviteError) {
    logger.warn('auth.register.invite_failed', { userId, code: inviteError.code });
    throw new ValidationError('Convite inválido, expirado ou já utilizado.');
  }

  logger.info('auth.register.completed', { userId, orgId });
  return { ok: true as const, orgId: String(orgId) };
}
