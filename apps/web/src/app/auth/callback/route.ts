import { NextResponse } from 'next/server';
import { defaultHomeForRole, type OrgRole } from '@/domain/auth/roles';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const next = url.searchParams.get('next');
  const safeNext = next && next.startsWith('/') && !next.startsWith('//') ? next : null;

  if (code) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.exchangeCodeForSession(code);

    const { data: userData } = await supabase.auth.getUser();
    if (userData.user) {
      const meta = userData.user.user_metadata ?? {};
      const displayName =
        (typeof meta.full_name === 'string' && meta.full_name.trim()) ||
        (typeof meta.name === 'string' && meta.name.trim()) ||
        userData.user.email?.split('@')[0] ||
        'Usuário';

      await supabase.from('profiles').upsert(
        { id: userData.user.id, full_name: displayName },
        { onConflict: 'id', ignoreDuplicates: true },
      );

      const { data: membership } = await supabase
        .from('memberships')
        .select('role')
        .eq('user_id', userData.user.id)
        .eq('status', 'active')
        .limit(1)
        .maybeSingle();

      if (membership?.role) {
        return NextResponse.redirect(
          new URL(safeNext ?? defaultHomeForRole(membership.role as OrgRole), url.origin),
        );
      }

      return NextResponse.redirect(new URL('/assessoria', url.origin));
    }
  }

  return NextResponse.redirect(new URL(safeNext ?? '/login', url.origin));
}
