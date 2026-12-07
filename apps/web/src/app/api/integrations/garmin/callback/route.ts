import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getGarminProvider } from '@/integrations/garmin/simulated-provider';
import { getEnv } from '@/lib/env';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { bufferToPgByteaHex, encryptTokens } from '@/lib/token-crypto';

export async function GET(request: Request) {
  const env = getEnv();
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookieStore = await cookies();
  const expectedState = cookieStore.get('cadencia_garmin_state')?.value;

  const profileUrl = new URL('/perfil', env.NEXT_PUBLIC_APP_URL);
  if (!code || !state || !expectedState || state !== expectedState) {
    profileUrl.searchParams.set('garmin', 'error');
    return NextResponse.redirect(profileUrl);
  }

  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.redirect(new URL('/login', env.NEXT_PUBLIC_APP_URL));
  }

  const { data: membership } = await supabase
    .from('memberships')
    .select('org_id')
    .eq('user_id', authData.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (!membership || !env.INTEGRATIONS_ENCRYPTION_KEY) {
    profileUrl.searchParams.set('garmin', 'error');
    return NextResponse.redirect(profileUrl);
  }

  const provider = getGarminProvider();
  const redirectUri = `${env.NEXT_PUBLIC_APP_URL}/api/integrations/garmin/callback`;
  const tokens = await provider.exchangeCode({ code, redirectUri });
  const encrypted = encryptTokens(
    tokens as unknown as Record<string, unknown>,
    env.INTEGRATIONS_ENCRYPTION_KEY,
  );

  const admin = createSupabaseAdminClient();
  await admin.from('integrations').upsert(
    {
      org_id: membership.org_id,
      athlete_id: authData.user.id,
      provider: 'garmin',
      external_user_id: tokens.externalUserId,
      tokens_encrypted: bufferToPgByteaHex(encrypted),
      status: 'active',
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'athlete_id,provider' },
  );

  profileUrl.searchParams.set('garmin', 'connected');
  const response = NextResponse.redirect(profileUrl);
  response.cookies.delete('cadencia_garmin_state');
  return response;
}
