import crypto from 'node:crypto';
import { ForbiddenError } from '@/lib/errors';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function enforceRateLimit(input: {
  scope: 'login' | 'magic_link' | 'password_reset' | 'invite_create' | 'invite_accept';
  identifier: string;
  maxHits: number;
  windowSeconds: number;
}): Promise<void> {
  const digest = crypto
    .createHash('sha256')
    .update(`${input.scope}:${input.identifier.toLowerCase().trim()}`)
    .digest('hex');

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('check_rate_limit', {
    p_bucket_key: `${input.scope}:${digest}`,
    p_max_hits: input.maxHits,
    p_window_seconds: input.windowSeconds,
  });

  if (!error && data === false) {
    throw new ForbiddenError('Muitas tentativas em pouco tempo. Aguarde alguns minutos e tente novamente.');
  }
}
