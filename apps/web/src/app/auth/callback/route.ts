import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { canRoleAccessPath, type OrgRole } from '@/domain/auth/roles';
import { resolveRoleHome, sanitizeInternalRedirect } from '@/lib/auth/routing';

function redirectToLoginError(origin: string) {
  return NextResponse.redirect(new URL('/login?error=google_auth', origin));
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const oauthError = url.searchParams.get('error');
  const safeNext = sanitizeInternalRedirect(url.searchParams.get('next'));

  if (oauthError || !code) {
    return redirectToLoginError(url.origin);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return redirectToLoginError(url.origin);
  }

  const pendingCookies: Array<{
    name: string;
    value: string;
    options?: Parameters<NextResponse['cookies']['set']>[2];
  }> = [];

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const cookie of cookiesToSet) {
          pendingCookies.push(cookie);
        }
      },
    },
  });

  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    return redirectToLoginError(url.origin);
  }

  const { data: userData } = await supabase.auth.getUser();
  const user = userData.user;
  if (!user) {
    return redirectToLoginError(url.origin);
  }

  const meta = user.user_metadata ?? {};
  const displayName =
    (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
    (typeof meta.name === 'string' && meta.name.trim()) ||
    user.email?.split('@')[0] ||
    'Usuário';

  await supabase.from('profiles').upsert(
    { id: user.id, full_name: displayName },
    { onConflict: 'id', ignoreDuplicates: true },
  );

  let target = '/onboarding';

  if (safeNext && (safeNext.startsWith('/convite/') || safeNext === '/login')) {
    target = safeNext;
  } else {
    const { data: membership } = await supabase
      .from('memberships')
      .select('role')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .limit(1)
      .maybeSingle();

    if (membership?.role) {
      const role = membership.role as OrgRole;
      target =
        safeNext && canRoleAccessPath(role, safeNext) ? safeNext : resolveRoleHome(role);
    } else {
      target = '/onboarding';
    }
  }

  const response = NextResponse.redirect(new URL(target, url.origin));
  for (const cookie of pendingCookies) {
    response.cookies.set(cookie.name, cookie.value, cookie.options);
  }
  return response;
}
