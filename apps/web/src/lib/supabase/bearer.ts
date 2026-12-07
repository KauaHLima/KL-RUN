import { createClient } from '@supabase/supabase-js';
import { getEnv } from '@/lib/env';
import { createSupabaseServerClient } from './server';

/**
 * Autentica requisições da API REST v1 via JWT Bearer (app mobile Expo)
 * ou cookie de sessão (web), preservando o contexto RLS do usuário.
 */
export async function authenticateApiRequest(request: Request) {
  const authHeader = request.headers.get('authorization');
  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (!token) return null;
    const env = getEnv();
    const client = createClient(
      env.NEXT_PUBLIC_SUPABASE_URL,
      env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      {
        auth: { autoRefreshToken: false, persistSession: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      },
    );
    const { data, error } = await client.auth.getUser(token);
    if (error || !data.user) return null;
    return { userId: data.user.id, supabase: client };
  }

  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  return { userId: data.user.id, supabase };
}
