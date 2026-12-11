import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import {
  canRoleAccessPath,
  requiredRolesForPath,
  type OrgRole,
} from '@/domain/auth/roles';
import { resolveRoleHome } from '@/lib/auth/routing';

const PUBLIC_ENTRY_PATHS = new Set(['/', '/login', '/cadastro']);

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublicEntry = PUBLIC_ENTRY_PATHS.has(pathname);
  const isOnboarding = pathname === '/onboarding' || pathname.startsWith('/onboarding/');
  const isFeed = pathname === '/feed' || pathname.startsWith('/feed/');
  const requiredRoles = requiredRolesForPath(pathname);

  if (!requiredRoles && !isOnboarding && !isPublicEntry && !isFeed) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    if (isPublicEntry) return NextResponse.next();
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const refreshedCookies: Array<{
    name: string;
    value: string;
    options?: Parameters<NextResponse['cookies']['set']>[2];
  }> = [];

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach((cookie) => {
          refreshedCookies.push(cookie);
          response.cookies.set(cookie.name, cookie.value, cookie.options);
        });
      },
    },
  });

  const redirectWithCookies = (target: URL) => {
    const redirectResponse = NextResponse.redirect(target);
    for (const cookie of refreshedCookies) {
      redirectResponse.cookies.set(cookie.name, cookie.value, cookie.options);
    }
    return redirectResponse;
  };

  // Renova automaticamente a sessão do Supabase e atualiza os cookies na resposta
  const { data: userData } = await supabase.auth.getUser();

  if (!userData.user) {
    if (isPublicEntry) {
      return response;
    }
    const loginUrl = new URL('/login', request.url);
    if (!isOnboarding) {
      loginUrl.searchParams.set('next', pathname);
    }
    return redirectWithCookies(loginUrl);
  }

  const { data: memberships } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', userData.user.id)
    .eq('status', 'active');

  const roles = (memberships ?? []).map((row) => row.role as OrgRole);

  // Usuário já autenticado em /, /login ou /cadastro vai direto para sua área (sem pedir login de novo)
  if (isPublicEntry) {
    const home = resolveRoleHome(roles[0] ?? null);
    return redirectWithCookies(new URL(home, request.url));
  }

  // Usuário autenticado ainda sem assessoria (ex.: primeiro login com Google)
  // pode acessar /onboarding sem loop infinito
  if (roles.length === 0) {
    if (isOnboarding) {
      return response;
    }
    return redirectWithCookies(new URL('/onboarding', request.url));
  }

  // Usuário que já possui membership não precisa ficar em /onboarding
  if (isOnboarding) {
    return redirectWithCookies(new URL(resolveRoleHome(roles[0]), request.url));
  }

  // Feed é acessível para qualquer papel ativo da assessoria (atleta, treinador ou dono)
  if (isFeed) {
    return response;
  }

  const allowed = roles.some((role) => canRoleAccessPath(role, pathname));

  if (!allowed) {
    const fallbackRole = roles[0] ?? null;
    return redirectWithCookies(new URL(resolveRoleHome(fallbackRole), request.url));
  }

  return response;
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/cadastro',
    '/onboarding/:path*',
    '/feed/:path*',
    '/hoje/:path*',
    '/semana/:path*',
    '/registrar/:path*',
    '/progresso/:path*',
    '/perfil/:path*',
    '/treino/:path*',
    '/comunidade/:path*',
    '/atletas/:path*',
    '/planilhas/:path*',
    '/feedbacks/:path*',
    '/configuracoes/:path*',
    '/editor/:path*',
    '/assessoria/:path*',
    '/cobranca/:path*',
    '/denuncias/:path*',
    '/parceiros/:path*',
    '/responsavel/:path*',
  ],
};
