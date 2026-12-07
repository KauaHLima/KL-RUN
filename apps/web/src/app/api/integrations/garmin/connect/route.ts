import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getGarminProvider } from '@/integrations/garmin/simulated-provider';
import { getEnv } from '@/lib/env';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return NextResponse.redirect(new URL('/login', getEnv().NEXT_PUBLIC_APP_URL));
  }

  const env = getEnv();
  const provider = getGarminProvider();
  const state = crypto.randomBytes(24).toString('base64url');
  const redirectUri = `${env.NEXT_PUBLIC_APP_URL}/api/integrations/garmin/callback`;
  const authorizeUrl = provider.buildAuthorizeUrl({ state, redirectUri });

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set('cadencia_garmin_state', state, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 600,
    path: '/',
  });
  return response;
}
