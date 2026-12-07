import { createClient } from '@supabase/supabase-js';
import { getEnv } from '@/lib/env';

export function createSupabaseAdminClient() {
  if (typeof window !== 'undefined') {
    throw new Error('service_role não pode ser utilizado no cliente.');
  }
  const env = getEnv();
  if (!env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY não configurada no servidor.');
  }
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
