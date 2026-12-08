import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import {
  canRoleAccessPath,
  defaultHomeForRole,
  requiredRolesForPath,
  type OrgRole,
} from '@/domain/auth/roles';

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const requiredRoles = requiredRolesForPath(pathname);
  if (!requiredRoles) {
    return NextResponse.next();
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
      },
    },
  });

  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  const { data: memberships } = await supabase
    .from('memberships')
    .select('role')
    .eq('user_id', userData.user.id)
    .eq('status', 'active');

  const roles = (memberships ?? []).map((row) => row.role as OrgRole);

  // Usuário autenticado ainda sem assessoria (ex.: acabou de confirmar e-mail) pode acessar /assessoria para concluir o onboarding
  if (roles.length === 0) {
    if (pathname === '/assessoria') {
      return response;
    }
    return NextResponse.redirect(new URL('/assessoria', request.url));
  }

  const allowed = roles.some((role) => canRoleAccessPath(role, pathname));

  if (!allowed) {
    const fallbackRole = roles[0];
    const target = fallbackRole ? defaultHomeForRole(fallbackRole) : '/assessoria';
    return NextResponse.redirect(new URL(target, request.url));
  }

  return response;
}

export const config = {
  matcher: [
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
